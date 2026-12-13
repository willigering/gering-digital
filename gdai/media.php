<?php
declare(strict_types=1);

require_once __DIR__.'/auth.php';
gdai_headers();
gdai_session();
if (!gdai_authenticated()) {
    http_response_code(401);
    exit;
}
session_write_close();

if (!in_array($_SERVER['REQUEST_METHOD'], ['GET','HEAD'], true)) {
    http_response_code(405);
    exit;
}
$id = filter_var($_GET['id'] ?? '', FILTER_VALIDATE_INT, ['options'=>['min_range'=>1]]);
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
