<?php
declare(strict_types=1);
$root=dirname(__DIR__);$dir=sys_get_temp_dir().'/ha-syntax-'.bin2hex(random_bytes(5));
mkdir($dir.'/data',0700,true);mkdir($dir.'/homework-lessons',0700,true);
foreach(['homework-storage.php','homework-workbook.php'] as $name)copy($root.'/'.$name,$dir.'/'.$name);
copy($root.'/homework-lessons/klausur-syntax.html',$dir.'/homework-lessons/klausur-syntax.html');
require $dir.'/homework-storage.php';
function check(bool $value,string $message):void{if(!$value)throw new RuntimeException($message);}
try {
 $db=hw_db();$row=$db->query("SELECT * FROM modules WHERE id='csharp-klausur-syntax'")->fetch(PDO::FETCH_ASSOC);
 check(is_array($row)&&$row['category_id']==='it-5','Missing IT V worksheet');
 check($row['title']==='Vorbereitung auf Klausur: Syntax','Wrong title');
 $target=$dir.'/data/homework/csharp-klausur-syntax.html';
 check(hash_file('sha256',$target)===hash_file('sha256',$root.'/homework-lessons/klausur-syntax.html'),'Content differs');
 $db->exec("UPDATE modules SET status='bearbeitung', title='Eigener Titel' WHERE id='csharp-klausur-syntax'");
 file_put_contents($target,'existing user content');$db=hw_db();
 check(file_get_contents($target)==='existing user content','Existing source overwritten');
 check($db->query("SELECT status FROM modules WHERE id='csharp-klausur-syntax'")->fetchColumn()==='bearbeitung','Status reset');
 $db->exec("DELETE FROM modules WHERE id='csharp-klausur-syntax'");unlink($target);$db=hw_db();
 check((int)$db->query("SELECT COUNT(*) FROM modules WHERE id='csharp-klausur-syntax'")->fetchColumn()===0,'Deleted module reappeared');
 check(!file_exists($target),'Deleted file reappeared');
 echo "HA Syntax: install, IT V, existing edits/status, deletion passed.\n";
} finally {
 $db=null;$it=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::CHILD_FIRST);
 foreach($it as $file){if($file->isDir())rmdir($file->getPathname());else unlink($file->getPathname());}rmdir($dir);
}
