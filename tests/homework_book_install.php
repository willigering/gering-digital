<?php
declare(strict_types=1);
$root=dirname(__DIR__);
$dir=sys_get_temp_dir().'/hw-book-'.bin2hex(random_bytes(6));
mkdir($dir.'/data',0700,true);mkdir($dir.'/homework-lessons',0700,true);
foreach(['homework-storage.php','homework-workbook.php','homework-lessons.php'] as $name)copy($root.'/'.$name,$dir.'/'.$name);
copy($root.'/homework-lessons/it-v-lernbook.php',$dir.'/homework-lessons/it-v-lernbook.php');
foreach(['besser-spaet-als-nie.html'] as $extra)if(is_file($root.'/homework-lessons/'.$extra))copy($root.'/homework-lessons/'.$extra,$dir.'/homework-lessons/'.$extra);
function check(bool $ok,string $message):void{if(!$ok)throw new RuntimeException($message);}
try{
 require $dir.'/homework-storage.php';
 $db=hw_db();$id='it-v-lernbook';
 $m=$db->query("SELECT * FROM modules WHERE id='it-v-lernbook'")->fetch(PDO::FETCH_ASSOC);
 check(is_array($m)&&$m['category_id']==='it-5','Book must be installed in IT V');
 $file=$dir.'/data/homework/'.$id.'.html';$hash=hash_file('sha256',$file);
 check(str_contains(file_get_contents($file),'id="gd-itv-theme"'),'Missing design');
 $db->exec("UPDATE modules SET status='fertig',title='Mein Titel' WHERE id='it-v-lernbook'");
 $db->exec("INSERT INTO workbook_state VALUES('it-v-lernbook','{}',3,'test')");
 hw_install_lessons($db);
 check($db->query("SELECT status FROM modules WHERE id='it-v-lernbook'")->fetchColumn()==='fertig','Status overwritten');
 check($db->query("SELECT title FROM modules WHERE id='it-v-lernbook'")->fetchColumn()==='Mein Titel','Title overwritten');
 check((int)$db->query("SELECT revision FROM workbook_state WHERE module_id='it-v-lernbook'")->fetchColumn()===3,'Answers overwritten');
 check(hash_file('sha256',$file)===$hash,'Source changed');
 $db->exec("DELETE FROM modules WHERE id='it-v-lernbook'");unlink($file);hw_install_lessons($db);
 // Beabsichtigte Seed-Logik: Das Lernbuch, die Probe-EKs 05/06 und die Lernhilfe
 // "Besser spaet als nie!" werden jeweils genau einmal installiert (eigener Marker je Modul).
 // Nach dem Loeschen des Lernbuchs darf es nicht wiederkommen; die anderen, einmalig
 // installierten Module bleiben davon unberuehrt und duerfen vorhanden sein.
 $ids=fn()=>$db->query('SELECT id FROM modules ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
 $seeded=['besser-spaet-als-nie','csharp-klausur-syntax','probe-ek-05','probe-ek-06'];
 check(!in_array('it-v-lernbook',$ids(),true)&&!file_exists($file),'Deleted book reappeared');
 check(array_diff($ids(),$seeded)===[],'Unexpected module after deleting the book: '.implode(',',array_diff($ids(),$seeded)));
 foreach($seeded as $seed)check((int)$db->query("SELECT COUNT(*) FROM homework WHERE id='installed:".$seed.":1'")->fetchColumn()===(in_array($seed,$ids(),true)?1:0),'Seed marker mismatch for '.$seed);
 // Auch die anderen Seed-Module duerfen nach dem Loeschen nicht wiederkommen.
 foreach($ids() as $other){$db->prepare('DELETE FROM modules WHERE id=?')->execute([$other]);@unlink($dir.'/data/homework/'.$other.'.html');}
 hw_install_lessons($db);hw_install_lessons($db);
 check($ids()===[],'Deleted seed modules reappeared: '.implode(',',$ids()));
 echo "Book installation, repeated installation, saved work and deletion checks passed.\n";
}finally{
 $iterator=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::CHILD_FIRST);
 foreach($iterator as $path){if($path->isDir())rmdir($path->getPathname());else unlink($path->getPathname());}rmdir($dir);
}
