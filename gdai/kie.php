<?php
declare(strict_types=1);

require_once __DIR__.'/store.php';
require_once __DIR__.'/models.php';

final class GdaiKieError extends RuntimeException
{
    public function __construct(public readonly bool $uncertain, public readonly int $http)
    {
        parent::__construct('KIE API request failed');
    }

    public function userMessage(): string
    {
        return match ($this->http) {
            401,403=>'KIE hat den API-Schlüssel abgelehnt. Prüfe den Schlüssel und die Modellfreigabe.',
            402=>'Das KIE-Guthaben reicht für diesen Auftrag nicht aus.',
            400,422=>'KIE hat die Eingaben abgelehnt. Prüfe Modell, Einstellungen und Referenzen.',
            429=>'KIE erhält gerade zu viele Anfragen. Versuche es später erneut.',
            default=>'KIE ist gerade nicht erreichbar. Versuche es später erneut.',
        };
    }
}

function gdai_kie(string $endpoint, ?array $body = null, bool $upload = false): mixed
{
    $key = gdai_key();
    if ($key === '') {
        throw new GdaiKieError(false, 401);
    }
    $url = ($upload ? 'https://kieai.redpandaai.co' : 'https://api.kie.ai').$endpoint;
    $request = curl_init($url);
    $headers = ['Authorization: Bearer '.$key,'Accept: application/json'];
    if ($body !== null) {
        if (!$upload) {
            $headers[] = 'Content-Type: application/json';
        }
        curl_setopt($request, CURLOPT_POSTFIELDS, $upload ? $body : json_encode($body, JSON_THROW_ON_ERROR));
    }
    curl_setopt_array($request, [
        CURLOPT_RETURNTRANSFER=>true,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_CONNECTTIMEOUT=>8,
        CURLOPT_TIMEOUT=>$upload ? 30 : 15,CURLOPT_HTTPHEADER=>$headers,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,
    ]);
    $content = curl_exec($request);
    $http = (int)curl_getinfo($request, CURLINFO_RESPONSE_CODE);
    curl_close($request);
    $json = is_string($content) ? json_decode($content, true) : null;
    $status = $http >= 400 ? $http : (int)($json['code'] ?? 0);
    if ($status !== 200 || !is_array($json) || !array_key_exists('data', $json)) {
        $knownReject = in_array($status, [400,401,402,403,404,422,429], true);
        throw new GdaiKieError(!$knownReject, $status);
    }
    return $json['data'];
}

function gdai_credit(bool $refresh = false): ?float
{
    if (gdai_key() === '') {
        return null;
    }
    $entry = gdai_query("SELECT value,until FROM cache WHERE key='credit'")->fetch();
    if (!$refresh && $entry && $entry['until']>time()) {
        return is_numeric($entry['value']) ? (float)$entry['value'] : null;
    }
    $data = gdai_kie('/api/v1/chat/credit');
    if (!is_numeric($data)) {
        return null;
    }
    gdai_query("INSERT INTO cache VALUES('credit',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,until=excluded.until", [(string)$data,time()+30]);
    return (float)$data;
}

function gdai_media_type(string $mime): ?array
{
    return [
        'image/png'=>['image','png'],'image/jpeg'=>['image','jpg'],'image/webp'=>['image','webp'],'image/avif'=>['image','avif'],
        'video/mp4'=>['video','mp4'],'video/webm'=>['video','webm'],'video/quicktime'=>['video','mov'],
        'audio/mpeg'=>['audio','mp3'],'audio/mp4'=>['audio','m4a'],'audio/x-m4a'=>['audio','m4a'],
        'audio/wav'=>['audio','wav'],'audio/x-wav'=>['audio','wav'],'audio/ogg'=>['audio','ogg'],'audio/flac'=>['audio','flac'],
    ][$mime] ?? null;
}

function gdai_public_target(string $url): array
{
    $parts = parse_url($url);
    $host = strtolower($parts['host'] ?? '');
    if (($parts['scheme'] ?? '') !== 'https' || isset($parts['user']) || isset($parts['pass'])
        || (($parts['port'] ?? 443) !== 443) || filter_var($host, FILTER_VALIDATE_IP)
        || !preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/D', $host) || preg_match('/[[:cntrl:]\\\\]/', $url)) {
        throw new RuntimeException('Invalid media target');
    }
    foreach (gethostbynamel($host) ?: [] as $address) {
        if (filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_GLOBAL_RANGE)) {
            return [$host,$address];
        }
    }
    throw new RuntimeException('No public address for media');
}

function gdai_download(string $url, string $target, int $limit = 100 * 1024 * 1024, array $allowedHosts = []): string
{
    for ($hop=0; $hop<4; $hop++) {
        if ($allowedHosts && !in_array(strtolower((string)parse_url($url, PHP_URL_HOST)), $allowedHosts, true)) {
            throw new RuntimeException('Unexpected media host');
        }
        [$host,$address] = gdai_public_target($url);
        $file = fopen($target, 'wb');
        if (!$file) {
            throw new RuntimeException('Could not open archive file');
        }
        $bytes = 0;
        $redirect = '';
        $request = curl_init($url);
        curl_setopt_array($request, [
            CURLOPT_RESOLVE=>[$host.':443:'.$address],CURLOPT_PROXY=>'',CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,
            CURLOPT_CONNECTTIMEOUT=>6,CURLOPT_TIMEOUT=>24,CURLOPT_FOLLOWLOCATION=>false,
            CURLOPT_HEADERFUNCTION=>function ($request, string $header) use (&$redirect): int {
                if (stripos($header, 'Location:') === 0) {
                    $redirect = trim(substr($header, 9));
                }
                return strlen($header);
            },
            CURLOPT_WRITEFUNCTION=>function ($request, string $buffer) use ($file, &$bytes, $limit): int {
                $bytes += strlen($buffer);
                return $bytes <= $limit ? (int)fwrite($file, $buffer) : 0;
            },
        ]);
        try {
            $ok = curl_exec($request);
            $status = (int)curl_getinfo($request, CURLINFO_RESPONSE_CODE);
        } finally {
            curl_close($request);
            fclose($file);
        }
        if ($ok && $status === 200 && $bytes>0) {
            return (string)(new finfo(FILEINFO_MIME_TYPE))->file($target);
        }
        if (!$ok || $status<300 || $status>=400 || !str_starts_with($redirect, 'https://')) {
            break;
        }
        $url = $redirect;
    }
    throw new RuntimeException('Media download failed');
}

function gdai_callback_token(array $job): string
{
    return hash_hmac('sha256', 'gdai:'.$job['id'].':'.$job['owner'].':'.$job['request_id'], gdai_key());
}

function gdai_callback_url(array $job): string
{
    $site = getenv('GDAI_PUBLIC_URL') ?: 'https://geringdigital.de/gdai/';
    return rtrim($site, '/').'/callback.php?job='.$job['id'].'&token='.gdai_callback_token($job);
}

function gdai_results(array $data): array
{
    $result = $data['resultJson'] ?? [];
    if (is_string($result)) {
        $result = json_decode($result, true);
    }
    $urls = is_array($result['resultUrls'] ?? null) ? $result['resultUrls'] : [];
    foreach ([$result['sunoData'] ?? [], $result['data'] ?? [], $data['response']['sunoData'] ?? []] as $tracks) {
        foreach (is_array($tracks) ? $tracks : [] as $track) {
            if (is_array($track)) {
                $urls[] = $track['audio_url'] ?? $track['audioUrl'] ?? null;
            }
        }
    }
    return array_slice(array_values(array_unique(array_filter($urls, fn($url)=>is_string($url) && $url !== ''))), 0, 8);
}

function gdai_archive(array $job, array $urls): void
{
    $size = count($urls);
    foreach ($urls as $index=>$url) {
        $slot = 'result:'.$index;
        if (gdai_query('SELECT id FROM files WHERE job=? AND slot=?', [$job['id'],$slot])->fetchColumn()) {
            continue;
        }
        $storage = bin2hex(random_bytes(20));
        $target = gdai_directory().'/media/'.$storage;
        try {
            $mime = gdai_download($url, $target);
            $type = gdai_media_type($mime);
            $expected = $job['category'] === 'music' ? 'audio' : $job['category'];
            if (!$type || $type[0] !== $expected) {
                throw new RuntimeException('Unexpected media type');
            }
            $name = ['image'=>'Bild','video'=>'Video','audio'=>'Audio','music'=>'Musik'][$job['category']].' '.$job['id'];
            $name .= $size>1 ? ' · '.($index+1) : '';
            gdai_query('INSERT INTO files(owner,project,job,slot,category,name,mime,storage) VALUES(?,?,?,?,?,?,?,?)',
                [$job['owner'],$job['project'],$job['id'],$slot,$job['category'],$name.'.'.$type[1],$mime,$storage]);
        } catch (Throwable $error) {
            @unlink($target);
            throw $error;
        }
    }
}

function gdai_refresh(array $job, int $delay = 9): void
{
    if (!$job['provider_id'] || gdai_key() === '' || !in_array($job['status'], ['queued','running','archiving'], true)) {
        return;
    }
    $lock = fopen(gdai_directory().'/refresh-'.($job['id'] % 32).'.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) {
        return;
    }
    try {
        $now = time();
        $claim = gdai_query("UPDATE jobs SET checked=? WHERE id=? AND checked<=? AND status IN ('queued','running','archiving')",
            [$now,$job['id'],$now-$delay]);
        if (!$claim->rowCount()) {
            return;
        }
        $data = gdai_kie('/api/v1/jobs/recordInfo?taskId='.rawurlencode($job['provider_id']));
        if (!is_array($data)) {
            return;
        }
        $credits = is_numeric($data['creditsConsumed'] ?? null) ? (float)$data['creditsConsumed'] : null;
        switch ($data['state'] ?? '') {
            case 'success':
                gdai_query("UPDATE jobs SET status='archiving',spent=COALESCE(?,spent),message='' WHERE id=?", [$credits,$job['id']]);
                $urls = gdai_results($data);
                if (!$urls) {
                    gdai_query("UPDATE jobs SET message='KIE meldet Erfolg. Es ist noch keine Ergebnisdatei verfügbar.' WHERE id=?", [$job['id']]);
                    return;
                }
                gdai_archive($job, $urls);
                gdai_query("UPDATE jobs SET status='done',progress=100,message='' WHERE id=?", [$job['id']]);
                gdai_query("DELETE FROM cache WHERE key='credit'");
                break;
            case 'fail':
                gdai_query("UPDATE jobs SET status='failed',spent=COALESCE(?,spent),message=? WHERE id=?",
                    [$credits,'KIE konnte diesen Auftrag nicht abschließen. Details stehen in deinen KIE-Logs.',$job['id']]);
                gdai_query("DELETE FROM cache WHERE key='credit'");
                break;
            case 'waiting':
            case 'queuing':
            case 'generating':
                $progress = is_numeric($data['progress'] ?? null) ? min(100,max(0,(int)$data['progress'])) : null;
                gdai_query('UPDATE jobs SET status=?,progress=?,message=\'\' WHERE id=?',
                    [$data['state']==='generating' ? 'running' : 'queued',$progress,$job['id']]);
                break;
        }
    } catch (Throwable $error) {
        gdai_query("UPDATE jobs SET message=? WHERE id=?", [$error instanceof GdaiKieError ? $error->userMessage()
            : 'Ablage vorübergehend fehlgeschlagen. Das Studio versucht es erneut.',$job['id']]);
    } finally {
        fclose($lock);
    }
}

function gdai_pending(?int $owner = null): void
{
    $time = time();
    $scope = $owner === null ? '' : ' AND owner='.$owner;
    gdai_query("UPDATE jobs SET status='unknown',message=? WHERE status='submitting' AND created<?".$scope,
        ['Keine Auftragsbestätigung. Prüfe die KIE-Logs, bevor du den Auftrag erneut startest.',$time-240]);
    gdai_query("UPDATE jobs SET status='failed',message='Der Auftrag ist bei KIE abgelaufen.' WHERE status IN ('queued','running','archiving') AND created<?".$scope, [$time-14*86400]);
    foreach (gdai_query("SELECT * FROM jobs WHERE status IN ('queued','running','archiving') AND checked<=?".$scope.' ORDER BY checked,id LIMIT 2', [$time-9])->fetchAll() as $job) {
        gdai_refresh($job);
    }
}
