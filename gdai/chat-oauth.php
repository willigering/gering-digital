<?php
declare(strict_types=1);

require_once __DIR__.'/chat-auth.php';

gdai_headers();
$urls = gdai_chat_public_urls();
$endpoint = $_GET['endpoint'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];
$base = $urls['issuer'].'/chat-oauth.php?endpoint=';
$scope = 'gdai.video';
if ($endpoint === 'metadata' && $method === 'GET') {
    gdai_json([
        'issuer'=>$urls['issuer'],'authorization_endpoint'=>$base.'authorize','token_endpoint'=>$base.'token',
        'scopes_supported'=>[$scope],'response_types_supported'=>['code'],'grant_types_supported'=>['authorization_code','refresh_token'],
        'code_challenge_methods_supported'=>['S256'],
        'token_endpoint_auth_methods_supported'=>['client_secret_basic','client_secret_post'],
    ]);
}

$config = gdai_chat_config();
if ($endpoint === 'token' && $method === 'POST') {
    $id = (string)($_POST['client_id'] ?? '');
    $secret = (string)($_POST['client_secret'] ?? '');
    if (str_starts_with(gdai_chat_bearer_header(), 'Basic ')) {
        $raw = base64_decode(substr(gdai_chat_bearer_header(),6),true);
        [$id,$secret] = is_string($raw) && str_contains($raw, ':')
            ? array_map('urldecode', explode(':',$raw,2)) : ['',''];
    }
    if ($id !== $config['client_id'] || !hash_equals($config['client_secret_hash'],hash('sha256',$secret))) {
        header('WWW-Authenticate: Basic realm="GD AI Studio"');
        gdai_json(['error'=>'invalid_client'],401);
    }
    header('Cache-Control: no-store');
    if (($_POST['resource'] ?? $config['resource']) !== $config['resource']) {
        gdai_json(['error'=>'invalid_target'],400);
    }
    $grant = $_POST['grant_type'] ?? '';
    if ($grant === 'refresh_token') {
        if (($_POST['scope'] ?? $scope) !== $scope) {
            gdai_json(['error'=>'invalid_scope'],400);
        }
        $tokens = gdai_chat_refresh($config,(string)($_POST['refresh_token'] ?? ''));
    } elseif ($grant === 'authorization_code' && ($_POST['redirect_uri'] ?? '') === $config['redirect_uri']) {
        $tokens = gdai_chat_exchange($config,(string)($_POST['code'] ?? ''),(string)($_POST['code_verifier'] ?? ''));
    } else {
        $tokens = null;
    }
    if ($tokens === null) {
        gdai_json(['error'=>'invalid_grant'],400);
    }
    gdai_json($tokens);
}

if ($endpoint !== 'authorize' || !in_array($method,['GET','POST'],true)) {
    gdai_json(['error'=>'unsupported_endpoint'],404);
}
gdai_session();
$error = '';
if ($method === 'GET') {
    $request = array_intersect_key($_GET,array_flip(['client_id','redirect_uri','response_type','state',
        'code_challenge','code_challenge_method','scope','resource']));
    if (($request['client_id'] ?? null) !== $config['client_id']
        || ($request['redirect_uri'] ?? null) !== $config['redirect_uri']
        || ($request['response_type'] ?? null) !== 'code'
        || ($request['code_challenge_method'] ?? null) !== 'S256'
        || !is_string($request['code_challenge'] ?? null)
        || !preg_match('/^[a-zA-Z0-9_-]{43}$/D',$request['code_challenge'])
        || !is_string($request['state'] ?? null) || strlen($request['state'])>2048 || $request['state']===''
        || ($request['resource'] ?? $config['resource']) !== $config['resource']
        || ($request['scope'] ?? $scope) !== $scope) {
        gdai_json(['error'=>'invalid_request'],400);
    }
    $_SESSION['gdai_chat_oauth'] = ['request'=>$request,'expires'=>time()+600];
}
$pending = $_SESSION['gdai_chat_oauth'] ?? [];
if (($pending['expires'] ?? 0)<time()) {
    gdai_json(['error'=>'Die Freigabe ist abgelaufen. Starte die Verbindung erneut aus ChatGPT.'],400);
}
if ($method === 'POST') {
    try {
        gdai_csrf($_POST['csrf'] ?? null);
        $request = $pending['request'];
        if ($request['client_id']!==$config['client_id'] || $request['redirect_uri']!==$config['redirect_uri']) {
            throw new GdaiError(409,'Die Verbindung wurde geändert. Starte die Freigabe erneut.');
        }
        if (!gdai_authenticated()) {
            gdai_login(is_string($_POST['password'] ?? null) ? $_POST['password'] : '');
        }
        unset($_SESSION['gdai_chat_oauth']);
        $code = gdai_chat_grant($config,$request['code_challenge'],120);
        header('Location: '.$config['redirect_uri'].'?'.http_build_query(['code'=>$code,'state'=>$request['state']]),true,303);
        exit;
    } catch (GdaiError $exception) {
        http_response_code($exception->status);
        $error = $exception->getMessage();
    }
}
$signedIn = gdai_authenticated();
$csrf = htmlspecialchars($_SESSION['token'],ENT_QUOTES,'UTF-8');
session_write_close();
?>
<!doctype html>
<html lang="de">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ChatGPT mit GD AI Studio verbinden</title>
<link rel="stylesheet" href="studio.css">
<main class="login">
  <form method="post" action="chat-oauth.php?endpoint=authorize">
    <h1>ChatGPT mit GD AI Studio verbinden</h1>
    <p>Erlaubt Kostenschätzungen, freigegebene Videoaufträge und deren Ergebnisse. ChatGPT kann die Verbindung automatisch erneuern.</p>
    <?php if ($error !== ''): ?><p role="alert"><?= htmlspecialchars($error,ENT_QUOTES,'UTF-8') ?></p><?php endif ?>
    <input type="hidden" name="csrf" value="<?= $csrf ?>">
    <?php if (!$signedIn): ?>
      <label>Studio-Passwort <input type="password" name="password" autocomplete="current-password" required></label>
    <?php endif ?>
    <button class="primary" type="submit">Verbindung erlauben</button>
  </form>
</main>
</html>
