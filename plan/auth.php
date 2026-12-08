<?php
require_once __DIR__.'/../lib.php';
function plan_account_db(){
    $pdo=db();
    $pdo->exec("CREATE TABLE IF NOT EXISTS plan_users(id INTEGER PRIMARY KEY,username TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,session_version INTEGER NOT NULL DEFAULT 1)");
    // High-entropy initial password; the plaintext is delivered privately, never committed.
    // Initialize once only. Existing credentials and password changes are preserved on deployment.
    if((int)$pdo->query('SELECT COUNT(*) FROM plan_users')->fetchColumn()===0){
        $pdo->prepare('INSERT OR IGNORE INTO plan_users(id,username,password_hash) VALUES(1,?,?)')->execute(['willi','$2y$12$WuuDtIHGQlDT1mV1aIlxu.3.fw8nBxT8iuwx7fjYiraeFY.ih90/K']);
    }
    return $pdo;
}
function plan_logged(){
    if(empty($_SESSION['plan_user_id']))return false;
    $q=plan_account_db()->prepare('SELECT session_version FROM plan_users WHERE id=?');$q->execute([$_SESSION['plan_user_id']]);$v=$q->fetchColumn();
    return $v!==false && (int)$v===(int)($_SESSION['plan_session_version']??0);
}

function plan_schema($pdo){
    $pdo->exec("CREATE TABLE IF NOT EXISTS plan_projects(id TEXT PRIMARY KEY,title TEXT NOT NULL,category TEXT NOT NULL,status TEXT NOT NULL,started_on TEXT NOT NULL DEFAULT '',date_kind TEXT NOT NULL DEFAULT 'Unbekannt',description TEXT NOT NULL DEFAULT '',next_step TEXT NOT NULL DEFAULT '',url TEXT NOT NULL DEFAULT '',version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS plan_notes(id INTEGER PRIMARY KEY AUTOINCREMENT,project_id TEXT NOT NULL REFERENCES plan_projects(id),body TEXT NOT NULL,created_at TEXT NOT NULL)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS plan_notes_project ON plan_notes(project_id,created_at)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS plan_tasks(id TEXT PRIMARY KEY,project_id TEXT NOT NULL REFERENCES plan_projects(id),title TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'Offen',version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS plan_images(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES plan_projects(id), caption TEXT NOT NULL, mime TEXT NOT NULL, content BLOB NOT NULL, created_at TEXT NOT NULL)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS plan_images_project ON plan_images(project_id,created_at)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS plan_tasks_project ON plan_tasks(project_id,created_at)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS plan_logs(id INTEGER PRIMARY KEY AUTOINCREMENT,project_id TEXT NOT NULL REFERENCES plan_projects(id),body TEXT NOT NULL,source TEXT NOT NULL,created_at TEXT NOT NULL)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS plan_logs_project ON plan_logs(project_id,created_at)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS plan_log_limits(bucket TEXT NOT NULL,created_at INTEGER NOT NULL)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS plan_log_limits_time ON plan_log_limits(created_at,bucket)');
}
function plan_initial_projects($pdo,$password){
    $q=$pdo->query("SELECT value FROM settings WHERE key='plan_initial_v1'");if($q->fetchColumn()!==false)return;
    $sealed=require __DIR__.'/initial.php';
    $plain=openssl_decrypt(base64_decode($sealed['ciphertext']), 'aes-256-gcm', hash('sha256',$password,true), OPENSSL_RAW_DATA, base64_decode($sealed['iv']), base64_decode($sealed['tag']), 'gd-plan-initial-v1');
    if($plain===false)return; // A changed or test password cannot unlock the starter snapshot.
    $items=json_decode($plain,true,512,JSON_THROW_ON_ERROR)['projects'];
    plan_schema($pdo);$now=gmdate('Y-m-d\TH:i:s\Z');
    $pdo->beginTransaction();
    try{
        $q=$pdo->query("SELECT value FROM settings WHERE key='plan_initial_v1'");if($q->fetchColumn()!==false){$pdo->rollBack();return;}
        $insert=$pdo->prepare('INSERT OR IGNORE INTO plan_projects(id,title,category,status,started_on,date_kind,description,next_step,url,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
        foreach($items as $p){
            $exists=$pdo->prepare('SELECT id FROM plan_projects WHERE title=? COLLATE NOCASE');$exists->execute([$p['title']]);if($exists->fetchColumn())continue;
            $insert->execute([hash('sha256','plan-initial:'.$p['title']),$p['title'],$p['category'],$p['status'],$p['started_on'],$p['date_kind'],$p['description'],$p['next_step'],$p['url'],$now,$now]);
        }
        $pdo->prepare("INSERT OR IGNORE INTO settings(key,value) VALUES('plan_initial_v1','1')")->execute();$pdo->commit();
    }catch(Throwable $error){if($pdo->inTransaction())$pdo->rollBack();error_log('Project starter import failed: '.$error->getMessage());}
}

function plan_log($pdo,$project,$body,$source='system',$now=null){
    $pdo->prepare('INSERT INTO plan_logs(project_id,body,source,created_at) VALUES(?,?,?,?)')->execute([$project,$body,$source,$now??gmdate('Y-m-d\TH:i:s\Z')]);
}
