<?php
declare(strict_types=1);

// Last Flight – Profil speichern (v0.38). Zwei Wege:
//   (A) Konto mit Nickname + Passwort  → Sitzungs-Token (Header X-LF-Token, im Browser in localStorage, kein Cookie)
//   (B) Speichercode ohne Konto (12 Zeichen Crockford-Base32, 4-4-4), optional an ein Konto gekoppelt
// Gespeichert wird nur das Profil: Name, Bestwerte, Flugbuch, Einstellungen. Kein Lauf-Fortsetzen.
// Passwörter nur als password_hash (Argon2id, sonst bcrypt); Tokens und Codes nur als SHA-256-Hash.
//
// POST profile.php  {"act": ..., ...}   Antwort JSON; Fehler: {"err": "..."} mit HTTP-Status
//   register {nick, pw, profile?}   → {token, nick, profile}
//   login    {nick, pw, profile?}   → {token, nick, profile}        (profile wird zusammengeführt)
//   logout                          → {ok}
//   get                             → {nick, profile, saved}
//   save     {profile}              → {profile, saved}              (Server führt zusammen)
//   code_new {profile?}             → {code, profile}               (mit Token: an das Konto gekoppelt)
//   code_load {code, profile?}      → {profile, nick|null, saved}
//   code_save {code, profile}       → {profile, saved}              (nur anonyme Codes)

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const LFP_MAX_BODY = 70000;         // Anfrage gesamt
const LFP_MAX_PROFILE = 65536;      // Profil-JSON (64 KB)
const LFP_RL_WINDOW = 600;          // Rate-Limit-Fenster (s)
const LFP_RL_MAX = 12;              // Anmelde-/Registrier-/Code-Versuche je IP und Fenster
const LFP_SESSION_DAYS = 180;
const LFP_LOG_NAMES = 300;          // Flugbuch: höchstens so viele Weltnamen
const LFP_CODE_ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function lfp_out(array $d, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function lfp_db(): PDO
{
    static $db = null;
    if ($db) {
        return $db;
    }
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    if (!is_file($dir . '/.htaccess')) {
        @file_put_contents($dir . '/.htaccess', "Require all denied\n");
    }
    // Tests/lokale Vorschau dürfen eine andere Datei nutzen; unter Apache/FPM wird das ignoriert.
    $override = in_array(PHP_SAPI, ['cli', 'cli-server'], true) ? (string) getenv('LF_PROFILE_DB') : '';
    $db = new PDO('sqlite:' . ($override !== '' ? $override : $dir . '/profiles.sqlite'));
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec('PRAGMA foreign_keys=ON');
    $db->exec('PRAGMA busy_timeout=3000');
    $db->exec('CREATE TABLE IF NOT EXISTS lf_users(id INTEGER PRIMARY KEY, nick TEXT NOT NULL, nick_lc TEXT NOT NULL UNIQUE, pw_hash TEXT NOT NULL, profile TEXT NOT NULL DEFAULT \'{}\', created INTEGER NOT NULL, saved INTEGER NOT NULL DEFAULT 0)');
    $db->exec('CREATE TABLE IF NOT EXISTS lf_sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES lf_users(id) ON DELETE CASCADE, created INTEGER NOT NULL, last INTEGER NOT NULL)');
    $db->exec('CREATE TABLE IF NOT EXISTS lf_codes(code_hash TEXT PRIMARY KEY, user_id INTEGER REFERENCES lf_users(id) ON DELETE CASCADE, profile TEXT NOT NULL DEFAULT \'{}\', created INTEGER NOT NULL, saved INTEGER NOT NULL DEFAULT 0)');
    $db->exec('CREATE TABLE IF NOT EXISTS lf_rl(ip TEXT NOT NULL, t INTEGER NOT NULL)');
    $db->exec('CREATE INDEX IF NOT EXISTS lf_rl_ip ON lf_rl(ip, t)');
    return $db;
}

function lfp_ip(): string
{
    return hash('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? '') . '|lf-profile');
}

// Zählt einen Versuch; zu viele Versuche im Fenster → 429.
function lfp_rate_limit(): void
{
    $db = lfp_db();
    $now = time();
    $max = LFP_RL_MAX;
    if (in_array(PHP_SAPI, ['cli', 'cli-server'], true) && getenv('LF_RL_MAX') !== false && getenv('LF_RL_MAX') !== '') {
        $max = max(1, (int) getenv('LF_RL_MAX'));
    }
    $db->prepare('DELETE FROM lf_rl WHERE t < ?')->execute([$now - LFP_RL_WINDOW]);
    $st = $db->prepare('SELECT COUNT(*) FROM lf_rl WHERE ip = ? AND t >= ?');
    $st->execute([lfp_ip(), $now - LFP_RL_WINDOW]);
    if ((int) $st->fetchColumn() >= $max) {
        lfp_out(['err' => 'Zu viele Versuche – bitte in ein paar Minuten erneut probieren.'], 429);
    }
    $db->prepare('INSERT INTO lf_rl(ip, t) VALUES(?, ?)')->execute([lfp_ip(), $now]);
}

function lfp_int($v, int $max): int
{
    $n = is_numeric($v) ? (int) $v : 0;
    return max(0, min($max, $n));
}

function lfp_str($v, int $len): string
{
    $s = is_string($v) ? $v : '';
    $s = (string) preg_replace('/[\x00-\x1f\x7f<>]/u', '', $s);
    return trim(preg_match('/^.{0,' . $len . '}/us', $s, $m) === 1 ? $m[0] : '');
}

// Profil auf bekannte Felder und Wertebereiche reduzieren.
function lfp_clean($p): array
{
    $p = is_array($p) ? $p : [];
    $b = is_array($p['best'] ?? null) ? $p['best'] : [];
    $l = is_array($p['log'] ?? null) ? $p['log'] : [];
    $s = is_array($p['settings'] ?? null) ? $p['settings'] : [];
    $names = [];
    foreach ((is_array($l['names'] ?? null) ? $l['names'] : []) as $n) {
        $n = lfp_str($n, 24);
        if ($n !== '' && !in_array($n, $names, true)) {
            $names[] = $n;
        }
    }
    $log = ['names' => array_slice($names, -LFP_LOG_NAMES)];
    foreach (['worlds', 'wrecks', 'parts', 'cleared', 'bohr', 'longHop', 'longest', 'runs'] as $k) {
        $log[$k] = lfp_int($l[$k] ?? 0, 100000000);
    }
    $out = [
        'v' => 1,
        'name' => lfp_str($p['name'] ?? '', 14),
        'best' => [
            'planets' => lfp_int($b['planets'] ?? 0, 100000),
            'dist' => lfp_int($b['dist'] ?? 0, 1000000000),
            'score' => lfp_int($b['score'] ?? 0, 100000000),
            'runs' => lfp_int($b['runs'] ?? 0, 10000000),
        ],
        'log' => $log,
        'settings' => [],
        't' => lfp_int($p['t'] ?? 0, 9999999999999),
    ];
    if (isset($s['vol']) && is_numeric($s['vol'])) {
        $out['settings']['vol'] = max(0, min(1, round((float) $s['vol'], 2)));
    }
    if (isset($s['sfxv']) && is_numeric($s['sfxv'])) {
        $out['settings']['sfxv'] = max(0, min(1, round((float) $s['sfxv'], 2)));
    }
    if (isset($s['mute'])) {
        $out['settings']['mute'] = (bool) $s['mute'];
    }
    return $out;
}

// Zusammenführen: Bestwerte und Zähler per Maximum, Weltnamen vereinigt (Reihenfolge: alt, dann neu) und gekürzt.
// Name und Einstellungen: der zuletzt geänderte Stand (t) gewinnt.
function lfp_merge(array $a, array $b): array
{
    $a = lfp_clean($a);
    $b = lfp_clean($b);
    $newer = $b['t'] >= $a['t'] ? $b : $a;
    $older = $newer === $b ? $a : $b;
    $m = $newer;
    foreach ($m['best'] as $k => $v) {
        $m['best'][$k] = max($a['best'][$k], $b['best'][$k]);
    }
    foreach ($m['log'] as $k => $v) {
        if ($k !== 'names') {
            $m['log'][$k] = max($a['log'][$k], $b['log'][$k]);
        }
    }
    $names = $older['log']['names'];
    foreach ($newer['log']['names'] as $n) {
        if (!in_array($n, $names, true)) {
            $names[] = $n;
        }
    }
    $m['log']['names'] = array_slice($names, -LFP_LOG_NAMES);
    if ($m['name'] === '') {
        $m['name'] = $older['name'];
    }
    $m['settings'] = array_merge($older['settings'], $newer['settings']);
    $m['t'] = max($a['t'], $b['t']);
    return $m;
}

function lfp_json(array $p): string
{
    $j = json_encode(lfp_clean($p), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (!is_string($j) || strlen($j) > LFP_MAX_PROFILE) {
        lfp_out(['err' => 'Profil zu groß (max. 64 KB).'], 413);
    }
    return $j;
}

function lfp_load(?string $j): array
{
    $d = json_decode((string) $j, true);
    return lfp_clean(is_array($d) ? $d : []);
}

function lfp_profile_in(array $in): ?array
{
    if (!array_key_exists('profile', $in) || $in['profile'] === null) {
        return null;
    }
    if (!is_array($in['profile'])) {
        lfp_out(['err' => 'Ungültiges Profil.'], 400);
    }
    if (strlen((string) json_encode($in['profile'])) > LFP_MAX_PROFILE) {
        lfp_out(['err' => 'Profil zu groß (max. 64 KB).'], 413);
    }
    return lfp_clean($in['profile']);
}

function lfp_nick_ok(string $nick): bool
{
    return preg_match('/^[\p{L}\p{N}_\-]{3,14}$/u', $nick) === 1;
}

function lfp_new_token(int $uid): string
{
    $tok = bin2hex(random_bytes(32));
    $now = time();
    lfp_db()->prepare('INSERT INTO lf_sessions(token_hash, user_id, created, last) VALUES(?, ?, ?, ?)')->execute([hash('sha256', $tok), $uid, $now, $now]);
    return $tok;
}

function lfp_user(bool $required = true): ?array
{
    $tok = (string) ($_SERVER['HTTP_X_LF_TOKEN'] ?? '');
    if (preg_match('/^[0-9a-f]{64}$/', $tok) !== 1) {
        if ($required) {
            lfp_out(['err' => 'Nicht angemeldet.', 'auth' => false], 401);
        }
        return null;
    }
    $db = lfp_db();
    $now = time();
    $db->prepare('DELETE FROM lf_sessions WHERE last < ?')->execute([$now - LFP_SESSION_DAYS * 86400]);
    $st = $db->prepare('SELECT u.* FROM lf_sessions s JOIN lf_users u ON u.id = s.user_id WHERE s.token_hash = ?');
    $st->execute([hash('sha256', $tok)]);
    $u = $st->fetch(PDO::FETCH_ASSOC);
    if (!$u) {
        if ($required) {
            lfp_out(['err' => 'Sitzung abgelaufen – bitte neu anmelden.', 'auth' => false], 401);
        }
        return null;
    }
    $db->prepare('UPDATE lf_sessions SET last = ? WHERE token_hash = ?')->execute([$now, hash('sha256', $tok)]);
    return $u;
}

function lfp_store_user(int $uid, array $p): int
{
    $now = time();
    lfp_db()->prepare('UPDATE lf_users SET profile = ?, saved = ? WHERE id = ?')->execute([lfp_json($p), $now, $uid]);
    return $now;
}

function lfp_code_norm($c): string
{
    $c = strtoupper(is_string($c) ? $c : '');
    $c = strtr($c, ['O' => '0', 'I' => '1', 'L' => '1']);
    $c = (string) preg_replace('/[\s\-]/', '', $c);
    return preg_match('/^[0-9A-HJKMNP-TV-Z]{12}$/', $c) === 1 ? $c : '';
}

function lfp_code_new(): string
{
    $c = '';
    for ($i = 0; $i < 12; $i++) {
        $c .= LFP_CODE_ALPHA[random_int(0, 31)];
    }
    return $c;
}

// ---------------------------------------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    lfp_out(['err' => 'Nur POST.'], 405);
}
$raw = file_get_contents('php://input', false, null, 0, LFP_MAX_BODY + 1);
if (!is_string($raw) || strlen($raw) > LFP_MAX_BODY) {
    lfp_out(['err' => 'Anfrage zu groß.'], 413);
}
$in = json_decode($raw !== '' ? $raw : '{}', true);
if (!is_array($in)) {
    lfp_out(['err' => 'Ungültige Anfrage.'], 400);
}
$act = is_string($in['act'] ?? null) ? $in['act'] : '';

try {
    $db = lfp_db();
    switch ($act) {
        case 'register': {
            lfp_rate_limit();
            $nick = is_string($in['nick'] ?? null) ? trim($in['nick']) : '';
            $pw = is_string($in['pw'] ?? null) ? $in['pw'] : '';
            if (!lfp_nick_ok($nick)) {
                lfp_out(['err' => 'Nickname: 3–14 Zeichen, nur Buchstaben, Ziffern, _ und -.'], 400);
            }
            if (strlen($pw) < 8 || strlen($pw) > 200) {
                lfp_out(['err' => 'Passwort: mindestens 8 Zeichen.'], 400);
            }
            $lc = mb_strtolower($nick);
            $st = $db->prepare('SELECT 1 FROM lf_users WHERE nick_lc = ?');
            $st->execute([$lc]);
            if ($st->fetchColumn()) {
                lfp_out(['err' => 'Dieser Nickname ist schon vergeben.'], 409);
            }
            $hash = password_hash($pw, defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT);
            $p = lfp_profile_in($in) ?? lfp_clean([]);
            if ($p['name'] === '') {
                $p['name'] = $nick;
            }
            $now = time();
            $db->prepare('INSERT INTO lf_users(nick, nick_lc, pw_hash, profile, created, saved) VALUES(?, ?, ?, ?, ?, ?)')->execute([$nick, $lc, $hash, lfp_json($p), $now, $now]);
            $uid = (int) $db->lastInsertId();
            lfp_out(['token' => lfp_new_token($uid), 'nick' => $nick, 'profile' => $p, 'saved' => $now]);
        }
        case 'login': {
            lfp_rate_limit();
            $nick = lfp_str($in['nick'] ?? '', 40);
            $pw = is_string($in['pw'] ?? null) ? $in['pw'] : '';
            $st = $db->prepare('SELECT * FROM lf_users WHERE nick_lc = ?');
            $st->execute([mb_strtolower($nick)]);
            $u = $st->fetch(PDO::FETCH_ASSOC);
            if (!$u || !password_verify($pw, (string) $u['pw_hash'])) {
                lfp_out(['err' => 'Nickname oder Passwort falsch.'], 401);
            }
            if (password_needs_rehash((string) $u['pw_hash'], defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT)) {
                $db->prepare('UPDATE lf_users SET pw_hash = ? WHERE id = ?')->execute([password_hash($pw, defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT), $u['id']]);
            }
            $p = lfp_load($u['profile']);
            $loc = lfp_profile_in($in);
            $saved = (int) $u['saved'];
            if ($loc) {
                $p = lfp_merge($p, $loc);
                $saved = lfp_store_user((int) $u['id'], $p);
            }
            lfp_out(['token' => lfp_new_token((int) $u['id']), 'nick' => $u['nick'], 'profile' => $p, 'saved' => $saved]);
        }
        case 'logout': {
            $tok = (string) ($_SERVER['HTTP_X_LF_TOKEN'] ?? '');
            $db->prepare('DELETE FROM lf_sessions WHERE token_hash = ?')->execute([hash('sha256', $tok)]);
            lfp_out(['ok' => true]);
        }
        case 'get': {
            $u = lfp_user();
            lfp_out(['nick' => $u['nick'], 'profile' => lfp_load($u['profile']), 'saved' => (int) $u['saved']]);
        }
        case 'save': {
            $u = lfp_user();
            $loc = lfp_profile_in($in);
            if (!$loc) {
                lfp_out(['err' => 'Profil fehlt.'], 400);
            }
            $p = lfp_merge(lfp_load($u['profile']), $loc);
            $saved = lfp_store_user((int) $u['id'], $p);
            lfp_out(['profile' => $p, 'saved' => $saved]);
        }
        case 'code_new': {
            lfp_rate_limit();
            $u = lfp_user(false);
            $loc = lfp_profile_in($in) ?? lfp_clean([]);
            $now = time();
            if ($u) { // gekoppelt: der Code lädt immer das Konto-Profil
                $p = lfp_merge(lfp_load($u['profile']), $loc);
                lfp_store_user((int) $u['id'], $p);
            } else {
                $p = $loc;
            }
            for ($i = 0; $i < 5; $i++) {
                $code = lfp_code_new();
                try {
                    $db->prepare('INSERT INTO lf_codes(code_hash, user_id, profile, created, saved) VALUES(?, ?, ?, ?, ?)')->execute([hash('sha256', $code), $u ? (int) $u['id'] : null, $u ? '{}' : lfp_json($p), $now, $now]);
                    lfp_out(['code' => substr($code, 0, 4) . '-' . substr($code, 4, 4) . '-' . substr($code, 8, 4), 'linked' => (bool) $u, 'profile' => $p, 'saved' => $now]);
                } catch (PDOException $e) {
                    // Kollision (praktisch ausgeschlossen) → neuer Versuch
                }
            }
            lfp_out(['err' => 'Code konnte nicht erzeugt werden.'], 500);
        }
        case 'code_load':
        case 'code_save': {
            if ($act === 'code_load') {
                lfp_rate_limit(); // Laden zählt immer; automatisches Speichern nur bei unbekanntem Code
            }
            $code = lfp_code_norm($in['code'] ?? '');
            if ($code === '') {
                lfp_out(['err' => 'Speichercode ungültig (12 Zeichen, z. B. ABCD-EFGH-JKMN).'], 400);
            }
            $st = $db->prepare('SELECT c.*, u.nick, u.profile AS uprofile, u.saved AS usaved FROM lf_codes c LEFT JOIN lf_users u ON u.id = c.user_id WHERE c.code_hash = ?');
            $st->execute([hash('sha256', $code)]);
            $c = $st->fetch(PDO::FETCH_ASSOC);
            if (!$c) {
                if ($act === 'code_save') {
                    lfp_rate_limit();
                }
                lfp_out(['err' => 'Speichercode nicht gefunden.'], 404);
            }
            $loc = lfp_profile_in($in);
            if ($act === 'code_save' && !$loc) {
                lfp_out(['err' => 'Profil fehlt.'], 400);
            }
            if ($c['user_id'] !== null) { // an ein Konto gekoppelt
                $p = lfp_load($c['uprofile']);
                $saved = (int) $c['usaved'];
                if ($loc) {
                    $p = lfp_merge($p, $loc);
                    $saved = lfp_store_user((int) $c['user_id'], $p);
                }
                lfp_out(['profile' => $p, 'nick' => $c['nick'], 'linked' => true, 'saved' => $saved]);
            }
            $p = lfp_load($c['profile']);
            $saved = (int) $c['saved'];
            if ($loc) {
                $p = lfp_merge($p, $loc);
                $saved = time();
                $db->prepare('UPDATE lf_codes SET profile = ?, saved = ? WHERE code_hash = ?')->execute([lfp_json($p), $saved, hash('sha256', $code)]);
            }
            lfp_out(['profile' => $p, 'nick' => null, 'linked' => false, 'saved' => $saved]);
        }
        default:
            lfp_out(['err' => 'Unbekannte Aktion.'], 400);
    }
} catch (Throwable $e) {
    lfp_out(['err' => 'Profil-Server nicht verfügbar.'], 500);
}
