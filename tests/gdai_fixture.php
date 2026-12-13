<?php
declare(strict_types=1);

require_once __DIR__.'/../gdai/actions.php';

function verify(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

$models = gdai_models();
$video = $models['bytedance/seedance-2-fast'];
$options = gdai_options($video, ['duration'=>5]);
$payload = gdai_kie_payload('bytedance/seedance-2-fast', 'A camera moves.', $options,
    ['first'=>['https://example.com/start.png'],'last'=>['https://example.com/end.png']]);
verify($payload['input']['first_frame_url'] === 'https://example.com/start.png'
    && $payload['input']['last_frame_url'] === 'https://example.com/end.png', 'Video frames were not mapped.');
verify(gdai_price($video, $options) === 58.5, 'Duration is absent from the estimate.');
verify(gdai_kie_payload('suno/v6', 'Acoustic folk.', ['instrumental'=>true], [])['model'] === 'ai-music-api/generate',
    'Suno request is sent to the wrong model.');
verify(gdai_results(['resultJson'=>'{"resultUrls":["https://example.com/result.png"]}']) === ['https://example.com/result.png'],
    'An official market result could not be decoded.');
try {
    gdai_public_target('https://127.0.0.1/test');
    throw new RuntimeException('An unsafe download host was accepted.');
} catch (RuntimeException $error) {
    verify($error->getMessage() === 'Invalid media target', 'Unsafe host validation did not run.');
}
gdai_query('INSERT INTO projects(id,owner,name) VALUES(1,1,?)', ['Nachtaufnahmen']);
gdai_query('INSERT INTO projects(id,owner,name) VALUES(2,1,?)', ['Spielgrafiken']);
gdai_query("INSERT INTO jobs(id,owner,request_id,project,category,model,prompt,options,status,created)
    VALUES(1,1,'fixture-1',NULL,'image','nano-banana-2','Eine Halle bei Nacht',?,'done',?)", [
    json_encode(['aspect_ratio'=>'9:16','resolution'=>'1K','output_format'=>'png'], JSON_THROW_ON_ERROR), time(),
]);
foreach (['Nebel.png','Stadt.png','Ruhe.png'] as $index=>$name) {
    $id = $index+1;
    $storage = str_repeat((string)$id,40);
    copy(__DIR__.'/../gdai/icon-192.png', gdai_directory().'/media/'.$storage);
    gdai_query("INSERT INTO files(id,owner,project,job,slot,category,name,mime,storage)
        VALUES(?,1,NULL,1,?,'image',?,'image/png',?)", [$id,'result:'.$index,$name,$storage]);
}
