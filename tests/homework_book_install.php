<?php
declare(strict_types=1);
$root=dirname(__DIR__);
$dir=sys_get_temp_dir().'/hw-book-'.bin2hex(random_bytes(6));
mkdir($dir.'/data',0700,true);mkdir($dir.'/homework-lessons',0700,true);
foreach(['homework-storage.php','homework-workbook.php','homework-lessons.php'] as $name)copy($root.'/'.$name,$dir.'/'.$name);
copy($root.'/homework-lessons/it-v-lernbook.php',$dir.'/homework-lessons/it-v-lernbook.php');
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
 check((int)$db->query('SELECT COUNT(*) FROM modules')->fetchColumn()===0&&!file_exists($file),'Deleted book reappeared');
 echo "Book installation, repeated installation, saved work and deletion checks passed.\n";
}finally{
 $iterator=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::CHILD_FIRST);
 foreach($iterator as $path){if($path->isDir())rmdir($path->getPathname());else unlink($path->getPathname());}rmdir($dir);
}
