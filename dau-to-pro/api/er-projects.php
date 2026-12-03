<?php
declare(strict_types=1);
require __DIR__.'/../../learner_lib.php';
require __DIR__.'/../../er_projects_lib.php';
header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store, private');header('X-Content-Type-Options: nosniff');
function er_reply(int $status,array $body): never {http_response_code($status);echo json_encode($body,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);exit;}
if(($_SERVER['REQUEST_METHOD']??'GET')!=='POST'){header('Allow: POST');er_reply(405,['error'=>'Nur POST.']);}
$origin=(string)($_SERVER['HTTP_ORIGIN']??'');
if(($origin!==''&&strtolower((string)parse_url($origin,PHP_URL_SCHEME).'://'.(string)parse_url($origin,PHP_URL_HOST).(parse_url($origin,PHP_URL_PORT)?':'.parse_url($origin,PHP_URL_PORT):''))!==strtolower(((!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off')?'https':'http').'://'.($_SERVER['HTTP_HOST']??'')))||in_array($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin',['cross-site','same-site'],true))er_reply(403,['error'=>'Fremde Herkunft.']);
$learner=learner_current();if(!$learner)er_reply(401,['error'=>'Bitte im Lernkonto anmelden.']);
$csrf=(string)($_SESSION['csrf']??'');if($csrf===''||!hash_equals($csrf,(string)($_SERVER['HTTP_X_DTP_CSRF']??'')))er_reply(403,['error'=>'Sitzung abgelaufen. Bitte neu laden.']);
$raw=file_get_contents('php://input',false,null,0,8*1024*1024+1);if(strlen($raw)>8*1024*1024)er_reply(413,['error'=>'Projekt zu groß.']);
$input=json_decode($raw,true);if(!is_array($input)||!in_array($input['action']??'', ['list','save','delete'],true))er_reply(400,['error'=>'Ungültige Anfrage.']);
try {
 er_projects_assert_owner((int)$learner['id'],$input['account']??null);
 $db=db();er_projects_schema($db);$owner=(int)$learner['id'];
 if($input['action']==='list'){
  $q=$db->prepare('SELECT id,version,payload,deleted FROM er_projects WHERE learner_id=?');$q->execute([$owner]);$items=[];
  foreach($q->fetchAll(PDO::FETCH_ASSOC) as $row)$items[]=['id'=>$row['id'],'version'=>(int)$row['version'],'deleted'=>(bool)$row['deleted'],'entry'=>$row['deleted']?null:json_decode($row['payload'],true,512,JSON_THROW_ON_ERROR)];
  er_reply(200,['ok'=>true,'items'=>$items]);
 }
 $result=er_projects_apply($db,$owner,$input);er_reply($result['ok']?200:409,$result);
}catch(DomainException $e){er_reply(409,['error'=>$e->getMessage()]);}catch(InvalidArgumentException $e){er_reply(422,['error'=>$e->getMessage()]);}catch(LengthException $e){er_reply(413,['error'=>$e->getMessage()]);}catch(Throwable $e){error_log('ER projects: '.$e->getMessage());er_reply(500,['error'=>'Kontospeicherung fehlgeschlagen. Lokale Sicherung bleibt erhalten.']);}
