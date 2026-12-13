<?php
declare(strict_types=1);

require_once __DIR__.'/auth.php';
gdai_headers();
gdai_session();

function gdai_archive_write($stream, string $data): void
{
    $length = strlen($data);
    for ($offset=0; $offset<$length;) {
        $written = fwrite($stream, substr($data,$offset));
        if (!$written) {
            throw new RuntimeException('Archive write failed');
        }
        $offset += $written;
    }
}

// Uncompressed classic ZIP. No optional PHP ZIP extension is required.
// Temporary storage is deleted automatically when the stream is closed.
function gdai_archive_entry($archive, $source, string $name, int $created, array &$central): void
{
    $size = fstat($source)['size'];
    $offset = ftell($archive);
    if ($size > 0xffffffff || $offset + $size + strlen($name) + 128 > 0xffffffff || count($central)>=65535) {
        throw new GdaiError(422, 'Das ZIP wäre zu groß. Bitte lade kleinere Dateigruppen herunter (maximal 4 GB je ZIP).');
    }
    $hash = hash_init('crc32b');
    if (hash_update_stream($hash,$source)!==$size || !rewind($source)) {
        throw new RuntimeException('Media read failed');
    }
    $crc = (int)hexdec(hash_final($hash));
    $date = getdate(max(315532800,$created));
    $dosTime = ($date['hours']<<11)|($date['minutes']<<5)|intdiv($date['seconds'],2);
    $dosDate = ((min(2107,$date['year'])-1980)<<9)|($date['mon']<<5)|$date['mday'];
    $flags = 0x0800; // UTF-8 filenames
    gdai_archive_write($archive,pack('VvvvvvVVVvv',0x04034b50,20,$flags,0,$dosTime,$dosDate,$crc,$size,$size,strlen($name),0).$name);
    if (stream_copy_to_stream($source,$archive)!==$size) {
        throw new RuntimeException('Media copy failed');
    }
    $central[] = pack('VvvvvvvVVVvvvvvVV',0x02014b50,20,20,$flags,0,$dosTime,$dosDate,$crc,$size,$size,strlen($name),0,0,0,0,0,$offset).$name;
}

try {
    if (!gdai_authenticated()) {
        throw new GdaiError(401,'Bitte melde dich erneut im Studio an.');
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        throw new GdaiError(405,'Diese Anfrage wird nicht unterstützt.');
    }
    gdai_csrf($_POST['token'] ?? null);
    session_write_close();
    $raw = json_decode(is_string($_POST['ids'] ?? null) ? $_POST['ids'] : '',true);
    $ids = gdai_file_ids(is_array($raw) ? $raw : []);
    $archive = tmpfile();
    if (!$archive) {
        throw new RuntimeException('Temporary archive unavailable');
    }
    $central = [];
    foreach ($ids as $id) {
        $file = gdai_query("SELECT f.id,f.name,f.mime,f.storage,f.category,f.project,j.model,j.prompt,j.created,j.options
            FROM files f JOIN jobs j ON j.id=f.job AND j.owner=f.owner
            WHERE f.owner=1 AND f.id=? AND f.deleted=0 AND f.slot LIKE 'result:%'",[$id])->fetch();
        if (!$file || !($source = @fopen(gdai_directory().'/media/'.$file['storage'],'rb'))) {
            throw new GdaiError(404,'Eine ausgewählte Datei ist nicht mehr verfügbar.');
        }
        // Prefix every filename with its database ID; strip path separators and Windows reserved characters.
        $safe = str_replace(['/',chr(92),':','*','?','"','<','>','|'], '_', $file['name']);
        $name = $id.'-'.rtrim($safe,". ");
        try {
            gdai_archive_entry($archive,$source,'medien/'.$name,(int)$file['created'],$central);
        } finally {
            fclose($source);
        }
        unset($file['storage']);
        $file['archive_file'] = 'medien/'.$name;
        $file['created_utc'] = gmdate(DATE_ATOM,(int)$file['created']);
        $file['options'] = json_decode($file['options'],true);
        $metadata = fopen('php://temp','w+b');
        try {
            gdai_archive_write($metadata,json_encode($file,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR));
            rewind($metadata);
            gdai_archive_entry($archive,$metadata,'details/'.$id.'.json',(int)$file['created'],$central);
        } finally {
            fclose($metadata);
        }
    }
    $start = ftell($archive);
    $size = array_sum(array_map('strlen',$central));
    if ($start+$size+22>0xffffffff) {
        throw new GdaiError(422,'Das ZIP wäre zu groß. Bitte lade kleinere Dateigruppen herunter.');
    }
    foreach ($central as $entry) gdai_archive_write($archive,$entry);
    gdai_archive_write($archive,pack('VvvvvVVv',0x06054b50,0,0,count($central),count($central),$size,$start,0));
    $length = ftell($archive);
    rewind($archive);
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="gdai-medien-'.gmdate('Ymd-His').'.zip"');
    header('Content-Length: '.$length);
    fpassthru($archive);
    fclose($archive);
} catch (GdaiError $error) {
    http_response_code($error->status);
    header('Content-Type: text/plain; charset=utf-8');
    echo $error->getMessage();
} catch (Throwable $error) {
    error_log('GD AI Studio archive: '.get_class($error));
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Das ZIP konnte nicht erstellt werden. Bitte versuche eine kleinere Auswahl.';
}
