<?php
declare(strict_types=1);

require_once __DIR__.'/store.php';

function gdai_password_hash(): string
{
    $configured = gdai_secret('GDAI_PASSWORD_HASH', 'GDAI_PASSWORD_FILE', 'password.hash');
    if ($configured !== '') {
        return $configured;
    }
    return gdai_read_deployed_password(dirname(__DIR__).'/data/gdai-password.php');
}

function gdai_read_deployed_password(string $path): string
{
    $header = "<?php http_response_code(403); exit; __halt_compiler();\n";
    $content = @file_get_contents($path, false, null, 0, 512);
    if (!is_string($content) || !str_starts_with($content, $header)) {
        return '';
    }
    $hash = trim(substr($content, strlen($header)));
    return password_get_info($hash)['algo'] !== null ? $hash : '';
}

function gdai_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $secure = PHP_SAPI !== 'cli-server' || (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['SERVER_PORT'] ?? '') === '443';
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('GDAI_SESSION');
    session_set_cookie_params(['lifetime'=>0,'path'=>'/gdai/','secure'=>$secure,'httponly'=>true,'samesite'=>'Strict']);
    session_start();
    $_SESSION['token'] ??= bin2hex(random_bytes(32));
}

function gdai_authenticated(): bool
{
    $hash = gdai_password_hash();
    return $hash !== '' && ($_SESSION['studio_until'] ?? 0) > time()
        && hash_equals(hash('sha256', $hash), $_SESSION['studio_login'] ?? '');
}

function gdai_csrf(mixed $token): void
{
    if (!is_string($token) || !hash_equals($_SESSION['token'], $token)) {
        throw new GdaiError(403, 'Die Sitzung ist abgelaufen. Bitte lade die Seite neu.');
    }
}

function gdai_verify_password(string $password): string
{
    $hash = gdai_password_hash();
    if ($hash === '') {
        throw new GdaiError(503, 'Auf dem Server ist noch kein Studiopasswort eingerichtet.');
    }
    $ip = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $hash);
    $now = time();
    gdai_transaction(function () use ($ip, $now): void {
        gdai_query('DELETE FROM login_attempts WHERE expires<=?', [$now]);
        $attempt = (int)gdai_query('SELECT attempts FROM login_attempts WHERE ip=?', [$ip])->fetchColumn();
        if ($attempt >= 8) {
            throw new GdaiError(429, 'Zu viele Anmeldeversuche. Bitte warte bis zu 15 Minuten.');
        }
        gdai_query('INSERT INTO login_attempts VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET attempts=attempts+1', [$ip,$now+900]);
    });
    if (strlen($password)>1024 || !password_verify($password, $hash)) {
        throw new GdaiError(401, 'Das Passwort stimmt nicht.');
    }
    gdai_query('DELETE FROM login_attempts WHERE ip=?', [$ip]);
    return $hash;
}

function gdai_login(string $password): void
{
    $hash = gdai_verify_password($password);
    session_regenerate_id(true);
    $_SESSION['token'] = bin2hex(random_bytes(32));
    $_SESSION['studio_login'] = hash('sha256', $hash);
    $_SESSION['studio_until'] = time() + 43200;
}
