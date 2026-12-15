<?php
declare(strict_types=1);
$root=dirname(__DIR__);$dir=sys_get_temp_dir().'/ha-guide-'.bin2hex(random_bytes(5));
mkdir($dir.'/data',0700,true);mkdir($dir.'/homework-lessons',0700,true);
foreach(['homework-storage.php','homework-workbook.php','homework-lessons.php'] as $name)copy($root.'/'.$name,$dir.'/'.$name);
foreach(glob($root.'/homework-lessons/*') as $f)copy($f,$dir.'/homework-lessons/'.basename($f));
require $dir.'/homework-storage.php';
function check(bool $value,string $message):void{if(!$value)throw new RuntimeException($message);}
try {
 $db=hw_db();$id='besser-spaet-als-nie';
 $row=$db->query("SELECT * FROM modules WHERE id='$id'")->fetch(PDO::FETCH_ASSOC);
 check(is_array($row)&&$row['category_id']==='it-5','Missing IT V guide');
 check($row['title']==='Besser spät als nie!','Wrong title');
 $target=$dir.'/data/homework/'.$id.'.html';
 check(hash_file('sha256',$target)===hash_file('sha256',$root.'/homework-lessons/'.$id.'.html'),'Content differs');
 check(str_contains((string)file_get_contents($target),'<h1>Besser spät als nie!</h1>'),'Heading missing');
 $db->exec("UPDATE modules SET status='bearbeitung', title='Eigener Titel' WHERE id='$id'");
 file_put_contents($target,'existing user content');$db=hw_db();
 check(file_get_contents($target)==='existing user content','Existing source overwritten');
 check($db->query("SELECT status FROM modules WHERE id='$id'")->fetchColumn()==='bearbeitung','Status reset');
 check($db->query("SELECT title FROM modules WHERE id='$id'")->fetchColumn()==='Eigener Titel','Title reset');
 $db->exec("DELETE FROM modules WHERE id='$id'");unlink($target);$db=hw_db();
 check((int)$db->query("SELECT COUNT(*) FROM modules WHERE id='$id'")->fetchColumn()===0,'Deleted guide reappeared');
 check(!file_exists($target),'Deleted file reappeared');
 echo "HA exam guide: install in IT V, existing edits/status, deletion passed.\n";
} finally {
 $db=null;$it=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::CHILD_FIRST);
 foreach($it as $file){if($file->isDir())rmdir($file->getPathname());else unlink($file->getPathname());}rmdir($dir);
}
