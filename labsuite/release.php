<?php
declare(strict_types=1);

/**
 * Liest das neueste veröffentlichte LabSuite-Release.
 * Version, Download-URL, Größe und SHA-256 kommen aus derselben Antwort.
 * latest/download wird nicht mit einer Prüfsumme kombiniert.
 */

function labsuite_release_laden(string $cacheDatei, ?callable $holen = null, ?string $standDatei = null): array
{
    $holen ??= 'labsuite_http_holen';
    $json = $holen('https://api.github.com/repos/willigering/LabSuite/releases/latest');
    if (is_string($json) && $json !== '') {
        $vorab = labsuite_release_aus_json($json);
        $texte = [];
        foreach (['installer' => 'LabSuite-Setup.exe', 'portable' => 'LabSuite-Windows.zip'] as $feld => $name) {
            $url = (string)($vorab[$feld]['sidecarUrl'] ?? '');
            if ($url === '') {
                continue;
            }
            $text = $holen($url);
            if (is_string($text) && $text !== '') {
                $texte[$name . '.sha256'] = $text;
            }
        }
        $fertig = labsuite_release_aus_json($json, $texte);
        if (!empty($fertig['ok'])) {
            labsuite_cache_schreiben($cacheDatei, $fertig);
            return $fertig;
        }
    }
    $cache = labsuite_cache_lesen($cacheDatei);
    if ($cache === null && is_string($standDatei) && $standDatei !== '') {
        $cache = labsuite_cache_lesen($standDatei);
    }
    if ($cache !== null) {
        $cache['ausCache'] = true;
        $cache['hinweis'] = 'Die Live-Abfrage ist gerade nicht erreichbar. Angezeigt wird der zuletzt gelesene Stand.';
        return $cache;
    }
    return labsuite_release_aus_json(null);
}

function labsuite_release_aus_json(?string $json, array $sidecarTexte = []): array
{
    $leer = [
        'ok' => false,
        'version' => '',
        'tag' => '',
        'hinweis' => 'Die Release-Angaben sind gerade nicht verfügbar.',
        'ausCache' => false,
        'installer' => null,
        'portable' => null,
    ];
    if ($json === null || trim($json) === '') {
        return $leer;
    }
    try {
        $daten = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        $leer['hinweis'] = 'Die Release-Angaben ließen sich nicht lesen.';
        return $leer;
    }
    if (!is_array($daten)) {
        $leer['hinweis'] = 'Die Release-Angaben ließen sich nicht lesen.';
        return $leer;
    }
    if (!empty($daten['prerelease'])) {
        $leer['hinweis'] = 'Es liegt kein veröffentlichtes Release vor.';
        return $leer;
    }
    $tag = (string)($daten['tag_name'] ?? '');
    $version = $tag;
    if (strlen($version) > 1 && ($version[0] === 'v' || $version[0] === 'V') && ctype_digit($version[1])) {
        $version = substr($version, 1);
    }
    $assets = [];
    foreach ($daten['assets'] ?? [] as $asset) {
        if (is_array($asset) && ($asset['name'] ?? '') !== '') {
            $assets[(string)$asset['name']] = $asset;
        }
    }
    $installer = labsuite_asset($assets, 'LabSuite-Setup.exe', $sidecarTexte);
    $portable = labsuite_asset($assets, 'LabSuite-Windows.zip', $sidecarTexte);
    if ($installer === null || $portable === null || $version === '') {
        $leer['version'] = $version;
        $leer['tag'] = $tag;
        $leer['hinweis'] = 'Für dieses Release fehlen passende Dateien.';
        return $leer;
    }
    $hinweis = '';
    if (!empty($installer['konflikt']) || !empty($portable['konflikt'])) {
        $hinweis = 'Mindestens eine Prüfsumme widerspricht sich. Die betroffene Prüfsumme wird nicht angezeigt.';
    }
    return [
        'ok' => true,
        'version' => $version,
        'tag' => $tag,
        'hinweis' => $hinweis,
        'ausCache' => false,
        'installer' => $installer,
        'portable' => $portable,
    ];
}

function labsuite_asset(array $assets, string $name, array $sidecarTexte): ?array
{
    if (!isset($assets[$name]) || !is_array($assets[$name])) {
        return null;
    }
    $asset = $assets[$name];
    $url = (string)($asset['browser_download_url'] ?? '');
    if (!labsuite_download_url_ok($url, $name)) {
        return null;
    }
    $bytes = (int)($asset['size'] ?? 0);
    $sidecarUrl = '';
    $sidecarName = $name . '.sha256';
    if (isset($assets[$sidecarName]['browser_download_url'])) {
        $kandidat = (string)$assets[$sidecarName]['browser_download_url'];
        if (labsuite_download_url_ok($kandidat, $sidecarName)) {
            $sidecarUrl = $kandidat;
        }
    }
    $digest = labsuite_sha_aus_digest((string)($asset['digest'] ?? ''));
    $seite = labsuite_sha_aus_text($sidecarTexte[$sidecarName] ?? null);
    $konflikt = $digest !== '' && $seite !== '' && strcasecmp($digest, $seite) !== 0;
    return [
        'name' => $name,
        'url' => $url,
        'bytes' => $bytes,
        'groesse' => $bytes > 0 ? labsuite_groesse($bytes) : '',
        'sha256' => $konflikt ? '' : ($digest !== '' ? $digest : $seite),
        'konflikt' => $konflikt,
        'sidecarUrl' => $sidecarUrl,
    ];
}

function labsuite_download_url_ok(string $url, string $name): bool
{
    $prefix = 'https://github.com/willigering/LabSuite/releases/download/';
    if (!str_starts_with($url, $prefix)) {
        return false;
    }
    $rest = substr($url, strlen($prefix));
    return (bool)preg_match('#^[^/]+/' . preg_quote($name, '#') . '$#', $rest);
}

function labsuite_sha_aus_digest(string $digest): string
{
    $digest = trim($digest);
    if (str_starts_with(strtolower($digest), 'sha256:')) {
        $digest = trim(substr($digest, 7));
    }
    return labsuite_hex($digest);
}

function labsuite_sha_aus_text(?string $text): string
{
    if ($text === null || trim($text) === '') {
        return '';
    }
    $zeile = preg_split('/\R/', trim($text))[0] ?? '';
    $token = preg_split('/\s+/', trim($zeile))[0] ?? '';
    return labsuite_hex($token);
}

function labsuite_hex(string $text): string
{
    $text = strtolower(trim($text));
    return preg_match('/^[0-9a-f]{64}$/', $text) === 1 ? $text : '';
}

function labsuite_groesse(int $bytes): string
{
    $mb = $bytes / 1048576;
    if ($mb >= 10) {
        return number_format($mb, 1, ',', '') . ' MB';
    }
    if ($mb >= 0.1) {
        return number_format($mb, 1, ',', '') . ' MB';
    }
    $kb = max(1, (int)ceil($bytes / 1024));
    return $kb . ' KB';
}

function labsuite_http_holen(string $url): ?string
{
    $erlaubt = str_starts_with($url, 'https://api.github.com/repos/willigering/LabSuite/')
        || str_starts_with($url, 'https://github.com/willigering/LabSuite/releases/download/');
    if (!$erlaubt) {
        return null;
    }
    $kopf = "User-Agent: DEV-Suite-Website\r\nAccept: application/vnd.github+json\r\nX-GitHub-Api-Version: 2022-11-28\r\n";
    $context = stream_context_create([
        'http' => [
            'timeout' => 8,
            'header' => $kopf,
            'ignore_errors' => true,
        ],
    ]);
    $text = @file_get_contents($url, false, $context);
    if (!is_string($text) || $text === '') {
        return null;
    }
    $status = 0;
    foreach ($http_response_header ?? [] as $zeile) {
        if (preg_match('#^HTTP/\S+\s+(\d+)#', $zeile, $treffer)) {
            $status = (int)$treffer[1];
        }
    }
    return $status >= 200 && $status < 300 ? $text : null;
}

function labsuite_cache_schreiben(string $datei, array $release): void
{
    $ordner = dirname($datei);
    if (!is_dir($ordner) || !is_writable($ordner)) {
        return;
    }
    $kopie = $release;
    unset($kopie['ausCache']);
    $json = json_encode($kopie, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if (!is_string($json)) {
        return;
    }
    $tmp = $datei . '.tmp';
    if (@file_put_contents($tmp, $json, LOCK_EX) === false) {
        return;
    }
    @rename($tmp, $datei);
}

function labsuite_cache_lesen(string $datei): ?array
{
    if (!is_file($datei)) {
        return null;
    }
    $json = @file_get_contents($datei);
    if (!is_string($json) || $json === '') {
        return null;
    }
    try {
        $daten = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        return null;
    }
    if (!is_array($daten) || empty($daten['ok'])) {
        return null;
    }
    if (!labsuite_cache_asset_ok($daten['installer'] ?? null, 'LabSuite-Setup.exe')
        || !labsuite_cache_asset_ok($daten['portable'] ?? null, 'LabSuite-Windows.zip')) {
        return null;
    }
    $daten['installer']['sha256'] = labsuite_hex((string)$daten['installer']['sha256']);
    $daten['portable']['sha256'] = labsuite_hex((string)$daten['portable']['sha256']);
    return $daten;
}

function labsuite_cache_asset_ok(mixed $asset, string $name): bool
{
    if (!is_array($asset)) {
        return false;
    }
    if (!labsuite_download_url_ok((string)($asset['url'] ?? ''), $name)) {
        return false;
    }
    $hash = trim((string)($asset['sha256'] ?? ''));
    return $hash === '' || labsuite_hex($hash) !== '';
}
