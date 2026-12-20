<?php
declare(strict_types=1);

require_once __DIR__.'/../gdai/actions.php';
require_once __DIR__.'/../gdai/usage.php';
require_once __DIR__.'/../gdai/chat-tools.php';
require_once __DIR__.'/../gdai/chat-auth.php';

function verify(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

$quote = gdai_chat_run('quote_video', ['seconds'=>6], []);
verify($quote['estimated_credits'] === 22.8, 'The image-reference quote uses the wrong KIE tariff.');
try {
    gdai_chat_run('start_video', ['seconds'=>6,'approved_credits'=>14.4], ['max_credits'=>30]);
    throw new RuntimeException('The chat bridge accepted an insufficient budget.');
} catch (GdaiError $error) {
    verify($error->status===422, 'Invalid quote approval status.');
}

foreach (['files.oaiusercontent.com','sdmntprnorth.oaiusercontent.com',
    'oaisdmntprnorth.blob.core.windows.net','oaisdsorprnorth.blob.core.windows.net',
    'oaisdmntprnorthaws.s3.us-east-1.amazonaws.com'] as $host) {
    verify(gdai_chat_file_host($host,[]), 'A ChatGPT media host was rejected.');
}
foreach (['files.oaiusercontent.com.example.org','oaisdmntpr.blob.core.windows.net.example.org',
    'unrelated.blob.core.windows.net','unrelated.s3.us-east-1.amazonaws.com','localhost'] as $host) {
    verify(!gdai_chat_file_host($host,[]), 'Unrelated media host was accepted.');
}
verify(gdai_chat_file_host('files.example.org',['files.example.org']), 'Configured exact host was rejected.');

$oauthConfig = [
    'client_id'=>'fixture-chat','client_secret_hash'=>hash('sha256','fixture-client-secret'),
    'resource'=>'https://example.com/gdai/mcp.php',
];
$verifier = str_repeat('r', 64);
$challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
$code = gdai_chat_grant($oauthConfig, $challenge, 120);
verify(gdai_chat_exchange($oauthConfig,$code,str_repeat('x',64)) === null, 'OAuth accepted an incorrect PKCE verifier.');
$access = gdai_chat_exchange($oauthConfig,$code,$verifier);
verify(is_string($access) && gdai_chat_exchange($oauthConfig,$code,$verifier) === null, 'OAuth code was not single use.');
$_SERVER['HTTP_AUTHORIZATION'] = 'Bearer '.$access;
verify(gdai_chat_auth($oauthConfig), 'OAuth access token was not accepted.');
verify(!gdai_chat_auth(array_replace($oauthConfig,['client_secret_hash'=>hash('sha256','rotated')])),
    'OAuth accepted a token after client credential rotation.');
verify(!gdai_chat_auth(array_replace($oauthConfig,['resource'=>'https://example.org/gdai/mcp.php'])),
    'OAuth accepted a token for a different MCP resource.');
unset($_SERVER['HTTP_AUTHORIZATION']);

$models = gdai_models();
foreach (['elevenlabs/text-to-speech-v4','elevenlabs/text-to-speech-v4-turbo'] as $modelId) {
    $voice = 'nPczCjzI2devNBz1zQrb';
    $voiceOptions = gdai_options($models[$modelId], ['voice'=>$voice]);
    verify($voiceOptions['voice'] === $voice, 'An ElevenLabs voice ID was not accepted.');
}
$video = $models['bytedance/seedance-2-fast'];
$options = gdai_options($video, ['duration'=>5]);
$payload = gdai_kie_payload('bytedance/seedance-2-fast', 'A camera moves.', $options,
    ['first'=>['https://example.com/start.png'],'last'=>['https://example.com/end.png']]);
verify($payload['input']['first_frame_url'] === 'https://example.com/start.png'
    && $payload['input']['last_frame_url'] === 'https://example.com/end.png', 'Video frames were not mapped.');
verify(gdai_price($video, $options) === 58.5, 'Duration is absent from the estimate.');
verify(gdai_kie_payload('suno/v6', 'Acoustic folk.', ['instrumental'=>true], [])['model'] === 'ai-music-api/generate',
    'Suno request is sent to the wrong model.');
verify(count(gdai_catalog()['index'])>200 && count($models)>180, 'The public catalogue was not loaded.');
$banana = $models['nano-banana-3'];
$params = gdai_options($banana, ['resolution'=>'4K','background'=>'transparent','output_format'=>'png']);
$bananaPayload = gdai_kie_payload('nano-banana-3', 'A transparent asset.', $params,
    ['image_input'=>['https://example.com/reference.png']]);
verify($bananaPayload['model']==='nano-banana-3' && $bananaPayload['input']->resolution==='4K'
    && $bananaPayload['input']->image_input===['https://example.com/reference.png'], 'Mapped schema options were dropped.');
$upscale = $models['nano-banana-3-upscale'];
$upscalePayload = gdai_kie_payload('nano-banana-3-upscale', '', gdai_options($upscale, []), ['image_url'=>['https://example.com/asset.png']]);
verify(!isset($upscalePayload['input']->prompt) && is_string($upscalePayload['input']->image_url), 'Prompt-free model payload is invalid.');
verify(gdai_kie_payload('suno/v6_mini', 'A synth track.', ['instrumental'=>true], [])['input']->model==='V6_MINI',
    'Suno variant was lost.');
try {
    gdai_options($banana, ['resolution'=>'32K']);
    throw new RuntimeException('An undocumented resolution was accepted.');
} catch (GdaiError $error) {
    verify($error->status===422, 'Invalid catalog option was not rejected.');
}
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
gdai_query('UPDATE jobs SET spent=8,estimate=12 WHERE id=1');
gdai_query("INSERT INTO jobs(id,owner,request_id,category,model,prompt,options,status,estimate,created)
    VALUES(2,1,'fixture-2','video','bytedance/seedance-2-fast','Studio-Test für Verbrauch','{}','done',58.5,?)", [time()-86400]);
$usage = gdai_usage(1, 7, '');
verify(count($usage['days'])===7 && $usage['total']['jobs']===2
    && $usage['total']['spent']===8.0 && $usage['total']['estimate']===58.5
    && gdai_usage(1, 7, 'video')['total']['spent']===0.0, 'Usage sums or category filters are incorrect.');
foreach (['Nebel.png','Stadt.png','Ruhe.png'] as $index=>$name) {
    $id = $index+1;
    $storage = str_repeat((string)$id,40);
    copy(__DIR__.'/../gdai/icon-192.png', gdai_directory().'/media/'.$storage);
    gdai_query("INSERT INTO files(id,owner,project,job,slot,category,name,mime,storage)
        VALUES(?,1,NULL,1,?,'image',?,'image/png',?)", [$id,'result:'.$index,$name,$storage]);
}

// Clearing a running job must hide it both before and after the provider finishes.
gdai_db()->exec('SAVEPOINT history_regression');
gdai_query("UPDATE jobs SET status='running' WHERE id=1");
gdai_clear_history(1, 'image');
$cleared = gdai_snapshot(1);
verify($cleared['hasPending'] && array_column($cleared['jobs'], 'id') === [2],
    'A cleared running job reappeared or could no longer be polled.');
gdai_query("UPDATE jobs SET status='done' WHERE id=1");
verify(array_column(gdai_snapshot(1)['jobs'], 'id') === [2], 'A cleared job returned after completion.');
gdai_query('UPDATE files SET deleted=1 WHERE id=2');
gdai_archive(['id'=>1], ['unused', 'unused', 'unused']);
verify(array_column(gdai_snapshot(1)['files'], 'id') === [3,1],
    'A repeat archive published a deleted result again.');
gdai_db()->exec('ROLLBACK TO history_regression');
gdai_db()->exec('RELEASE history_regression');
