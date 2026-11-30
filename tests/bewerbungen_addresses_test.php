<?php
declare(strict_types=1);
// Exercise the real migration against isolated SQLite data, never the live account.
$source=file_get_contents(__DIR__.'/../bewerbungen-api.php');
foreach ([['function allItems(', 'function importNovemberListings('],['function completeKnownAddresses(', 'function ready(']] as [$start,$end]) {
    $offset=strpos($source,$start);
    eval(substr($source,$offset,strpos($source,$end,$offset)-$offset));
}
function check(bool $ok,string $label): void { if(!$ok)throw new RuntimeException($label); }
$db=new PDO('sqlite::memory:',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
$db->exec('CREATE TABLE entries (id TEXT PRIMARY KEY,payload TEXT NOT NULL,updated_at TEXT NOT NULL)');
$db->exec('CREATE TABLE entry_migrations (id TEXT PRIMARY KEY)');
$db->exec("INSERT INTO entry_migrations VALUES ('2026-11-30-verified-addresses-v1')");
$fixtures=[
 ['Hereweare GmbH computer systemhaus','Lage','Im Seelenkamp 15','32791'],
 ['Bauvista GmbH & Co. KG','Lage','Triftenstraße 115','32791'],
 ['IHK Lippe zu Detmold','Detmold','Leonardo-da-Vinci-Weg 2','32760'],
 ['Jowat SE','Detmold','Ernst-Hilker-Straße 10-14','32758'],
 ['medianetx GmbH','Detmold','Spreckenburgstraße 10','32760'],
];
$insert=$db->prepare('INSERT INTO entries VALUES (?,?,?)');
foreach($fixtures as $i=>[$company,$city])$insert->execute(['test-'.$i,json_encode(['id'=>'test-'.$i,'company'=>$company,'city'=>$city,'status'=>'beworben','notes'=>'keep','contact'=>'Existing contact','email'=>'existing@example.org']), '2026-01-01']);
$conflict=['id'=>'conflict','company'=>'Jowat SE','city'=>'Detmold','street'=>'Manuell eingetragene Straße 99','postal'=>'99999'];
$insert->execute(['conflict',json_encode($conflict),'2026-01-01']);
$other=['id'=>'other','company'=>'Hereweare GmbH','city'=>'Berlin'];
$insert->execute(['other',json_encode($other),'2026-01-01']);
completeKnownAddresses($db);
$items=array_column(allItems($db),null,'id');
foreach($fixtures as $i=>[$company,$city,$street,$postal]){
 $item=$items['test-'.$i];
 check($item['street']===$street&&$item['postal']===$postal&&$item['postCity']===$city,'Complete correct address: '.$company);
 check($item['status']==='beworben'&&$item['notes']==='keep'&&$item['contact']==='Existing contact'&&$item['email']==='existing@example.org','Preserve application data');
 check(str_contains($item['contactInfo'],'https://'),'Retain source');
}
check($items['conflict']===$conflict,'Do not overwrite a manual address');
check($items['other']===$other,'Do not match another city');
$before=allItems($db);completeKnownAddresses($db);check(allItems($db)===$before,'Migration is idempotent');
check((int)$db->query("SELECT count(*) FROM entries WHERE updated_at='2026-01-01'")->fetchColumn()===7,'Preserve ordering timestamps');
echo "Addresses: five missing companies completed after v1; manual data, status, timestamps and other cities preserved; repeat safe.\n";
