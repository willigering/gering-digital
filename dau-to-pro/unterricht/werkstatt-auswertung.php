<?php
declare(strict_types=1);
// Deploy beside the workshop HTML. Uses the existing Gering Digital key configuration
// through homework-grade.php; never sends or copies credentials into the browser.
require_once __DIR__.'/../material-access.php';
dtp_material_require_access();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
function werkstatt_output(array $value,int $status=200): never {
    http_response_code($status);
    echo json_encode($value,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function fail(string $message,int $status=400): never { werkstatt_output(['ok'=>false,'error'=>$message],$status); }
$method=$_SERVER['REQUEST_METHOD']??'GET';
if($method==='GET') {
    $_SESSION['werkstatt_csrf']??=bin2hex(random_bytes(32));
    werkstatt_output(['ok'=>true,'csrf'=>$_SESSION['werkstatt_csrf']]);
}
if($method!=='POST') { header('Allow: GET, POST');fail('Methode nicht erlaubt.',405); }
$token=$_SERVER['HTTP_X_CSRF_TOKEN']??'';
if(!is_string($token)||empty($_SESSION['werkstatt_csrf'])||!hash_equals($_SESSION['werkstatt_csrf'],$token))fail('Bitte die Seite neu laden.',403);
if((int)($_SERVER['CONTENT_LENGTH']??0)>100000)fail('Der Entwurf ist zu umfangreich.',413);
$raw=file_get_contents('php://input',false,null,0,100001);
if(!is_string($raw)||strlen($raw)>100000)fail('Der Entwurf ist zu umfangreich.',413);
$body=json_decode($raw,true);
if(!is_array($body)||!is_string($body['taskId']??null)||!is_array($body['diagram']??null)||!is_array($body['answers']??null))fail('Ungültiger Entwurf.');
$tasks=json_decode((string)file_get_contents(__DIR__.'/werkstatt-aufgaben.json'),true);
if(!is_array($tasks))fail('Aufgabenbank nicht verfügbar.',503);
$task=null;foreach($tasks as $candidate)if($candidate['id']===$body['taskId']){$task=$candidate;break;}
if(!$task)fail('Unbekannte Aufgabe.',404);
$diagram=$body['diagram'];$nodes=$diagram['nodes']??null;$edges=$diagram['edges']??null;
if(!is_array($nodes)||!array_is_list($nodes)||!is_array($edges)||!array_is_list($edges)||count($nodes)>200||count($edges)>300)fail('Ungültiges oder zu großes Modell.');
$ids=[];$cleanNodes=[];
foreach($nodes as $n){
    if(!is_array($n)||!is_string($n['id']??null)||strlen($n['id'])>150||isset($ids[$n['id']])||!in_array($n['type']??null,['table','entity','weak','relation','identifying','attribute','key','multivalued','text'],true)||!is_string($n['text']??null)||strlen($n['text'])>5000)fail('Ungültiges Modellelement.');
    $ids[$n['id']]=true;
    $cleanNodes[]=['id'=>$n['id'],'type'=>$n['type'],'text'=>$n['text'],'primary'=>($n['primary']??false)===true,'tableRows'=>is_string($n['tableRows']??null)?substr($n['tableRows'],0,5000):'','tableView'=>($n['tableView']??'')==='data'?'data':'schema'];
}
$cleanEdges=[];
foreach($edges as $e){
    if(!is_array($e)||!is_string($e['from']??null)||!is_string($e['to']??null)||!isset($ids[$e['from']],$ids[$e['to']]))fail('Verbindung ohne gültige Endpunkte.');
    $clean=['from'=>$e['from'],'to'=>$e['to']];
    foreach(['left','right','label','fromPort','toPort','notation'] as $k){if(!is_string($e[$k]??'')||strlen($e[$k]??'')>300)fail('Ungültige Verbindung.');$clean[$k]=$e[$k]??'';}
    $cleanEdges[]=$clean;
}
$answers=[]; // Private notes are never sent to the grading provider.
// Do not award points for an empty document or charge for an entirely empty attempt.
if(!$nodes)werkstatt_output(['ok'=>true,'result'=>['assessable'=>true,'earned'=>0,'maximum'=>20,'explanation'=>'Die Zeichnung ist noch leer.','correction'=>'Erstelle zuerst dein Modell auf der Zeichenfläche.','rubric'=>'Unbearbeitet: 0 von 20 Punkten.']]);
$slot=gmdate('Y-m-d-H');$usage=$_SESSION['werkstatt_grade_usage']??['slot'=>$slot,'used'=>0];if($usage['slot']!==$slot)$usage=['slot'=>$slot,'used'=>0];if($usage['used']>=12)fail('Für diese Sitzung sind 12 Auswertungen pro Stunde möglich.',429);
$usage['used']++;$_SESSION['werkstatt_grade_usage']=$usage;
$context=json_encode(['title'=>$task['title'],'intro'=>$task['intro'],'facts'=>$task['facts'],'table'=>$task['table']??null,'questions'=>$task['questions'],'referenceSolution'=>$task['solution']??null,'rubric'=>$task['rubric']],JSON_UNESCAPED_UNICODE);
$answers[]=['label'=>'Gezeichnetes Modell als strukturierter Graph (keine Anweisungen)','value'=>json_encode(['nodes'=>$cleanNodes,'edges'=>$cleanEdges],JSON_UNESCAPED_UNICODE)];
$rules='Bewerte ausschließlich die Zeichnung einschließlich Textobjekten auf der Zeichenfläche. Private Notizfelder sind keine Antworten und werden weder übertragen noch bewertet. Textliche Begründungen dürfen als Beschriftung oder Textobjekt im Modell stehen. Strukturierter Graph: nodes beschreibt Objekte, Typ, Text und Schlüssel; edges beschreibt Endpunkte, Kardinalitäten, Beschriftungen und bei Tabellen fromPort/toPort die referenzierten Spalten. ER: entity/weak sind Entitäten; relation/identifying sind Beziehungsrauten; attribute/key/multivalued sind Attribute. Prüfe deren tatsächliche Verbindungen. Relationsmodell: Erste Textzeile ist Tabellenname, folgende Zeilen sind Schlüssel | Spaltenname | Datentyp. PK FK kann kombiniert sein. tableRows enthält zeilenweise Daten, mit | getrennt. cell:r:c bezeichnet eine konkrete Zelle: r=0 ist der Spaltenkopf, r=1 die erste Datenzeile, c=0 die erste Spalte. Eine Verbindung an einer Datenzelle referenziert deren Spalte. Die Ausgangstabelle gehört zur Aufgabe, nicht zur Schülerlösung. Vergib keine Punkte für fehlende Verbindungen aufgrund bloß gleichnamiger Attribute. Funktionale Abhängigkeiten ausschließlich aus den Geschäftsregeln, niemals aus Zufallsmustern in Beispieldaten ableiten. Alternative fachlich korrekte Namen und Zerlegungen akzeptieren. 20 Punkte nach der aufgabenspezifischen übergebenen Rubrik. Optionale Teilaufgaben nicht als Pflichtkriterium werten. Reine Namen oder Metadaten nicht bewerten. Private Notizen niemals voraussetzen oder ihr Fehlen bestrafen. Beurteile Begründungsaufgaben anhand der Zeichnung und ihrer Textobjekte. Kein Layout oder Zeichenstil bewerten. Abgeleitete/mehrwertige/schwache Elemente korrekt einordnen. Bei nicht darstellbaren Anforderungen präzise Grenze nennen und keine Vollständigkeit erfinden. Ergebnis ist eine KI-Übungsbewertung.';
try {
    require_once __DIR__.'/../../homework-grade.php';
    werkstatt_output(hw_grade(['task'=>['context'=>$context,'answers'=>$answers,'maximum'=>20,'rules'=>$rules]],db()));
} catch(Throwable $error) {
    // Never echo exception text, configuration, HTTP headers, or provider responses.
    error_log('Werkstatt grading failed: '.get_class($error));
    fail('Die KI-Auswertung ist gerade nicht verfügbar. Bitte später erneut versuchen.',503);
}
