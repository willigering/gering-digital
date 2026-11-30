<?php
declare(strict_types=1);
$path=tempnam(sys_get_temp_dir(),'gd-desk-control-');
putenv('GD_DB_PATH='.$path);
require __DIR__.'/../lib.php';
$db=db();
$failures=0;
function check(bool $ok,string $label): void {
    global $failures;
    if(!$ok){$failures++;fwrite(STDERR,"FAIL: $label\n");}
}
function desk_control(PDO $db): array {
    return $db->query("SELECT * FROM apps WHERE name='Desk Control'")->fetch(PDO::FETCH_ASSOC) ?: [];
}

try {
    $app=desk_control($db);
    check(!empty($app),'Desk Control wird auf einer neuen Installation angelegt');
    check(($app['details_url']??'')==='/deskcontrol/','Die Karte verweist auf die Produktseite');
    check(($app['category']??'')==='windows' && ($app['status']??'')==='download','Windows-Download');
    check(($app['play_url']??'')==='https://github.com/willigering/DeskRecall/releases/latest','Der Update-Kanal bleibt erreichbar');
    check(str_contains($app['short_description']??'','verteile offene Fenster'),'Die Kurzbeschreibung erklärt die Fensterverteilung');

    $id=(int)$app['id'];
    $db->prepare("UPDATE apps SET name='DeskRecall',details_url='/deskrecall/',icon='assets/uploads/deskrecall.png',sort_order=27,published=0 WHERE id=?")->execute([$id]);
    $db->exec("DELETE FROM settings WHERE key='catalog_sync_desk_control'");
    $db->exec("INSERT OR IGNORE INTO settings(key,value) VALUES ('catalog_sync_deskrecall','1')");
    catalog_sync($db);
    $migrated=desk_control($db);
    check((int)$migrated['id']===$id,'Der vorhandene DeskRecall-Eintrag behält seine ID');
    check((int)$migrated['sort_order']===27 && (int)$migrated['published']===0,'Reihenfolge und Sichtbarkeit bleiben erhalten');
    check(($migrated['icon']??'')==='assets/uploads/desk-control.png','Der vorhandene Eintrag bekommt das neue Logo');
    check((int)$db->query("SELECT COUNT(*) FROM apps WHERE name IN ('Desk Control','DeskRecall')")->fetchColumn()===1,'Die Migration legt keine zweite App an');

    $db->prepare('UPDATE apps SET short_description=? WHERE id=?')->execute(['Geändert durch Admin',$id]);
    catalog_sync($db);
    check(desk_control($db)['short_description']==='Geändert durch Admin','Spätere Admin-Änderungen bleiben bestehen');
} finally {
    @unlink($path);
}
echo $failures===0 ? "Desk Control catalogue checks passed\n" : "Failed checks: $failures\n";
exit($failures===0?0:1);
