<?php
declare(strict_types=1);

function gdai_catalog(): array
{
    static $catalog;
    if ($catalog === null) {
        $catalog = json_decode((string)file_get_contents(__DIR__.'/catalog.json'), true, 32, JSON_THROW_ON_ERROR);
    }
    return $catalog;
}

function gdai_models(): array
{
    static $models;
    if ($models !== null) {
        return $models;
    }
    $catalog = gdai_catalog();
    // KIE v4 and v4 Turbo use the same 20 built-in voices as the multilingual catalog.
    $voices = $catalog['models']['elevenlabs/text-to-speech-multilingual-v2']['fields']['voice'][2];
    $ratios = ['9:16','16:9','1:1','4:3','3:4'];
    $image = ['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'];
    $curated = [
        'nano-banana-2'=>['category'=>'image','name'=>'Nano Banana 2','task'=>'Text / Bild zu Bild','max'=>4000,
            'references'=>['reference'=>['label'=>'Referenzbilder','types'=>$image,'max'=>4]],
            'fields'=>['aspect_ratio'=>['Format','choice',array_merge(['auto'], $ratios),'auto'],
                'resolution'=>['Auflösung','choice',['1K','2K','4K'],'1K'],
                'output_format'=>['Dateiformat','choice',['png','jpg'],'png']],
            'pricing'=>['field'=>'resolution','rates'=>['1K'=>8,'2K'=>12,'4K'=>18]]],
        'bytedance/seedance-2-fast'=>['category'=>'video','name'=>'Seedance 2.0 Fast','task'=>'Text / Bild zu Video','max'=>2000,
            'references'=>['first'=>['label'=>'Startbild','types'=>$image,'max'=>1],'last'=>['label'=>'Endbild','types'=>$image,'max'=>1]],
            'fields'=>['aspect_ratio'=>['Format','choice',$ratios,'9:16'],
                'resolution'=>['Auflösung','choice',['480p','720p'],'480p'],
                'duration'=>['Dauer','seconds',['4','5','6','8','10','12','15'],'5'],
                'generate_audio'=>['Ton erzeugen','boolean',[],false]],
            'pricing'=>['field'=>'resolution','rates'=>['480p'=>11.7,'720p'=>24.8],'multiplier'=>'duration']],
        'bytedance/seedance-2'=>['category'=>'video','name'=>'Seedance 2.0','task'=>'Text / Bild zu Video','max'=>2000,
            'references'=>['first'=>['label'=>'Startbild','types'=>$image,'max'=>1],'last'=>['label'=>'Endbild','types'=>$image,'max'=>1]],
            'fields'=>['aspect_ratio'=>['Format','choice',$ratios,'9:16'],
                'resolution'=>['Auflösung','choice',['480p','720p','1080p'],'480p'],
                'duration'=>['Dauer','seconds',['4','5','6','8','10','12','15'],'5'],
                'generate_audio'=>['Ton erzeugen','boolean',[],false]],
            'pricing'=>['field'=>'resolution','rates'=>['480p'=>19,'720p'=>41,'1080p'=>102],'multiplier'=>'duration']],
        'elevenlabs/text-to-speech-v4'=>['category'=>'audio','name'=>'ElevenLabs V4','task'=>'Text zu Sprache','max'=>5000,'references'=>[],
            'fields'=>['voice'=>['Stimme','choice',$voices,'TX3LPaxmHKxFdv7VOQHJ'],
                'language_code'=>['Sprache','choice',['auto','de','en'],'auto']],
            'pricing'=>null],
        'suno/v6'=>['category'=>'music','name'=>'Suno V6','task'=>'Text zu Musik','max'=>3000,'references'=>[],
            'fields'=>['instrumental'=>['Instrumental','boolean',[],false]],
            'pricing'=>null],
    ];
    foreach ($curated as $id=>&$model) {
        $info = $catalog['models'][$id] ?? [];
        $model['family'] = $info['family'] ?? 'KIE AI';
        $model['url'] = $info['url'] ?? 'https://docs.kie.ai/market/quickstart';
    }
    unset($model);
    $models = $curated + $catalog['models'];
    if (isset($models['elevenlabs/text-to-speech-v4-turbo']['fields']['voice'])) {
        $models['elevenlabs/text-to-speech-v4-turbo']['fields']['voice'][1] = 'choice';
        $models['elevenlabs/text-to-speech-v4-turbo']['fields']['voice'][2] = $voices;
    }
    return $models;
}

function gdai_options(array $model, array $raw): array
{
    $options = [];
    foreach ($model['fields'] as $name=>$field) {
        [$label,$kind,$values,$default] = $field;
        $rules = $field[4] ?? ['required'=>true];
        $value = $raw[$name] ?? $default;
        if ($value === null || $value === '') {
            if ($rules['required']) {
                throw new GdaiError(422, 'Bitte ergänze: '.$label);
            }
            continue;
        }
        $valid = match ($kind) {
            'boolean'=>is_bool($value),
            'number','integer'=>is_int($value) || is_float($value),
            'text'=>is_string($value) && preg_match('/^.{0,'.($rules['max'] ?? 5000).'}$/suD', $value) === 1,
            'voice','choice','seconds'=>is_scalar($value) && (in_array($value, $kind === 'voice' ? array_keys($values) : $values, true)
                || ($kind === 'seconds' && in_array((string)$value, $values, true))),
            default=>false,
        };
        if ($valid && in_array($kind, ['number','integer'], true)) {
            $valid = is_finite((float)$value) && ($kind !== 'integer' || floor((float)$value) === (float)$value)
                && (!isset($rules['min']) || $value >= $rules['min']) && (!isset($rules['max']) || $value <= $rules['max']);
        }
        if (!$valid) {
            throw new GdaiError(422, 'Ungültige Einstellung: '.$label);
        }
        $options[$name] = in_array($kind, ['integer','seconds'], true) ? (int)$value : $value;
    }
    return $options;
}

function gdai_price(array $model, array $options): ?float
{
    $rule = $model['pricing'];
    if (!$rule) {
        return null;
    }
    return round($rule['rates'][$options[$rule['field']]] * ($options[$rule['multiplier'] ?? ''] ?? 1), 2);
}

function gdai_kie_payload(string $model, string $prompt, array $options, array $uploads): array
{
    $definition = gdai_models()[$model] ?? throw new GdaiError(422, 'Unbekanntes Modell.');
    if (isset($definition['providerModel'])) {
        $input = ($definition['fixed'] ?? []) + $options;
        if ($definition['promptField'] && $prompt !== '') {
            $input[$definition['promptField']] = $prompt;
        }
        foreach ($definition['references'] as $name=>$reference) {
            if (!empty($uploads[$name])) {
                $input[$name] = $reference['array'] ? array_values($uploads[$name]) : $uploads[$name][0];
            }
        }
        return ['model'=>$definition['providerModel'],'input'=>(object)$input];
    }
    if ($model === 'nano-banana-2') {
        $input = ['prompt'=>$prompt,'image_input'=>$uploads['reference'] ?? []] + $options;
    } elseif (str_starts_with($model, 'bytedance/')) {
        $input = ['prompt'=>$prompt] + $options;
        foreach (['first','last'] as $slot) {
            if (isset($uploads[$slot][0])) {
                $input[$slot.'_frame_url'] = $uploads[$slot][0];
            }
        }
    } elseif ($model === 'elevenlabs/text-to-speech-v4') {
        $input = ['text'=>$prompt,'voice'=>$options['voice']];
        if ($options['language_code'] !== 'auto') {
            $input['language_code'] = $options['language_code'];
        }
    } elseif ($model === 'suno/v6') {
        $model = 'ai-music-api/generate';
        $input = ['prompt'=>$prompt,'instrumental'=>$options['instrumental'],'custom_mode'=>false,'model'=>'V6'];
    }
    return ['model'=>$model,'input'=>$input];
}
