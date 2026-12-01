<?php
declare(strict_types=1);

// IRON VIPER – Lobby-Liste und WebRTC-Verbindungsaufbau für den Online-Koop (Signalisierung).
// Die eigentlichen Spieldaten laufen direkt zwischen den Browsern; hier liegen nur
// kurzlebige Lobby-Einträge. Kein Login, keine Cookies, keine Session.

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const HJ_MAX_LOBBIES = 30;   // gleichzeitig offene Lobbys
const HJ_LOBBY_TTL = 25;     // Sekunden ohne Lebenszeichen des Hosts
const HJ_MSG_TTL = 40;       // Sekunden, die eine Signalnachricht abholbar bleibt
const HJ_MAX_MSGS = 24;      // wartende Signalnachrichten je Lobby
const HJ_MAX_SDP = 12000;    // Zeichen je Verbindungsbeschreibung
const IV_MAX_SCORE = 2000000; // plausibles Maximum für einen kompletten Durchlauf
const IV_MAX_NAMES = 300;     // Einträge in der Bestenliste
const IV_SCORE_GAP = 15;      // Sekunden zwischen zwei Meldungen eines Browsers
const HJ_GUARD = "<?php http_response_code(403); exit; ?>\n";

function hj_out(array $data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function hj_name($value): string
{
    $s = is_string($value) ? $value : '';
    $s = preg_replace('/[\x00-\x1f<>]/u', '', $s);
    if (!is_string($s)) {
        $s = '';
    }
    $s = trim($s);
    if (preg_match('/^.{0,14}/us', $s, $m) === 1) {
        $s = trim($m[0]);
    } else {
        $s = '';
    }
    return $s !== '' ? $s : 'VIPER' . random_int(10, 99);
}

function hj_save($fh, array $db): void
{
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, HJ_GUARD . json_encode($db, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    hj_out(['err' => 'Nur POST erlaubt.'], 405);
}
$raw = file_get_contents('php://input', false, null, 0, 20000);
$in = json_decode(is_string($raw) && $raw !== '' ? $raw : '{}', true);
if (!is_array($in)) {
    hj_out(['err' => 'Ungültige Anfrage.'], 400);
}
$action = isset($_GET['a']) && is_string($_GET['a']) ? $_GET['a'] : '';
if (!in_array($action, ['list', 'create', 'poll', 'signal', 'close', 'ice', 'top', 'score'], true)) {
    hj_out(['err' => 'Unbekannte Aktion.'], 400);
}

$tok = isset($in['tok']) && is_string($in['tok']) ? $in['tok'] : '';
if (preg_match('/^[a-f0-9]{32}$/', $tok) !== 1) {
    hj_out(['err' => 'Ungültiges Token.'], 400);
}
$pid = substr(hash('sha256', $tok), 0, 12);

// TURN-Zugang (Cloudflare) für Spieler ohne Direktverbindung. Die Zugangsdaten gelten 24 h
// und werden 12 h zwischengespeichert, damit nicht jeder Beitritt Cloudflare fragt.
if ($action === 'ice') {
    $ddir = __DIR__ . '/data';
    $cache = $ddir . '/turncache.php';
    $txt = @file_get_contents($cache);
    if (is_string($txt) && ($nl = strpos($txt, "\n")) !== false) {
        $c = json_decode(substr($txt, $nl + 1), true);
        if (is_array($c) && time() - (int) ($c['t'] ?? 0) < 43200 && !empty($c['s'])) {
            hj_out(['ice' => $c['s']]);
        }
    }
    if (!is_dir($ddir)) {
        @mkdir($ddir, 0700, true);
    }
    if (!is_file($ddir . '/.htaccess')) {
        @file_put_contents($ddir . '/.htaccess', "Require all denied\n");
    }
    // Der TURN-Zugang wird beim Deployment nur für speed/ geschrieben und hier mitgenutzt.
    $cfgTxt = @file_get_contents(dirname(__DIR__) . '/speed/data/turn.php');
    $cfg = is_string($cfgTxt) && ($nl = strpos($cfgTxt, "\n")) !== false ? json_decode(substr($cfgTxt, $nl + 1), true) : null;
    if (!is_array($cfg) || empty($cfg['id']) || empty($cfg['key']) || preg_match('/^[A-Za-z0-9_-]{8,128}$/', (string) $cfg['id']) !== 1) {
        hj_out(['ice' => []]);
    }
    $ctx = stream_context_create(['http' => [
        'method' => 'POST', 'timeout' => 5, 'ignore_errors' => true,
        'header' => "Authorization: Bearer " . $cfg['key'] . "\r\nContent-Type: application/json\r\n",
        'content' => '{"ttl":86400}',
    ]]);
    $r = @file_get_contents('https://rtc.live.cloudflare.com/v1/turn/keys/' . $cfg['id'] . '/credentials/generate-ice-servers', false, $ctx);
    $j = is_string($r) ? json_decode($r, true) : null;
    $servers = [];
    foreach ((array) ($j['iceServers'] ?? []) as $srv) {
        if (!is_array($srv) || empty($srv['urls'])) {
            continue;
        }
        // Port 53 blockieren Browser ohnehin: weglassen
        $urls = array_values(array_filter((array) $srv['urls'], static function ($u): bool { return is_string($u) && strpos($u, ':53?') === false && substr($u, -3) !== ':53'; }));
        if ($urls) {
            $servers[] = array_filter(['urls' => $urls, 'username' => $srv['username'] ?? null, 'credential' => $srv['credential'] ?? null]);
        }
    }
    if ($servers) {
        @file_put_contents($cache, HJ_GUARD . json_encode(['t' => time(), 's' => $servers]), LOCK_EX);
    }
    hj_out(['ice' => $servers]);
}
$id = isset($in['id']) && is_string($in['id']) ? strtoupper($in['id']) : '';
if (in_array($action, ['poll', 'signal', 'close'], true) && preg_match('/^[A-Z]{4}$/', $id) !== 1) {
    hj_out(['err' => 'Ungültiger Lobby-Code.'], 400);
}

// Globale Bestenliste, getrennt nach Solo (s) und Koop (k): je Name der beste Punktestand.
if ($action === 'top' || $action === 'score') {
    $sdir = __DIR__ . '/data';
    if (!is_dir($sdir)) {
        @mkdir($sdir, 0700, true);
    }
    if (!is_file($sdir . '/.htaccess')) {
        @file_put_contents($sdir . '/.htaccess', "Require all denied\n");
    }
    $sf = @fopen($sdir . '/scores.php', 'c+');
    if ($sf === false || !flock($sf, LOCK_EX)) {
        hj_out(['err' => 'Bestenliste nicht verfügbar.'], 500);
    }
    $stxt = (string) stream_get_contents($sf);
    $snl = strpos($stxt, "\n");
    $hs = $snl === false ? null : json_decode(substr($stxt, $snl + 1), true);
    $list = is_array($hs) && isset($hs['p']) && is_array($hs['p']) ? $hs['p'] : [];
    $rl = is_array($hs) && isset($hs['rl']) && is_array($hs['rl']) ? $hs['rl'] : [];
    $now = time();
    $changed = false;
    $res = [];
    if ($action === 'score') {
        $tag = strtoupper(is_string($in['tag'] ?? null) ? $in['tag'] : '');
        $tag = substr((string) preg_replace('/[^A-Z0-9\-]/', '', $tag), 0, 10);
        if ($tag === '') {
            $tag = 'VIPER';
        }
        $score = (int) ($in['score'] ?? 0);
        $stage = max(1, min(3, (int) ($in['stage'] ?? 1)));
        $mode = ($in['m'] ?? 's') === 'k' ? 'k' : 's';
        foreach ($rl as $k => $t) {
            if ($now - (int) $t > 600) {
                unset($rl[$k]);
            }
        }
        if ($score <= 0 || $score > IV_MAX_SCORE) {
            $res['err'] = 'Ungültiger Punktestand.';
        } elseif ($now - (int) ($rl[$pid] ?? 0) < IV_SCORE_GAP) {
            $res['err'] = 'Bitte kurz warten.';
        } else {
            $rl[$pid] = $now;
            $key = $mode . ':' . $tag;
            $cur = isset($list[$key]) && is_array($list[$key]) ? $list[$key] : null;
            if ($cur === null || $score > (int) ($cur['s'] ?? 0)) {
                $list[$key] = ['n' => $tag, 's' => $score, 'st' => $stage, 'm' => $mode, 't' => $now];
            }
            $changed = true;
            $res['ok'] = true;
        }
    }
    uasort($list, static function ($a, $b): int { return ((int) ($b['s'] ?? 0)) <=> ((int) ($a['s'] ?? 0)); });
    if (count($list) > IV_MAX_NAMES) {
        $list = array_slice($list, 0, IV_MAX_NAMES, true);
        $changed = true;
    }
    if ($changed) {
        ftruncate($sf, 0);
        rewind($sf);
        fwrite($sf, HJ_GUARD . json_encode(['p' => $list, 'rl' => $rl], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        fflush($sf);
    }
    flock($sf, LOCK_UN);
    fclose($sf);
    $top = ['s' => [], 'k' => []];
    foreach ($list as $e) {
        $m = (($e['m'] ?? 's') === 'k') ? 'k' : 's';
        if (count($top[$m]) < 10) {
            $top[$m][] = ['tag' => (string) ($e['n'] ?? ''), 'score' => (int) ($e['s'] ?? 0), 'stage' => (int) ($e['st'] ?? 1)];
        }
    }
    $res['top'] = $top;
    hj_out($res);
}

// Speicher: eine Datei, exklusiv gesperrt. Der Ordner ist per .htaccess gesperrt,
// die Datei beginnt zusätzlich mit einem PHP-Abbruch.
$dir = __DIR__ . '/data';
if (!is_dir($dir)) {
    @mkdir($dir, 0700, true);
}
if (!is_file($dir . '/.htaccess')) {
    @file_put_contents($dir . '/.htaccess', "Require all denied\n");
}
$fh = @fopen($dir . '/lobbies.php', 'c+');
if ($fh === false || !flock($fh, LOCK_EX)) {
    hj_out(['err' => 'Speicher nicht verfügbar.'], 500);
}
$txt = (string) stream_get_contents($fh);
$nl = strpos($txt, "\n");
$db = $nl === false ? null : json_decode(substr($txt, $nl + 1), true);
if (!is_array($db) || !isset($db['l']) || !is_array($db['l'])) {
    $db = ['l' => []];
}

$now = time();
foreach ($db['l'] as $key => $lobby) {
    if (!is_array($lobby) || $now - (int) ($lobby['seen'] ?? 0) > HJ_LOBBY_TTL) {
        unset($db['l'][$key]);
        continue;
    }
    $queue = [];
    foreach ((array) ($lobby['q'] ?? []) as $msg) {
        if (is_array($msg) && $now - (int) ($msg['t'] ?? 0) <= HJ_MSG_TTL) {
            $queue[] = $msg;
        }
    }
    $db['l'][$key]['q'] = $queue;
}

$res = ['ok' => true];

if ($action === 'list') {
    $list = [];
    foreach ($db['l'] as $lobby) {
        $list[] = ['id' => $lobby['id'], 'name' => $lobby['name'], 'n' => (int) $lobby['n'], 'run' => (bool) $lobby['run']];
    }
    $res = ['ls' => $list];
} elseif ($action === 'create') {
    foreach ($db['l'] as $key => $lobby) {
        if ($lobby['host'] === $pid) {
            unset($db['l'][$key]);
        }
    }
    if (count($db['l']) >= HJ_MAX_LOBBIES) {
        $res = ['err' => 'Zu viele offene Lobbys – bitte einer bestehenden beitreten.'];
    } else {
        do {
            $new = '';
            for ($i = 0; $i < 4; $i++) {
                $new .= 'ABCDEFGHJKLMNPQRSTUVWXYZ'[random_int(0, 23)];
            }
        } while (isset($db['l'][$new]));
        $name = hj_name($in['name'] ?? '') . 's Lobby';
        $db['l'][$new] = ['id' => $new, 'name' => $name, 'host' => $pid, 'n' => 1, 'run' => false, 'seen' => $now, 'q' => []];
        $res = ['id' => $new, 'name' => $name];
    }
} elseif (!isset($db['l'][$id])) {
    $res = ['gone' => true];
} elseif ($action === 'poll') {
    if ($db['l'][$id]['host'] === $pid) {
        $db['l'][$id]['seen'] = $now;
        $db['l'][$id]['n'] = max(1, min(2, (int) ($in['n'] ?? 1)));
        $db['l'][$id]['run'] = !empty($in['run']);
    }
    $mine = [];
    $rest = [];
    foreach ($db['l'][$id]['q'] as $msg) {
        if ($msg['to'] === $pid) {
            $mine[] = ['from' => $msg['from'], 'data' => $msg['data']];
        } else {
            $rest[] = $msg;
        }
    }
    $db['l'][$id]['q'] = $rest;
    $res = ['msgs' => $mine];
} elseif ($action === 'signal') {
    $host = $db['l'][$id]['host'];
    $to = isset($in['to']) && is_string($in['to']) ? $in['to'] : '';
    if ($to === 'host') {
        $to = $host;
    } elseif ($pid !== $host || preg_match('/^[a-f0-9]{12}$/', $to) !== 1) {
        $to = '';
    }
    $sdp = isset($in['data']['sdp']) && is_array($in['data']['sdp']) ? $in['data']['sdp'] : null;
    $type = is_array($sdp) && isset($sdp['type']) && is_string($sdp['type']) ? $sdp['type'] : '';
    $body = is_array($sdp) && isset($sdp['sdp']) && is_string($sdp['sdp']) ? $sdp['sdp'] : '';
    if ($to === '' || $to === $pid || !in_array($type, ['offer', 'answer'], true) || $body === '' || strlen($body) > HJ_MAX_SDP) {
        $res = ['err' => 'Ungültige Signalnachricht.'];
    } elseif (count($db['l'][$id]['q']) >= HJ_MAX_MSGS) {
        $res = ['err' => 'Lobby ist gerade überlastet – bitte gleich noch einmal versuchen.'];
    } else {
        $db['l'][$id]['q'][] = ['to' => $to, 'from' => $pid, 't' => $now, 'data' => ['sdp' => ['type' => $type, 'sdp' => $body]]];
    }
} elseif ($action === 'close') {
    if ($db['l'][$id]['host'] === $pid) {
        unset($db['l'][$id]);
    }
}

hj_save($fh, $db);
hj_out($res);
