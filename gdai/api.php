<?php
declare(strict_types=1);

require_once __DIR__.'/auth.php';
require_once __DIR__.'/actions.php';
require_once __DIR__.'/usage.php';

gdai_headers();
gdai_session();
if (!gdai_authenticated()) {
    gdai_json(['error'=>'Bitte melde dich erneut im Studio an.'], 401);
}
$owner = 1; // One private studio account, independent of Gering Digital accounts.
$method = $_SERVER['REQUEST_METHOD'];
$action = (string)($_GET['action'] ?? 'snapshot');

try {
    if ($method === 'GET' && $action === 'snapshot') {
        session_write_close();
        gdai_json(gdai_snapshot($owner) + [
            'models'=>gdai_models(),'catalog'=>gdai_catalog()['index'],'configured'=>gdai_key() !== '',
        ]);
    }

    if ($method === 'GET' && $action === 'usage') {
        session_write_close();
        $days = filter_var($_GET['days'] ?? '30', FILTER_VALIDATE_INT);
        $category = is_string($_GET['category'] ?? '') ? $_GET['category'] ?? '' : '-';
        gdai_json(gdai_usage($owner, $days ?: 0, $category));
    }

    if ($method !== 'POST') {
        throw new GdaiError(405, 'Diese Anfrage wird nicht unterstützt.');
    }
    gdai_csrf($_SERVER['HTTP_X_GDAI_CSRF'] ?? null);
    session_write_close();
    if ($action === 'sync') {
        gdai_pending($owner);
        gdai_json(gdai_snapshot($owner));
    }
    if ($action === 'credit') {
        try {
            gdai_json(['credit'=>gdai_credit()]);
        } catch (GdaiKieError $error) {
            throw new GdaiError(503, $error->userMessage());
        }
    }

    $raw = $action === 'generate' ? ($_POST['request'] ?? '') : file_get_contents('php://input', false, null, 0, 262144);
    $body = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($body)) {
        throw new GdaiError(422, 'Die Anfrage ist ungültig oder die Dateien sind für das Hosting zu groß.');
    }
    switch ($action) {
        case 'generate':
            gdai_json(['job'=>gdai_start($owner, $body)]);
        case 'project':
            try {
                gdai_query('INSERT INTO projects(owner,name) VALUES(?,?)', [$owner,gdai_name($body['name'] ?? '')]);
            } catch (PDOException $error) {
                if (($error->errorInfo[0] ?? '') === '23000') {
                    throw new GdaiError(409, 'Es gibt bereits ein Projekt mit diesem Namen.');
                }
                throw $error;
            }
            gdai_json(['id'=>(int)gdai_db()->lastInsertId()]);
        case 'move':
            gdai_move($owner, is_array($body['ids'] ?? null) ? $body['ids'] : [], $body['project'] ?? null);
            break;
        case 'delete-many':
            gdai_delete_many($owner, is_array($body['ids'] ?? null) ? $body['ids'] : []);
            break;
        case 'clear-history':
            gdai_clear_history($owner, $body['category'] ?? null);
            break;
        case 'rename':
        case 'favorite':
        case 'delete':
            gdai_change_file($owner, $action, $body);
            break;
        default:
            throw new GdaiError(404, 'Diese Studiofunktion gibt es nicht.');
    }

    gdai_json(['ok'=>true]);
} catch (GdaiError $error) {
    gdai_json(['error'=>$error->getMessage()], $error->status);
} catch (Throwable $error) {
    error_log('GD AI Studio: '.get_class($error));
    gdai_json(['error'=>'Das Studio konnte die Anfrage nicht abschließen.'], 500);
}
