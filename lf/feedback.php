<?php
// Nimmt Feedback aus Last Flight 3D entgegen und mailt es an info@geringdigital.de
header('Content-Type: text/plain; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit('nur POST'); }
if (($_POST['key'] ?? '') !== 'lf3d-tester') { http_response_code(403); exit('nein'); }
$subject = trim(preg_replace('/[\r\n]+/', ' ', (string)($_POST['subject'] ?? 'Last Flight 3D')));
$body = trim((string)($_POST['body'] ?? ''));
if ($body === '') { http_response_code(400); exit('leer'); }
$subject = mb_substr($subject, 0, 120);
$body = mb_substr($body, 0, 2000);
// einfache Bremse: max. 1 Nachricht pro IP alle 20 Sekunden
$f = sys_get_temp_dir() . '/lf_fb_' . md5($_SERVER['REMOTE_ADDR'] ?? '');
if (file_exists($f) && time() - filemtime($f) < 20) { http_response_code(429); exit('zu schnell'); }
touch($f);
$headers = "From: Last Flight 3D <info@geringdigital.de>\r\nContent-Type: text/plain; charset=utf-8";
$ok = mail('info@geringdigital.de', '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers);
if (!$ok) { http_response_code(500); exit('mailfehler'); }
echo 'ok';
