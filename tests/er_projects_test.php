<?php
declare(strict_types=1);
require __DIR__.'/../er_projects_lib.php';
$db=new PDO('sqlite::memory:');$db->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);
$db->exec('CREATE TABLE learners(id INTEGER PRIMARY KEY)');$db->exec('INSERT INTO learners VALUES(1),(2)');er_projects_schema($db);
function check(bool $ok): void{if(!$ok)throw new RuntimeException('Assertion failed');}
er_projects_assert_owner(1,'1');
foreach(['2',null] as $wrong){try{er_projects_assert_owner(1,$wrong);throw new RuntimeException('accepted switched account');}catch(DomainException $expected){}}
$p=['id'=>'test-1','name'=>'Kurs','state'=>['documents'=>['bibliothek'=>['nodes'=>[['text'=>'Altprojekt']],'edges'=>[]]]]];
$a=['action'=>'save','id'=>$p['id'],'version'=>0,'entry'=>$p];
check(er_projects_apply($db,1,$a)['version']===1);
check(er_projects_apply($db,1,$a)['conflict']); // stale device must never overwrite
check(er_projects_apply($db,2,$a)['version']===1); // owner isolation
$a['version']=1;$a['entry']['name']='Geändert';check(er_projects_apply($db,1,$a)['version']===2);
check($db->query('SELECT payload FROM er_projects WHERE learner_id=2')->fetchColumn()===json_encode($p,JSON_UNESCAPED_UNICODE));
check(er_projects_apply($db,1,['action'=>'delete','id'=>'test-1','version'=>2])['version']===3);
check(er_projects_apply($db,1,$a)['conflict']); // deleted revision cannot resurrect
check((int)$db->query('SELECT deleted FROM er_projects WHERE learner_id=1')->fetchColumn()===1);
try{er_projects_apply($db,1,['id'=>'../bad','version'=>0,'entry'=>$p]);throw new RuntimeException('accepted invalid id');}catch(InvalidArgumentException $expected){}
echo "ER projects: database persistence, account isolation, stale-write and deletion protection OK\n";
