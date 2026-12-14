<?php
declare(strict_types=1);

require_once __DIR__.'/chat-tools.php';

gdai_headers();
$config = json_decode(gdai_secret('GDAI_CHAT_CONFIG', 'GDAI_CHAT_CONFIG_FILE', 'chat-mcp.json'), true);
foreach (['issuer','introspection','client_id','client_secret','subject','resource','studio'] as $setting) {
    if (!is_array($config) || !is_string($config[$setting] ?? null) || $config[$setting] === '') {
        gdai_json(['error'=>'Die Chat-Anbindung ist noch nicht eingerichtet.'], 503);
    }
}
foreach (['issuer','introspection','resource','studio'] as $setting) {
    if (!str_starts_with($config[$setting], 'https://') || !filter_var($config[$setting], FILTER_VALIDATE_URL)) {
        gdai_json(['error'=>'Die Chat-Anbindung ist noch nicht eingerichtet.'], 503);
    }
}
if (!is_array($config['file_hosts'] ?? null) || !is_numeric($config['max_credits'] ?? null)) {
    gdai_json(['error'=>'Die Chat-Anbindung ist noch nicht eingerichtet.'], 503);
}

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'GET' && ($_GET['metadata'] ?? null) === 'resource') {
    gdai_json(['resource'=>$config['resource'],'authorization_servers'=>[$config['issuer']],
        'scopes_supported'=>[GDAI_CHAT_SCOPE],'bearer_methods_supported'=>['header']]);
}
if ($method !== 'POST') {
    header('Allow: POST');
    gdai_json(['error'=>'Method not allowed'], 405);
}
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !in_array($origin,['https://chatgpt.com','https://chat.openai.com'],true)) {
    gdai_json(['error'=>'Origin not allowed'], 403);
}
if (!gdai_chat_auth($config)) {
    header('WWW-Authenticate: Bearer resource_metadata="'.$config['resource'].'?metadata=resource", scope="'.GDAI_CHAT_SCOPE.'"');
    gdai_json(['error'=>'OAuth access token required'], 401);
}
$raw = file_get_contents('php://input', false, null, 0, 131073);
$request = is_string($raw) && strlen($raw)<=131072 ? json_decode($raw,true) : null;
if (!is_array($request) || ($request['jsonrpc'] ?? null) !== '2.0' || !is_string($request['method'] ?? null)) {
    gdai_json(['jsonrpc'=>'2.0','id'=>null,'error'=>['code'=>-32600,'message'=>'Invalid Request']], 400);
}
if (!array_key_exists('id', $request)) {
    http_response_code(202);
    exit;
}
$response = ['jsonrpc'=>'2.0','id'=>$request['id']];
$params = is_array($request['params'] ?? null) ? $request['params'] : [];
switch ($request['method']) {
    case 'initialize':
        $versions = ['2025-03-26','2025-06-18','2025-11-25'];
        $version = $params['protocolVersion'] ?? '';
        $result = ['protocolVersion'=>in_array($version,$versions,true) ? $version : '2025-06-18',
            'capabilities'=>['tools'=>(object)[]],'serverInfo'=>['name'=>'gdai-studio','version'=>'0.1.0'],
            'instructions'=>'Rufe quote_video auf und warte auf ausdrückliche Kostenfreigabe, bevor du start_video benutzt.'];
        break;
    case 'ping':
        $result = (object)[];
        break;
    case 'tools/list':
        $tools = gdai_chat_tools();
        foreach ($tools as &$tool) {
            $scheme = [['type'=>'oauth2','scopes'=>[GDAI_CHAT_SCOPE]]];
            $tool['securitySchemes'] = $scheme;
            $tool['_meta']['securitySchemes'] = $scheme;
        }
        unset($tool);
        $result = ['tools'=>$tools];
        break;
    case 'tools/call':
        try {
            $data = gdai_chat_run(is_string($params['name'] ?? null) ? $params['name'] : '',
                is_array($params['arguments'] ?? null) ? $params['arguments'] : [], $config);
            $result = ['content'=>[['type'=>'text','text'=>json_encode($data,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)]],
                'structuredContent'=>$data];
        } catch (GdaiError $error) {
            $result = ['content'=>[['type'=>'text','text'=>$error->getMessage()]],'isError'=>true];
        } catch (Throwable $error) {
            error_log('GD AI MCP: '.get_class($error));
            $result = ['content'=>[['type'=>'text','text'=>'Der Studio-Auftrag konnte nicht abgeschlossen werden.']],'isError'=>true];
        }
        break;
    default:
        gdai_json($response+['error'=>['code'=>-32601,'message'=>'Method not found']]);
}
gdai_json($response+['result'=>$result]);
