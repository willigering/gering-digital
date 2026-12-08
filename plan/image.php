<?php
require __DIR__.'/auth.php';

header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');

function image_error(int $status, string $message): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error'=>$message]);
    exit;
}

if (!plan_logged()) image_error(401, 'Bitte zuerst anmelden.');
$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET','POST'], true)) image_error(405, 'Methode nicht erlaubt.');
if ($method === 'POST' && !hash_equals(csrf(), (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) {
    image_error(403, 'Ungültige Anfrage. Bitte Seite neu laden.');
}

$pdo = db();
try {
    plan_schema($pdo);
    if ($method === 'GET') {
        $id = $_GET['id'] ?? '';
        if (!is_string($id) || !preg_match('/\A[a-f0-9]{32}\z/', $id)) image_error(404, 'Bild nicht gefunden.');
        $find = $pdo->prepare('SELECT mime, content FROM plan_images WHERE id=?');
        $find->execute([$id]);
        $image = $find->fetch(PDO::FETCH_ASSOC);
        if (!$image) image_error(404, 'Bild nicht gefunden.');
        header("Content-Security-Policy: default-src 'none'; sandbox");
        header('Content-Type: '.$image['mime']);
        header('Content-Length: '.strlen($image['content']));
        echo $image['content'];
        exit;
    }

    $project = $_POST['project_id'] ?? '';
    $caption = $_POST['caption'] ?? '';
    $upload = $_FILES['image'] ?? [];
    if (!is_string($project) || !is_string($caption) || !mb_check_encoding($caption, 'UTF-8') || mb_strlen($caption) > 160) {
        image_error(422, 'Bitte ein Projekt und eine Bildbeschreibung mit höchstens 160 Zeichen angeben.');
    }
    if (in_array($upload['error'] ?? null, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)
        || (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 5500000
        || ($upload['size'] ?? 0) > 5 * 1024 * 1024) {
        image_error(413, 'Das Bild darf höchstens 5 MB groß sein. Das Serverlimit kann niedriger sein.');
    }
    if (($upload['error'] ?? null) !== UPLOAD_ERR_OK || !is_uploaded_file($upload['tmp_name'])) {
        image_error(422, 'Bitte eine Bilddatei auswählen.');
    }
    $content = file_get_contents($upload['tmp_name'], false, null, 0, 5 * 1024 * 1024 + 1);
    $format = $content === false ? false : @getimagesizefromstring($content);
    if (!$format || !in_array($format['mime'], ['image/jpeg','image/png','image/webp'], true)
        || $format[0] < 1 || $format[1] < 1 || $format[0] * $format[1] > 24000000) {
        image_error(422, 'Erlaubt sind JPEG, PNG und WebP mit bis zu 24 Megapixeln.');
    }
    $id = bin2hex(random_bytes(16));
    $now = gmdate('Y-m-d\TH:i:s\Z');
    $pdo->beginTransaction();
    $update = $pdo->prepare('UPDATE plan_projects SET updated_at=?, version=version+1 WHERE id=?');
    $update->execute([$now, $project]);
    if (!$update->rowCount()) {
        $pdo->rollBack();
        image_error(404, 'Projekt nicht gefunden.');
    }
    $count = $pdo->prepare('SELECT COUNT(*) FROM plan_images WHERE project_id=?');
    $count->execute([$project]);
    if ((int)$count->fetchColumn() >= 20) {
        $pdo->rollBack();
        image_error(422, 'Pro Projekt sind höchstens 20 Konzeptbilder möglich.');
    }
    $insert = $pdo->prepare('INSERT INTO plan_images(id,project_id,caption,mime,content,created_at) VALUES(?,?,?,?,?,?)');
    foreach ([$id, $project, trim($caption), $format['mime'], $content, $now] as $i=>$value) {
        $insert->bindValue($i + 1, $value, $i === 4 ? PDO::PARAM_LOB : PDO::PARAM_STR);
    }
    $insert->execute();
    plan_log($pdo,$project,'Konzeptbild hinzugefügt.','system',$now);
    $pdo->commit();
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['id'=>$id]);
} catch (Throwable $error) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('Plan image: '.$error->getMessage());
    image_error(500, 'Das Bild konnte nicht verarbeitet werden.');
}
