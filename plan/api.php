<?php
require __DIR__.'/../lib.php';
header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store, private');header('X-Robots-Tag: noindex, nofollow');header('X-Content-Type-Options: nosniff');
function fail_plan($code,$message){http_response_code($code);echo json_encode(['error'=>$message]);exit;}
if(!logged()) fail_plan(401,'Bitte zuerst anmelden.');
if(!in_array($_SERVER['REQUEST_METHOD'],['GET','POST'],true)) fail_plan(405,'Methode nicht erlaubt.');
$pdo=db();
$pdo->exec("CREATE TABLE IF NOT EXISTS plan_projects(id TEXT PRIMARY KEY,title TEXT NOT NULL,category TEXT NOT NULL,status TEXT NOT NULL,started_on TEXT NOT NULL DEFAULT '',date_kind TEXT NOT NULL DEFAULT 'Unbekannt',description TEXT NOT NULL DEFAULT '',next_step TEXT NOT NULL DEFAULT '',url TEXT NOT NULL DEFAULT '',version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)");
$pdo->exec("CREATE TABLE IF NOT EXISTS plan_notes(id INTEGER PRIMARY KEY AUTOINCREMENT,project_id TEXT NOT NULL REFERENCES plan_projects(id),body TEXT NOT NULL,created_at TEXT NOT NULL)");
$pdo->exec('CREATE INDEX IF NOT EXISTS plan_notes_project ON plan_notes(project_id,created_at)');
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
    if($action==='logout'){unset($_SESSION['admin_id']);session_regenerate_id(true);echo '{"ok":true}';exit;}
    if($action==='save'){
        $v=project_values($in);$id=(string)($in['id']??'');
        if($id===''){$id=bin2hex(random_bytes(16));$q=$pdo->prepare('INSERT INTO plan_projects(id,title,category,status,started_on,date_kind,description,next_step,url,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)');$q->execute(array_merge([$id],array_values($v),[$now,$now]));}
        else {$q=$pdo->prepare('UPDATE plan_projects SET title=?,category=?,status=?,started_on=?,date_kind=?,description=?,next_step=?,url=?,updated_at=?,version=version+1 WHERE id=? AND version=?');$q->execute(array_merge(array_values($v),[$now,$id,(int)($in['version']??0)]));if(!$q->rowCount()) fail_plan(409,'Das Projekt wurde inzwischen geändert. Bitte neu laden.');}
    }elseif($action==='note'){
        $id=(string)($in['project_id']??'');$body=$in['body']??'';if(!is_string($body)||trim($body)===''||strlen($body)>40000) fail_plan(422,'Bitte eine Notiz mit höchstens 10.000 Zeichen eingeben.');
        $q=$pdo->prepare('SELECT id FROM plan_projects WHERE id=?');$q->execute([$id]);if(!$q->fetchColumn()) fail_plan(404,'Projekt nicht gefunden.');
        $pdo->beginTransaction();$pdo->prepare('INSERT INTO plan_notes(project_id,body,created_at) VALUES(?,?,?)')->execute([$id,trim($body),$now]);$pdo->prepare('UPDATE plan_projects SET updated_at=?,version=version+1 WHERE id=?')->execute([$now,$id]);$pdo->commit();
    }elseif($action==='import'){
        $items=$in['projects']??null;if(!is_array($items)||count($items)>300) fail_plan(422,'Maximal 300 Projekte pro Import.');
        $valid=[];foreach($items as $p){if(!is_array($p)) fail_plan(422,'Ungültiges Projekt.');$v=project_values($p);$ns=$p['notes']??[];if(!is_array($ns)||count($ns)>1000) fail_plan(422,'Ungültige Notizen.');foreach($ns as $n){if(!is_array($n)||!is_string($n['body']??null)||trim($n['body'])===''||strlen($n['body'])>40000||!is_string($n['created_at']??null)||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/',$n['created_at']))fail_plan(422,'Ungültige Notiz im Import.');}$valid[]=[$v,$ns];}
        $pdo->beginTransaction();$added=0;
        foreach($valid as [$v,$ns]){$q=$pdo->prepare('SELECT id FROM plan_projects WHERE title=? COLLATE NOCASE');$q->execute([$v['title']]);if($q->fetchColumn())continue;$id=bin2hex(random_bytes(16));$pdo->prepare('INSERT INTO plan_projects(id,title,category,status,started_on,date_kind,description,next_step,url,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')->execute(array_merge([$id],array_values($v),[$now,$now]));foreach($ns as $n)$pdo->prepare('INSERT INTO plan_notes(project_id,body,created_at) VALUES(?,?,?)')->execute([$id,$n['body'],$n['created_at']]);$added++;}$pdo->commit();echo json_encode(['ok'=>true,'added'=>$added]);exit;
    }else fail_plan(400,'Unbekannte Aktion.');
    echo json_encode(['ok'=>true]);exit;
}
$projects=$pdo->query('SELECT * FROM plan_projects ORDER BY updated_at DESC,title')->fetchAll(PDO::FETCH_ASSOC);$notes=$pdo->query('SELECT * FROM plan_notes ORDER BY created_at DESC,id DESC')->fetchAll(PDO::FETCH_ASSOC);foreach($projects as &$p){$p['notes']=array_values(array_filter($notes,fn($n)=>$n['project_id']===$p['id']));}unset($p);echo json_encode(['projects'=>$projects],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
}catch(Throwable $e){if($pdo->inTransaction())$pdo->rollBack();error_log('Project plan: '.$e->getMessage());fail_plan(500,'Speichern fehlgeschlagen. Bitte erneut versuchen.');}
