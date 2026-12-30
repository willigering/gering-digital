<?php
declare(strict_types=1);

require_once __DIR__.'/actions.php';

const GDAI_CHAT_MODEL = 'vidu-q4/reference-to-video';
const GDAI_CHAT_SEEDANCE = 'bytedance/seedance-2-mini';
const GDAI_CHAT_SCOPE = 'gdai.video';

function gdai_chat_video_settings(array $args): array
{
    $model = $args['model'] ?? GDAI_CHAT_MODEL;
    $seconds = $args['seconds'] ?? null;
    $vidu = $model === GDAI_CHAT_MODEL;
    $resolution = $args['resolution'] ?? ($vidu ? '540p' : '480p');
    $rates = $vidu ? ['540p'=>7.2,'720p'=>15.2] : ['480p'=>3.8];
    if (!in_array($model, [GDAI_CHAT_MODEL, GDAI_CHAT_SEEDANCE], true)
        || !is_int($seconds) || $seconds < ($vidu ? 3 : 4) || $seconds > ($vidu ? 16 : 15)
        || !is_string($resolution) || !isset($rates[$resolution])) {
        throw new GdaiError(422, 'Unzulässiges Modell, Format oder Dauer für Chat-Videos.');
    }
    $options = ['duration'=>$seconds,'resolution'=>$resolution,'aspect_ratio'=>$vidu ? '16:9' : '1:1'];
    $options[$vidu ? 'audio' : 'generate_audio'] = false;
    return [$model, $options, round($seconds * $rates[$resolution], 1)];
}

function gdai_chat_tools(): array
{
    $schema = static fn(array $properties, array $required): array =>
        ['type'=>'object','properties'=>$properties,'required'=>$required,'additionalProperties'=>false];
    $file = $schema([
        'download_url'=>['type'=>'string'],'file_id'=>['type'=>'string'],
        'file_name'=>['type'=>'string'],'mime_type'=>['type'=>'string'],
    ], ['download_url','file_id']);
    $settings = [
        'seconds'=>['type'=>'integer','minimum'=>3,'maximum'=>16],
        'model'=>['type'=>'string','enum'=>[GDAI_CHAT_MODEL,GDAI_CHAT_SEEDANCE]],
        'resolution'=>['type'=>'string','enum'=>['480p','540p','720p']],
    ];
    return [
        [
            'name'=>'quote_video','title'=>'KIE-Kosten für ein Video schätzen',
            'description'=>'Berechnet die geschätzten Kie-Kosten. Standard ist Vidu Q4 mit 540p im Querformat. Startet nichts.',
            'inputSchema'=>$schema($settings, ['seconds']),
            'annotations'=>['readOnlyHint'=>true,'openWorldHint'=>false],
        ],
        [
            'name'=>'start_video','title'=>'Kostenpflichtiges KIE-Video starten',
            'description'=>'Erst nach ausdrücklicher Nutzerfreigabe. Übergibt bis zu zwei Bildreferenzen an Kie. Modell, Auflösung und Dauer wie beim Angebot angeben. Bei Wiederholung dieselbe request_id verwenden.',
            'inputSchema'=>$schema($settings + [
                'prompt'=>['type'=>'string','minLength'=>3,'maxLength'=>20000],
                'approved_credits'=>['type'=>'number','minimum'=>0],
                'request_id'=>['type'=>'string','pattern'=>'^[a-zA-Z0-9-]{20,72}$'],
                'images'=>['type'=>'array','items'=>$file,'minItems'=>1,'maxItems'=>2],
            ], ['prompt','seconds','approved_credits','request_id','images']),
            'annotations'=>['readOnlyHint'=>false,'destructiveHint'=>false,'idempotentHint'=>true,'openWorldHint'=>true],
            '_meta'=>['openai/fileParams'=>['images']],
        ],
        [
            'name'=>'video_status','title'=>'Status eines Chat-Videoauftrags abrufen',
            'description'=>'Liest den Status eines über dieses Tool gestarteten Auftrags.',
            'inputSchema'=>$schema(['id'=>['type'=>'integer','minimum'=>1]], ['id']),
            'annotations'=>['readOnlyHint'=>true,'openWorldHint'=>false],
        ],
    ];
}

function gdai_chat_run(string $tool, array $args, array $config): array
{
    if ($tool === 'video_status') {
        $id = $args['id'] ?? null;
        if (!is_int($id) || !gdai_query("SELECT 1 FROM jobs WHERE owner=1 AND id=? AND request_id LIKE 'gdchat-%'", [$id])->fetchColumn()) {
            throw new GdaiError(404, 'Chat-Auftrag nicht gefunden.');
        }
        gdai_pending(1);
        $job = gdai_job(1, $id);
        $result = ['id'=>$id,'status'=>$job['status'],'message'=>$job['message'],'spent'=>$job['spent'],'studio'=>$config['studio']];
        $files = gdai_query("SELECT id,name,mime FROM files WHERE owner=1 AND job=?
            AND slot LIKE 'result:%' AND deleted=0 AND mime LIKE 'video/%' ORDER BY id", [$id])->fetchAll();
        $expires = time()+600;
        $result['videos'] = array_map(static function (array $file) use ($config, $expires): array {
            $id = (int)$file['id'];
            $file['download_url'] = $config['studio'].'media.php?'.http_build_query([
                'id'=>$id,'download'=>1,'expires'=>$expires,'signature'=>gdai_chat_media_signature($id,$expires),
            ]);
            return $file;
        }, $files);
        return $result;
    }
    if (!in_array($tool, ['quote_video','start_video'], true) || !is_int($args['seconds'] ?? null)) {
        throw new GdaiError(422, 'Tool oder Dauer ist ungültig.');
    }
    [$model, $options, $estimate] = gdai_chat_video_settings($args);
    if ($tool === 'quote_video') {
        return ['estimated_credits'=>$estimate,'currency'=>'KIE Credits','model'=>$model,'seconds'=>$args['seconds'],'resolution'=>$options['resolution']];
    }
    $budget = $args['approved_credits'] ?? null;
    $prompt = $args['prompt'] ?? null;
    $request = $args['request_id'] ?? null;
    $images = $args['images'] ?? null;
    if ((!is_int($budget) && !is_float($budget)) || !is_finite((float)$budget) || $budget < $estimate || $config['max_credits'] < $estimate) {
        throw new GdaiError(422, 'Die Schätzung liegt über dem freigegebenen Limit.');
    }
    if (!is_string($prompt) || !preg_match('/^.{3,20000}$/suD', trim($prompt))
        || !is_string($request) || !preg_match('/^[a-zA-Z0-9-]{20,72}$/D', $request)
        || !is_array($images) || !array_is_list($images) || count($images)<1 || count($images)>2) {
        throw new GdaiError(422, 'Bitte prüfe Prompt, Auftragskennung und Bildreferenzen.');
    }
    $request = 'gdchat-'.$request;
    $existing = gdai_query('SELECT id,status FROM jobs WHERE owner=1 AND request_id=?', [$request])->fetch();
    if ($existing) {
        return $existing;
    }
    $paths = [];
    $references = [];
    try {
        foreach ($images as $image) {
            $url = is_array($image) ? ($image['download_url'] ?? null) : null;
            $host = is_string($url) && strlen($url) <= 8192 ? parse_url($url, PHP_URL_HOST) : null;
            if (!is_string($host) || !in_array(strtolower($host), $config['file_hosts'], true)) {
                throw new GdaiError(422, 'Der Bildlink kommt nicht von einem konfigurierten ChatGPT-Dateihost.');
            }
            $path = tempnam(gdai_directory(), 'chat-');
            if ($path === false) {
                throw new RuntimeException('Cannot create temporary reference');
            }
            $paths[] = $path;
            $mime = gdai_download($url, $path, 10 * 1024 * 1024, $config['file_hosts']);
            $types = gdai_models()[$model]['references']['reference_image_urls']['types'];
            if (!isset($types[$mime]) || !@getimagesize($path)) {
                throw new GdaiError(422, 'Die Referenz muss ein PNG-, JPEG- oder WebP-Bild sein.');
            }
            $references['reference_image_urls'][] = ['path'=>$path,'mime'=>$mime,
                'name'=>'Chat-Bild '.count($paths).'.'.$types[$mime], 'upload'=>false];
        }
        $job = gdai_start(1, [
            'model'=>$model,'prompt'=>$prompt,'request'=>$request,
            'options'=>$options,
        ], $references, $estimate);
        return ['id'=>$job['id'],'status'=>$job['status'],'estimated_credits'=>$estimate,'studio'=>$config['studio']];
    } finally {
        foreach ($paths as $path) {
            unlink($path);
        }
    }
}
