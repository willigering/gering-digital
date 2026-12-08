<?php
require __DIR__.'/dau_lib.php';
$db = db();
$apps = $db->query("SELECT * FROM apps WHERE published=1 ORDER BY sort_order, id DESC")->fetchAll(PDO::FETCH_ASSOC);
$zombieDescription='Retro-Zombie-Survival im Koop: Runde für Runde überleben, Waffen verbessern und gemeinsam möglichst spät sterben.';
$lastFlightDescription='Sammle Rohstoffe auf schrumpfenden Mini-Planeten, baue deine Rakete und starte ins Ungewisse.';
// DAU-TO-PRO-Lernmodule erscheinen nur auf /dau-to-pro/, hier steht stattdessen die eine DAU-TO-PRO-Karte unter „Sonstiges“.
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
$labDetails=['/jslab/','/pythonlab/','/sharplab/','/sqllab/','/netlab/','/linuxlab/'];
$labNames=['JSLab','PythonLab','C#Lab','SharpLab','SQLLab','NetLab','LinuxLab'];
$apps=array_values(array_filter($apps,static function(array $app) use($labDetails,$labNames): bool {
    $details='/'.trim((string)(parse_url((string)($app['details_url']??''),PHP_URL_PATH)??''),'/').'/';
    return !in_array($details,$labDetails,true) && !in_array($app['name']??'',$labNames,true);
}));
// Hide Convy on the homepage only; keep its catalog record and detail page intact.
$apps=array_values(array_filter($apps,static function(array $app): bool {
    $name=trim((string)($app['name']??''));
    $slug=trim((string)($app['slug']??''),'/');
    $details=trim((string)(parse_url((string)($app['details_url']??''),PHP_URL_PATH)??''),'/');
    return strcasecmp($name,'Convy')!==0 && strcasecmp($slug,'convy')!==0 && strcasecmp($details,'convy')!==0;
}));
$statusLabels=['entwicklung'=>'In Entwicklung','bald_verfuegbar'=>'Bald verfügbar','google'=>'Bei Google Play','apple'=>'Im Apple App Store','both'=>'Google Play & Apple App Store','download'=>'Kostenloser Download','web'=>'Online im Browser'];
$categories=project_categories();
unset($categories['lernen']); // kein eigener Filter mehr: DAU TO PRO läuft unter „Sonstiges“
$categoryCounts=array_fill_keys(array_keys($categories),0);
foreach ($apps as $app) {
    $category=$app['category']??'apps';
    $categoryCounts[array_key_exists($category,$categories)?$category:'apps']++;
}
$categoryCounts['sonstiges']++; // DAU-TO-PRO-Karte
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gering Digital – Meine Apps & Programme</title>
<meta name="description" content="Gering Digital ist die persönliche Plattform von Willi: selbst entwickelte Apps und Programme aus Alltagsproblemen, Neugier und Vibe Coding.">
<link rel="stylesheet" href="style.css?v=<?=filemtime(__DIR__.'/style.css')?>">
<link rel="stylesheet" href="assets/personal.css?v=<?=filemtime(__DIR__.'/assets/personal.css')?>">
<link rel="stylesheet" href="assets/dtp-entry.css?v=<?=filemtime(__DIR__.'/assets/dtp-entry.css')?>">
<link rel="stylesheet" href="assets/home-v3.css?v=<?=filemtime(__DIR__.'/assets/home-v3.css')?>">
<link rel="icon" type="image/png" sizes="64x64" href="assets/favicon-64.png">
<link rel="preload" as="image" type="image/webp" href="assets/gering-digital-logo-icon-312.webp" media="(max-width:800px)">

</head>
<body>
<a class="skip-link" href="#apps">Zum Inhalt</a>
<div class="ambient ambient-1" data-parallax="0.10"></div>
<div class="ambient ambient-2" data-parallax="-0.06"></div>
<div class="ambient ambient-3" data-parallax="0.16"></div>
<div class="grain"></div>
<div class="gdv3-world" aria-hidden="true"></div>

<header class="nav glass-nav">
  <div class="wrap navin">
    <a class="brand" href="#top" aria-label="Gering Apps Startseite">
      <picture><source media="(max-width:800px)" type="image/webp" srcset="assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture>
      <span><strong>GERING <em>DIGITAL</em></strong><small>EIGENE IDEEN · EIGENE APPS</small></span>
    </a>
    <nav class="desktop-nav" aria-label="Hauptnavigation">
      <a href="#top">Startseite</a>
      <a href="#ueber-mich">Über mich</a>
      <a href="#leistungen">Wie ich entwickle</a>
      <a href="/cheatsheets/">Cheatsheets</a>
    </nav>
    <a class="btn small desktop-cta" href="#apps">Meine Projekte <b>→</b></a>
    <button class="mobile-menu-btn" type="button" aria-expanded="false" aria-controls="mobile-menu" aria-label="Menü öffnen"><span></span><span></span><span></span></button>
    <nav class="mobile-menu" id="mobile-menu" aria-hidden="true" aria-label="Mobile Navigation">
      <a href="#top">Startseite</a>
      <a href="#apps">Meine Projekte</a>
      <a href="#ueber-mich">Über mich</a>
      <a href="#leistungen">Wie ich entwickle</a>
      <a href="/cheatsheets/">Cheatsheets</a>
    </nav>
  </div>
</header>
<main id="top">
<section class="hero parallax-section" id="home">
  <div class="hero-lines"></div>
  <div class="hero-grid wrap">
    <div class="hero-copy gdv3-hero-copy" data-parallax="0.05">
      <p class="eyebrow gdv3-kicker">EIGENE APPS · PROGRAMME · EXPERIMENTE</p>
      <h1 class="pd-hero-title gdv3-hero-title">AUS NEUGIER<br><span>UND IDEEN</span><br><span>WIRD CODE.</span></h1>
      <p class="gdv3-hero-description">Mich nerven Dinge, die einfacher gehen müssten. Also entwickle ich Lösungen dafür. Apps, Lernprogramme und digitale Experimente – manchmal nützlich, manchmal einfach, weil ich wissen will, ob es geht.</p>
      <div class="gdv3-hero-actions"><a class="btn" href="#apps">Projekte entdecken <b aria-hidden="true">↗</b></a><a class="gdv3-subtle-link" href="#ueber-mich">Die Geschichte dahinter <span aria-hidden="true">↓</span></a></div>
      <p class="gdv3-hero-meta"><span class="gdv3-light-dot" aria-hidden="true"></span> UNABHÄNGIG ENTWICKELT <span aria-hidden="true">✦</span> MIT NEUGIER GEBAUT</p>
    </div>

    <div class="hero-stage">
      <div class="depth-ring ring-1" data-parallax="0.05"></div>
      <div class="depth-ring ring-2" data-parallax="-0.08"></div>
      <div class="stage-grid" data-parallax="0.025"></div>
      <div class="phone-glow" data-parallax="0.10"></div>
      <div class="phone-orbit orbit-gold" data-parallax="-0.06"></div>
      <div class="phone-orbit orbit-cyan" data-parallax="0.08"></div>

      <div class="phone phone-locked" data-parallax="0.20">
        <div class="phone-volume" aria-hidden="true"></div>
        <div class="phone-back" aria-hidden="true"><div class="phone-camera"><i></i><i></i><i></i><i></i></div><picture><source media="(max-width:800px)" type="image/webp" srcset="assets/gering-digital-logo-icon-312.webp"><img src="assets/gering-digital-logo-icon.png" alt=""></picture></div>
        <div class="phone-frame"><span class="phone-edge-glint" aria-hidden="true"></span>
          <div class="phone-side-button button-a"></div><div class="phone-side-button button-b"></div>
          <div class="phone-screen">
            <div class="phone-notch"></div>
            <div class="appbar phone-brandbar"><div class="phone-brand-lockup"><picture><source media="(max-width:800px)" type="image/webp" srcset="assets/gering-digital-logo-icon-312.webp"><img src="assets/gering-digital-logo-icon.png" alt="Gering Digital"></picture><strong>Gering Digital</strong></div><span>☰</span></div>
            <div class="phone-clock-block" aria-label="Aktuelle Uhrzeit">
              <div class="phone-tagline">DIGITALE IDEEN · REALE LÖSUNGEN.</div>
              <time id="phone-digital-clock" class="phone-digital-clock" datetime="">00:00:00</time>
            </div>
            <div class="contact-hero pd-phone-fill">
              <small>DIGITALE IDEEN · SOFTWARE · APPS</small>
              <h3>Neugierig?<br><em>Sieh dich um!</em></h3>
              <p>Apps, Lernprogramme und digitale Experimente.<br>Alles aus eigener Neugier entstanden.</p>
            </div>
            <div class="phone-contact-hit pd-phone-fill"><a class="phone-contact" href="#apps"><span class="mail-icon">▦</span><strong>Projekte entdecken</strong><b>→</b></a></div>
            <div class="phone-tabs" aria-label="Navigation">
              <a href="#apps"><span class="active">▦<small>Apps</small></span></a>
              <a href="#leistungen"><span>⌘<small>Entwicklung</small></span></a>
              <a href="#ueber-mich"><span>◉<small>Über mich</small></span></a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
      <button class="phone-spin-control" type="button" aria-label="Smartphone einmal drehen">↔ Zum Drehen ziehen</button>
  <div class="scroll-hint"><span></span>SCROLL FÜR MEHR</div>
</section>

<section class="section apps-section">
  <div class="wrap">
    <div id="apps" class="apps-panel gdv3-projects" data-parallax="0.025">
      <div class="gdv3-section-heading" data-gdv3-reveal>
        <div><span class="gdv3-section-index">01 / DAS PORTFOLIO</span><h2>Hier wird gebaut.<br><em>Nicht nur geredet.</em></h2></div>
        <p>Apps, Lernprogramme und Werkzeuge – entstanden aus eigenen Ideen und echten Alltagsproblemen.</p>
      </div>
      <div class="gdv3-gold-rule" aria-hidden="true"></div>
      <div class="catalog-filters" role="group" aria-label="Projekte nach Kategorie filtern">
        <button type="button" class="catalog-filter is-active" data-category="alle" aria-pressed="true">Alle Projekte <span><?=count($apps)+1?></span></button>
        <?php foreach($categories as $key=>$label): ?>
        <button type="button" class="catalog-filter" data-category="<?=e($key)?>" aria-pressed="false"><?=e($label)?> <span><?= (int)$categoryCounts[$key] ?></span></button>
        <?php endforeach; ?>
      </div>
      <p id="catalog-empty" class="catalog-empty" role="status" hidden>Hier ist noch nichts gelandet. Aber die Ideen stehen schon Schlange. 😎</p>
      <?php
        $projectIcons = [
          'game' => '<path d="M7 6h10c3 0 5 8 4 10-1 2-3 1-5-1H8c-2 2-4 3-5 1-1-2 1-10 4-10Z M6 10h5m-2.5-2.5v5m7.5-2.5h.01m2 2h.01"/>',
          'website' => '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
          'android' => '<path d="M4 16a8 8 0 0 1 16 0Z M7 9 5 6m12 3 2-3m-10 7h.01m6 0h.01"/>',
          'windows' => '<path d="M4 5l16-2v18L4 19Z M4 12h16M11 4v16"/>',
        ];
        $projectTypeLabels = ['game'=>'Spiel','website'=>'Website','android'=>'Android-App','windows'=>'Windows-App'];
        $projectTypeIcon = static function (string $type) use ($projectIcons, $projectTypeLabels): string {
          return '<span class="project-type-icon" role="img" aria-label="'.e($projectTypeLabels[$type]).'" title="'.e($projectTypeLabels[$type]).'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'.$projectIcons[$type].'</svg></span>';
        };
      ?>
      <div class="cards gdv3-project-grid">
        <article class="card glass-card app-card html-clickable-card dtp-portal-card" data-category="sonstiges" data-project-type="website">
          <a class="html-card-link" href="dau-to-pro/" aria-label="DAU TO PRO – Lernplattform öffnen"></a>
          <div class="icon-wrap html-preview-wrap project-preview-wide"><img class="html-preview-image" src="assets/dau-to-pro-page-preview.webp" loading="lazy" width="640" height="360" alt=""></div>
          <div class="card-body"><h3>DAU TO PRO</h3>
          <p>Von Null Plan zu echtem IT-Verständnis. Interaktive Lernprogramme, Übungsaufgaben und Prüfungsvorbereitung.</p>
          <button type="button" class="project-read-more" aria-haspopup="dialog" aria-controls="project-description" hidden>Weiterlesen</button>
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
          $isHtml => 'website',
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
              <img class="html-preview-image labsuite-cover" loading="lazy" decoding="async" src="assets/labsuite-kachel.webp?v=20261208-linuxlab" width="1280" height="720" alt="DEV Suite – Übersicht mit JSLab, PythonLab, C#Lab, SQLLab, NetLab und LinuxLab">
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
          <button type="button" class="project-read-more" aria-haspopup="dialog" aria-controls="project-description" hidden>Weiterlesen</button>
          <?php if($isSharpLab||$isDeskControl||$isPythonLab||$isJSLab||$isLabSuite): ?>
          <span class="html-card-cta" aria-hidden="true">Windows-App öffnen <b>↗</b></span>
          <?php elseif(empty($app['is_html'])): ?>
          <div class="app-status status-<?=e($st)?>"><?=e($statusLabels[$st]??$st)?></div>
          <button class="app-details" type="button" aria-expanded="true">Details ausblenden <span>−</span></button><div class="store-links">
          <?php if(in_array($st,['google','both'],true) && $app['play_url']): ?><a class="store" href="<?=e($app['play_url'])?>" target="_blank" rel="noopener">Google Play <b>↗</b></a><?php endif; ?>
          <?php if(in_array($st,['apple','both'],true) && !empty($app['apple_url'])): ?><a class="store" href="<?=e($app['apple_url'])?>" target="_blank" rel="noopener">Apple App Store <b>↗</b></a><?php endif; ?>
          <?php if($st==='download' && !empty($app['play_url'])): ?><a class="store" href="<?=e($app['play_url'])?>">Download für Windows <b>↓</b></a><?php endif; ?>
          <?php if(!empty($app['source_url'])): ?><a class="store" href="<?=e($app['source_url'])?>" target="_blank" rel="noopener">Quellcode <b>↗</b></a><?php endif; ?>
          <?php if(!empty($app['details_url'])): ?><a class="store" href="<?=e($app['details_url'])?>">Mehr erfahren</a><?php endif; ?>
          <?php if($st==='bald_verfuegbar'): ?><span class="store muted">Bald verfügbar</span><?php endif; ?>
          <?php if($st==='entwicklung'): ?><span class="store muted">In Entwicklung</span><?php endif; ?>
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

<section id="ueber-mich" class="section gdv3-about-section">
  <div class="wrap gdv3-about-grid">
    <div class="gdv3-about-copy" data-gdv3-reveal>
      <span class="gdv3-section-index">02 / DER MENSCH DAHINTER</span>
      <h2>20 Jahre<br>Produktion.<br><em>Jetzt Bits<br>und Bytes.</em></h2>
      <p>Nach fast zwei Jahrzehnten in der Produktion habe ich einen Neustart gewagt: die Umschulung zum Fachinformatiker für Systemintegration. <strong>Ich habe nicht bei null angefangen – nur bei einem völlig anderen Thema.</strong></p>
      <div class="gdv3-about-facts"><div><b>20</b><span>Jahre Produktion</span></div><div><b>∞</b><span>Neue Ideen</span></div></div>
    </div>
    <div class="gdv3-timeline" data-gdv3-reveal>
      <div class="gdv3-time-item"><h3>Erst mal anpacken.</h3><p>Fast 20 Jahre Produktion haben mich geprägt: anpacken, umdenken und gute Kollegen schätzen.</p></div>
      <div class="gdv3-time-item"><h3>Einfach mal anfangen.</h3><p>Aus einem Experiment wurde meine erste App. Die nächste ließ nicht lange auf sich warten.</p></div>
      <div class="gdv3-time-item"><h3>Noch mal was Neues.</h3><p>Heute lerne ich Netzwerke, Server und Systemintegration – und entwickle weiter eigene Projekte.</p></div>
      <div class="gdv3-terminal"><span aria-hidden="true">● ● ●</span><code>&gt; status: neugierig<br>&gt; modus: lernen + bauen<br>&gt; motivation: immer noch vorhanden_</code></div>
    </div>
  </div>
</section>

<section id="leistungen" class="section gdv3-process-section">
  <div class="feature-orbit orbit-a" data-parallax="0.13"></div>
  <div class="feature-orbit orbit-b" data-parallax="-0.08"></div>
  <div class="wrap">
    <div class="gdv3-section-heading" data-gdv3-reveal>
      <div><span class="gdv3-section-index">03 / WIE ICH ENTWICKLE</span><h2>Meine Idee.<br><em>KI als Werkzeug.</em></h2></div>
      <p>Die Ideen und Entscheidungen kommen von mir. KI hilft beim Code. Prüfen, verstehen und verbessern übernehme ich selbst.</p>
    </div>
    <div class="gdv3-process-grid">
      <article class="gdv3-step" data-gdv3-reveal><span>01</span><h3>Problem finden.</h3><p>Etwas nervt oder fehlt. Ich überlege, wie es besser gehen könnte.</p><small>DENKEN / KONZIPIEREN</small></article>
      <article class="gdv3-step" data-gdv3-reveal><span>02</span><h3>Lösung bauen.</h3><p>Mit KI-Unterstützung wird aus der Idee ein funktionierender Prototyp.</p><small>BAUEN / AUSPROBIEREN</small></article>
      <article class="gdv3-step" data-gdv3-reveal><span>03</span><h3>Nachbessern.</h3><p>Testen, Fehler finden, nachbessern. Bis die Anwendung tut, was sie soll.</p><small>PRÜFEN / VERBESSERN</small></article>
    </div>
    <div class="gdv3-process-caption" data-gdv3-reveal><strong>„Mein Werkzeug. <em>Nicht mein Autopilot.</em>“</strong><span>Auch wenn die KI manchmal die Aufgabenstellung überliest.</span></div>
  </div>
</section>

<section id="warum" class="section gdv3-end-section">
  <div class="wrap">
    <div class="gdv3-end-content" data-gdv3-reveal>
      <span class="gdv3-section-index">WARUM ICH MEINE PROJEKTE TEILE</span>
      <h2>Gute Ideen gehören nicht<br><em>in die Schublade.</em></h2>
      <p>Wenn eine App mir hilft, kann sie vielleicht auch anderen nützen. Deshalb teile ich meine Projekte – fertige und unfertige.</p>
      <div class="gdv3-end-actions"><a class="btn" href="#apps">Projekte ansehen <b>↗</b></a><a class="gdv3-subtle-link" href="dau-to-pro/">DAU TO PRO entdecken <span>↗</span></a></div>
    </div>
  </div>
</section>

</main>

<dialog class="project-description" id="project-description" aria-labelledby="project-description-title">
  <h2 id="project-description-title"></h2>
  <p></p>
  <form method="dialog"><button type="submit" autofocus>Schließen</button></form>
</dialog>

<footer><div class="wrap footer"><a class="brand" href="#top"><picture><source media="(max-width:800px)" type="image/webp" srcset="assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture><span><strong>GERING <em>DIGITAL</em></strong><small>Eigene Ideen. Echte Probleme. Digitale Lösungen.</small></span></a><p class="pd-footer-quote">„Entstanden aus Neugier, einer Portion Hartnäckigkeit und der Frage: Kann man das nicht irgendwie einfacher machen?“</p><div><a href="impressum.php">Impressum</a> · <a href="datenschutz.php">Datenschutz</a> · <a href="admin/">Admin</a></div><small>© <?=date('Y')?> Gering Digital</small></div></footer>

<script src="assets/site.js?v=<?=filemtime(__DIR__.'/assets/site.js')?>" defer></script>
<script src="assets/home-v3.js?v=<?=filemtime(__DIR__.'/assets/home-v3.js')?>" defer></script>
<script src="assets/sharplab-matrix.js?v=<?=filemtime(__DIR__.'/assets/sharplab-matrix.js')?>" defer></script>
</body></html>
