<?php
// KI-Hilfe: Sprache je App. SharpLab (ohne "language") muss exakt wie bisher auf C# antworten,
// PythonLab ("language":"python") bekommt Python-Prompts. Kein Aufruf von OpenAI, kein Mailversand.
declare(strict_types=1);
$root = realpath(__DIR__ . '/..');
require $root . '/sharplab/ki_prompt.php';
require $root . '/sharplab/ki_chat.php';
$failures = 0; $count = 0;
function check(bool $ok, string $label): void { global $failures, $count; $count++; if (!$ok) { $failures++; fwrite(STDERR, "✗ $label\n"); } }

// --- Freier Chat ---
[$cs, $cn] = sl_chat_prompts(['language' => 'python', 'code' => 'print(x)', 'actual' => 'NameError', 'question' => 'Warum?', 'task' => ['kein', 'Text']]);
check(str_contains($cs, 'für Python') && str_contains($cn, 'NameError') && str_contains($cn, 'print(x)'), 'Chat: Sprache, Code und Konsole');
check(!str_contains($cn, 'ZUSATZINFOS') && str_ends_with($cn, "FRAGE DES NUTZERS:\nWarum?"), 'Chat: Nicht-Text wird ignoriert, Frage steht am Ende');
check(mb_strlen(sl_chat_prompts(['code' => str_repeat('ä', 20000), 'question' => 'x'])[1]) < 12100, 'Chat: Code wird gekürzt');

// --- Sprache wählen ---
check(sl_ki_sprache('sql') === 'SQL' && sl_ki_sprache('SQL') === 'C#', '"sql": SQL (SQLLab), nur genau so geschrieben');
$sq = sl_ki_prompts('SQL', 'solution', 1, 'A', 'SELECT 1;', '', '', '', '', '');
check(str_contains($sq[0], 'SQL-Lern-App') && str_contains($sq[0], 'als SQL-Code') && !str_contains($sq[0], 'C#'), 'SQLLab: SQL-Prompts statt C#');
check(sl_ki_sprache(null) === 'C#', 'Ohne language: C#');
check(sl_ki_sprache('') === 'C#' && sl_ki_sprache('csharp') === 'C#' && sl_ki_sprache('PYTHON ') === 'C#' && sl_ki_sprache(['python']) === 'C#', 'Alles außer genau "python": C#');
check(sl_ki_sprache('python') === 'Python', '"python": Python');
check(sl_ki_sprache('linux') === 'Linux' && sl_ki_sprache('LINUX') === 'C#', '"linux": Linux (LinuxLab), nur genau so geschrieben');
$lx = sl_ki_prompts('Linux', 'hint', 1, 'Zeige den Ordner an.', 'ls', 'a', 'b', 'Falsch', '', '');
check(str_starts_with($lx[0], 'Du bist ein Lernhelfer in einer Linux-Lern-App') && !str_contains($lx[0], 'C#'), 'LinuxLab-Hinweis: Linux-Prompt ohne C#');

// --- SharpLab: Wortlaut wie vor der Änderung ---
$hint = sl_ki_prompts('C#', 'hint', 1, 'Gib Hallo aus.', 'Console.WriteLine(1);', 'Hallo', '1', 'Falsch', '', '');
check(str_starts_with($hint[0], 'Du bist ein Lernhelfer in einer C#-Lern-App für Anfänger in einer Umschulung. Je mehr Hinweise der Nutzer braucht, desto frecher wirst du. '), 'SharpLab-Hinweis: Systemprompt beginnt unverändert');
check(!str_contains($hint[0], 'Python'), 'SharpLab-Hinweis: kein Python im Prompt');
check(str_contains($hint[1], "CODE DES NUTZERS:\n1: Console.WriteLine(1);"), 'SharpLab-Hinweis: Code ist zeilennummeriert');
$loes = sl_ki_prompts('C#', 'solution', 1, 'A', 'x', '', '', '', '', '');
check(str_contains($loes[0], 'als C#-Code und erkläre ihn in zwei bis drei Sätzen.'), 'SharpLab-Lösung: C#-Code');
$erkl = sl_ki_prompts('C#', 'explain', 1, 'A', '', '', '', '', '', '');
check(str_starts_with($erkl[0], 'Du bist ein geduldiger, freundlicher Erklärer in einer C#-Lern-App für Anfänger'), 'SharpLab-Erklärung: unverändert');
$frage = sl_ki_prompts('C#', 'ask', 1, 'A', '', '', '', '', '', 'Was ist ein String?');
check(str_contains($frage[0], 'mit C# zu tun hat') && str_contains($frage[1], "FRAGE DES NUTZERS:\nWas ist ein String?"), 'SharpLab-Frage: C#');

// --- PythonLab ---
foreach (['hint', 'solution', 'explain', 'ask'] as $modus) {
    $p = sl_ki_prompts('Python', $modus, 2, 'Gib Hallo aus.', 'print(1)', 'Hallo', '1', 'Falsch', '', 'Was ist print?');
    check(str_contains($p[0], 'Python-Lern-App'), "PythonLab/$modus: Python-Lern-App");
    check(!str_contains($p[0], 'C#'), "PythonLab/$modus: kein C# im Systemprompt");
    check(str_contains($p[0], 'Antworte auf Deutsch'), "PythonLab/$modus: Deutsch");
}
check(str_contains(sl_ki_prompts('Python', 'solution', 1, 'A', 'x', '', '', '', '', '')[0], 'als Python-Code und erkläre ihn'), 'PythonLab-Lösung: Python-Code');
check(str_contains(sl_ki_prompts('Python', 'ask', 1, 'A', '', '', '', '', '', 'F?')[0], 'mit Python zu tun hat'), 'PythonLab-Frage: Python');
check(str_contains(sl_ki_prompts('Python', 'hint', 1, 'A', "print(1)\nprint(2)", '', '', '', '', '')[1], "1: print(1)\n2: print(2)"), 'PythonLab-Hinweis: Zeilennummern');

// --- JSLab: nur "javascript", C# und Python bleiben wie oben ---
check(sl_ki_sprache('javascript') === 'JavaScript', '"javascript": JavaScript');
check(sl_ki_sprache('JavaScript') === 'C#' && sl_ki_sprache('js') === 'C#', 'Nur genau "javascript" ist JavaScript');
foreach (['hint', 'solution', 'explain', 'ask'] as $modus) {
    $p = sl_ki_prompts('JavaScript', $modus, 2, 'Gib Hallo aus.', 'console.log(1)', 'Hallo', '1', 'Falsch', '', 'Was ist console?');
    check(str_contains($p[0], 'JavaScript-Lern-App'), "JSLab/$modus: JavaScript-Lern-App");
    check(!str_contains($p[0], 'C#') && !str_contains($p[0], 'Python'), "JSLab/$modus: kein C# und kein Python im Systemprompt");
}
check(str_contains(sl_ki_prompts('JavaScript', 'solution', 1, 'A', 'x', '', '', '', '', '')[0], 'als JavaScript-Code und erkläre ihn'), 'JSLab-Lösung: JavaScript-Code');
check(str_contains(sl_ki_prompts('JavaScript', 'ask', 1, 'A', '', '', '', '', '', 'F?')[0], 'mit JavaScript zu tun hat'), 'JSLab-Frage: JavaScript');

// --- HTTP: Schutzschichten unverändert (ohne Schlüssel, ohne OpenAI) ---
$port = 19000 + random_int(1000, 1999);
$cmd = sprintf('GD_ROOT=%s exec php -S 127.0.0.1:%d -t %s %s', escapeshellarg($root), $port, escapeshellarg($root), escapeshellarg(__DIR__ . '/support/router.php'));
$server = proc_open($cmd, [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes);
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $port); $i++) usleep(100000);
function ki(string $method, ?array $json, array $headers = ['X-SharpLab-Client: 1']): array {
    global $port;
    $ch = curl_init("http://127.0.0.1:$port/sharplab/ki.php");
    $o = [CURLOPT_RETURNTRANSFER => true, CURLOPT_CUSTOMREQUEST => $method, CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json'], $headers)];
    if ($json !== null) $o[CURLOPT_POSTFIELDS] = json_encode($json, JSON_UNESCAPED_UNICODE);
    curl_setopt_array($ch, $o);
    $body = (string)curl_exec($ch);
    $st = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    return [$st, json_decode($body, true)];
}
try {
    [$st, $j] = ki('GET', null);
    check($st === 405 && ($j['ok'] ?? null) === false, 'ki.php: GET → 405');
    [$st] = ki('POST', ['task' => 'a', 'code' => 'b'], []);
    check($st === 403, 'ki.php: ohne X-SharpLab-Client → 403');
    [$st, $j] = ki('POST', ['task' => 'a', 'code' => 'b', 'website' => 'spam', 'language' => 'python']);
    check($st === 200 && ($j['ok'] ?? null) === true && ($j['text'] ?? 'x') === '', 'ki.php: Honeypot (auch mit language) → still 200');
    [$st] = ki('POST', ['task' => 'a', 'code' => 'b']);
    check($st === 503, 'ki.php ohne Schlüssel (SharpLab-Anfrage): 503 wie bisher');
    [$st] = ki('POST', ['task' => 'a', 'code' => 'b', 'language' => 'python', 'app' => 'PythonLab']);
    check($st === 503, 'ki.php ohne Schlüssel (PythonLab-Anfrage): 503');
    [$st] = ki('POST', ['task' => 'a', 'code' => 'b', 'language' => 'javascript', 'app' => 'JSLab']);
    check($st === 503, 'ki.php ohne Schlüssel (JSLab-Anfrage): 503');
    [$st] = ki('POST', ['task' => 'a', 'code' => 'b', 'language' => 'linux', 'app' => 'LinuxLab']);
    check($st === 503, 'ki.php ohne Schlüssel (LinuxLab-Anfrage): 503');
} finally {
    if (is_resource($server)) { proc_terminate($server); proc_close($server); }
}
echo ($failures === 0 ? 'OK' : "FAIL $failures") . " ($count checks)\n";
exit($failures === 0 ? 0 : 1);
