<?php
declare(strict_types=1);

require_once __DIR__.'/auth.php';

function gdai_chat_private_config(): string
{
    return gdai_secret('GDAI_CHAT_CONFIG', 'GDAI_CHAT_CONFIG_FILE', 'chat-mcp.json');
}

function gdai_chat_client_settings(): PDO
{
    $db = gdai_db();
    $db->exec('CREATE TABLE IF NOT EXISTS chat_client_settings (id INTEGER PRIMARY KEY CHECK(id=1), settings TEXT NOT NULL)');
    return $db;
}

function gdai_chat_valid_redirect(mixed $uri): bool
{
    return is_string($uri) && preg_match(
        '~^https://chatgpt\.com/(?:connector/oauth/[a-zA-Z0-9_-]{1,128}|connector_platform_oauth_redirect)$~D', $uri
    )===1;
}

function gdai_chat_config(): array
{
    $raw = gdai_chat_private_config();
    if ($raw === '') {
        gdai_chat_client_settings();
        $raw = (string)gdai_query('SELECT settings FROM chat_client_settings WHERE id=1')->fetchColumn();
    }
    $config = json_decode($raw, true);
    if (!is_array($config)
        || !preg_match('/^[a-zA-Z0-9_-]{8,80}$/D', (string)($config['client_id'] ?? ''))
        || !preg_match('/^[a-f0-9]{64}$/D', (string)($config['client_secret_hash'] ?? ''))
        || !gdai_chat_valid_redirect($config['redirect_uri'] ?? null)
        || !is_array($config['file_hosts'] ?? null)
        || !is_numeric($config['max_credits'] ?? null)) {
        gdai_json(['error'=>'Die Chat-Anbindung ist noch nicht eingerichtet.'], 503);
    }
    return array_merge($config,gdai_chat_public_urls());
}

function gdai_chat_public_urls(): array
{
    $studio = rtrim(getenv('GDAI_PUBLIC_URL') ?: 'https://geringdigital.de/gdai/', '/');
    if (!preg_match('~^https://[a-z0-9.-]+/gdai$~iD', $studio)) {
        gdai_json(['error'=>'Die öffentliche Studio-Adresse ist ungültig.'], 503);
    }
    return ['studio'=>$studio.'/','issuer'=>$studio,'resource'=>$studio.'/mcp.php'];
}

function gdai_chat_database(): PDO
{
    $db = gdai_db();
    $db->exec('CREATE TABLE IF NOT EXISTS chat_grants (
        digest TEXT PRIMARY KEY, client TEXT NOT NULL, resource TEXT NOT NULL,
        password_version TEXT NOT NULL, challenge TEXT, expires INTEGER NOT NULL
    )');
    return $db;
}

function gdai_chat_bearer_header(): string
{
    return (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
}

function gdai_chat_auth(array $config): bool
{
    if (!preg_match('/^Bearer ([a-f0-9]{64})$/D', gdai_chat_bearer_header(), $match) || gdai_password_hash() === '') {
        return false;
    }
    gdai_chat_database();
    return (bool)gdai_query('SELECT 1 FROM chat_grants WHERE digest=? AND client=? AND resource=?
        AND challenge IS NULL AND expires>? AND password_version=?', [
            hash('sha256',$match[1]),$config['client_id'],$config['resource'],time(),gdai_chat_password_version($config),
        ])->fetchColumn();
}

function gdai_chat_password_version(array $config): string
{
    return hash('sha256', gdai_password_hash().'|'.$config['client_secret_hash']);
}

function gdai_chat_grant(array $config, ?string $challenge, int $ttl): string
{
    gdai_chat_database();
    gdai_query('DELETE FROM chat_grants WHERE expires<=?', [time()]);
    $value = bin2hex(random_bytes(32));
    gdai_query('INSERT INTO chat_grants(digest,client,resource,password_version,challenge,expires) VALUES(?,?,?,?,?,?)', [
        hash('sha256',$value),$config['client_id'],$config['resource'],gdai_chat_password_version($config),$challenge,time()+$ttl,
    ]);
    return $value;
}

function gdai_chat_exchange(array $config, string $code, string $verifier): ?array
{
    if (!preg_match('/^[a-f0-9]{64}$/D',$code) || !preg_match('/^[a-zA-Z0-9._~-]{43,128}$/D',$verifier)) {
        return null;
    }
    $challenge = rtrim(strtr(base64_encode(hash('sha256',$verifier,true)), '+/', '-_'), '=');
    gdai_chat_database();
    return gdai_transaction(function () use ($config,$code,$challenge): ?array {
        $removed = gdai_query('DELETE FROM chat_grants WHERE digest=? AND client=? AND resource=?
            AND password_version=? AND challenge=? AND expires>?', [
                hash('sha256',$code),$config['client_id'],$config['resource'],
                gdai_chat_password_version($config),$challenge,time(),
            ])->rowCount();
        return $removed === 1 ? gdai_chat_token_pair($config) : null;
    });
}

function gdai_chat_token_pair(array $config): array
{
    return [
        'access_token'=>gdai_chat_grant($config,null,43200),
        'refresh_token'=>gdai_chat_grant($config,'refresh',30*86400),
        'token_type'=>'Bearer',
        'expires_in'=>43200,
        'scope'=>'gdai.video',
    ];
}

function gdai_chat_refresh(array $config, string $token): ?array
{
    if (!preg_match('/^[a-f0-9]{64}$/D',$token) || gdai_password_hash() === '') {
        return null;
    }
    gdai_chat_database();
    return gdai_transaction(function () use ($config,$token): ?array {
        $removed = gdai_query("DELETE FROM chat_grants WHERE digest=? AND client=? AND resource=?
            AND password_version=? AND challenge='refresh' AND expires>?", [
                hash('sha256',$token),$config['client_id'],$config['resource'],
                gdai_chat_password_version($config),time(),
            ])->rowCount();
        return $removed === 1 ? gdai_chat_token_pair($config) : null;
    });
}

function gdai_chat_media_signature(int $id, int $expires): string
{
    $config = gdai_chat_config();
    return hash_hmac('sha256', $config['resource'].'|chat-video|'.$id.'|'.$expires, gdai_chat_password_version($config));
}
