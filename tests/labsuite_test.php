<?php
// DEV Suite: Katalogeintrag, Kachel auf der Startseite und Detailseite /labsuite/.
declare(strict_types=1);
$db=tempnam(sys_get_temp_dir(),'gd-labsuite-').'.sqlite';
putenv('GD_DB_PATH='.$db);
require __DIR__.'/../lib.php';
require __DIR__.'/../labsuite/release.php';
$failures=0;$count=0;
function check(bool $ok,string $label): void {global $failures,$count;$count++;if(!$ok){$failures++;fwrite(STDERR,"✗ $label\n");}}
$root=__DIR__.'/..';
$neuText='Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab, SQLLab, NetLab und LinuxLab.';
$fuenfText='Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab, SQLLab und NetLab.';
$altText='Die gemeinsame Zentrale für die IT-Lernprogramme. Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab und SQLLab. Version 0.1.0.';

$app=db()->query("SELECT * FROM apps WHERE name='DEV Suite'")->fetch(PDO::FETCH_ASSOC);
check(is_array($app),'DEV Suite wird in den Katalog übernommen');
check(($app['category']??'')==='windows' && ($app['status']??'')==='download','Kategorie Windows-Apps, Status Download');
check(($app['play_url']??'')==='https://github.com/willigering/LabSuite/releases/latest/download/LabSuite-Setup.exe','Haupt-Download des Katalogs zeigt auf den Installer');
check(($app['source_url']??'')==='https://github.com/willigering/LabSuite' && ($app['details_url']??'')==='/labsuite/','Quellcode- und Detailseiten-Link');
check((int)($app['published']??0)===1,'DEV Suite ist im Katalog veröffentlicht');
check((string)db()->query("SELECT value FROM settings WHERE key='catalog_sync_labsuite'")->fetchColumn()==='1','Sync-Merker ist gesetzt');
check((string)$app['short_description']===$neuText,'Katalogtext nennt die sechs Labs ohne festgeschriebene Version');
check(substr_count((string)$app['short_description'],'SharpLab')===0,'Der Katalog nennt C#Lab, nicht ein zweites SharpLab');
$jsVorher=(string)db()->query("SELECT short_description FROM apps WHERE name='JSLab'")->fetchColumn();
$pyVorher=(string)db()->query("SELECT short_description FROM apps WHERE name='PythonLab'")->fetchColumn();
$csVorher=(string)db()->query("SELECT short_description FROM apps WHERE details_url='/sharplab/'")->fetchColumn();
db()->prepare('UPDATE apps SET short_description=? WHERE id=?')->execute(['Geändert durch Admin',(int)$app['id']]);
catalog_sync(db());
$after=db()->query("SELECT short_description, COUNT(*) FROM apps WHERE name='DEV Suite'")->fetch(PDO::FETCH_NUM);
check($after[0]==='Geändert durch Admin' && (int)$after[1]===1,'Zweiter Sync überschreibt keine Admin-Änderung und legt nichts doppelt an');
check((string)db()->query("SELECT short_description FROM apps WHERE name='JSLab'")->fetchColumn()===$jsVorher,'JSLab-Katalogtext bleibt');
check((string)db()->query("SELECT short_description FROM apps WHERE name='PythonLab'")->fetchColumn()===$pyVorher,'PythonLab-Katalogtext bleibt');
check((string)db()->query("SELECT short_description FROM apps WHERE details_url='/sharplab/'")->fetchColumn()===$csVorher,'C#Lab-Katalogtext bleibt');

db()->prepare('UPDATE apps SET name=?, short_description=? WHERE details_url=?')->execute(['Meine Suite','Geändert durch Admin','/labsuite/']);
db()->exec("DELETE FROM settings WHERE key IN ('catalog_rename_labsuite_devsuite','catalog_update_labsuite_devsuite_text')");
catalog_sync(db());
$geschuetzt=db()->query("SELECT name, short_description FROM apps WHERE details_url='/labsuite/'")->fetchAll(PDO::FETCH_ASSOC);
check(count($geschuetzt)===1 && $geschuetzt[0]['name']==='Meine Suite' && $geschuetzt[0]['short_description']==='Geändert durch Admin','Ein bereits geänderter Katalogeintrag bleibt unverändert');

db()->prepare('UPDATE apps SET name=?, short_description=? WHERE details_url=?')->execute(['Lab Suite',$altText,'/labsuite/']);
db()->exec("DELETE FROM settings WHERE key IN ('catalog_rename_labsuite_devsuite','catalog_update_labsuite_devsuite_text','catalog_update_labsuite_linuxlab_text')");
catalog_sync(db());
$migriert=db()->query("SELECT name, short_description FROM apps WHERE details_url='/labsuite/'")->fetchAll(PDO::FETCH_ASSOC);
check(count($migriert)===1 && $migriert[0]['name']==='DEV Suite' && $migriert[0]['short_description']===$neuText,'Unveränderter Bestand Lab Suite wird zu DEV Suite');
check((int)db()->query("SELECT COUNT(*) FROM apps WHERE name='Lab Suite'")->fetchColumn()===0,'Der alte Name bleibt nicht als zweite Kachel');
$vierText='Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab und SQLLab.';
db()->prepare('UPDATE apps SET short_description=? WHERE details_url=?')->execute([$vierText,'/labsuite/']);
db()->exec("DELETE FROM settings WHERE key IN ('catalog_update_labsuite_netlab_text','catalog_update_labsuite_linuxlab_text')");
catalog_sync(db());
check((string)db()->query("SELECT short_description FROM apps WHERE details_url='/labsuite/'")->fetchColumn()===$neuText,'Der unveränderte Vier-Labs-Satz wird um NetLab und LinuxLab ergänzt');
db()->prepare('UPDATE apps SET short_description=? WHERE details_url=?')->execute([$fuenfText,'/labsuite/']);
db()->exec("DELETE FROM settings WHERE key='catalog_update_labsuite_linuxlab_text'");
catalog_sync(db());
check((string)db()->query("SELECT short_description FROM apps WHERE details_url='/labsuite/'")->fetchColumn()===$neuText,'Der unveränderte Fünf-Labs-Satz wird um LinuxLab ergänzt');
db()->prepare('UPDATE apps SET short_description=? WHERE details_url=?')->execute(['Eigener Suite-Text','/labsuite/']);
db()->exec("DELETE FROM settings WHERE key='catalog_update_labsuite_linuxlab_text'");
catalog_sync(db());
check((string)db()->query("SELECT short_description FROM apps WHERE details_url='/labsuite/'")->fetchColumn()==='Eigener Suite-Text','Ein geänderter Suite-Text bleibt bei der LinuxLab-Ergänzung');
db()->prepare('UPDATE apps SET short_description=? WHERE details_url=?')->execute(['Eigener Suite-Text','/labsuite/']);
db()->exec("DELETE FROM settings WHERE key='catalog_update_labsuite_netlab_text'");
catalog_sync(db());
check((string)db()->query("SELECT short_description FROM apps WHERE details_url='/labsuite/'")->fetchColumn()==='Eigener Suite-Text','Ein geänderter Suite-Text bleibt bei der NetLab-Ergänzung');

foreach(['labsuite/index.php','labsuite/labsuite.css','labsuite/preview.js','labsuite/release.php','assets/labsuite-kachel.webp','assets/labsuite-screenshot.webp','assets/uploads/labsuite.png','assets/project-icons/labsuite.png'] as $f)
    check(is_file("$root/$f"),"Datei vorhanden: $f");
$kachel=getimagesize("$root/assets/labsuite-kachel.webp");
check(is_array($kachel) && $kachel[0]===1280 && $kachel[1]===720,'Kachelbild ist 1280×720');
$bild=getimagesize("$root/assets/labsuite-screenshot.webp");
check(is_array($bild) && $bild[0]===1480 && $bild[1]===980,'Screenshot ist 1480×980');

$home=file_get_contents("$root/index.php");
check(str_contains($home,'labsuite-portal-card') && str_contains($home,'assets/labsuite-kachel.webp') && str_contains($home,"'/labsuite/'"),'Startseite hat die DEV-Suite-Kachel');
check(str_contains($home,'aria-label="DEV Suite – Windows-App öffnen"') && str_contains($home,'alt="DEV Suite – Übersicht mit JSLab, PythonLab, C#Lab, SQLLab, NetLab und LinuxLab"'),'Startseite nennt DEV Suite');
check(str_contains($home,"'/netlab/'") && str_contains($home,"'NetLab'"),'NetLab bleibt auf der Startseite in der DEV Suite');
check(str_contains($home,"'/linuxlab/'") && str_contains($home,"'LinuxLab'"),'LinuxLab gehört auf der Startseite zur DEV Suite');
check(str_contains($home,'jslab-portal-card') && str_contains($home,'pythonlab-portal-card') && str_contains($home,'sharplab-portal-card'),'Die bestehenden Lab-Kachelvorlagen bleiben kompatibel');
$css=file_get_contents("$root/assets/home-v3.css");
check(str_contains($css,'.labsuite-portal-card') && str_contains($css,'#09090F') && str_contains($css,'#C084FC'),'Kachel nutzt den Suite-Akzent auf #09090F');
check(str_contains($css,'.jslab-portal-card') && str_contains($css,'#F7DF1E') && str_contains($css,'#141414'),'JSLab-Gelb bleibt');

$page=file_get_contents("$root/labsuite/index.php");
$pcss=file_get_contents("$root/labsuite/labsuite.css");
check(substr_count($page,'class="primary-action" href="<?=e($download)?>"')===2,'Installer-Knopf im Hero und im Installationsabschnitt');
check(substr_count($page,'class="portable-action" href="<?=e($portable)?>"')===2,'Portable-Knopf im Hero und im Installationsabschnitt');
check(!str_contains($page,'LabSuite/releases/latest/download/'),'Die Produktseite verkettet keine Prüfsumme mit latest/download');
check(!str_contains($page,'e1fd4792dc06dc9f696135d6bdfad1dd7737f466c1f54f2f811513ba16ca7d38') && !str_contains($page,'54eac629a5dd6f404b955a126110ac0aed63b0c6974897f9b9b2e0f68fe1e050'),'Keine fest eingebauten Prüfsummen von 0.1.0');
check(str_contains($page,'labsuite_release_laden') && str_contains($page,'data-copy'),'Version, URL und Prüfsumme kommen aus dem Release, kopierbar');
check(str_contains($page,'Installer herunterladen') && str_contains($page,'Portable Version (ZIP)') && str_contains($page,'Quellcode auf GitHub'),'Drei Wege: Installer, Portable, Quellcode');
check(str_contains($page,'class="source-link"') && str_contains($page,'Versionshinweise auf GitHub'),'GitHub bleibt ein ruhiger Link, die Versionshinweise sind verlinkt');
check(str_contains($pcss,'.labsuite-page .primary-action{color:#140818;background:#C084FC') && str_contains($pcss,'.labsuite-page .portable-action{color:#F4F4F6;background:#1A1A25;border:1px solid #383849;}'),'Installer flieder, Portable neutral');
check(str_contains($pcss,'flex-direction:column'),'Portable-Knopf steht unter dem Installer');
check(str_contains($pcss,'background:#09090F') && str_contains($pcss,'--ls-accent:#C084FC'),'Seite #09090F mit fliederfarbenem Akzent');
check(!str_contains($pcss,'animation:ls-drift') && str_contains($pcss,'pointer-events:none') && str_contains($pcss,'prefers-reduced-motion:reduce'),'Kein laufendes Raster; reduzierte Bewegung bleibt berücksichtigt');
check(str_contains($page,'MIT-Lizenz') && !str_contains($page,'unter MIT'),'Wortlaut „MIT-Lizenz“');
check(str_contains($page,'DEV Suite') && str_contains($page,'JSLab') && str_contains($page,'PythonLab') && str_contains($page,'C#Lab') && str_contains($page,'SQLLab') && str_contains($page,'NetLab') && str_contains($page,'LinuxLab'),'Seite nennt DEV Suite und die sechs Labs');
check(!str_contains($page,'Lab Suite'),'Der alte Produktname steht nicht mehr auf der Seite');
check(str_contains($page,'width="1480" height="980"'),'Der Screenshot hat die Maße des aufgenommenen Fensters');
check(str_contains($page,'href="../sqllab/"') && !str_contains($page,'Noch nicht veröffentlicht'),'SQLLab verlinkt die eigene Download-Seite');
check(substr_count($page,'SharpLab')===2,'C#Lab lädt den bestehenden SharpLab-Installer aus dessen Repository');
check(!str_contains($page,'sobald die Dateien veröffentlicht sind'),'Die Seite verweist auf den veröffentlichten Download');
check(!str_contains(strtolower($page),'virustotal') && !str_contains($page,'Windows 10') && !str_contains($page,'Windows 11'),'Keine Virenscan- oder Windows-Versionsbehauptungen');
check(!str_contains($page,'Eigene Ideen · Eigene Apps') && !str_contains($page,'Deine IT-Werkzeuge'),'Kein Suite-Slogan');
check(str_contains($page,'Willi Gering, Gering Digital'),'Urheber genannt');
check(str_contains($page,'../datenschutz.php#labsuite') && str_contains(file_get_contents("$root/datenschutz.php"),'id="labsuite"'),'Datenschutzabschnitt vorhanden und verlinkt');
$recht=file_get_contents("$root/datenschutz.php");
check(str_contains($recht,'DEV Suite') && str_contains($recht,'api.github.com') && str_contains($recht,'keine Anmeldung') && str_contains($recht,'einstellungen.json'),'Datenschutz nennt DEV Suite, die lokale Datei und die GitHub-Updateprüfung');
check(!str_contains($recht,'Lab Suite'),'Der Datenschutz nennt den sichtbaren Namen DEV Suite');
check(str_contains($recht,'id="jslab"') && str_contains($recht,'id="pythonlab"') && str_contains($recht,'id="sharplab"') && str_contains($recht,'id="sqllab"'),'Datenschutz der Labs bleibt');
$sql=file_get_contents("$root/sqllab/index.php");
check(is_file("$root/sqllab/index.php") && str_contains($sql,'SQLLab-Setup.exe') && str_contains($sql,'SQLLab-Windows.zip'),'SQLLab-Seite verlinkt Installer und ZIP');
check(str_contains($sql,'/releases/latest/download/SQLLab-Setup.exe.sha256') && str_contains($sql,'/releases/latest/download/SQLLab-Windows.zip.sha256') && str_contains($sql,'demselben <a href='),'SQLLab verlinkt aktuelle Prüfsummen und weist auf dasselbe Release hin');
check(str_contains($sql,'Willi Gering, Gering Digital') && str_contains($sql,'../datenschutz.php#sqllab'),'SQLLab nennt Urheber und Datenschutz');
check(!str_contains($home,'sqllab-portal-card') && !str_contains(file_get_contents("$root/catalog_lib.php"),'catalog_sync_sqllab'),'Keine zusätzliche SQLLab-Kachel auf der Startseite');
$net=file_get_contents("$root/netlab/index.php");
check(is_file("$root/netlab/index.php") && str_contains($net,'NetLab-Setup.exe') && str_contains($net,'NetLab-Windows.zip'),'NetLab-Seite verlinkt Installer und ZIP');
check(str_contains($net,'1e564261ad9c6dc58db91170feca0bb64329e3568c8fe7eece3ec1633a5cc518') && str_contains($net,'39f85c41714ffc6174d230054c4b906ff1736b20a4fe9ace5ce3b73195c9718a'),'NetLab-Prüfsummen von 0.4.0 stehen auf der Seite');
check(str_contains($net,'Willi Gering, Gering Digital') && str_contains($net,'../datenschutz.php#netlab'),'NetLab nennt Urheber und Datenschutz');
check(str_contains($page,'href="../netlab/"') && str_contains($page,'NetLab/releases/latest/download/NetLab-Setup.exe'),'DEV Suite verlinkt die NetLab-Seite und den Installer');
check(!str_contains($home,'netlab-portal-card') && !str_contains(file_get_contents("$root/catalog_lib.php"),'catalog_sync_netlab'),'Keine zusätzliche NetLab-Kachel auf der Startseite');
$netBild=getimagesize("$root/assets/netlab-kachel.webp");
check(is_array($netBild) && $netBild[0]===1280 && $netBild[1]===720,'NetLab-Kachel ist 1280×720');
check(str_contains($recht,'id="netlab"'),'Datenschutzabschnitt für NetLab');
$lx=file_get_contents("$root/linuxlab/index.php");
check(is_file("$root/linuxlab/index.php") && str_contains($lx,'LinuxLab-Setup.exe') && str_contains($lx,'LinuxLab-Windows.zip'),'LinuxLab-Seite verlinkt Installer und ZIP');
check(!str_contains($lx,'__SHA_') && !str_contains($lx,'_MB__') && preg_match_all('/<code>[0-9a-f]{64}<\/code>/',$lx)===2,'LinuxLab-Prüfsummen von 1.0.0 stehen auf der Seite');
check(str_contains($lx,'Willi Gering, Gering Digital') && str_contains($lx,'../datenschutz.php#linuxlab') && str_contains($lx,'MIT-Lizenz'),'LinuxLab nennt Urheber, Lizenz und Datenschutz');
check(!preg_match('/willi@|\/home\/willi/i',$lx),'Die LinuxLab-Seite zeigt keinen persönlichen Konsolennamen');
check(str_contains($page,'href="../linuxlab/"') && str_contains($page,'LinuxLab/releases/latest/download/LinuxLab-Setup.exe'),'DEV Suite verlinkt die LinuxLab-Seite und den Installer');
check(!str_contains($home,'linuxlab-portal-card') && !str_contains(file_get_contents("$root/catalog_lib.php"),'catalog_sync_linuxlab'),'Keine zusätzliche LinuxLab-Kachel auf der Startseite');
foreach(['linuxlab-kachel.webp'=>[1280,720],'linuxlab-uebung.webp'=>null,'linuxlab-lernpfad.webp'=>null] as $f=>$mass){$b=@getimagesize("$root/assets/$f");check(is_array($b) && ($mass===null || ($b[0]===$mass[0] && $b[1]===$mass[1])),"LinuxLab-Bild $f vorhanden".($mass?' und 1280×720':''));}
check(str_contains($recht,'id="linuxlab"') && str_contains($recht,'%AppData%\\LinuxLab'),'Datenschutzabschnitt für LinuxLab');
check(str_contains($page,'class="ls-back-button" href="../#apps">← Zurück</a>'),'Zurück-Knopf');
check(!str_contains($page,'Convy') && !str_contains($page,'Desk Control') && !str_contains($page,'SchemaLab'),'Andere Programme stehen nicht in der Suite');
check(str_contains($page,'gering-digital-logo-icon.png'),'Die Seite nutzt das vorhandene GD-Logo');
$js=file_get_contents("$root/jslab/index.php");
check(str_contains($js,'JSLab-Setup.exe') && str_contains($js,'21f59f69fbd88b03ce92831a002cdc96f2d85ce37a591fe509ea06d698390ba0'),'JSLab-Seite und ihre Prüfsumme von 0.2.0 bleiben');

$hashA=str_repeat('a',64);
$hashB=str_repeat('b',64);
$hashC=str_repeat('c',64);
$gueltig=json_encode([
    'tag_name'=>'v0.2.0',
    'prerelease'=>false,
    'assets'=>[
        ['name'=>'LabSuite-Setup.exe','browser_download_url'=>'https://github.com/willigering/LabSuite/releases/download/v0.2.0/LabSuite-Setup.exe','size'=>57252250,'digest'=>'sha256:'.$hashA],
        ['name'=>'LabSuite-Windows.zip','browser_download_url'=>'https://github.com/willigering/LabSuite/releases/download/v0.2.0/LabSuite-Windows.zip','size'=>58000000,'digest'=>'sha256:'.$hashB],
    ],
], JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
$gelesen=labsuite_release_aus_json($gueltig);
check($gelesen['ok']===true && $gelesen['version']==='0.2.0','Tag v0.2.0 wird zur Version 0.2.0');
check(str_contains($gelesen['installer']['url'],'/releases/download/v0.2.0/LabSuite-Setup.exe') && $gelesen['installer']['sha256']===$hashA && $gelesen['installer']['groesse']==='54,6 MB','Installer-URL, Prüfsumme und Größe stammen aus derselben Antwort');
check($gelesen['portable']['sha256']===$hashB,'Die ZIP-Prüfsumme bleibt bei ihrer Datei');

$falsch=json_encode([
    'tag_name'=>'v0.2.0',
    'assets'=>[
        ['name'=>'LabSuite-Setup.exe','browser_download_url'=>'https://github.com/willigering/LabSuite/releases/latest/download/LabSuite-Setup.exe','size'=>1000,'digest'=>'sha256:'.$hashA],
        ['name'=>'LabSuite-Windows.zip','browser_download_url'=>'https://github.com/willigering/LabSuite/releases/download/v0.2.0/LabSuite-Windows.zip','size'=>1000,'digest'=>'sha256:'.$hashB],
    ],
], JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
check(labsuite_release_aus_json($falsch)['ok']===false,'latest/download wird nicht als Download-URL akzeptiert');

$konfliktJson=json_encode([
    'tag_name'=>'v0.2.0',
    'assets'=>[
        ['name'=>'LabSuite-Setup.exe','browser_download_url'=>'https://github.com/willigering/LabSuite/releases/download/v0.2.0/LabSuite-Setup.exe','size'=>1000,'digest'=>'sha256:'.$hashA],
        ['name'=>'LabSuite-Setup.exe.sha256','browser_download_url'=>'https://github.com/willigering/LabSuite/releases/download/v0.2.0/LabSuite-Setup.exe.sha256','size'=>80],
        ['name'=>'LabSuite-Windows.zip','browser_download_url'=>'https://github.com/willigering/LabSuite/releases/download/v0.2.0/LabSuite-Windows.zip','size'=>1000,'digest'=>'sha256:'.$hashB],
    ],
], JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
$konflikt=labsuite_release_aus_json($konfliktJson, ['LabSuite-Setup.exe.sha256'=>$hashC."  LabSuite-Setup.exe\n"]);
check($konflikt['ok']===true && $konflikt['installer']['sha256']==='' && $konflikt['installer']['konflikt']===true && $konflikt['portable']['sha256']===$hashB,'Widersprüchliche Prüfsummen werden nicht angezeigt');

$dir=sys_get_temp_dir().DIRECTORY_SEPARATOR.'ls-rel-'.bin2hex(random_bytes(4));
mkdir($dir);
$leerDatei=$dir.DIRECTORY_SEPARATOR.'leer.json';
$leer=labsuite_release_laden($leerDatei, static fn(string $url): ?string => null);
check($leer['ok']===false && $leer['installer']===null && $leer['ausCache']===false,'Ohne Cache bleiben Version und Downloads leer');
file_put_contents($dir.DIRECTORY_SEPARATOR.'cache.json', json_encode($gelesen, JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR));
$ausCache=labsuite_release_laden($dir.DIRECTORY_SEPARATOR.'cache.json', static fn(string $url): ?string => null);
check($ausCache['ok']===true && $ausCache['ausCache']===true && str_contains($ausCache['hinweis'],'zuletzt gelesene Stand'),'Bei einem Ausfall gilt der letzte stimmige Cache');
check($ausCache['installer']['sha256']===$hashA && str_contains($ausCache['installer']['url'],'/releases/download/v0.2.0/'),'Der Cache behält URL und Prüfsumme zusammen');
$altCache=$dir.DIRECTORY_SEPARATOR.'alt.json';
$altStand=json_decode(json_encode($gelesen), true);
$altStand['installer']['url']='https://github.com/willigering/LabSuite/releases/latest/download/LabSuite-Setup.exe';
file_put_contents($altCache, json_encode($altStand, JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR));
check(labsuite_cache_lesen($altCache)===null,'Ein Cache mit latest/download wird verworfen');
$stand=$dir.DIRECTORY_SEPARATOR.'stand.json';
file_put_contents($stand, json_encode($gelesen, JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR));
$ausStand=labsuite_release_laden($dir.DIRECTORY_SEPARATOR.'fehlt.json', static fn(string $url): ?string => null, $stand);
check($ausStand['ok']===true && $ausStand['ausCache']===true && $ausStand['version']==='0.2.0' && $ausStand['installer']['sha256']===$hashA,'Ohne Live-Zugriff gilt der mitgelieferte, stimmige Stand');
$frisch=$dir.DIRECTORY_SEPARATOR.'frisch.json';
$geladen=labsuite_release_laden($frisch, static function (string $url) use ($gueltig): ?string {
    return str_contains($url,'api.github.com') ? $gueltig : null;
});
check($geladen['ok']===true && $geladen['version']==='0.2.0' && $geladen['ausCache']===false && is_file($frisch),'Ein gültiges Release wird übernommen und zwischengespeichert');
$vorab=json_decode((string)file_get_contents($frisch), true);
check(is_array($vorab) && empty($vorab['ausCache']) && ($vorab['installer']['sha256']??'')===$hashA,'Der Cache markiert sich nicht selbst als veraltet');

echo ($failures===0?'OK':"FAIL $failures")." ($count checks)\n";
@unlink($db);
exit($failures===0?0:1);
