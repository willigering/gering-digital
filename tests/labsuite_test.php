<?php
// Lab Suite: Katalogeintrag, Kachel auf der Startseite und Detailseite /labsuite/.
declare(strict_types=1);
$db=tempnam(sys_get_temp_dir(),'gd-labsuite-').'.sqlite';
putenv('GD_DB_PATH='.$db);
require __DIR__.'/../lib.php';
$failures=0;$count=0;
function check(bool $ok,string $label): void {global $failures,$count;$count++;if(!$ok){$failures++;fwrite(STDERR,"✗ $label\n");}}
$root=__DIR__.'/..';

$app=db()->query("SELECT * FROM apps WHERE name='Lab Suite'")->fetch(PDO::FETCH_ASSOC);
check(is_array($app),'Lab Suite wird in den Katalog übernommen');
check(($app['category']??'')==='windows' && ($app['status']??'')==='download','Kategorie Windows-Apps, Status Download');
check(($app['play_url']??'')==='https://github.com/willigering/LabSuite/releases/latest/download/LabSuite-Setup.exe','Haupt-Download zeigt auf den Installer (latest/download)');
check(($app['source_url']??'')==='https://github.com/willigering/LabSuite' && ($app['details_url']??'')==='/labsuite/','Quellcode- und Detailseiten-Link');
check((int)($app['published']??0)===1,'Lab Suite ist im Katalog veröffentlicht');
check((string)db()->query("SELECT value FROM settings WHERE key='catalog_sync_labsuite'")->fetchColumn()==='1','Sync-Merker ist gesetzt');
$jsVorher=(string)db()->query("SELECT short_description FROM apps WHERE name='JSLab'")->fetchColumn();
$pyVorher=(string)db()->query("SELECT short_description FROM apps WHERE name='PythonLab'")->fetchColumn();
$csVorher=(string)db()->query("SELECT short_description FROM apps WHERE details_url='/sharplab/'")->fetchColumn();
db()->prepare('UPDATE apps SET short_description=? WHERE id=?')->execute(['Geändert durch Admin',(int)$app['id']]);
catalog_sync(db());
$after=db()->query("SELECT short_description, COUNT(*) FROM apps WHERE name='Lab Suite'")->fetch(PDO::FETCH_NUM);
check($after[0]==='Geändert durch Admin' && (int)$after[1]===1,'Zweiter Sync überschreibt keine Admin-Änderung und legt nichts doppelt an');
check((string)db()->query("SELECT short_description FROM apps WHERE name='JSLab'")->fetchColumn()===$jsVorher,'JSLab-Katalogtext bleibt');
check((string)db()->query("SELECT short_description FROM apps WHERE name='PythonLab'")->fetchColumn()===$pyVorher,'PythonLab-Katalogtext bleibt');
check((string)db()->query("SELECT short_description FROM apps WHERE details_url='/sharplab/'")->fetchColumn()===$csVorher,'C#Lab-Katalogtext bleibt');
check(str_contains((string)$app['short_description'],'Version 0.1.0') && str_contains((string)$app['short_description'],'C#Lab'),'Katalogtext nennt 0.1.0 und C#Lab');
check(substr_count((string)$app['short_description'],'SharpLab')===0,'Der Katalog nennt C#Lab, nicht ein zweites SharpLab');

foreach(['labsuite/index.php','labsuite/labsuite.css','labsuite/preview.js','assets/labsuite-kachel.webp','assets/labsuite-screenshot.webp','assets/uploads/labsuite.png','assets/project-icons/labsuite.png'] as $f)
    check(is_file("$root/$f"),"Datei vorhanden: $f");
$kachel=getimagesize("$root/assets/labsuite-kachel.webp");
check(is_array($kachel) && $kachel[0]===1280 && $kachel[1]===720,'Kachelbild ist 1280×720');

$home=file_get_contents("$root/index.php");
check(str_contains($home,'labsuite-portal-card') && str_contains($home,'assets/labsuite-kachel.webp') && str_contains($home,"'/labsuite/'"),'Startseite hat die Lab-Suite-Kachel');
check(str_contains($home,'jslab-portal-card') && str_contains($home,'pythonlab-portal-card') && str_contains($home,'sharplab-portal-card'),'Die bestehenden Lab-Kacheln bleiben');
$css=file_get_contents("$root/assets/home-v3.css");
check(str_contains($css,'.labsuite-portal-card') && str_contains($css,'#07060C') && str_contains($css,'#A855F7'),'Kachel nutzt Violett auf fast Schwarz');
check(str_contains($css,'.jslab-portal-card') && str_contains($css,'#F7DF1E') && str_contains($css,'#141414'),'JSLab-Gelb bleibt');

$page=file_get_contents("$root/labsuite/index.php");
$pcss=file_get_contents("$root/labsuite/labsuite.css");
check(substr_count($page,'class="primary-action" href="<?=e($download)?>"')===2,'Installer-Knopf im Hero und im Installationsabschnitt');
check(substr_count($page,'class="portable-action" href="<?=e($portable)?>"')===2,'Portable-Knopf im Hero und im Installationsabschnitt');
check(str_contains($page,'releases/latest/download/LabSuite-Setup.exe') && str_contains($page,'releases/latest/download/LabSuite-Windows.zip'),'Direktlinks auf latest/download');
check(str_contains($page,'Installer herunterladen') && str_contains($page,'Portable Version (ZIP)') && str_contains($page,'Quellcode auf GitHub'),'Drei Knöpfe: Installer, Portable, Quellcode');
check(str_contains($pcss,'.labsuite-page .primary-action{color:#140818;background:#C084FC') && str_contains($pcss,'.labsuite-page .portable-action{color:#161406;background:#F7DF1E'),'Installer violett, Portable gelb');
check(str_contains($pcss,'flex-direction:column'),'Portable-Knopf steht unter dem Installer');
check(str_contains($pcss,'background:#07060C') && str_contains($pcss,'--ls-accent:#C084FC'),'Seite fast schwarz mit violettem Akzent');
check(str_contains($pcss,'pointer-events:none') && str_contains($pcss,'prefers-reduced-motion:reduce'),'Raster blockiert keine Klicks; reduzierte Bewegung berücksichtigt');
check(str_contains($page,'MIT-Lizenz') && !str_contains($page,'unter MIT'),'Wortlaut „MIT-Lizenz“');
check(str_contains($page,'Version 0.1.0') && str_contains($page,'JSLab') && str_contains($page,'PythonLab') && str_contains($page,'C#Lab') && str_contains($page,'SQLLab'),'Seite nennt Version 0.1.0 und die vier Labs');
check(substr_count($page,'SharpLab')===1,'SharpLab wird nur als Hinweis zu C#Lab genannt');
check(str_contains($page,'e1fd4792dc06dc9f696135d6bdfad1dd7737f466c1f54f2f811513ba16ca7d38') && str_contains($page,'54eac629a5dd6f404b955a126110ac0aed63b0c6974897f9b9b2e0f68fe1e050'),'SHA-256 von Installer und ZIP für Version 0.1.0');
check(!str_contains($page,'sobald die Dateien veröffentlicht sind'),'Die Seite verweist auf den veröffentlichten Download');
check(!str_contains(strtolower($page),'virustotal') && !str_contains($page,'Windows 10') && !str_contains($page,'Windows 11'),'Keine Virenscan- oder Windows-Versionsbehauptungen');
check(!str_contains($page,'Eigene Ideen · Eigene Apps'),'Der Suite-Slogan aus dem Entwurf steht nicht auf der Seite');
check(str_contains($page,'Willi Gering, Gering Digital'),'Urheber genannt');
check(str_contains($page,'../datenschutz.php#labsuite') && str_contains(file_get_contents("$root/datenschutz.php"),'id="labsuite"'),'Datenschutzabschnitt Lab Suite vorhanden und verlinkt');
check(str_contains(file_get_contents("$root/datenschutz.php"),'api.github.com') && str_contains(file_get_contents("$root/datenschutz.php"),'keine Anmeldung'),'Datenschutz nennt nur die GitHub-Updateprüfung und keine Anmeldung');
check(str_contains(file_get_contents("$root/datenschutz.php"),'id="jslab"') && str_contains(file_get_contents("$root/datenschutz.php"),'id="pythonlab"') && str_contains(file_get_contents("$root/datenschutz.php"),'id="sharplab"'),'Datenschutz der Labs bleibt');
check(str_contains($page,'class="ls-back-button" href="../#apps">← Zurück</a>'),'Zurück-Knopf');
check(!str_contains($page,'Convy') && !str_contains($page,'Desk Control') && !str_contains($page,'SchemaLab'),'Andere Programme stehen nicht in der Suite');
check(str_contains($page,'gering-digital-logo-icon.png'),'Die Seite nutzt das vorhandene GD-Logo');
$js=file_get_contents("$root/jslab/index.php");
check(str_contains($js,'JSLab-Setup.exe') && str_contains($js,'17b8d1e532e25723c6c4192e2f2942921366feb00c9837eb0482cf63e4719073'),'JSLab-Seite und ihre Prüfsumme bleiben');

echo ($failures===0?'OK':"FAIL $failures")." ($count checks)\n";
@unlink($db);
exit($failures===0?0:1);
