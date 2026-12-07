<?php
require __DIR__.'/dau_lib.php';
$db = db();
$apps = $db->query("SELECT * FROM apps WHERE published=1 ORDER BY sort_order, id DESC")->fetchAll(PDO::FETCH_ASSOC);
$zombieDescription='Retro-Zombie-Survival im Koop: Runde für Runde überleben, Waffen verbessern und gemeinsam möglichst spät sterben.';
$lastFlightDescription='Sammle Rohstoffe auf schrumpfenden Mini-Planeten, baue deine Rakete und starte ins Ungewisse.';
// DAU-TO-PRO-Lernmodule erscheinen nur auf /dau-to-pro/, hier steht stattdessen die eine DAU-TO-PRO-Karte unter „Web-Apps“.
$webPages = $db->query("SELECT * FROM html_pages WHERE published=1 AND (IFNULL(category,'')<>'lernen' OR slug='speed') ORDER BY updated_at DESC,id DESC")->fetchAll(PDO::FETCH_ASSOC);
foreach ($webPages as $page) {
    $preview=['src'=>$page['preview_image']??'','fit'=>$page['preview_fit']??'cover','x'=>(int)($page['preview_x']??50),'y'=>(int)($page['preview_y']??0)];
    if ($page['slug']==='speed' && $preview['src']==='') {
        $preview=['src'=>'assets/ruediger-vorschau.webp','fit'=>'contain','x'=>50,'y'=>50];
    }
    if ($page['slug']==='zombies') {
        $preview=['src'=>'zombies/menu_bg.webp','fit'=>'cover','x'=>50,'y'=>50];
    }
    if ($page['slug']==='lastflight') {
        $preview=['src'=>'lastflight/kachel.webp','fit'=>'cover','x'=>50,'y'=>50];
    }
    if ($page['slug']==='perlenwahn') {
        $preview['fit']='contain';
        $preview['x']=$preview['y']=50;
    }
    $apps[]=['is_html'=>true,'name'=>$page['slug']==='zombies'?'Are You Dead Yet?':$page['title'],
       'short_description'=>$page['slug']==='zombies'?$zombieDescription:$page['description'],
       'category'=>in_array($page['slug'],['speed','zombies','lastflight'],true)?'spiele':$page['category'],'status'=>'web','icon'=>'assets/gering-digital-logo-icon.png',
       'play_url'=>'','apple_url'=>'','slug'=>$page['slug'],'preview_image'=>$preview['src'],
       'preview_fit'=>$preview['fit']==='contain'?'contain':'cover','preview_x'=>$preview['x'],'preview_y'=>$preview['y']];
}
if (!in_array('speed', array_column($apps,'slug'), true)) {
    $apps[]=[
        'is_html'=>true,'name'=>'Rüdiger, nicht so schnell!',
        'short_description'=>'Ein rasantes Spiel für den Browser.',
        'category'=>'spiele','status'=>'web','icon'=>'assets/gering-digital-logo-icon.png',
        'play_url'=>'','apple_url'=>'','slug'=>'speed',
        'preview_image'=>'assets/ruediger-vorschau.webp','preview_fit'=>'contain','preview_x'=>50,'preview_y'=>50
    ];
}
if (!in_array('contra', array_column($apps,'slug'), true)) {
    $apps[]=[
        'is_html'=>true,'name'=>'IRON COBRA',
        'short_description'=>'Retro-Run-and-Gun im Stil der 90er: drei Stages, Bosse, Waffen-Upgrades und Online-Koop mit Lobby.',
        'category'=>'spiele','status'=>'web','icon'=>'assets/gering-digital-logo-icon.png',
        'play_url'=>'','apple_url'=>'','slug'=>'contra',
        'preview_image'=>'contra/kachel.webp','preview_fit'=>'cover','preview_x'=>50,'preview_y'=>50
    ];
}
if (!in_array('lastflight', array_column($apps,'slug'), true)) {
    $apps[]=[
        'is_html'=>true,'name'=>'Last Flight',
        'short_description'=>$lastFlightDescription,
        'category'=>'spiele','status'=>'web','icon'=>'assets/gering-digital-logo-icon.png',
        'play_url'=>'','apple_url'=>'','slug'=>'lastflight',
        'preview_image'=>'lastflight/kachel.webp','preview_fit'=>'cover','preview_x'=>50,'preview_y'=>50
    ];
}
if (!in_array('zombies', array_column($apps,'slug'), true)) {
    $apps[]=[
        'is_html'=>true,'name'=>'Are You Dead Yet?',
        'short_description'=>$zombieDescription,
        'category'=>'spiele','status'=>'web','icon'=>'assets/gering-digital-logo-icon.png',
        'play_url'=>'','apple_url'=>'','slug'=>'zombies',
        'preview_image'=>'zombies/menu_bg.webp','preview_fit'=>'cover','preview_x'=>50,'preview_y'=>50
    ];
}
foreach($apps as &$app){if(strcasecmp($app['name']??'','Desk Control')===0 || ($app['details_url']??'')==='/deskcontrol/' || ($app['details_url']??'')==='/pythonlab/' || ($app['details_url']??'')==='/jslab/'){$app['category']='windows';}}unset($app);
// The labs live in the DEV Suite portal; catalog records and detail URLs remain intact.
$labDetails=['/jslab/','/pythonlab/','/sharplab/','/sqllab/','/netlab/'];
$labNames=['JSLab','PythonLab','C#Lab','SharpLab','SQLLab','NetLab'];
$apps=array_values(array_filter($apps,static function(array $app) use($labDetails,$labNames): bool {
    $details='/'.trim((string)(parse_url((string)($app['details_url']??''),PHP_URL_PATH)??''),'/').'/';
    return !in_array($details,$labDetails,true) && !in_array($app['name']??'',$labNames,true);
}));
$statusLabels=['entwicklung'=>'In Entwicklung','bald_verfuegbar'=>'Bald verfügbar','google'=>'Bei Google Play','apple'=>'Im Apple App Store','both'=>'Google Play & Apple App Store','download'=>'Kostenloser Download','web'=>'Online im Browser'];
$categories=portfolio_categories();
foreach($apps as &$app){
    $cat=$app['category']??'apps';
    $status=$app['status']??'';
    $app['category']=match(true){
        in_array($cat,['music','musik'],true)=>'musik',
        $cat==='spiele'=>'spiele',
        $cat==='windows'||$status==='download'=>'windows',
        ($app['slug']??'')==='perlenwahn'=>'web',
        $cat==='sonstiges'=>'sonstiges',
        $cat==='web'||!empty($app['is_html'])||$status==='web'=>'web',
        default=>'apps',
    };
}unset($app);
$categoryCounts=array_fill_keys(array_keys($categories),0);
foreach($apps as $app){$categoryCounts[$app['category']]++;}
$categoryCounts['web']++;
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gering Digital – Meine Apps & Programme</title>
<meta name="description" content="Spiele, Apps, Musik und Experimente von Gering Digital.">
<link rel="stylesheet" href="style.css?v=<?=filemtime(__DIR__.'/style.css')?>">
<link rel="stylesheet" href="assets/personal.css?v=<?=filemtime(__DIR__.'/assets/personal.css')?>">
<link rel="stylesheet" href="assets/dtp-entry.css?v=<?=filemtime(__DIR__.'/assets/dtp-entry.css')?>">
<link rel="stylesheet" href="assets/home-v3.css?v=<?=filemtime(__DIR__.'/assets/home-v3.css')?>">
<link rel="icon" type="image/png" sizes="64x64" href="assets/favicon-64.png">
<link rel="preload" as="image" type="image/webp" href="assets/gering-digital-logo-icon-312.webp" media="(max-width:800px)">

<link rel="stylesheet" href="assets/portfolio.css?v=<?=filemtime(__DIR__.'/assets/portfolio.css')?>">
</head>
<body class="industrial-portfolio">
<a class="skip-link" href="#apps">Zum Inhalt</a>


<header class="nav">
  <div class="wrap navin">
    <a class="brand" href="#top" aria-label="Gering Digital Startseite">
      <picture><source media="(max-width:800px)" type="image/webp" srcset="assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture>
      <span><strong>GERING <em>DIGITAL</em></strong></span>
    </a>
    <nav class="desktop-nav" aria-label="Hauptnavigation">
      <a href="#apps">Projekte</a>
      <a href="#ueber-mich">Über mich</a>
      <a href="#leistungen">Wie ich entwickle</a>
    </nav>
    <button class="mobile-menu-btn" type="button" aria-expanded="false" aria-controls="mobile-menu" aria-label="Menü öffnen"><span></span><span></span><span></span></button>
    <nav class="mobile-menu" id="mobile-menu" aria-hidden="true" aria-label="Mobile Navigation">
      <a href="#apps">Meine Projekte</a>
      <a href="#ueber-mich">Über mich</a>
      <a href="#leistungen">Wie ich entwickle</a>
    </nav>
  </div>
</header>
<main id="top">


<section class="section apps-section">
  <div class="wrap">
    <div id="apps" class="apps-panel gdv3-projects" data-parallax="0.025">
      <div class="gdv3-section-heading"><div><h1>Projekte</h1></div></div>
      <div class="gdv3-gold-rule" aria-hidden="true"></div>
      <?php
        $categorySymbols = ['spiele'=>'✛','windows'=>'⊞','web'=>'◎','apps'=>'▯','musik'=>'♫','sonstiges'=>'◇'];
      ?>
      <nav class="catalog-filters" aria-label="Projektkategorien">
        <?php foreach($categories as $key=>$label): ?>
        <a class="catalog-filter" href="#kategorie-<?=e($key)?>" data-category="<?=e($key)?>">
          <span class="category-symbol" aria-hidden="true"><?=e($categorySymbols[$key])?></span>
          <strong><?=e($label)?></strong>
          <span class="category-count"><?= (int)$categoryCounts[$key] ?> Projekte</span>
        </a>
        <?php endforeach; ?>
      </nav>
      <nav class="catalog-navigation" aria-label="Kategorien wechseln" hidden>
        <a href="#apps" class="catalog-back">← Kategorien</a>
        <?php foreach($categories + ['alle'=>'Alle Projekte'] as $key=>$label): ?>
        <a class="catalog-switch" href="#kategorie-<?=e($key)?>" data-category="<?=e($key)?>"><?=e($label)?></a>
        <?php endforeach; ?>
      </nav>
      <a class="catalog-all" href="#kategorie-alle">Alle Projekte</a>
      <h2 class="catalog-title" tabindex="-1" hidden></h2>
      <noscript><style>.catalog-filters,.catalog-all{display:none!important}</style></noscript>
      <p id="catalog-empty" class="catalog-empty" role="status" hidden>Keine veröffentlichten Projekte in dieser Kategorie.</p>
      <?php
        $projectIcons = [
          'game' => '<path d="M7 6h10c3 0 5 8 4 10-1 2-3 1-5-1H8c-2 2-4 3-5 1-1-2 1-10 4-10Z M6 10h5m-2.5-2.5v5m7.5-2.5h.01m2 2h.01"/>',
          'website' => '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
          'ios' => '<rect x="7" y="2" width="10" height="20"/><path d="M11 18h2"/>',
          'android' => '<path d="M4 16a8 8 0 0 1 16 0Z M7 9 5 6m12 3 2-3m-10 7h.01m6 0h.01"/>',
          'windows' => '<path d="M4 5l16-2v18L4 19Z M4 12h16M11 4v16"/>',
        ];
        $projectTypeLabels = ['game'=>'Spiel','website'=>'Website','android'=>'Android-App','ios'=>'iOS-App','windows'=>'Windows-App'];
        $projectTypeIcon = static function (string $type) use ($projectIcons, $projectTypeLabels): string {
          return '<span class="project-type-icon" role="img" aria-label="'.e($projectTypeLabels[$type]).'" title="'.e($projectTypeLabels[$type]).'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'.$projectIcons[$type].'</svg></span>';
        };
      ?>
      <div class="cards gdv3-project-grid">
        <article class="card glass-card app-card html-clickable-card dtp-portal-card" data-category="web" data-project-type="website">
          <a class="html-card-link" href="dau-to-pro/" aria-label="DAU TO PRO – Lernplattform öffnen"></a>
          <div class="icon-wrap html-preview-wrap project-preview-wide"><img class="html-preview-image" src="assets/dau-to-pro-page-preview.webp" loading="lazy" width="640" height="360" alt=""></div>
          <div class="card-body"><h3>DAU TO PRO</h3>
          <p>Interaktive IT-Lernprogramme, Übungsaufgaben und Prüfungsvorbereitung.</p>
          <span class="html-card-cta" aria-hidden="true">Lernplattform öffnen <b>↗</b></span></div>
          <?=$projectTypeIcon('website')?>
        </article>
      <?php foreach($apps as $app): $preview='assets/app-previews/'.basename($app['icon']).'.webp'; $icon=is_file(__DIR__.'/'.$preview)?$preview:$app['icon']; $st=$app['status']??($app['play_url']?'google':'bald_verfuegbar');
        $isSharpLab=((($app['name']??'')==='C#Lab' || ($app['name']??'')==='SharpLab' || ($app['details_url']??'')==='/sharplab/') && is_file(__DIR__.'/assets/sharplab-kachel.webp'));
        $isDeskControl=strcasecmp($app['name']??'','Desk Control')===0 || ($app['details_url']??'')==='/deskcontrol/';
        $isPythonLab=(($app['name']??'')==='PythonLab' || ($app['details_url']??'')==='/pythonlab/') && is_file(__DIR__.'/assets/pythonlab-kachel.webp');
        $isJSLab=(($app['name']??'')==='JSLab' || ($app['details_url']??'')==='/jslab/') && is_file(__DIR__.'/assets/jslab-kachel.webp');
        $isLabSuite=(($app['name']??'')==='DEV Suite' || ($app['name']??'')==='Lab Suite' || ($app['details_url']??'')==='/labsuite/') && is_file(__DIR__.'/assets/labsuite-kachel.webp');
        $isHtml=!empty($app['is_html']); $isPortal=$isHtml||$isSharpLab||$isDeskControl||$isPythonLab||$isJSLab||$isLabSuite;
        $category=$app['category']??'apps';
        $projectType=match(true) {
          $category==='windows'||$isSharpLab||$isDeskControl||$isPythonLab||$isJSLab||$isLabSuite => 'windows',
          $category==='spiele' => 'game',
          $isHtml||$category==='web'||$category==='musik'||($category==='sonstiges'&&!empty($app['details_url'])) => 'website',
          !empty($app['apple_url'])&&empty($app['play_url']) => 'ios',
          default => 'android',
        }; ?>
        <article class="card glass-card app-card<?=$isPortal?' html-clickable-card':''?><?=$isSharpLab?' sharplab-portal-card':''?><?=$isDeskControl?' desk-control-portal-card':''?><?=$isPythonLab?' pythonlab-portal-card':''?><?=$isJSLab?' jslab-portal-card':''?><?=$isLabSuite?' labsuite-portal-card':''?><?=($app['slug']??'')==='perlenwahn'?' perlenwahn-project-card':''?>" data-project-type="<?=$projectType?>" data-category="<?=e(array_key_exists($app['category']??'apps',$categories)?$app['category']:'apps')?>">
          <?php if($isSharpLab): ?><a class="html-card-link" href="<?=e($app['details_url']?:'/sharplab/')?>" aria-label="C#Lab – Windows-App öffnen"></a>
          <?php elseif($isDeskControl): ?><a class="html-card-link" href="/deskcontrol/" aria-label="Desk Control – Windows-App öffnen"></a>
          <?php elseif($isPythonLab): ?><a class="html-card-link" href="<?=e($app['details_url']?:'/pythonlab/')?>" aria-label="PythonLab – Windows-App öffnen"></a>
          <?php elseif($isJSLab): ?><a class="html-card-link" href="<?=e($app['details_url']?:'/jslab/')?>" aria-label="JSLab – Windows-App öffnen"></a>
          <?php elseif($isLabSuite): ?><a class="html-card-link" href="<?=e($app['details_url']?:'/labsuite/')?>" aria-label="DEV Suite – Windows-App öffnen"></a>
          <?php elseif($isHtml): ?><a class="html-card-link" href="/<?=rawurlencode($app['slug'])?>/" aria-label="<?=e($app['name'])?> – im Browser öffnen"></a><?php endif; ?>
          <div class="icon-wrap<?=($isSharpLab||$isDeskControl||$isPythonLab||$isJSLab||$isLabSuite||($isHtml&&!empty($app['preview_image'])))?' html-preview-wrap'.($isSharpLab||$isDeskControl||$isPythonLab||$isJSLab||$isLabSuite||in_array($app['slug']??'',['speed','perlenwahn','zombies','contra','lastflight'],true)?' project-preview-wide':''):''?>">
            <?php if($isSharpLab): ?>
              <img class="html-preview-image sharplab-cover" loading="lazy" decoding="async" src="assets/sharplab-kachel.webp?v=20261206-code" width="1280" height="720" alt="C#Lab – Code-Fenster mit C#-Beispielen in schräger Ansicht über einem Terminal">
            <?php elseif($isPythonLab): ?>
              <img class="html-preview-image pythonlab-cover" loading="lazy" decoding="async" src="assets/pythonlab-kachel.webp" width="1280" height="720" alt="PythonLab – Code-Fenster mit Python-Beispielen in schräger Ansicht über einem Terminal">
            <?php elseif($isJSLab): ?>
              <img class="html-preview-image jslab-cover" loading="lazy" decoding="async" src="assets/jslab-kachel.webp" width="1280" height="720" alt="JSLab – Code-Fenster mit JavaScript-Beispielen in schräger Ansicht über einem Terminal">
            <?php elseif($isLabSuite): ?>
              <img class="html-preview-image labsuite-cover" loading="lazy" decoding="async" src="assets/labsuite-kachel.webp?v=20261206-netlab" width="1280" height="720" alt="DEV Suite – Übersicht mit JSLab, PythonLab, C#Lab, SQLLab und NetLab">
            <?php elseif($isDeskControl): ?>
              <img class="html-preview-image desk-control-cover" loading="lazy" decoding="async" src="assets/desk-control-preview.webp" width="1280" height="720" alt="Desk Control – drei verschränkte Silberrahmen">
            <?php elseif($isHtml&&!empty($app['preview_image'])): ?>
              <img class="html-preview-image" loading="lazy" decoding="async" src="<?=e($app['preview_image'])?>" alt="Vorschaubild: <?=e($app['name'])?>" style="--thumb-fit:<?=e($app['preview_fit']??'cover')?>;--thumb-x:<?=(int)($app['preview_x']??50)?>%;--thumb-y:<?=(int)($app['preview_y']??0)?>%">
            <?php elseif($isHtml): ?>
              <div class="html-project-icon" aria-hidden="true">&lt;/&gt;</div>
            <?php else: ?>
              <img loading="lazy" width="164" height="164" class="appicon" src="<?=e($icon)?>" alt="<?=e($app['name'])?>">
            <?php endif; ?>
          </div>
          <div class="card-body"><h3><?=e($app['name'])?></h3><p><?=e($app['short_description'])?></p>
          <?php if($isSharpLab||$isDeskControl||$isPythonLab||$isJSLab||$isLabSuite): ?>
          <span class="html-card-cta" aria-hidden="true">Windows-App öffnen <b>↗</b></span>
          <?php elseif(empty($app['is_html'])): ?>
          <div class="app-status status-<?=e($st)?>"><?=e($statusLabels[$st]??$st)?></div>
          <div class="store-links">
          <?php if(in_array($st,['google','both'],true) && $app['play_url']): ?><a class="store" href="<?=e($app['play_url'])?>" target="_blank" rel="noopener">Google Play <b>↗</b></a><?php endif; ?>
          <?php if(in_array($st,['apple','both'],true) && !empty($app['apple_url'])): ?><a class="store" href="<?=e($app['apple_url'])?>" target="_blank" rel="noopener">Apple App Store <b>↗</b></a><?php endif; ?>
          <?php if($st==='download' && !empty($app['play_url'])): ?><a class="store" href="<?=e($app['play_url'])?>">Download für Windows <b>↓</b></a><?php endif; ?>
          <?php if(in_array($category,['web','musik','sonstiges'],true) && !in_array($st,['google','apple','both','download'],true) && !empty($app['play_url'])): ?><a class="store" href="<?=e($app['play_url'])?>" target="_blank" rel="noopener"><?=$category==='musik'?'Anhören':'Öffnen'?> <b>↗</b></a><?php endif; ?>
          <?php if(!empty($app['source_url'])): ?><a class="store" href="<?=e($app['source_url'])?>" target="_blank" rel="noopener">Quellcode <b>↗</b></a><?php endif; ?>
          <?php if(!empty($app['details_url'])): ?><a class="store" href="<?=e($app['details_url'])?>">Mehr erfahren</a><?php endif; ?>
          </div>
          <?php else: ?><span class="html-card-cta" aria-hidden="true"><?=$app['category']==='spiele'?'Spielen':'Im Browser öffnen'?> <b>↗</b></span>
          <?php endif; ?>
          </div>
          <?=$projectTypeIcon($projectType)?>
        </article>
      <?php endforeach; ?>
      </div>
    </div>
  </div>
</section>

<section id="ueber-mich" class="section"><div class="wrap"><h2>Über mich</h2><p>Willi Gering – nach fast 20 Jahren in der Produktion in der Umschulung zum Fachinformatiker für Systemintegration.</p></div></section>

<section id="leistungen" class="section"><div class="wrap"><h2>Entwicklung</h2><p>Eigene Softwareprojekte, entwickelt mit KI-Unterstützung und iterativen Tests.</p></div></section>



</main>

<footer><div class="wrap footer"><div><a href="impressum.php">Impressum</a> · <a href="datenschutz.php">Datenschutz</a> · <a href="admin/">Admin</a></div><small>© <?=date('Y')?> Gering Digital</small></div></footer>

<script src="assets/site.js?v=<?=filemtime(__DIR__.'/assets/site.js')?>" defer></script>

</body></html>
