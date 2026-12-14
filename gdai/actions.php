<?php
declare(strict_types=1);

require_once __DIR__.'/kie.php';

function gdai_references(int $owner, array $model, array $reuse, array $files): array
{
    $result = [];
    $count = 0;
    foreach ($model['references'] as $role=>$rule) {
        $items = $reuse[$role] ?? [];
        $posted = $files['ref_'.$role] ?? ['error'=>[]];
        if (!is_array($items) || !is_array($posted['error']) || count($items)+count($posted['error'])>$rule['max']) {
            throw new GdaiError(422, 'Zu viele Dateien für „'.$rule['label'].'“.');
        }
        $selected = count($items)+count($posted['error']);
        if (($rule['required'] ?? false) && $selected<($rule['min'] ?? 1)) {
            throw new GdaiError(422, 'Bitte füge Dateien für „'.$rule['label'].'“ hinzu.');
        }
        if ($selected>0 && $selected<($rule['min'] ?? 1)) {
            throw new GdaiError(422, 'Zu wenige Dateien für „'.$rule['label'].'“.');
        }
        $count += $selected;
        if ($count>14) {
            throw new GdaiError(422, 'Pro Auftrag sind bis zu 14 Referenzdateien möglich.');
        }
        foreach ($items as $item) {
            $file = gdai_query('SELECT name,mime,storage FROM files WHERE id=? AND owner=? AND deleted=0', [(int)$item,$owner])->fetch();
            if (!$file || !isset($rule['types'][$file['mime']])) {
                throw new GdaiError(422, 'Diese Datei kann nicht als Referenz verwendet werden.');
            }
            $result[$role][] = ['path'=>gdai_directory().'/media/'.$file['storage'],'name'=>$file['name'],'mime'=>$file['mime'],'upload'=>false];
        }
        foreach ($posted['error'] as $index=>$error) {
            $path = $posted['tmp_name'][$index] ?? '';
            if ($error !== UPLOAD_ERR_OK || !is_uploaded_file($path) || filesize($path)>10*1024*1024) {
                throw new GdaiError(422, 'Die Referenz konnte nicht hochgeladen werden. Maximal 10 MB je Datei.');
            }
            $mime = (new finfo(FILEINFO_MIME_TYPE))->file($path);
            if (!isset($rule['types'][$mime]) || (str_starts_with($mime, 'image/') && !getimagesize($path))) {
                throw new GdaiError(422, 'Die Referenz hat kein unterstütztes Dateiformat.');
            }
            $result[$role][] = ['path'=>$path,'name'=>gdai_name(basename((string)$posted['name'][$index])),
                'mime'=>$mime,'upload'=>true];
        }
    }
    if ((!empty($result['last']) && empty($result['first']))
        || (!empty($result['last_frame_url']) && isset($model['references']['first_frame_url']) && empty($result['first_frame_url']))) {
        throw new GdaiError(422, 'Wähle auch ein Startbild, wenn du ein Endbild verwendest.');
    }
    return $result;
}

function gdai_send_references(array $job, array $references): array
{
    $urls = [];
    foreach ($references as $role=>$items) {
        foreach ($items as $index=>$file) {
            [$category,$extension] = gdai_media_type($file['mime']);
            $storage = bin2hex(random_bytes(20));
            $target = gdai_directory().'/media/'.$storage;
            if ($file['upload'] ? !move_uploaded_file($file['path'], $target) : !copy($file['path'], $target)) {
                throw new RuntimeException('Reference storage failed');
            }
            try {
                gdai_query('INSERT INTO files(owner,project,job,slot,category,name,mime,storage) VALUES(?,?,?,?,?,?,?,?)',
                    [$job['owner'],$job['project'],$job['id'],'ref:'.$role.':'.$index,$category,$file['name'],$file['mime'],$storage]);
            } catch (Throwable $error) {
                @unlink($target);
                throw $error;
            }
            $remoteName = $storage.'.'.$extension;
            $upload = gdai_kie('/api/file-stream-upload', ['file'=>new CURLFile($target,$file['mime'],$remoteName),
                'fileName'=>$remoteName,'uploadPath'=>'gdai/references'], true);
            $url = $upload['downloadUrl'] ?? '';
            if (!is_string($url) || !str_starts_with($url, 'https://')) {
                throw new RuntimeException('Reference upload returned no URL');
            }
            $urls[$role][] = $url;
        }
    }
    return $urls;
}

function gdai_start(int $owner, array $body, ?array $validatedReferences = null, ?float $priceOverride = null): array
{
    $modelId = (string)($body['model'] ?? '');
    $model = gdai_models()[$modelId] ?? null;
    $prompt = is_string($body['prompt'] ?? null) ? trim($body['prompt']) : '';
    $requestId = (string)($body['request'] ?? '');
    if (!$model || ($prompt === '' && ($model['promptRequired'] ?? true))
        || ($prompt !== '' && !preg_match('/^.{'.($model['promptMin'] ?? 1).','.$model['max'].'}$/suD', $prompt))
        || !preg_match('/^[a-zA-Z0-9-]{20,80}$/D', $requestId)) {
        throw new GdaiError(422, 'Bitte prüfe Modell und Textlänge.');
    }
    $existing = gdai_query('SELECT id FROM jobs WHERE owner=? AND request_id=?', [$owner,$requestId])->fetchColumn();
    if ($existing) {
        return gdai_job($owner, (int)$existing);
    }
    if (gdai_key() === '') {
        throw new GdaiError(503, 'Auf dem Server ist noch kein KIE-Schlüssel eingerichtet.');
    }
    $project = gdai_project($owner, $body['project'] ?? null);
    $options = gdai_options($model, is_array($body['options'] ?? null) ? $body['options'] : []);
    $estimate = $priceOverride ?? gdai_price($model, $options);
    if ($estimate === null && ($body['acceptUnknown'] ?? null) !== true) {
        throw new GdaiError(422, 'Bitte bestätige, dass KIE die Kosten für diesen Auftrag berechnet.');
    }

    $references = $validatedReferences ?? gdai_references($owner, $model, is_array($body['reuse'] ?? null) ? $body['reuse'] : [], $_FILES);
    try {
        $credits = gdai_credit();
    } catch (GdaiKieError $error) {
        throw new GdaiError(503, $error->userMessage());
    }
    if ($credits === null) {
        throw new GdaiError(503, 'Das KIE-Guthaben konnte nicht geprüft werden.');
    }
    if ($credits<=0 || ($estimate !== null && $credits<$estimate)) {
        throw new GdaiError(402, 'Das KIE-Guthaben reicht für diesen Auftrag voraussichtlich nicht aus.');
    }

    [$id,$fresh] = gdai_transaction(function () use ($owner,$project,$requestId,$model,$modelId,$prompt,$options,$estimate,$credits): array {
        $existing = gdai_query('SELECT id FROM jobs WHERE owner=? AND request_id=?', [$owner,$requestId])->fetchColumn();
        if ($existing) {
            return [(int)$existing,false];
        }
        $pending = "'submitting','queued','running','archiving'";
        $queue = gdai_query("SELECT COUNT(*) AS count,COALESCE(SUM(estimate),0) AS reserved FROM jobs WHERE status IN ($pending)")->fetch();
        if ($estimate !== null && $credits - (float)$queue['reserved'] < $estimate) {
            throw new GdaiError(402, 'Das Guthaben ist teilweise für laufende Aufträge reserviert.');
        }
        gdai_query("INSERT INTO jobs(owner,request_id,project,category,model,prompt,options,status,estimate,created)
            VALUES(?,?,?,?,?,?,?,'submitting',?,?)", [$owner,$requestId,$project,$model['category'],$modelId,$prompt,
            json_encode($options, JSON_THROW_ON_ERROR),$estimate,time()]);
        return [(int)gdai_db()->lastInsertId(),true];
    });
    if (!$fresh) {
        return gdai_job($owner, $id);
    }

    $job = ['owner'=>$owner,'id'=>$id,'project'=>$project,'request_id'=>$requestId];
    $sent = false;
    try {
        $urls = gdai_send_references($job, $references);
        $payload = gdai_kie_payload($modelId, $prompt, $options, $urls);
        $payload['callBackUrl'] = gdai_callback_url($job);
        $sent = true;
        $data = gdai_kie('/api/v1/jobs/createTask', $payload);
        $providerId = $data['taskId'] ?? null;
        if (!is_string($providerId) || !preg_match('/^[a-zA-Z0-9_-]{1,160}$/D', $providerId)) {
            throw new RuntimeException('No confirmed task ID');
        }
        gdai_query("UPDATE jobs SET status='queued',provider_id=? WHERE id=?", [$providerId,$id]);
    } catch (Throwable $error) {
        $unknown = $sent && (!$error instanceof GdaiKieError || $error->uncertain);
        $message = $unknown ? 'KIE hat den Auftrag nicht eindeutig bestätigt. Prüfe deine KIE-Logs vor einem neuen Start.'
            : ($error instanceof GdaiKieError ? $error->userMessage() : 'Die Referenzen konnten nicht übertragen werden.');
        gdai_query('UPDATE jobs SET status=?,message=? WHERE id=?', [$unknown ? 'unknown' : 'failed',$message,$id]);
    }
    gdai_query("DELETE FROM cache WHERE key='credit'");
    return gdai_job($owner, $id);
}

function gdai_move(int $owner, array $ids, mixed $target): void
{
    $project = gdai_project($owner, $target);
    $ids = gdai_file_ids($ids);
    gdai_transaction(function () use ($owner,$project,$ids): void {
        foreach ($ids as $id) {
            $changed = gdai_query("UPDATE files SET project=? WHERE id=? AND owner=? AND deleted=0 AND slot LIKE 'result:%'",
                [$project,$id,$owner])->rowCount();
            if (!$changed) {
                throw new GdaiError(404, 'Eine ausgewählte Datei ist nicht mehr verfügbar.');
            }
        }
    });
}

function gdai_change_file(int $owner, string $action, array $body): void
{
    $id = (int)($body['id'] ?? 0);
    $file = gdai_query("SELECT storage FROM files WHERE owner=? AND id=? AND deleted=0 AND slot LIKE 'result:%'", [$owner,$id])->fetch();
    if (!$file) {
        throw new GdaiError(404, 'Die Datei wurde nicht gefunden.');
    }
    if ($action === 'rename') {
        gdai_query('UPDATE files SET name=? WHERE owner=? AND id=?', [gdai_name($body['name'] ?? ''),$owner,$id]);
    } elseif ($action === 'favorite') {
        gdai_query('UPDATE files SET favorite=1-favorite WHERE owner=? AND id=?', [$owner,$id]);
    } else {
        gdai_query('UPDATE files SET deleted=1 WHERE owner=? AND id=?', [$owner,$id]);
        @unlink(gdai_directory().'/media/'.$file['storage']);
    }
}


function gdai_delete_many(int $owner, array $raw): void
{
    $ids = gdai_file_ids($raw);
    $storage = gdai_transaction(function () use ($owner,$ids): array {
        $paths = [];
        foreach ($ids as $id) {
            $file = gdai_query("SELECT storage FROM files WHERE owner=? AND id=? AND deleted=0 AND slot LIKE 'result:%'", [$owner,$id])->fetch();
            if (!$file) {
                throw new GdaiError(404, 'Eine ausgewählte Datei ist nicht mehr verfügbar.');
            }
            gdai_query('UPDATE files SET deleted=1 WHERE owner=? AND id=?', [$owner,$id]);
            $paths[] = $file['storage'];
        }
        return $paths;
    });
    foreach ($storage as $name) {
        @unlink(gdai_directory().'/media/'.$name);
    }
}

function gdai_clear_history(int $owner, mixed $category): void
{
    if (!in_array($category, ['image','video','audio','music','all'], true)) {
        throw new GdaiError(422, 'Ungültiger Verlaufsbereich.');
    }
    $sql = "INSERT OR IGNORE INTO hidden_history(job) SELECT id FROM jobs
        WHERE owner=?";
    $values = [$owner];
    if ($category !== 'all') {
        $sql .= ' AND category=?';
        $values[] = $category;
    }
    gdai_query($sql, $values);
}
