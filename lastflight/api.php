<?php
declare(strict_types=1);

// Last Flight – globale Bestenliste. Kein Login, keine Cookies.
// GET  api.php            -> {"top":[{"n":..,"s":..,"p":..,"d":..}],"total":N}
// POST api.php {name,score,planets,dist} -> trägt den Lauf ein und liefert top + rank

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const LF_MAX_SCORE = 600000;
const LF_MAX_ENTRIES = 200;
const LF_GAP = 8;
const LF_GUARD = "<?php http_response_code(403); exit; ?>\n";

function lf_out(array $d, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$dir = __DIR__ . '/data';
if (!is_dir($dir)) {
    @mkdir($dir, 0700, true);
}
if (!is_file($dir . '/.htaccess')) {
    @file_put_contents($dir . '/.htaccess', "Require all denied\n");
}
$fh = @fopen($dir . '/scores.php', 'c+');
if ($fh === false || !flock($fh, LOCK_EX)) {
    lf_out(['err' => 'Bestenliste nicht verfügbar.'], 500);
}
$txt = (string) stream_get_contents($fh);
$nl = strpos($txt, "\n");
$db = $nl === false ? null : json_decode(substr($txt, $nl + 1), true);
$list = is_array($db) && isset($db['l']) && is_array($db['l']) ? $db['l'] : [];
$rl = is_array($db) && isset($db['rl']) && is_array($db['rl']) ? $db['rl'] : [];
$rank = null;

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $raw = file_get_contents('php://input', false, null, 0, 2000);
    $in = json_decode(is_string($raw) && $raw !== '' ? $raw : '{}', true);
    if (!is_array($in)) {
        flock($fh, LOCK_UN);
        lf_out(['err' => 'Ungültige Anfrage.'], 400);
    }
    $ip = hash('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? '') . 'lf');
    $now = time();
    foreach ($rl as $k => $t) {
        if ($now - (int) $t > 600) {
            unset($rl[$k]);
        }
    }
    if (isset($rl[$ip]) && $now - (int) $rl[$ip] < LF_GAP) {
        flock($fh, LOCK_UN);
        lf_out(['err' => 'Zu schnell – kurz warten.'], 429);
    }
    $score = (int) ($in['score'] ?? -1);
    $planets = (int) ($in['planets'] ?? 0);
    $dist = (int) ($in['dist'] ?? 0);
    if ($score < 1 || $score > LF_MAX_SCORE || $planets < 1 || $planets > 300 || $dist < 0 || $dist > 5000000) {
        flock($fh, LOCK_UN);
        lf_out(['err' => 'Unplausibler Punktestand.'], 400);
    }
    $name = is_string($in['name'] ?? null) ? $in['name'] : '';
    $name = (string) preg_replace('/[\x00-\x1f<>]/u', '', $name);
    $name = trim(preg_match('/^.{0,14}/us', $name, $m) === 1 ? $m[0] : '');
    if ($name === '') {
        $name = 'Pilot' . random_int(10, 99);
    }
    $rl[$ip] = $now;
    $key = mb_strtolower($name);
    $found = false;
    foreach ($list as &$e) {
        if (mb_strtolower((string) $e['n']) === $key) {
            $found = true;
            if ($score > (int) $e['s']) {
                $e = ['n' => $name, 's' => $score, 'p' => $planets, 'd' => $dist, 't' => $now];
            }
        }
    }
    unset($e);
    if (!$found) {
        $list[] = ['n' => $name, 's' => $score, 'p' => $planets, 'd' => $dist, 't' => $now];
    }
    usort($list, static fn(array $a, array $b): int => $b['s'] <=> $a['s']);
    $list = array_slice($list, 0, LF_MAX_ENTRIES);
    foreach ($list as $i => $e) {
        if (mb_strtolower((string) $e['n']) === $key) {
            $rank = $i + 1;
            break;
        }
    }
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, LF_GUARD . json_encode(['l' => $list, 'rl' => $rl], JSON_UNESCAPED_UNICODE));
    fflush($fh);
}
flock($fh, LOCK_UN);
fclose($fh);
usort($list, static fn(array $a, array $b): int => $b['s'] <=> $a['s']);
$top = array_map(static fn(array $e): array => ['n' => $e['n'], 's' => $e['s'], 'p' => $e['p'], 'd' => $e['d']], array_slice($list, 0, 10));
lf_out(['top' => $top, 'total' => count($list), 'rank' => $rank]);
