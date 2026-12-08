<?php
require __DIR__.'/auth.php';
header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store, private');header('X-Robots-Tag: noindex, nofollow');header('X-Content-Type-Options: nosniff');
function fail_plan($code,$message){http_response_code($code);echo json_encode(['error'=>$message]);exit;}
$admin=plan_logged();
if(!in_array($_SERVER['REQUEST_METHOD'],['GET','POST'],true)) fail_plan(405,'Methode nicht erlaubt.');
$pdo=db();
plan_schema($pdo);
function project_values($p){
    $limits=['title'=>160,'category'=>60,'status'=>30,'started_on'=>10,'date_kind'=>30,'description'=>10000,'next_step'=>2000,'url'=>2000];$v=[];
    foreach($limits as $k=>$max){if(isset($p[$k])&&!is_string($p[$k])) fail_plan(422,'Ungültiges Feld: '.$k);$v[$k]=trim($p[$k]??'');if(strlen($v[$k])>$max*4) fail_plan(422,'Feld zu lang: '.$k);}
    if($v['title']==='') fail_plan(422,'Bitte einen Projektnamen eingeben.');
    if(!in_array($v['status'],['Idee','Geplant','In Arbeit','Prüfen','Pausiert','Abgeschlossen'],true)||!in_array($v['category'],['Apps & Tools','Lernen','Spiele','Musik & Kreativ','Website & Infrastruktur','Sonstiges'],true)||!in_array($v['date_kind'],['Beginn','Erstmals besprochen','Unbekannt'],true)) fail_plan(422,'Ungültiger Status, Kategorie oder Datumstyp.');
    if($v['started_on']!==''){ $d=DateTimeImmutable::createFromFormat('!Y-m-d',$v['started_on']);if(!$d||$d->format('Y-m-d')!==$v['started_on']) fail_plan(422,'Ungültiges Datum.'); }
    if($v['url']!==''&&(!filter_var($v['url'],FILTER_VALIDATE_URL)||!in_array(strtolower(parse_url($v['url'],PHP_URL_SCHEME)??''),['http','https'],true))) fail_plan(422,'Bitte einen gültigen HTTP- oder HTTPS-Link angeben.');
    return $v;
}
try {
if($_SERVER['REQUEST_METHOD']==='POST'){
    if(!hash_equals(csrf(),(string)($_SERVER['HTTP_X_CSRF_TOKEN']??''))) fail_plan(403,'Ungültige Anfrage. Bitte Seite neu laden.');
    $raw=file_get_contents('php://input',false,null,0,2097153);if(strlen($raw)>2097152) fail_plan(413,'Import zu groß.');
    $in=json_decode($raw,true);if(!is_array($in)) fail_plan(400,'Ungültige Daten.');$action=$in['action']??'';$now=gmdate('Y-m-d\TH:i:s\Z');
    if(!$admin && $action!=='log') fail_plan(401,'Für diese Aktion ist die Anmeldung zur Verwaltung erforderlich.');
    if($action==='log'){
        $id=$in['project_id']??'';$body=$in['body']??'';
        if(!is_string($id)||!is_string($body)||trim($body)===''||!mb_check_encoding($body,'UTF-8')||mb_strlen($body)>2000) fail_plan(422,'Bitte einen Log-Eintrag mit höchstens 2.000 Zeichen angeben.');
        $pdo->beginTransaction();
        $q=$pdo->prepare('SELECT id FROM plan_projects WHERE id=?');$q->execute([$id]);if(!$q->fetchColumn()){$pdo->rollBack();fail_plan(404,'Projekt nicht gefunden.');}
        if(!$admin){
            $bucket=hash('sha256','plan-log:'.($_SERVER['REMOTE_ADDR']??'unknown'));
            $cutoff=time()-3600;
            $pdo->prepare('DELETE FROM plan_log_limits WHERE created_at<?')->execute([$cutoff]);
            $q=$pdo->prepare('SELECT COUNT(*) FROM plan_log_limits WHERE bucket=?');$q->execute([$bucket]);
            if((int)$q->fetchColumn()>=10||(int)$pdo->query('SELECT COUNT(*) FROM plan_log_limits')->fetchColumn()>=100){$pdo->rollBack();fail_plan(429,'Zu viele öffentliche Log-Einträge. Bitte später erneut versuchen.');}
            $pdo->prepare('INSERT INTO plan_log_limits(bucket,created_at) VALUES(?,?)')->execute([$bucket,time()]);
        }
        plan_log($pdo,$id,trim($body),$admin?'owner':'public',$now);
        $pdo->prepare('UPDATE plan_projects SET updated_at=?,version=version+1 WHERE id=?')->execute([$now,$id]);
        $pdo->commit();
    }elseif($action==='logout'){unset($_SESSION['plan_user_id'],$_SESSION['plan_session_version']);session_regenerate_id(true);echo '{"ok":true}';exit;}
    elseif($action==='password'){
        $current=$in['current_password']??'';$new=$in['new_password']??'';
        if(!is_string($current)||!is_string($new)||strlen($new)<12||strlen($new)>72) fail_plan(422,'Das neue Passwort muss 12 bis 72 Byte lang sein.');
        $bucket=hash('sha256','plan-password:'.$_SESSION['plan_user_id']);
        $q=$pdo->prepare('SELECT COUNT(*) FROM learner_attempts WHERE bucket=? AND created_at>?');$q->execute([$bucket,time()-900]);if((int)$q->fetchColumn()>=10)fail_plan(429,'Zu viele Versuche. Bitte später erneut versuchen.');
        $q=$pdo->prepare('SELECT password_hash FROM plan_users WHERE id=?');$q->execute([$_SESSION['plan_user_id']]);
        if(!password_verify($current,$q->fetchColumn())){$pdo->prepare('INSERT INTO learner_attempts(bucket,created_at) VALUES(?,?)')->execute([$bucket,time()]);fail_plan(403,'Aktuelles Passwort stimmt nicht.');}
        $pdo->prepare('UPDATE plan_users SET password_hash=?,session_version=session_version+1 WHERE id=?')->execute([password_hash($new,PASSWORD_DEFAULT),$_SESSION['plan_user_id']]);
        $q=$pdo->prepare('SELECT session_version FROM plan_users WHERE id=?');$q->execute([$_SESSION['plan_user_id']]);$_SESSION['plan_session_version']=(int)$q->fetchColumn();session_regenerate_id(true);
    }elseif($action==='save'){
        $v=project_values($in);$id=(string)($in['id']??'');$creating=$id==='';$pdo->beginTransaction();
        if($id===''){$id=bin2hex(random_bytes(16));$q=$pdo->prepare('INSERT INTO plan_projects(id,title,category,status,started_on,date_kind,description,next_step,url,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)');$q->execute(array_merge([$id],array_values($v),[$now,$now]));}
        else {$q=$pdo->prepare('UPDATE plan_projects SET title=?,category=?,status=?,started_on=?,date_kind=?,description=?,next_step=?,url=?,updated_at=?,version=version+1 WHERE id=? AND version=?');$q->execute(array_merge(array_values($v),[$now,$id,(int)($in['version']??0)]));if(!$q->rowCount()){$pdo->rollBack();fail_plan(409,'Das Projekt wurde inzwischen geändert. Bitte neu laden.');}}
        plan_log($pdo,$id,$creating?'Projekt angelegt.':'Projektdaten aktualisiert. Aktueller Status: '.$v['status'],'system',$now);$pdo->commit();
    }elseif($action==='task'){
        $project=$in['project_id']??'';$id=$in['id']??'';$title=$in['title']??'';$status=$in['status']??'Offen';
        if(!is_string($project)||!is_string($id)||!is_string($title)||trim($title)===''||mb_strlen($title)>500||!is_string($status)||!in_array($status,['Offen','In Bearbeitung','Erledigt'],true)) fail_plan(422,'Bitte eine Aufgabe und einen gültigen Status angeben.');
        $q=$pdo->prepare('SELECT id FROM plan_projects WHERE id=?');$q->execute([$project]);if(!$q->fetchColumn()) fail_plan(404,'Projekt nicht gefunden.');
        $pdo->beginTransaction();
        if($id===''){$pdo->prepare('INSERT INTO plan_tasks(id,project_id,title,status,created_at,updated_at) VALUES(?,?,?,?,?,?)')->execute([bin2hex(random_bytes(16)),$project,trim($title),$status,$now,$now]);}
        else{$q=$pdo->prepare('UPDATE plan_tasks SET title=?,status=?,updated_at=?,version=version+1 WHERE id=? AND project_id=? AND version=?');$q->execute([trim($title),$status,$now,$id,$project,(int)($in['version']??0)]);if(!$q->rowCount()){$pdo->rollBack();fail_plan(409,'Die Aufgabe wurde inzwischen geändert. Bitte neu laden.');}}
        $pdo->prepare('UPDATE plan_projects SET updated_at=?,version=version+1 WHERE id=?')->execute([$now,$project]);plan_log($pdo,$project,$id===''?'Aufgabe hinzugefügt.':'Aufgabenstatus geändert: '.$status,'system',$now);$pdo->commit();
    }elseif($action==='note'){
        $id=(string)($in['project_id']??'');$body=$in['body']??'';if(!is_string($body)||trim($body)===''||strlen($body)>40000) fail_plan(422,'Bitte eine Notiz mit höchstens 10.000 Zeichen eingeben.');
        $q=$pdo->prepare('SELECT id FROM plan_projects WHERE id=?');$q->execute([$id]);if(!$q->fetchColumn()) fail_plan(404,'Projekt nicht gefunden.');
        $pdo->beginTransaction();$pdo->prepare('INSERT INTO plan_notes(project_id,body,created_at) VALUES(?,?,?)')->execute([$id,trim($body),$now]);$pdo->prepare('UPDATE plan_projects SET updated_at=?,version=version+1 WHERE id=?')->execute([$now,$id]);plan_log($pdo,$id,'Private Notiz hinzugefügt.','system',$now);$pdo->commit();
    }elseif($action==='import'){
        $items=$in['projects']??null;if(!is_array($items)||count($items)>300) fail_plan(422,'Maximal 300 Projekte pro Import.');
        $valid=[];foreach($items as $p){if(!is_array($p)) fail_plan(422,'Ungültiges Projekt.');$v=project_values($p);$ns=$p['notes']??[];if(!is_array($ns)||count($ns)>1000) fail_plan(422,'Ungültige Notizen.');foreach($ns as $n){if(!is_array($n)||!is_string($n['body']??null)||trim($n['body'])===''||strlen($n['body'])>40000||!is_string($n['created_at']??null)||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/',$n['created_at']))fail_plan(422,'Ungültige Notiz im Import.');}$ts=$p['tasks']??[];if(!is_array($ts)||count($ts)>1000)fail_plan(422,'Ungültige Aufgaben.');foreach($ts as $t){if(!is_array($t)||!is_string($t['title']??null)||trim($t['title'])===''||mb_strlen($t['title'])>500||!in_array($t['status']??null,['Offen','In Bearbeitung','Erledigt'],true))fail_plan(422,'Ungültige Aufgabe im Import.');}$valid[]=[$v,$ns,$ts];}
        $pdo->beginTransaction();$added=0;
        foreach($valid as [$v,$ns,$ts]){$q=$pdo->prepare('SELECT id FROM plan_projects WHERE title=? COLLATE NOCASE');$q->execute([$v['title']]);if($q->fetchColumn())continue;$id=bin2hex(random_bytes(16));$pdo->prepare('INSERT INTO plan_projects(id,title,category,status,started_on,date_kind,description,next_step,url,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')->execute(array_merge([$id],array_values($v),[$now,$now]));foreach($ns as $n)$pdo->prepare('INSERT INTO plan_notes(project_id,body,created_at) VALUES(?,?,?)')->execute([$id,$n['body'],$n['created_at']]);foreach($ts as $t)$pdo->prepare('INSERT INTO plan_tasks(id,project_id,title,status,created_at,updated_at) VALUES(?,?,?,?,?,?)')->execute([bin2hex(random_bytes(16)),$id,trim($t['title']),$t['status'],$now,$now]);plan_log($pdo,$id,'Projekt importiert.','system',$now);$added++;}$pdo->commit();echo json_encode(['ok'=>true,'added'=>$added]);exit;
    }else fail_plan(400,'Unbekannte Aktion.');
    echo json_encode(['ok'=>true]);exit;
}
$projects=$pdo->query('SELECT * FROM plan_projects ORDER BY updated_at DESC,title')->fetchAll(PDO::FETCH_ASSOC);$logs=$pdo->query('SELECT id,project_id,body,source,created_at FROM plan_logs ORDER BY created_at DESC,id DESC')->fetchAll(PDO::FETCH_ASSOC);$notes=$pdo->query('SELECT * FROM plan_notes ORDER BY created_at DESC,id DESC')->fetchAll(PDO::FETCH_ASSOC);$tasks=$pdo->query('SELECT * FROM plan_tasks ORDER BY created_at,id')->fetchAll(PDO::FETCH_ASSOC);$images=$pdo->query('SELECT id,project_id,caption,created_at FROM plan_images ORDER BY created_at DESC,id')->fetchAll(PDO::FETCH_ASSOC);
foreach($projects as &$p){$p['logs']=array_values(array_filter($logs,fn($log)=>$log['project_id']===$p['id']));$p['images']=array_values(array_filter($images,fn($image)=>$image['project_id']===$p['id']));$p['tasks']=array_values(array_filter($tasks,fn($t)=>$t['project_id']===$p['id']));$p['notes']=array_values(array_filter($notes,fn($n)=>$n['project_id']===$p['id']));if(!$admin){foreach(['description','next_step','url'] as $field)$p[$field]='';foreach(['notes','tasks','images'] as $field)$p[$field]=[];unset($p['version']);}}unset($p);echo json_encode(['projects'=>$projects],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
}catch(Throwable $e){if($pdo->inTransaction())$pdo->rollBack();error_log('Project plan: '.$e->getMessage());fail_plan(500,'Speichern fehlgeschlagen. Bitte erneut versuchen.');}
