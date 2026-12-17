<?php
declare(strict_types=1);

require_once __DIR__.'/../gdai/chat-auth.php';
require_once __DIR__.'/../gdai/chat-tools.php';

function check(bool $valid, string $message): void
{
    if (!$valid) {
        throw new RuntimeException($message);
    }
}

check((bool)getenv('GDAI_DATA_DIR'), 'Use isolated Studio storage for this test.');
putenv('GDAI_PASSWORD_HASH='.password_hash('test-password', PASSWORD_DEFAULT));
$config = gdai_chat_public_urls() + [
    'client_id'=>'test-client',
    'client_secret_hash'=>hash('sha256','test-secret'),
    'max_credits'=>30,
];
$quote = gdai_chat_run('quote_video', ['seconds'=>4], $config);
check($quote['estimated_credits'] === 28.8 && $quote['model'] === GDAI_CHAT_MODEL, 'Incorrect Vidu quote');
try {
    gdai_chat_run('start_video', ['seconds'=>4,'approved_credits'=>28.7], $config);
    throw new RuntimeException('An over-budget job was accepted');
} catch (GdaiError $error) {
    check(str_contains($error->getMessage(), 'freigegebenen Limit'), 'Budget check returned the wrong failure');
}
[$model,$options] = gdai_chat_video_settings(['seconds'=>4]);
check(gdai_options(gdai_models()[$model], $options) == $options, 'Vidu options differ from the catalog');

$verifier = str_repeat('a',64);
$challenge = rtrim(strtr(base64_encode(hash('sha256',$verifier,true)), '+/', '-_'), '=');
$code = gdai_chat_grant($config,$challenge,120);
$pair = gdai_chat_exchange($config,$code,$verifier);
check(is_array($pair) && gdai_chat_exchange($config,$code,$verifier) === null, 'Authorization code must be single-use');
$_SERVER['HTTP_AUTHORIZATION'] = 'Bearer '.$pair['refresh_token'];
check(!gdai_chat_auth($config), 'Refresh tokens cannot act as bearer tokens');
$_SERVER['HTTP_AUTHORIZATION'] = 'Bearer '.$pair['access_token'];
check(gdai_chat_auth($config), 'Access token rejected');
$rotated = gdai_chat_refresh($config,$pair['refresh_token']);
check(is_array($rotated) && gdai_chat_refresh($config,$pair['refresh_token']) === null, 'Refresh token must rotate');
putenv('GDAI_PASSWORD_HASH='.password_hash('changed-password', PASSWORD_DEFAULT));
check(gdai_chat_refresh($config,$rotated['refresh_token']) === null, 'Password changes must invalidate refresh tokens');
