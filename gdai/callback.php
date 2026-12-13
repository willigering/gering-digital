<?php
declare(strict_types=1);

require_once __DIR__.'/kie.php';
gdai_headers();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit;
}
$id = filter_var($_GET['job'] ?? '', FILTER_VALIDATE_INT, ['options'=>['min_range'=>1]]);
$token = $_GET['token'] ?? '';
if (!$id || !is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token) || gdai_key() === '') {
    http_response_code(404);
    exit;
}
$job = gdai_query('SELECT * FROM jobs WHERE id=?', [$id])->fetch();
if (!$job || !hash_equals(gdai_callback_token($job), $token)) {
    http_response_code(404);
    exit;
}
gdai_refresh($job, 3);
gdai_json(['ok'=>true]);
