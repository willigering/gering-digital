<?php
declare(strict_types=1);

require_once __DIR__.'/actions.php';

const GDAI_CHAT_MODEL = 'bytedance/seedance-2-mini';
const GDAI_CHAT_SCOPE = 'gdai.video';

function gdai_chat_estimate(int $seconds): float
{
    if ($seconds < 4 || $seconds > 15) {
        throw new GdaiError(422, 'Die Dauer muss zwischen 4 und 15 Sekunden liegen.');
    }
    // KIE Seedance 2.0 Mini, 480p, without reference video.
    return round($seconds * 3.8, 1);
}

function gdai_chat_auth(array $config): bool
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!is_string($header) || !preg_match('/^Bearer ([A-Za-z0-9._~+\/=-]{16,8192})$/D', $header, $matches)) {
        return false;
    }
    $request = curl_init($config['introspection']);
    curl_setopt_array($request, [
        CURLOPT_POST=>true, CURLOPT_POSTFIELDS=>http_build_query(['token'=>$matches[1]]),
        CURLOPT_HTTPHEADER=>['Accept: application/json','Content-Type: application/x-www-form-urlencoded'],
        CURLOPT_HTTPAUTH=>CURLAUTH_BASIC, CURLOPT_USERPWD=>$config['client_id'].':'.$config['client_secret'],
        CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS, CURLOPT_FOLLOWLOCATION=>false,
        CURLOPT_RETURNTRANSFER=>true, CURLOPT_TIMEOUT=>8, CURLOPT_CONNECTTIMEOUT=>4,
    ]);
    try {
        $raw = curl_exec($request);
        $status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);
    } finally {
        curl_close($request);
    }
    if ($status !== 200 || !is_string($raw)) {
        return false;
    }
    $token = json_decode($raw, true);
    return ($token['active'] ?? null) === true
        && ($token['iss'] ?? null) === $config['issuer']
        && ($token['sub'] ?? null) === $config['subject']
        && ($token['client_id'] ?? null) === $config['client_id']
        && is_int($token['exp'] ?? null) && $token['exp'] > time()
        && in_array($config['resource'], (array)($token['aud'] ?? []), true)
        && in_array(GDAI_CHAT_SCOPE, explode(' ', (string)($token['scope'] ?? '')), true);
}

function gdai_chat_tools(): array
{
    $schema = static fn(array $properties, array $required): array =>
        ['type'=>'object','properties'=>$properties,'required'=>$required,'additionalProperties'=>false];
    $file = $schema([
        'download_url'=>['type'=>'string'],'file_id'=>['type'=>'string'],
        'file_name'=>['type'=>'string'],'mime_type'=>['type'=>'string'],
    ], ['download_url','file_id']);
    return [
        [
            'name'=>'quote_video','title'=>'KIE-Kosten für ein Video schätzen',
            'description'=>'Berechnet die geschätzten Kosten für Seedance 2.0 Mini in 480p mit Bildreferenzen. Startet nichts.',
            'inputSchema'=>$schema(['seconds'=>['type'=>'integer','minimum'=>4,'maximum'=>15]], ['seconds']),
            'annotations'=>['readOnlyHint'=>true,'openWorldHint'=>false],
        ],
        [
            'name'=>'start_video','title'=>'Kostenpflichtiges KIE-Video starten',
            'description'=>'Erst nach ausdrücklicher Nutzerfreigabe. Erstellt einen stummen quadratischen Seedance-2.0-Mini-Clip in 480p. Übergibt bis zu zwei ausgewählte Referenzbilder an KIE. Bei Wiederholung dieselbe request_id verwenden.',
            'inputSchema'=>$schema([
                'prompt'=>['type'=>'string','minLength'=>3,'maxLength'=>20000],
                'seconds'=>['type'=>'integer','minimum'=>4,'maximum'=>15],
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
        return ['id'=>$id,'status'=>$job['status'],'message'=>$job['message'],'spent'=>$job['spent'],'studio'=>$config['studio']];
    }
    if (!in_array($tool, ['quote_video','start_video'], true) || !is_int($args['seconds'] ?? null)) {
        throw new GdaiError(422, 'Tool oder Dauer ist ungültig.');
    }
    $estimate = gdai_chat_estimate($args['seconds']);
    if ($tool === 'quote_video') {
        return ['estimated_credits'=>$estimate,'currency'=>'KIE Credits','model'=>GDAI_CHAT_MODEL,'seconds'=>$args['seconds']];
    }
    $budget = $args['approved_credits'] ?? null;
    $prompt = $args['prompt'] ?? null;
    $request = $args['request_id'] ?? null;
    $images = $args['images'] ?? null;
    if ((!is_int($budget) && !is_float($budget)) || $budget < $estimate || $config['max_credits'] < $estimate) {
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
            $types = gdai_models()[GDAI_CHAT_MODEL]['references']['reference_image_urls']['types'];
            if (!isset($types[$mime]) || !@getimagesize($path)) {
                throw new GdaiError(422, 'Die Referenz muss ein PNG-, JPEG- oder WebP-Bild sein.');
            }
            $references['reference_image_urls'][] = ['path'=>$path,'mime'=>$mime,
                'name'=>'Chat-Bild '.count($paths).'.'.$types[$mime], 'upload'=>false];
        }
        $job = gdai_start(1, [
            'model'=>GDAI_CHAT_MODEL,'prompt'=>$prompt,'request'=>$request,
            'options'=>['duration'=>$args['seconds'],'resolution'=>'480p','aspect_ratio'=>'1:1','generate_audio'=>false],
        ], $references, $estimate);
        return ['id'=>$job['id'],'status'=>$job['status'],'estimated_credits'=>$estimate,'studio'=>$config['studio']];
    } finally {
        foreach ($paths as $path) {
            unlink($path);
        }
    }
}
