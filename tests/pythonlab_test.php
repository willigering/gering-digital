<?php
// PythonLab: Katalogeintrag, Kachel auf der Startseite und Detailseite /pythonlab/.
declare(strict_types=1);
$db=tempnam(sys_get_temp_dir(),'gd-pythonlab-').'.sqlite';
putenv('GD_DB_PATH='.$db);
require __DIR__.'/../lib.php';
$failures=0;$count=0;
function check(bool $ok,string $label): void {global $failures,$count;$count++;if(!$ok){$failures++;fwrite(STDERR,"✗ $label\n");}}
$root=__DIR__.'/..';

// --- Katalog (einmaliger Sync wie bei SharpLab) ---
$app=db()->query("SELECT * FROM apps WHERE name='PythonLab'")->fetch(PDO::FETCH_ASSOC);
check(is_array($app),'PythonLab wird in den Katalog übernommen');
check(($app['category']??'')==='windows' && ($app['status']??'')==='download','Kategorie Windows-Apps, Status Download');
check(($app['play_url']??'')==='https://github.com/willigering/PythonLab/releases/latest/download/PythonLab-Setup.exe','Haupt-Download zeigt auf den Installer (latest/download)');
check(($app['source_url']??'')==='https://github.com/willigering/PythonLab' && ($app['details_url']??'')==='/pythonlab/','Quellcode- und Detailseiten-Link');
check((int)($app['published']??0)===1,'PythonLab ist veröffentlicht');
check((string)db()->query("SELECT value FROM settings WHERE key='catalog_sync_pythonlab'")->fetchColumn()==='1','Sync-Merker ist gesetzt');
db()->prepare('UPDATE apps SET short_description=? WHERE id=?')->execute(['Geändert durch Admin',(int)$app['id']]);
catalog_sync(db());
$after=db()->query("SELECT short_description, COUNT(*) FROM apps WHERE name='PythonLab'")->fetch(PDO::FETCH_NUM);
check($after[0]==='Geändert durch Admin' && (int)$after[1]===1,'Zweiter Sync überschreibt keine Admin-Änderung und legt nichts doppelt an');
check(db()->query("SELECT COUNT(*) FROM apps WHERE details_url='/sharplab/'")->fetchColumn()==1,'C#Lab-Eintrag (Pfad /sharplab/) bleibt unverändert vorhanden');
check(str_contains((string)$app['short_description'],'Version 0.3.0') && str_contains((string)$app['short_description'],'28 Lektionen') && !str_contains((string)$app['short_description'],'Lektion 1'),'Neuer Katalogtext nennt 0.3.0 und den kompletten Kurs');
check((string)db()->query("SELECT value FROM settings WHERE key='catalog_update_pythonlab_0_2_0'")->fetchColumn()==='1','Aktualisierungs-Merker für 0.2.0 ist gesetzt');
check((string)db()->query("SELECT value FROM settings WHERE key='catalog_update_pythonlab_0_3_0'")->fetchColumn()==='1','Aktualisierungs-Merker für 0.3.0 ist gesetzt');

$altText='Der interaktive Python-Trainer. Python von null an lernen – mit mitgeliefertem Python, Autovervollständigung und KI-Hilfe. Version 0.1.0 mit Lektion 1, weitere folgen.';
$neuText=(string)$app['short_description'];
$sharplabVorher=(string)db()->query("SELECT short_description FROM apps WHERE details_url='/sharplab/'")->fetchColumn();
db()->prepare("UPDATE apps SET short_description=? WHERE name='PythonLab'")->execute([$altText]);
db()->prepare("DELETE FROM settings WHERE key='catalog_update_pythonlab_0_2_0'")->execute();
db()->prepare("DELETE FROM settings WHERE key='catalog_update_pythonlab_0_3_0'")->execute();
catalog_sync(db());
check((string)db()->query("SELECT short_description FROM apps WHERE name='PythonLab'")->fetchColumn()===$neuText,'Unveränderter 0.1.0-Katalogtext wird über 0.2.0 auf 0.3.0 aktualisiert');
check((string)db()->query("SELECT short_description FROM apps WHERE details_url='/sharplab/'")->fetchColumn()===$sharplabVorher,'C#Lab-Katalogtext bleibt bei der PythonLab-Aktualisierung unverändert');
db()->prepare("UPDATE apps SET short_description=? WHERE name='PythonLab'")->execute(['Geändert durch Admin']);
db()->prepare("DELETE FROM settings WHERE key='catalog_update_pythonlab_0_2_0'")->execute();
db()->prepare("DELETE FROM settings WHERE key='catalog_update_pythonlab_0_3_0'")->execute();
catalog_sync(db());
check((string)db()->query("SELECT short_description FROM apps WHERE name='PythonLab'")->fetchColumn()==='Geändert durch Admin','Aktualisierung überschreibt keine abweichende Admin-Beschreibung');
check((string)db()->query("SELECT value FROM settings WHERE key='catalog_update_pythonlab_0_3_0'")->fetchColumn()==='1','Merker bleibt auch nach übersprungener Admin-Änderung gesetzt');

// --- Dateien ---
foreach(['pythonlab/index.php','pythonlab/pythonlab.css','pythonlab/preview.js','assets/pythonlab-matrix.js','assets/pythonlab-kachel.webp','assets/pythonlab-screenshot.webp','assets/uploads/pythonlab.png','assets/app-previews/pythonlab.png.webp','assets/project-icons/pythonlab.png'] as $f)
    check(is_file("$root/$f"),"Datei vorhanden: $f");
$kachel=getimagesize("$root/assets/pythonlab-kachel.webp");
check(is_array($kachel) && $kachel[0]*9===$kachel[1]*16,'Kachelbild ist 16:9');

// --- Startseite ---
$home=file_get_contents("$root/index.php");
check(str_contains($home,'pythonlab-portal-card') && str_contains($home,'assets/pythonlab-kachel.webp') && str_contains($home,"'/pythonlab/'"),'Startseite hat die PythonLab-Kachel mit eigenem Kachelbild');
check(str_contains($home,'sharplab-portal-card') && str_contains($home,"'/sharplab/'") && str_contains($home,'assets/sharplab-kachel.webp'),'C#Lab-Kachel bleibt auf der Startseite (Pfad /sharplab/)');
$css=file_get_contents("$root/assets/home-v3.css");
check(str_contains($css,'.pythonlab-portal-card') && str_contains($css,'#FFD43B') && str_contains($css,'#090B10'),'Kachel nutzt Python-Gelb auf fast schwarzem Grund');

// --- Detailseite ---
$page=file_get_contents("$root/pythonlab/index.php");
$pcss=file_get_contents("$root/pythonlab/pythonlab.css");
$js=file_get_contents("$root/assets/pythonlab-matrix.js");
check(substr_count($page,'class="primary-action" href="<?=e($download)?>"')===2,'Installer-Knopf (primär) im Hero und im Installationsabschnitt');
check(substr_count($page,'class="portable-action" href="<?=e($portable)?>"')===2,'Portable-Knopf (gelb) im Hero und im Installationsabschnitt');
check(str_contains($page,'releases/latest/download/PythonLab-Setup.exe') && str_contains($page,'releases/latest/download/PythonLab-Windows.zip'),'Direktlinks auf latest/download für Installer und ZIP');
check(str_contains($page,'Installer herunterladen') && str_contains($page,'Portable Version (ZIP)') && str_contains($page,'Quellcode auf GitHub'),'Drei Knöpfe: Installer, Portable, Quellcode');
check(str_contains($pcss,'.pythonlab-page .primary-action{color:#07130b;background:var(--pl-green)') && str_contains($pcss,'.pythonlab-page .portable-action{color:#161406;background:#FFD43B'),'Installer grünlich, Portable gelb');
check(str_contains($pcss,'--pl-accent:#FFD43B') && str_contains($pcss,'--pl-blue:#4B8BBE'),'Seitenfarben Gelb #FFD43B und Blau #4B8BBE');
check(str_contains($page,'MIT-Lizenz') && !str_contains($page,'unter MIT') && !str_contains($page,'Kostenlos unter'),'Wortlaut „MIT-Lizenz“');
check(str_contains($page,'Version 0.3.0') && str_contains($page,'28 Lektionen') && str_contains($page,'224 Übungen') && str_contains($page,'75 freie Aufgaben'),'Seite nennt Version 0.3.0 und den kompletten Kurs');
check(!str_contains($page,'Frühe Version') && !str_contains($page,'weitere Lektionen folgen') && !str_contains($page,'Weitere Lektionen folgen') && !str_contains($page,'Lektion 1') && !str_contains($page,'0.1.0') && !str_contains($page,'0.1.1'),'Kein Prototyp- oder 0.1.x-Wortlaut mehr');
check(str_contains($page,'f08af8be58ec76a17392cfca340fcb00158046b84b51ec8e836e3c74092634dc') && str_contains($page,'6038072a7ea5c4745169f539b6a20825b3a6374f1a946b5b1c06be2fa5f095ec'),'SHA-256 beider v0.3.0-Dateien stehen auf der Seite');
check(!str_contains(strtolower($page),'virustotal') && !str_contains(strtolower($page),'virenscan'),'Keine Virenscan-Behauptungen');
check(!str_contains($page,'Windows 10') && !str_contains($page,'Windows 11'),'Keine nicht geprüften Windows-Versionsangaben');
check(str_contains($page,'Willi Gering, Gering Digital'),'Urheber genannt');
check(str_contains($page,'../datenschutz.php#pythonlab') && str_contains(file_get_contents("$root/datenschutz.php"),'id="pythonlab"'),'Datenschutzabschnitt PythonLab vorhanden und verlinkt');
check(str_contains($page,'class="pl-back-button" href="../#apps">← Zurück</a>'),'Zurück-Knopf');
check(!str_contains($page,'<header class="nav glass-nav">'),'Keine Gering-Digital-Hauptnavigation (wie SharpLab)');
check(!str_contains($page,'SharpLab') && !str_contains($pcss,'sharplab'),'Keine SharpLab-Reste auf der PythonLab-Seite');
check(str_contains($js,"(character.row + 0.5) * cell - scroll") && str_contains($js,"stream.phase = 'fading'") && str_contains($js,'character.age += dt'),'Regen: Zeichen stehen fest im Dokument, bauen sich auf und verblassen');
check(str_contains($js,'prefers-reduced-motion') && str_contains($js,'#') && str_contains($js,'GLYPHS = \'abcdefghijklmnopqrstuvwxyz'),'Regen nutzt Python-Zeichen und respektiert reduzierte Bewegung');
check(str_contains($js,'255, 212, 59') && str_contains($js,'90, 154, 208'),'Regen in Python-Gelb und Python-Blau');
check(str_contains($pcss,'pointer-events:none') && str_contains($pcss,'prefers-reduced-motion:reduce'),'Regen blockiert keine Klicks; reduzierte Bewegung berücksichtigt');
$sl=file_get_contents("$root/sharplab/index.php");
check(str_contains($sl,'SharpLab-Setup.exe') && !str_contains($sl,'PythonLab'),'SharpLab-Seite ist unverändert (kein PythonLab)');

echo ($failures===0?'OK':"FAIL $failures")." ($count checks)\n";
@unlink($db);
exit($failures===0?0:1);
