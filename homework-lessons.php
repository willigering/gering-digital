<?php
declare(strict_types=1);
/** Install the supplied private workbook once, without replacing existing work. */
function hw_install_lessons(PDO $db): void {
    $id='it-v-lernbook';
    $source=__DIR__.'/homework-lessons/'.$id.'.php';
    if (!is_file($source)) return; // Compatible with a partially uploaded release.
    $marker='installed:'.$id.':1';
    $q=$db->prepare('SELECT 1 FROM homework WHERE id=?');
    $q->execute([$marker]);
    if ($q->fetchColumn()) return;
    if (!defined('HW_LESSON_SOURCE')) define('HW_LESSON_SOURCE',true);
    $html=require $source;
    if (!is_string($html) || !str_contains($html,'id="gd-itv-theme"')) throw new RuntimeException('Lernbuchquelle unvollständig.');
    $dir=__DIR__.'/data/homework';
    if (!is_dir($dir) && !mkdir($dir,0700,true) && !is_dir($dir)) throw new RuntimeException('Lernbuchordner fehlt.');
    if (!is_file($dir.'/.htaccess') && file_put_contents($dir.'/.htaccess',"Require all denied\n",LOCK_EX)===false) throw new RuntimeException('Schutzregel fehlt.');
    $db->beginTransaction();
    try {
        // Recheck under the write lock; never reinstall a user-deleted lesson.
        $db->exec("UPDATE homework SET value=value WHERE id='__lesson_lock__'");
        $q->execute([$marker]);
        if (!$q->fetchColumn()) {
            $exists=$db->prepare('SELECT 1 FROM modules WHERE id=?');$exists->execute([$id]);
            $file=$dir.'/'.$id.'.html';
            if (!$exists->fetchColumn()) {
                if (!file_exists($file)) {
                    $tmp=tempnam($dir,'.lesson-');
                    if ($tmp===false) throw new RuntimeException('Temporäre Datei fehlt.');
                    try {
                        if (file_put_contents($tmp,$html,LOCK_EX)!==strlen($html)) throw new RuntimeException('Lernbuch konnte nicht geschrieben werden.');
                        chmod($tmp,0600);
                        if (!rename($tmp,$file)) throw new RuntimeException('Lernbuch konnte nicht aktiviert werden.');
                    } finally { if (is_file($tmp)) unlink($tmp); }
                }
                $insert=$db->prepare("INSERT OR IGNORE INTO modules(id,title,topic,date,status,filename,created,category_id) VALUES(?,?,?,?,'offen',?,?,?)");
                $insert->execute([$id,'Grundlagen der Programmierung','IT V · Lernbuch mit Übungen und Lückentexten','2026-12-13',$id.'.html',gmdate('c'),'it-5']);
            }
            $db->prepare('INSERT OR IGNORE INTO homework(id,value,updated) VALUES(?,?,?)')->execute([$marker,'done',gmdate('c')]);
        }
        $db->commit();
    } catch (Throwable $e) { if ($db->inTransaction()) $db->rollBack(); throw $e; }
}
