<?php
// Maschenzauber – Backend: Konto, Projekte, Feedback (Dateispeicher, keine Datenbank nötig)
declare(strict_types=1);

const DATA = __DIR__ . '/daten';
const GUARD = "<?php http_response_code(404); exit; ?>\n";
const MAX_BODY = 3000000;      // Bytes pro Anfrage
const MAX_PROJEKTE = 100;      // pro Konto
const MAX_FEEDBACK = 500;

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function out(array $a, int $code = 200): never { http_response_code($code); echo json_encode($a, JSON_UNESCAPED_UNICODE); exit; }
function fehler(string $m, int $c = 400): never { out(['ok' => false, 'fehler' => $m], $c); }

/* ---------- Dateispeicher ---------- */
function ordner(string $p): void { if (!is_dir($p) && !mkdir($p, 0750, true) && !is_dir($p)) fehler('Speicher nicht beschreibbar', 500); }
function lies(string $f): mixed {
    if (!is_file($f)) return null;
    $t = file_get_contents($f);
    if ($t === false) return null;
    $p = strpos($t, "\n");
    return $p === false ? null : json_decode(substr($t, $p + 1), true);
}
function schreibe(string $f, mixed $d): void {
    $j = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($j === false) fehler('Daten ungültig');
    $tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (file_put_contents($tmp, GUARD . $j, LOCK_EX) === false || !rename($tmp, $f)) fehler('Speichern fehlgeschlagen', 500);
}
function drossel(string $schluessel, int $max, int $sekunden, bool $zaehlen): void {
    ordner(DATA . '/rl');
    $f = DATA . '/rl/' . sha1($schluessel) . '.json.php';
    $jetzt = time();
    $l = array_values(array_filter(lies($f) ?: [], fn($t) => is_int($t) && $t > $jetzt - $sekunden));
    if (count($l) >= $max) fehler('Zu viele Versuche – bitte später erneut probieren.', 429);
    if ($zaehlen) { $l[] = $jetzt; schreibe($f, $l); }
}

/* ---------- Start ---------- */
ordner(DATA);
if (!is_file(DATA . '/.htaccess')) {
    file_put_contents(DATA . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
}
$lock = fopen(DATA . '/lock', 'c'); flock($lock, LOCK_EX);   // Anfragen nacheinander abarbeiten

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fehler('Nur POST', 405);
if (($_SERVER['HTTP_X_MZ'] ?? '') !== '1') fehler('Ungültige Anfrage', 403);
$roh = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
if ($roh === false || strlen($roh) > MAX_BODY) fehler('Anfrage zu groß', 413);
$in = json_decode($roh, true);
if (!is_array($in) || !isset($in['action']) || !is_string($in['action'])) fehler('Ungültige Anfrage');
$aktion = $in['action'];

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
ordner(DATA . '/sess');
ini_set('session.gc_maxlifetime', (string)(60 * 60 * 24 * 30));
session_save_path(DATA . '/sess');
session_name('mzs');
session_set_cookie_params(['lifetime' => 60 * 60 * 24 * 30, 'path' => rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/'), '/') . '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
session_start();

$ip = $_SERVER['REMOTE_ADDR'] ?? '?';
$users = lies(DATA . '/users.json.php') ?: [];
$ich = isset($_SESSION['u'], $users[$_SESSION['u']]) ? (string)$_SESSION['u'] : null;
$info = fn(?string $n) => $n === null ? null : ['name' => $n, 'admin' => !empty($users[$n]['admin'])];
function login_pflicht(?string $ich): string { if ($ich === null) fehler('Bitte anmelden', 401); return $ich; }
function kuerzen(mixed $s, int $n): string { return mb_substr(trim((string)$s), 0, $n); }

switch ($aktion) {

case 'me':
    out(['ok' => true, 'user' => $info($ich)]);

case 'register':
    drossel('reg|' . $ip, 6, 3600, true);
    $name = mb_strtolower(trim((string)($in['name'] ?? '')));
    $pw = (string)($in['pw'] ?? '');
    if (!preg_match('/^[a-z0-9][a-z0-9_.-]{2,23}$/', $name)) fehler('Benutzername: 3–24 Zeichen (a–z, 0–9, . _ -)');
    if (strlen($pw) < 8 || strlen($pw) > 200) fehler('Das Passwort braucht mindestens 8 Zeichen');
    if (isset($users[$name])) fehler('Dieser Benutzername ist schon vergeben');
    $users[$name] = ['hash' => password_hash($pw, PASSWORD_DEFAULT), 'admin' => count($users) === 0, 'erstellt' => time()];
    schreibe(DATA . '/users.json.php', $users);
    session_regenerate_id(true);
    $_SESSION['u'] = $name;
    $ich = $name;
    out(['ok' => true, 'user' => $info($name)]);

case 'login':
    $name = mb_strtolower(trim((string)($in['name'] ?? '')));
    $pw = (string)($in['pw'] ?? '');
    drossel('login|' . $ip . '|' . $name, 8, 900, false);
    $hash = $users[$name]['hash'] ?? '$2y$10$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234';
    if (!password_verify($pw, $hash) || !isset($users[$name])) { drossel('login|' . $ip . '|' . $name, 8, 900, true); fehler('Benutzername oder Passwort stimmt nicht', 401); }
    session_regenerate_id(true);
    $_SESSION['u'] = $name;
    out(['ok' => true, 'user' => $info($name)]);

case 'logout':
    $_SESSION = [];
    session_destroy();
    out(['ok' => true]);

case 'list':
    $n = login_pflicht($ich);
    $idx = lies(DATA . "/u/$n/index.json.php") ?: [];
    $l = [];
    foreach ($idx as $id => $m) $l[] = ['id' => $id, 'name' => $m['name'], 'updated' => $m['updated'], 'teile' => $m['teile']];
    usort($l, fn($a, $b) => $b['updated'] <=> $a['updated']);
    out(['ok' => true, 'projekte' => $l]);

case 'get':
    $n = login_pflicht($ich);
    $id = (string)($in['id'] ?? '');
    if (!preg_match('/^[a-f0-9]{16}$/', $id)) fehler('Ungültige Projekt-ID');
    $p = lies(DATA . "/u/$n/$id.json.php");
    if ($p === null) fehler('Projekt nicht gefunden', 404);
    out(['ok' => true, 'projekt' => $p]);

case 'save':
    $n = login_pflicht($ich);
    $p = $in['projekt'] ?? null;
    if (!is_array($p) || !isset($p['teile']) || !is_array($p['teile']) || count($p['teile']) < 1 || count($p['teile']) > 30) fehler('Projekt ungültig');
    ordner(DATA . "/u/$n");
    $idxf = DATA . "/u/$n/index.json.php";
    $idx = lies($idxf) ?: [];
    $id = $in['id'] ?? null;
    if ($id === null || $id === '') {
        if (count($idx) >= MAX_PROJEKTE) fehler('Maximal ' . MAX_PROJEKTE . ' Projekte pro Konto');
        $id = bin2hex(random_bytes(8));
    } else {
        $id = (string)$id;
        if (!preg_match('/^[a-f0-9]{16}$/', $id) || !isset($idx[$id])) {
            if (!preg_match('/^[a-f0-9]{16}$/', $id)) fehler('Ungültige Projekt-ID');
            if (count($idx) >= MAX_PROJEKTE) fehler('Maximal ' . MAX_PROJEKTE . ' Projekte pro Konto');
        }
    }
    $p['name'] = kuerzen($p['name'] ?? 'Projekt', 80);
    schreibe(DATA . "/u/$n/$id.json.php", $p);
    $idx[$id] = ['name' => $p['name'], 'updated' => time(), 'teile' => count($p['teile'])];
    schreibe($idxf, $idx);
    out(['ok' => true, 'id' => $id]);

case 'delete':
    $n = login_pflicht($ich);
    $id = (string)($in['id'] ?? '');
    if (!preg_match('/^[a-f0-9]{16}$/', $id)) fehler('Ungültige Projekt-ID');
    $idxf = DATA . "/u/$n/index.json.php";
    $idx = lies($idxf) ?: [];
    unset($idx[$id]);
    schreibe($idxf, $idx);
    @unlink(DATA . "/u/$n/$id.json.php");
    out(['ok' => true]);

case 'feedback':
    drossel('fb|' . $ip, 6, 3600, true);
    $kat = (string)($in['kat'] ?? '');
    if (!in_array($kat, ['Wunsch', 'Fehler', 'Lob', 'Frage'], true)) fehler('Kategorie ungültig');
    $text = kuerzen($in['text'] ?? '', 2000);
    if ($text === '') fehler('Bitte schreib eine Nachricht');
    $eintrag = ['id' => bin2hex(random_bytes(6)), 'zeit' => time(), 'kat' => $kat, 'text' => $text, 'kontakt' => kuerzen($in['kontakt'] ?? '', 120), 'user' => $ich, 'shot' => false];
    $shot = $in['shot'] ?? null;
    if (is_string($shot) && $shot !== '') {
        if (!preg_match('#^data:image/(jpeg|png);base64,([A-Za-z0-9+/=]+)$#', $shot, $m) || strlen($shot) > 900000) fehler('Screenshot ungültig oder zu groß');
        $bin = base64_decode($m[2], true);
        if ($bin === false || @getimagesizefromstring($bin) === false) fehler('Screenshot ungültig');
        ordner(DATA . '/fb');
        file_put_contents(DATA . '/fb/' . $eintrag['id'] . '.bin', $bin);
        $eintrag['shot'] = $m[1];
    }
    $fb = lies(DATA . '/feedback.json.php') ?: [];
    array_unshift($fb, $eintrag);
    foreach (array_slice($fb, MAX_FEEDBACK) as $alt) @unlink(DATA . '/fb/' . $alt['id'] . '.bin');
    schreibe(DATA . '/feedback.json.php', array_slice($fb, 0, MAX_FEEDBACK));
    out(['ok' => true]);

case 'feedback_list':
case 'feedback_shot':
case 'feedback_delete':
    $n = login_pflicht($ich);
    if (empty($users[$n]['admin'])) fehler('Keine Berechtigung', 403);
    $fb = lies(DATA . '/feedback.json.php') ?: [];
    if ($aktion === 'feedback_list') out(['ok' => true, 'eintraege' => $fb]);
    $id = (string)($in['id'] ?? '');
    if (!preg_match('/^[a-f0-9]{12}$/', $id)) fehler('Ungültige ID');
    if ($aktion === 'feedback_shot') {
        foreach ($fb as $e) if ($e['id'] === $id && $e['shot']) {
            $bin = @file_get_contents(DATA . "/fb/$id.bin");
            if ($bin !== false) out(['ok' => true, 'daten' => 'data:image/' . $e['shot'] . ';base64,' . base64_encode($bin)]);
        }
        fehler('Kein Screenshot', 404);
    }
    schreibe(DATA . '/feedback.json.php', array_values(array_filter($fb, fn($e) => $e['id'] !== $id)));
    @unlink(DATA . "/fb/$id.bin");
    out(['ok' => true]);

default:
    fehler('Unbekannte Aktion');
}
