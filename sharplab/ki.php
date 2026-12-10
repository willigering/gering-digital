<?php
// SharpLab / PythonLab / JSLab – KI-Hilfe (Vorlage). Wird auf geringdigital.de unter /sharplab/ki.php hochgeladen.
// Der OpenAI-Key steht NUR auf dem Server: Das Deployment schreibt ihn aus dem GitHub-Secret OPENAI_API_KEY
// (optional OPENAI_MODEL) in sharplab/data/ki.php. Die Datei ist gesperrt, beginnt mit einem PHP-Abbruch
// und ist nie im Repo.
// Erwartet POST application/json: {task, code, expected, actual, message, mode ("hint"|"solution"|"explain"|"ask"|"chat" – siehe ki_chat.php), appVersion, language (optional: "python", "javascript", "linux" oder "sql"), app (optional), website (Honeypot)}
// und Header X-SharpLab-Client: 1. Antwort: {"ok":true,"text":"..."} bzw. {"ok":false,"error":"..."}.
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
const LIMIT_PRO_STUNDE = 10;     // Anfragen pro IP und Stunde
const LIMIT_PRO_TAG    = 300;    // Anfragen insgesamt pro Tag (Kostenbremse)

function antwort(int $code, bool $ok, string $text = '', array $zeilen = []): void {
    http_response_code($code);
    $antwort = $ok ? ['ok' => true, 'text' => $text] : ['ok' => false, 'error' => $text];
    if ($ok && $zeilen) $antwort['lines'] = array_values($zeilen);
    echo json_encode($antwort, JSON_UNESCAPED_UNICODE);
    exit;
}
function begrenzt(string $s, int $max): string { return mb_substr(trim($s), 0, $max); }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') antwort(405, false, 'Nur POST.');
if (($_SERVER['HTTP_X_SHARPLAB_CLIENT'] ?? '') !== '1') antwort(403, false, 'Unbekannter Client.');
$roh = file_get_contents('php://input', false, null, 0, 64 * 1024);
$d = json_decode($roh ?: '', true);
if (!is_array($d)) antwort(400, false, 'Ungültige Daten.');
if (($d['website'] ?? '') !== '') antwort(200, true, '');   // Honeypot gefüllt → still verwerfen

function ki_konfig(string $datei): ?array {
    $txt = @file_get_contents($datei);
    if (!is_string($txt) || ($nl = strpos($txt, "\n")) === false) return null;
    $j = json_decode(substr($txt, $nl + 1), true);
    return is_array($j) ? $j : null;
}
$konfig = ki_konfig(__DIR__ . '/data/ki.php');
if (!is_array($konfig) || empty($konfig['key'])) antwort(503, false, 'Die KI-Hilfe ist noch nicht eingerichtet.');
$modell = (string)($konfig['model'] ?? '') !== '' ? (string)$konfig['model'] : 'gpt-4o-mini';

// Freier Code-Chat der Apps (eigene Längen und eigenes Kontingent).
if (($d['mode'] ?? '') === 'chat') {
    require_once __DIR__ . '/ki_chat.php';
    sl_chat($d, (string)$konfig['key'], $modell);
}

$aufgabe = begrenzt((string)($d['task'] ?? ''), 3000);
$code    = begrenzt((string)($d['code'] ?? ''), 8000);
$erwartet = begrenzt((string)($d['expected'] ?? ''), 3000);
$ausgabe  = begrenzt((string)($d['actual'] ?? ''), 3000);
$meldung  = begrenzt((string)($d['message'] ?? ''), 3000);
$modusRoh = (string)($d['mode'] ?? 'hint');
$modus    = in_array($modusRoh, ['solution', 'explain', 'ask'], true) ? $modusRoh : 'hint';
$frage    = begrenzt((string)($d['question'] ?? ''), 500);
$stufe    = max(1, min(5, (int)($d['level'] ?? 1)));
$bisher   = begrenzt((string)($d['previous'] ?? ''), 3000);
$erklaeren = ($modus === 'explain' || $modus === 'ask');
if ($aufgabe === '' || (!$erklaeren && $code === '')) antwort(400, false, 'Aufgabe oder Code fehlt.');
if ($modus === 'ask' && $frage === '') antwort(400, false, 'Die Frage fehlt.');

// Limits: pro IP und Stunde, insgesamt pro Tag (Dateien im Temp-Ordner)
$jetzt = time();
$ipDatei = sys_get_temp_dir() . '/sharplab-ki-' . hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . __FILE__) . '.json';
$zeiten = array_values(array_filter(json_decode(@file_get_contents($ipDatei) ?: '[]', true) ?: [], fn($t) => $t > $jetzt - 3600));
if (count($zeiten) >= LIMIT_PRO_STUNDE) antwort(429, false, 'Du hast die KI schon oft gefragt. Versuch es später noch einmal.');
$tagDatei = sys_get_temp_dir() . '/sharplab-ki-tag-' . hash('sha256', __FILE__) . '-' . date('Ymd') . '.txt';
$tag = (int)(@file_get_contents($tagDatei) ?: 0);
if ($tag >= LIMIT_PRO_TAG) antwort(429, false, 'Die KI-Hilfe ist für heute ausgeschöpft. Versuch es morgen wieder.');
$zeiten[] = $jetzt;
@file_put_contents($ipDatei, json_encode($zeiten), LOCK_EX);
@file_put_contents($tagDatei, (string)($tag + 1), LOCK_EX);

require_once __DIR__ . '/ki_prompt.php';
// Sprache der App: SharpLab schickt nichts (= C#), PythonLab schickt "language":"python", JSLab schickt "language":"javascript", LinuxLab schickt "language":"linux", SQLLab schickt "language":"sql".
$sprache = sl_ki_sprache($d['language'] ?? null);
[$system, $nutzer] = sl_ki_prompts($sprache, $modus, $stufe, $aufgabe, $code, $erwartet, $ausgabe, $meldung, $bisher, $frage);

$ch = curl_init('https://api.openai.com/v1/chat/completions');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 35,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . $konfig['key']],
    CURLOPT_POSTFIELDS => json_encode([
        'model' => $modell,
        'messages' => [['role' => 'system', 'content' => $system], ['role' => 'user', 'content' => $nutzer]],
        'max_completion_tokens' => 600,
    ], JSON_UNESCAPED_UNICODE),
]);
$antwortRoh = curl_exec($ch);
$status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
$ki = is_string($antwortRoh) ? json_decode($antwortRoh, true) : null;
$text = is_array($ki) ? trim((string)($ki['choices'][0]['message']['content'] ?? '')) : '';
if ($status !== 200 || $text === '') antwort(502, false, 'Die KI ist gerade nicht erreichbar. Versuch es später noch einmal.');
$zeilen = [];
if ($modus === 'hint' && preg_match('/\R?[ \t]*ZEILEN:[ \t]*([^\r\n]*)\s*$/iu', $text, $m)) {
    $text = trim(mb_substr($text, 0, mb_strlen($text) - mb_strlen($m[0])));
    $anzahl = count(preg_split('/\R/u', $code));
    if (preg_match_all('/(\d+)(?:\s*[-–]\s*(\d+))?/u', $m[1], $teile, PREG_SET_ORDER)) {
        foreach ($teile as $t) {
            $von = (int)$t[1]; $bis = isset($t[2]) && $t[2] !== '' ? (int)$t[2] : $von;
            if ($von < 1 || $bis < $von || $bis > $anzahl || $bis - $von > 30) continue;
            for ($i = $von; $i <= $bis; $i++) $zeilen[$i] = $i;
        }
    }
}
if ($text === '') antwort(502, false, 'Die KI ist gerade nicht erreichbar. Versuch es später noch einmal.');
antwort(200, true, $text, array_values($zeilen));
