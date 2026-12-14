<?php
declare(strict_types=1);

final class GdaiError extends RuntimeException
{
    public function __construct(public readonly int $status, string $message)
    {
        parent::__construct($message);
    }
}

function gdai_headers(): void
{
    ini_set('display_errors', '0');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
    header('X-Frame-Options: DENY');
    header("Content-Security-Policy: default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: https://static.aiquickdraw.com/elevenlabs/voice/; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
}

function gdai_json(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function gdai_setting(string $name, int $default, int $max): int
{
    $configured = getenv($name);
    return $configured !== false && ctype_digit($configured) ? min($max, max(1, (int)$configured)) : $default;
}

function gdai_secret(string $env, string $pathEnv, string $name): string
{
    $environment = getenv($env);
    if ($environment !== false && trim($environment) !== '') {
        return trim($environment);
    }
    $configured = getenv($pathEnv) ?: dirname(__DIR__, 2).'/gdai-private/'.$name;
    $site = realpath(dirname(__DIR__));
    $webroot = (string)($_SERVER['DOCUMENT_ROOT'] ?? '');
    $docroot = $webroot !== '' ? (realpath($webroot) ?: $site) : $site;
    $file = @realpath($configured);
    if (!$file || !is_readable($file) || !is_file($file) || filesize($file)>4096
        || str_starts_with($file, $site.DIRECTORY_SEPARATOR)
        || str_starts_with($file, $docroot.DIRECTORY_SEPARATOR)) {
        return '';
    }
    return trim((string)file_get_contents($file));
}

function gdai_key(): string
{
    return gdai_secret('KIE_API_KEY', 'GDAI_KEY_FILE', 'kie.key');
}

function gdai_directory(): string
{
    static $path;
    if ($path !== null) {
        return $path;
    }
    $override = in_array(PHP_SAPI, ['cli','cli-server'], true) ? getenv('GDAI_DATA_DIR') : false;
    $path = $override ?: dirname(__DIR__).'/data/gdai';
    if (!is_dir($path) && !@mkdir($path, 0700, true) && !is_dir($path)) {
        throw new RuntimeException('Studio storage could not be created');
    }
    if (!is_dir($path.'/media') && !@mkdir($path.'/media', 0700) && !is_dir($path.'/media')) {
        throw new RuntimeException('Studio media storage could not be created');
    }
    return $path;
}

function gdai_db(): PDO
{
    static $db;
    if ($db) {
        return $db;
    }
    $db = new PDO('sqlite:'.gdai_directory().'/studio.sqlite', null, null, [
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,
    ]);
    $db->exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
    $db->exec(<<<'SQL'
        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY, owner INTEGER NOT NULL, name TEXT NOT NULL, UNIQUE(owner,name COLLATE NOCASE)
        );
        CREATE TABLE IF NOT EXISTS jobs (
            id INTEGER PRIMARY KEY, owner INTEGER NOT NULL, request_id TEXT NOT NULL, project INTEGER REFERENCES projects(id),
            category TEXT NOT NULL, model TEXT NOT NULL, prompt TEXT NOT NULL, options TEXT NOT NULL, status TEXT NOT NULL,
            provider_id TEXT UNIQUE, estimate REAL, spent REAL, progress INTEGER, message TEXT NOT NULL DEFAULT '',
            created INTEGER NOT NULL, checked INTEGER NOT NULL DEFAULT 0, UNIQUE(owner,request_id)
        );
        CREATE INDEX IF NOT EXISTS jobs_owner_created ON jobs(owner,created);
        CREATE TABLE IF NOT EXISTS hidden_history (job INTEGER PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE);
        CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY, owner INTEGER NOT NULL, project INTEGER REFERENCES projects(id),
            job INTEGER NOT NULL REFERENCES jobs(id), slot TEXT NOT NULL, category TEXT NOT NULL,
            name TEXT NOT NULL, mime TEXT NOT NULL, storage TEXT NOT NULL UNIQUE,
            favorite INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE(job,slot)
        );
        CREATE INDEX IF NOT EXISTS files_owner_project ON files(owner,project);
        CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value TEXT NOT NULL, until INTEGER NOT NULL);
        SQL);
    return $db;
}

function gdai_query(string $sql, array $values = []): PDOStatement
{
    $query = gdai_db()->prepare($sql);
    $query->execute($values);
    return $query;
}

function gdai_transaction(callable $work): mixed
{
    gdai_db()->exec('BEGIN IMMEDIATE');
    try {
        $result = $work();
        gdai_db()->exec('COMMIT');
        return $result;
    } catch (Throwable $error) {
        gdai_db()->exec('ROLLBACK');
        throw $error;
    }
}

function gdai_project(int $owner, mixed $raw): ?int
{
    if ($raw === null || $raw === '') {
        return null;
    }
    $id = filter_var($raw, FILTER_VALIDATE_INT, ['options'=>['min_range'=>1]]);
    if (!$id || !gdai_query('SELECT id FROM projects WHERE owner=? AND id=?', [$owner,$id])->fetchColumn()) {
        throw new GdaiError(404, 'Projekt nicht gefunden.');
    }
    return $id;
}

function gdai_name(mixed $value): string
{
    $name = is_string($value) ? trim($value) : '';
    if ($name === '' || strlen($name)>200 || preg_match('/[[:cntrl:]\/\\\\]/u', $name)) {
        throw new GdaiError(422, 'Bitte gib einen gültigen Namen ein (bis zu 200 Bytes).');
    }
    return $name;
}

function gdai_job(int $owner, int $id): ?array
{
    $job = gdai_query('SELECT id,project,category,model,prompt,options,status,estimate,spent,progress,message,created
        FROM jobs WHERE owner=? AND id=?', [$owner,$id])->fetch();
    if (!$job) {
        return null;
    }
    $job['options'] = json_decode($job['options'], true, 16, JSON_THROW_ON_ERROR);
    $job['references'] = gdai_query("SELECT id, name, mime, substr(slot, 5, instr(substr(slot, 5), ':')-1) AS role
        FROM files WHERE job=? AND owner=? AND slot LIKE 'ref:%' AND deleted=0 ORDER BY id", [$id,$owner])->fetchAll();
    return $job;
}

function gdai_snapshot(int $owner): array
{
    $jobs = gdai_query("SELECT id FROM jobs WHERE owner=?
        AND id NOT IN (SELECT job FROM hidden_history) AND (
            status IN ('submitting','queued','running','archiving','unknown') OR id IN (
                SELECT id FROM jobs WHERE owner=? AND id NOT IN (SELECT job FROM hidden_history)
                ORDER BY id DESC LIMIT 100
            )) ORDER BY id DESC", [$owner,$owner])->fetchAll(PDO::FETCH_COLUMN);
    return [
        'hasPending'=> (bool)gdai_query("SELECT 1 FROM jobs WHERE owner=?
            AND status IN ('queued','running','archiving') LIMIT 1", [$owner])->fetchColumn(),
        'projects'=>gdai_query('SELECT id,name FROM projects WHERE owner=? ORDER BY name COLLATE NOCASE', [$owner])->fetchAll(),
        'jobs'=>array_map(fn($id)=>gdai_job($owner, (int)$id), $jobs),
        'files'=>gdai_query("SELECT f.id,f.project,f.job,f.category,f.name,f.mime,f.favorite,
            j.model,j.prompt,j.created FROM files f JOIN jobs j ON j.id=f.job AND j.owner=f.owner
            WHERE f.owner=? AND f.slot LIKE 'result:%' AND f.deleted=0 ORDER BY f.id DESC", [$owner])->fetchAll(),
    ];
}


function gdai_file_ids(array $raw): array
{
    $ids = [];
    foreach ($raw as $value) {
        $id = filter_var($value, FILTER_VALIDATE_INT, ['options'=>['min_range'=>1]]);
        if ($id === false) {
            throw new GdaiError(422, 'Ungültige Dateiauswahl.');
        }
        $ids[$id] = $id;
    }
    if (!$ids) {
        throw new GdaiError(422, 'Wähle mindestens eine Datei aus.');
    }
    return array_values($ids);
}
