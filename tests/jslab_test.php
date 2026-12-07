<?php
// JSLab: Katalogeintrag, Kachel auf der Startseite und Detailseite /jslab/.
// C# und Python bleiben in ihren eigenen Prüfungen unangetastet.
declare(strict_types=1);
$db=tempnam(sys_get_temp_dir(),'gd-jslab-').'.sqlite';
putenv('GD_DB_PATH='.$db);
require __DIR__.'/../lib.php';
$failures=0;$count=0;
function check(bool $ok,string $label): void {global $failures,$count;$count++;if(!$ok){$failures++;fwrite(STDERR,"✗ $label\n");}}
$root=__DIR__.'/..';

$app=db()->query("SELECT * FROM apps WHERE name='JSLab'")->fetch(PDO::FETCH_ASSOC);
check(is_array($app),'JSLab wird in den Katalog übernommen');
check(($app['category']??'')==='windows' && ($app['status']??'')==='download','Kategorie Windows-Apps, Status Download');
check(($app['play_url']??'')==='https://github.com/willigering/JSLab/releases/latest/download/JSLab-Setup.exe','Haupt-Download zeigt auf den Installer (latest/download)');
check(($app['source_url']??'')==='https://github.com/willigering/JSLab' && ($app['details_url']??'')==='/jslab/','Quellcode- und Detailseiten-Link');
check((int)($app['published']??0)===1,'JSLab ist im Katalog veröffentlicht');
check((string)db()->query("SELECT value FROM settings WHERE key='catalog_sync_jslab'")->fetchColumn()==='1','Sync-Merker ist gesetzt');
$pythonVorher=(string)db()->query("SELECT short_description FROM apps WHERE name='PythonLab'")->fetchColumn();
$csharpVorher=(string)db()->query("SELECT short_description FROM apps WHERE details_url='/sharplab/'")->fetchColumn();
db()->prepare('UPDATE apps SET short_description=? WHERE id=?')->execute(['Geändert durch Admin',(int)$app['id']]);
catalog_sync(db());
$after=db()->query("SELECT short_description, COUNT(*) FROM apps WHERE name='JSLab'")->fetch(PDO::FETCH_NUM);
check($after[0]==='Geändert durch Admin' && (int)$after[1]===1,'Zweiter Sync überschreibt keine Admin-Änderung und legt nichts doppelt an');
check((string)db()->query("SELECT short_description FROM apps WHERE name='PythonLab'")->fetchColumn()===$pythonVorher,'PythonLab-Katalogtext bleibt bei JSLab unverändert');
check((string)db()->query("SELECT short_description FROM apps WHERE details_url='/sharplab/'")->fetchColumn()===$csharpVorher,'C#Lab-Katalogtext bleibt bei JSLab unverändert');
check(str_contains((string)$app['short_description'],'Version 0.2.0') && str_contains((string)$app['short_description'],'73 Begriffen'),'Katalogtext nennt 0.2.0 und 73 Begriffe');
$altJs='Der interaktive JavaScript-Trainer. JavaScript von null an lernen – mit mitgeliefertem Node.js, Autovervollständigung und KI-Hilfe. Version 0.1.0: kompletter Kurs mit 27 Lektionen, 216 Übungen, 81 Quizfragen, 72 Begriffen und 75 freien Aufgaben.';
$neuJs=(string)$app['short_description'];
db()->prepare("UPDATE apps SET short_description=? WHERE name='JSLab'")->execute([$altJs]);
db()->prepare("DELETE FROM settings WHERE key='catalog_update_jslab_0_2_0'")->execute();
catalog_sync(db());
check((string)db()->query("SELECT short_description FROM apps WHERE name='JSLab'")->fetchColumn()===$neuJs,'Unveränderter 0.1.0-Katalogtext wird auf 0.2.0 aktualisiert');
db()->prepare("UPDATE apps SET short_description=? WHERE name='JSLab'")->execute(['Geändert durch Admin']);
db()->prepare("DELETE FROM settings WHERE key='catalog_update_jslab_0_2_0'")->execute();
catalog_sync(db());
check((string)db()->query("SELECT short_description FROM apps WHERE name='JSLab'")->fetchColumn()==='Geändert durch Admin','JSLab-Aktualisierung überschreibt keine Admin-Beschreibung');

foreach(['jslab/index.php','jslab/jslab.css','jslab/preview.js','assets/jslab-matrix.js','assets/jslab-kachel.webp','assets/jslab-screenshot.webp','assets/uploads/jslab.png','assets/app-previews/jslab.png.webp','assets/project-icons/jslab.png'] as $f)
    check(is_file("$root/$f"),"Datei vorhanden: $f");
$kachel=getimagesize("$root/assets/jslab-kachel.webp");
check(is_array($kachel) && $kachel[0]===1280 && $kachel[1]===720,'Kachelbild ist 1280×720');

$home=file_get_contents("$root/index.php");
check(str_contains($home,'jslab-portal-card') && str_contains($home,'assets/jslab-kachel.webp') && str_contains($home,"'/jslab/'"),'Startseite hat die JSLab-Kachel mit eigenem Kachelbild');
check(str_contains($home,'pythonlab-portal-card') && str_contains($home,'sharplab-portal-card'),'PythonLab- und C#Lab-Kachel bleiben auf der Startseite');
$css=file_get_contents("$root/assets/home-v3.css");
check(str_contains($css,'.jslab-portal-card') && str_contains($css,'#F7DF1E') && str_contains($css,'#141414'),'Kachel nutzt JavaScript-Gelb auf Anthrazit');
check(str_contains($css,'.pythonlab-portal-card') && str_contains($css,'#FFD43B'),'PythonLab-Kachelfarben bleiben');

$page=file_get_contents("$root/jslab/index.php");
$pcss=file_get_contents("$root/jslab/jslab.css");
$js=file_get_contents("$root/assets/jslab-matrix.js");
check(substr_count($page,'class="primary-action" href="<?=e($download)?>"')===2,'Installer-Knopf im Hero und im Installationsabschnitt');
check(substr_count($page,'class="portable-action" href="<?=e($portable)?>"')===2,'Portable-Knopf im Hero und im Installationsabschnitt');
check(str_contains($page,'releases/latest/download/JSLab-Setup.exe') && str_contains($page,'releases/latest/download/JSLab-Windows.zip'),'Direktlinks auf latest/download für Installer und ZIP');
check(str_contains($page,'Installer herunterladen') && str_contains($page,'Portable Version (ZIP)') && str_contains($page,'Quellcode auf GitHub'),'Drei Knöpfe: Installer, Portable, Quellcode');
check(str_contains($pcss,'.jslab-page .primary-action{color:#141414;background:#F4F1E4') && str_contains($pcss,'.jslab-page .portable-action{color:#161406;background:#F7DF1E'),'Installer hell, Portable gelb');
check(str_contains($pcss,'flex-direction:column'),'Portable-Knopf steht unter dem Installer');
check(str_contains($pcss,'--jl-accent:#F7DF1E'),'Seitenfarbe Gelb #F7DF1E');
check(str_contains($page,'MIT-Lizenz') && !str_contains($page,'unter MIT'),'Wortlaut „MIT-Lizenz“');
check(str_contains($page,'Version 0.2.0') && str_contains($page,'28 Lektionen') && str_contains($page,'224 Übungen') && str_contains($page,'73 Begriffe') && str_contains($page,'75 freie Aufgaben'),'Seite nennt Version 0.2.0 und den Kurs');
check(str_contains($page,'Node.js 24.18.0') && str_contains($page,'TypeScript 5.9.3'),'Seite nennt Node.js 24.18.0 und TypeScript 5.9.3');
check(str_contains($page,'21f59f69fbd88b03ce92831a002cdc96f2d85ce37a591fe509ea06d698390ba0') && str_contains($page,'e8bd2b7745980769eaea931877e312df249b8ab9499c27dd23adc436f3fc20a7'),'SHA-256 von Installer und ZIP für Version 0.2.0');
check(!str_contains($page,'0.1.0'),'Kein 0.1.0-Wortlaut mehr');
check(!str_contains($page,'sobald die Dateien veröffentlicht sind'),'Die Seite verweist auf den veröffentlichten Download');
check(!str_contains(strtolower($page),'virustotal') && !str_contains($page,'Windows 10') && !str_contains($page,'Windows 11'),'Keine Virenscan- oder Windows-Versionsbehauptungen');
check(str_contains($page,'Willi Gering, Gering Digital'),'Urheber genannt');
check(str_contains($page,'../datenschutz.php#jslab') && str_contains(file_get_contents("$root/datenschutz.php"),'id="jslab"'),'Datenschutzabschnitt JSLab vorhanden und verlinkt');
check(str_contains(file_get_contents("$root/datenschutz.php"),'id="pythonlab"') && str_contains(file_get_contents("$root/datenschutz.php"),'id="sharplab"'),'Datenschutz von PythonLab und SharpLab bleibt');
check(str_contains($page,'class="jl-back-button" href="../#apps">← Zurück</a>'),'Zurück-Knopf');
check(!str_contains($page,'SharpLab') && !str_contains($page,'PythonLab') && !str_contains($pcss,'pythonlab'),'Keine SharpLab- oder PythonLab-Reste auf der JSLab-Seite');
check(str_contains($js,"(character.row + 0.5) * cell - scroll") && str_contains($js,"stream.phase = 'fading'") && str_contains($js,'character.age += dt'),'Regen: Zeichen stehen fest, bauen sich auf und verblassen');
check(str_contains($js,'prefers-reduced-motion') && str_contains($js,'247, 223, 30') && str_contains($js,'232, 226, 208'),'Regen in JavaScript-Gelb und warmem Weiß, reduzierte Bewegung respektiert');
check(str_contains($pcss,'pointer-events:none') && str_contains($pcss,'prefers-reduced-motion:reduce'),'Regen blockiert keine Klicks; reduzierte Bewegung berücksichtigt');
$py=file_get_contents("$root/pythonlab/index.php");
check(str_contains($py,'PythonLab-Setup.exe') && !str_contains($py,'JSLab'),'PythonLab-Seite bleibt ohne JSLab');
$sl=file_get_contents("$root/sharplab/index.php");
check(str_contains($sl,'SharpLab-Setup.exe') && !str_contains($sl,'JSLab'),'SharpLab-Seite bleibt ohne JSLab');

echo ($failures===0?'OK':"FAIL $failures")." ($count checks)\n";
@unlink($db);
exit($failures===0?0:1);
