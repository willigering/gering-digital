<?php
declare(strict_types=1);

require_once __DIR__.'/chat-auth.php';
gdai_headers();
if (!in_array($_SERVER['REQUEST_METHOD'], ['GET','HEAD'], true)) {
    http_response_code(405);
    exit;
}
$id = filter_var($_GET['id'] ?? '', FILTER_VALIDATE_INT, ['options'=>['min_range'=>1]]);
$expires = filter_var($_GET['expires'] ?? '', FILTER_VALIDATE_INT);
$signature = $_GET['signature'] ?? '';
$signed = $id && $expires && $expires > time() && $expires <= time()+600
    && is_string($signature) && preg_match('/^[a-f0-9]{64}$/D',$signature)
    && gdai_password_hash() !== '' && hash_equals(gdai_chat_media_signature($id,$expires),$signature)
    && gdai_query("SELECT 1 FROM files f JOIN jobs j ON j.id=f.job AND j.owner=f.owner
        WHERE f.id=? AND f.owner=1 AND f.deleted=0 AND f.slot LIKE 'result:%'
        AND f.mime LIKE 'video/%' AND j.request_id LIKE 'gdchat-%'", [$id])->fetchColumn();
if ($signed) {
    header('Referrer-Policy: no-referrer');
    header('Cache-Control: private, no-store');
} else {
    gdai_session();
    if (!gdai_authenticated()) {
        http_response_code(401);
        exit;
    }
    session_write_close();
}
$file = $id ? gdai_query('SELECT name,mime,storage FROM files WHERE owner=1 AND id=? AND deleted=0', [$id])->fetch() : false;
$path = $file ? gdai_directory().'/media/'.$file['storage'] : '';
if (!$path || !is_file($path) || !($stream = fopen($path, 'rb'))) {
    http_response_code(404);
    exit;
}
$size = filesize($path);
$from = 0;
$to = $size - 1;
$range = $_SERVER['HTTP_RANGE'] ?? '';
if ($range !== '') {
    if (!preg_match('/^bytes=(\d{0,14})-(\d{0,14})$/D', $range, $matches) || ($matches[1] === '' && $matches[2] === '')) {
        header('Content-Range: bytes */'.$size, true, 416);
        exit;
    }
    if ($matches[1] === '') {
        $from = max(0, $size-(int)$matches[2]);
    } else {
        $from = (int)$matches[1];
        $to = $matches[2] === '' ? $to : min($to, (int)$matches[2]);
    }
    if ($from>$to) {
        header('Content-Range: bytes */'.$size, true, 416);
        exit;
    }
    header('Content-Range: bytes '.$from.'-'.$to.'/'.$size, true, 206);
}
$length = $to-$from+1;
$mode = isset($_GET['download']) ? 'attachment' : 'inline';
header('Content-Type: '.$file['mime']);
header('Content-Disposition: '.$mode."; filename=\"studio-file\"; filename*=UTF-8''".rawurlencode($file['name']));
header('Accept-Ranges: bytes');
header('Content-Length: '.$length);
if ($_SERVER['REQUEST_METHOD'] === 'HEAD') {
    exit;
}
fseek($stream, $from);
while ($length>0 && !feof($stream) && !connection_aborted()) {
    $chunk = fread($stream, min(65536,$length));
    if ($chunk === false || $chunk === '') {
        break;
    }
    echo $chunk;
    $length -= strlen($chunk);
}
fclose($stream);
