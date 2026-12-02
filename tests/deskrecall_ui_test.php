<?php
// Regression for the Desk Control portal and its release links.
$root=dirname(__DIR__);
$index=file_get_contents($root.'/index.php');
$page=file_get_contents($root.'/deskcontrol/index.php');
$legacy=file_get_contents($root.'/deskrecall/index.php');
$privacy=file_get_contents($root.'/datenschutz.php');
$css=file_get_contents($root.'/assets/home-v3.css');
$checks=[
    [str_contains($index,'desk-control-portal-card'),'Windows portal class'],
    [str_contains($index,'href="/deskcontrol/"'),'Card links to the new page'],
    [str_contains($legacy,"header('Location: /deskcontrol/', true, 301)"),'Permanent redirect from old page'],
    [str_contains($css,'.desk-control-widget-preview') && str_contains($index,'class="desk-control-widget-preview"'),'Desk Control widget preview'],
    [str_contains($page,'sharplab/sharplab.css'),'Shared layout'],
    [str_contains($page,"DeskControl-'.\$version.'-portable-win-x64.zip"),'Portable asset'],
    [str_contains($page,"DeskControl-'.\$version.'-win-x64.zip"),'Small asset'],
    [str_contains($page,'/download/dotnet/10.0'),'Runtime link'],
    [is_file($root.'/assets/uploads/desk-control.png'),'Local logo'],
    [str_contains($page,'../#apps'),'Back link'],
    [is_file($root.'/assets/desk-control-preview.webp'),'Landscape artwork'],
    [str_contains($page,'id="sl-preview"'),'Shared lightbox'],
    [str_contains($page,'virustotal.com/gui/file/'),'VirusTotal hash lookup'],
    [preg_match('/\$portableHash=\x27[a-f0-9]{64}\x27;/', $page)===1,'Portable SHA-256'],
    [preg_match('/\$smallHash=\x27[a-f0-9]{64}\x27;/', $page)===1,'Small SHA-256'],
    [str_contains($page,'Fenster verteilen') && str_contains($page,'Profile speichern'),'Current app features'],
    [str_contains($privacy,'id="deskrecall"') && str_contains($privacy,'Desk Control – lokale Daten und Updates'),'Updated privacy section at the original anchor'],
];
foreach($checks as [$ok,$label]){if(!$ok){fwrite(STDERR,"FAIL: ".$label.PHP_EOL);exit(1);}}
echo "Desk Control portal checks passed".PHP_EOL;
