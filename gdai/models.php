<?php
declare(strict_types=1);

function gdai_models(): array
{
    $ratios = ['9:16','16:9','1:1','4:3','3:4'];
    $image = ['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'];
    return [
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
            'fields'=>['voice'=>['Stimme','voice',['TX3LPaxmHKxFdv7VOQHJ'=>'Liam','cgSgspJ2msm6clMCkdW9'=>'Jessica'],'TX3LPaxmHKxFdv7VOQHJ'],
                'language_code'=>['Sprache','choice',['auto','de','en'],'auto']],
            'pricing'=>null],
        'suno/v6'=>['category'=>'music','name'=>'Suno V6','task'=>'Text zu Musik','max'=>3000,'references'=>[],
            'fields'=>['instrumental'=>['Instrumental','boolean',[],false]],
            'pricing'=>null],
    ];
}

function gdai_options(array $model, array $raw): array
{
    $options = [];
    foreach ($model['fields'] as $name=>[$label,$kind,$values,$default]) {
        $value = $raw[$name] ?? $default;
        if ($kind === 'boolean') {
            if (!is_bool($value)) {
                throw new GdaiError(422, 'Ungültige Einstellung: '.$label);
            }
        } elseif (!is_scalar($value) || !in_array((string)$value, $kind === 'voice' ? array_keys($values) : $values, true)) {
            throw new GdaiError(422, 'Ungültige Einstellung: '.$label);
        }
        $options[$name] = $kind === 'seconds' ? (int)$value : $value;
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
    } else {
        $model = 'ai-music-api/generate';
        $input = ['prompt'=>$prompt,'instrumental'=>$options['instrumental'],'custom_mode'=>false,'model'=>'V6'];
    }
    return ['model'=>$model,'input'=>$input];
}
