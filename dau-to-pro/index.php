<?php
require_once __DIR__.'/../dau_lib.php';
require_once __DIR__.'/material-access.php';
require_once __DIR__.'/../learner_lib.php';
require_once __DIR__.'/../achievements_lib.php';
require_once __DIR__.'/../nerd_fm_lib.php';
require_once __DIR__.'/feedback-form.php';
$learnerRow=learner_current();
$learnerName=$learnerRow['username']??null;
$revealId=$_SESSION['dtp_highscore_reveal']??null;
unset($_SESSION['dtp_highscore_reveal']);
$reveal=$learnerRow && $revealId===(int)$learnerRow['id'];
header('Cache-Control: no-store, private');
$hsRows=[];$hsMe=null;$hsRank=0;
$cardProgress=[];
try {
    if ($learnerRow) ach_evaluate((int)$learnerRow['id']);
    $hsRows=ach_highscore(publicOnly: !$learnerRow);
    if ($learnerRow) {
        $hsMe=ach_stats((int)$learnerRow['id']);
        $hsRank=ach_would_rank((int)$learnerRow['id']);
    }
} catch (Throwable $error) { error_log('DAU TO PRO Highscore: '.$error->getMessage()); }
if ($learnerRow) {
    try { $cardProgress=ach_card_progress((int)$learnerRow['id']); }
    catch (Throwable $error) { error_log('DAU TO PRO Modulfortschritt: '.$error->getMessage()); }
}
$query=db()->prepare("SELECT slug,title,subject,description,preview_image,preview_fit,preview_x,preview_y FROM html_pages WHERE published=1 AND category=? ORDER BY updated_at DESC,id DESC");
$query->execute(['lernen']);
$modules=$query->fetchAll(PDO::FETCH_ASSOC);
$modules=array_values(array_filter($modules,static fn(array $m):bool=>$m['slug']!=='klausurvorbereitung-061126'));
$comingSoonSlugs=[];
usort($modules, static fn(array $a, array $b): int =>
    in_array($a['slug'], $comingSoonSlugs, true) <=> in_array($b['slug'], $comingSoonSlugs, true)
);
foreach($modules as &$module) {$module['topic']=dtp_topic($module);}unset($module);
$c=dtp_page_content();
$hero=dtp_hero();
$subtitle=dtp_subtitle_parts($c['subtitle']);
$fx=dtp_hero_fx_attrs($hero,$learnerName!==null);
// NERD FM: Playlist aus nerd_fm_lib.php – nur verfügbare Songs (APIPA sofort, weitere nach Freischaltung),
// jeweils mit signiertem, sitzungsgebundenem Link auf api/song.php. Die Dateien selbst sind nicht direkt abrufbar.
// NERD_RADIO_AUDIO setzt nur der Browsertest (eigener Ordner mit Testsignalen unter audio/, statisch ausgeliefert).
$nrFiles=[];
$nrSub=getenv('NERD_RADIO_AUDIO');
$nfmCodes=nfm_unlocked_codes($learnerRow);
if(!is_string($nrSub)||!preg_match('~^audio/[a-z0-9-]+$~',$nrSub)){$nrSub='';$nrFiles=nfm_tracks($learnerRow);}
$nrDir=__DIR__.'/'.$nrSub;
if($nrSub!==''&&is_dir($nrDir)){
  $nrNames=array_values(array_filter(scandir($nrDir)?:[],fn($n)=>$n[0]!=='.'&&is_file($nrDir.'/'.$n)&&preg_match('/\.(mp3|wav|ogg|m4a)$/i',$n)));
  natcasesort($nrNames);
  foreach($nrNames as $n){
    $label=trim(str_replace('_',' ',preg_replace('/^\d+[\s._-]*/','',pathinfo($n,PATHINFO_FILENAME))));
    $nrFiles[]=['src'=>$nrSub.'/'.rawurlencode($n),'title'=>$label!==''?$label:pathinfo($n,PATHINFO_FILENAME),'genre'=>strtoupper(pathinfo($n,PATHINFO_EXTENSION))];
  }
}
$topicLabels=['subnet'=>'IP & Subnetting','netzwerk'=>'Netzwerke','sicherheit'=>'IT-Sicherheit','pruefung'=>'Prüfung','sonstiges'=>'Grundlagen','wirtschaft'=>'Wirtschaft & Projekte'];
?>
<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#090c0e">
  <meta name="description" content="<?=e($c['meta_description'])?>">
  <title><?=e($c['page_title'])?></title>
  <link rel="icon" type="image/svg+xml" href="../assets/dau-to-pro-pixelpilz.svg?v=20261103">
  <link rel="stylesheet" href="style.css?v=<?=filemtime(__DIR__.'/style.css')?>">
  <link rel="stylesheet" href="highscore-arcade.css?v=<?=filemtime(__DIR__.'/highscore-arcade.css')?>">
  <link rel="stylesheet" href="avatare.css?v=<?=filemtime(__DIR__.'/avatare.css')?>">
  <script src="highscore-arcade.js?v=<?=filemtime(__DIR__.'/highscore-arcade.js')?>" defer></script>
  <link rel="stylesheet" href="cheat-shelf.css?v=<?=filemtime(__DIR__.'/cheat-shelf.css')?>">
  <link rel="stylesheet" href="unterricht.css?v=<?=filemtime(__DIR__.'/unterricht.css')?>">
  <script src="cheat-shelf.js?v=<?=filemtime(__DIR__.'/cheat-shelf.js')?>" defer></script>
  <script src="site.js?v=<?=filemtime(__DIR__.'/site.js')?>" defer></script>
  <link rel="stylesheet" href="nerd-radio.css?v=<?=filemtime(__DIR__.'/nerd-radio.css')?>">
  <link rel="stylesheet" href="nerd-radio/layout.css?v=<?=filemtime(__DIR__.'/nerd-radio/layout.css')?>">
  <script src="nerd-radio.js?v=<?=filemtime(__DIR__.'/nerd-radio.js')?>" defer></script>
  <link rel="stylesheet" href="module-shell.css?v=<?=filemtime(__DIR__.'/module-shell.css')?>">
  <link rel="stylesheet" href="portal-mobile.css?v=<?=filemtime(__DIR__.'/portal-mobile.css')?>">
  <script src="module-shell.js?v=<?=filemtime(__DIR__.'/module-shell.js')?>" defer></script>
<?php if ($fx!==''): ?>  <link rel="stylesheet" href="hero-fx.css?v=<?=filemtime(__DIR__.'/hero-fx.css')?>">
  <script src="achievement-toast.js?v=<?=filemtime(__DIR__.'/achievement-toast.js')?>" defer></script>
  <script src="hero-fx.js?v=<?=filemtime(__DIR__.'/hero-fx.js')?>" defer></script>
<?php endif; ?>
  <script>window.__DTP_UPDATE__={url:'api/update-version.php',revision:<?=json_encode(learner_landing_update_revision(db()))?>};</script>
  <script src="update-notice.js?v=<?=filemtime(__DIR__.'/update-notice.js')?>" defer></script>
<?php if($reveal): ?>  <script src="highscore-reveal.js?v=<?=filemtime(__DIR__.'/highscore-reveal.js')?>" defer></script>
<?php endif; ?>
  <?=dtp_feedback_assets()?>
<style>.catalog-panel{container-type:inline-size}.urgent-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;align-items:center;margin:12px 0 42px}.urgent-module{position:relative;grid-column:2;min-width:0}.mini-module{grid-column:3;width:50%;min-width:0}.mini-module .module-card{--mod:#ed973c;text-decoration:none}.mini-module .module-body{padding:12px}.mini-module .module-category{font-size:9px;letter-spacing:.1em}.mini-module .module-body h2{font-size:17px;margin:6px 0 2px}.mini-module .mini-alias{color:var(--mod);font-size:12px;font-weight:750;line-height:1.3;margin-bottom:6px}.mini-module .module-body p{font-size:11.5px;line-height:1.45;margin:0 0 10px}.mini-module .module-footer{font-size:11px;padding-top:8px}.urgent-module .module-card{width:100%;display:flex}.urgent-module .module-art{aspect-ratio:16/9}.urgent-flag{position:absolute;right:-8px;top:18px;z-index:3;background:#ed973c;color:#17100a;padding:10px 24px 10px 18px;font-weight:900;letter-spacing:.12em;clip-path:polygon(0 0,100% 0,91% 50%,100% 100%,0 100%);box-shadow:0 6px 20px #0006}@container (max-width: 955px){.urgent-row{grid-template-columns:repeat(2,minmax(0,1fr))}.urgent-module{grid-column:1}.mini-module{grid-column:2}}@container (max-width: 630px){.urgent-row{grid-template-columns:minmax(0,1fr)}.urgent-module,.mini-module{grid-column:1}.mini-module{justify-self:center}}@media(max-width:600px){.urgent-flag{right:-4px}}</style><link rel="stylesheet" href="cheat-sheet-work.css?v=4">
</head>
<body class="dtp-landing">
<?=dtp_backdrop()?>
<a class="skip" href="#lernmodule">Direkt zu den Lernmodulen</a>
<?=dtp_nav('start',$learnerName)?>
<main>
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-inner">
      <div class="hero-copy">
        <div class="kicker"><span class="live-dot" aria-hidden="true"></span> DAU TO PRO // die Lernplattform</div>
        <h1 id="hero-title"><?=e($c['title'])?><?php if($c['title_highlight']!==''): ?> <span><?=e($c['title_highlight'])?></span><?php endif; ?></h1>
        <?php if($subtitle): ?><div class="hero-strip"><?php foreach($subtitle as $i=>$part): ?><?php if($i>0): ?><i aria-hidden="true"></i><?php endif; ?><span><?=e(dtp_upper($part))?></span><?php endforeach; ?></div><?php endif; ?>
        <p class="hero-lead"><?=dtp_inline($c['lead'])?></p>
        <div class="hero-actions"><a class="secondary-action" href="#konzept"><?=e($c['cta_secondary'])?> <span aria-hidden="true">↓</span></a><?=dtp_feedback_button()?></div>
        <div class="hero-meta"><span><b><?=count($modules)?></b> <?=count($modules)===1?'Lernmodul':'Lernmodule'?></span><?php foreach([$c['meta_1'],$c['meta_2']] as $meta): if($meta==='')continue; ?><span><?=e($meta)?></span><?php endforeach; ?></div>
      </div>
      <div class="hero-visual">
        <div class="hero-art-wrap"<?php if(!$hero['custom']): ?> data-scene="layered"<?php endif; ?> style="<?=e(dtp_hero_style($hero))?>"<?=$fx?>><?=dtp_hero_scene($hero,$c['hero_alt'])?></div>
      </div>
    </div>
  </section>
  <section class="catalog-section" id="lernmodule" aria-labelledby="modules-title">
    <div class="section-shell">
      <div class="section-heading" data-reveal><div><span class="eyebrow"><?=e($c['modules_eyebrow'])?></span><h2 id="modules-title"><?=e($c['modules_title'])?><?php if($c['modules_title_highlight']!==''): ?> <span><?=e($c['modules_title_highlight'])?></span><?php endif; ?></h2><?php if($c['modules_intro']!==''): ?><p><?=dtp_inline($c['modules_intro'])?></p><?php endif; ?></div><span class="section-count"><?=count($modules)?> <?=count($modules)===1?'Modul':'Module'?></span></div>
    <aside class="nr-stage" aria-labelledby="nr-title">
      <div class="nr-stage__inner">
      <div class="nr-rail">
        <div class="nr-pin">
          <div class="nr-device" data-nerd-radio data-state="stopped" data-mode="spectrum" data-tracks="<?=e(json_encode($nrFiles,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES))?>"<?php if($learnerRow && $nrSub===''): ?> data-radio-api="api/radio.php" data-radio-csrf="<?=e(csrf())?>"<?php endif; ?>>
            <img class="nr-chassis" loading="lazy" src="nerd-radio/base.webp?v=<?=filemtime(__DIR__.'/nerd-radio/base.webp')?>" srcset="nerd-radio/base-half.webp?v=<?=filemtime(__DIR__.'/nerd-radio/base-half.webp')?> 1000w, nerd-radio/base.webp?v=<?=filemtime(__DIR__.'/nerd-radio/base.webp')?> 2000w" sizes="(max-width:610px) 100vw, 560px" alt="" decoding="async">
            <!-- Frontebene in Paket-Koordinaten; per matrix3d perspektivisch exakt auf die Gehäusefront gelegt -->
            <div class="nr-face" data-radio-face>
  <?php $nrImg = function (string $file, string $cls, string $light = ''): string {
              $src = "nerd-radio/$file.webp"; $v = filemtime(__DIR__ . '/' . $src);
              return '<img class="' . $cls . '" src="' . $src . '?v=' . $v . '"' . ($light ? ' data-radio-light="' . $light . '"' : '') . ' alt="" loading="lazy" decoding="async">';
            }; ?>
            <!-- Lautsprecher: Membran schwingt mit dem Bass hinter dem stehenden Gitter mit eingesetztem Pixelpilz;
                 das RGB-Licht fällt auf die Membran und ist nur durch die Gitterlöcher zu sehen.
                 Darüber je ein RGB-LED-Ring um den Tieftöner (Farbe wandert, Helligkeit folgt dem Bass). -->
  <?php foreach (['l', 'r'] as $nrS): ?>
            <div class="nr-cone nr-cone--<?=$nrS?>" aria-hidden="true"><div class="nr-cone__body" data-radio-cone>
              <?=$nrImg("cone-$nrS", 'nr-cone__img')?><span class="nr-cone__mesh"></span><span class="nr-cone__shade"></span>
            </div><?=$nrImg("grille-$nrS", 'nr-cone__grille')?><?=$nrImg("light-cyan-edge-$nrS", "nr-glow__cyan-edge-$nrS", 'cyan-edge')?><?=$nrImg("light-cyan-halo-$nrS", "nr-glow__cyan-halo-$nrS", 'cyan-halo')?><?=$nrImg("light-cyan-$nrS", "nr-glow__cyan-$nrS", 'cyan')?></div>
            <div class="nr-led nr-cone--<?=$nrS?>" aria-hidden="true"></div>
  <?php endforeach; ?>
            <!-- Echtes Licht: Ringe (Gold = Bass) samt Lichtfall auf die Gehäusekanten; Helligkeit folgt der Musik -->
  <?php foreach (['gold-edge', 'gold-halo', 'gold'] as $nrL): ?>
            <div class="nr-glow nr-glow--<?=$nrL?>" data-radio-light="<?=$nrL?>" aria-hidden="true"><?=$nrImg("light-$nrL-l", "nr-glow__$nrL-l")?><?=$nrImg("light-$nrL-r", "nr-glow__$nrL-r")?></div>
  <?php endforeach; ?>
            <div class="nr-display">
              <div class="nr-display__glass">
                <h2 id="nr-title" class="nr-sr">NERD FM</h2>
                <div class="nr-display__viz"><canvas data-radio-viz width="300" height="120" role="img" aria-label="Echtzeit-Anzeige des Audiosignals"></canvas></div>
                <p class="nr-display__track"><span class="nr-display__icon" aria-hidden="true"></span><span class="nr-display__titlebox"><span class="nr-marquee" data-radio-title>01 – Stack Overflow FM</span></span></p>
                <div class="nr-display__meta">
                  <span class="nr-display__time" data-radio-elapsed>00:00</span>
                  <span class="nr-display__bar" title="Wiedergabeposition">
                    <i data-radio-position aria-hidden="true"></i>
                    <input type="range" min="0" max="1000" step="1" value="0" data-radio-seek aria-label="Wiedergabeposition" disabled>
                  </span>
                  <span class="nr-display__time" data-radio-length>∞ LOOP</span>
                  <svg class="nr-display__ind" data-radio-shuffle-ind viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.5c4.5 0 6.5 10 11 10H20M3 17h3.5c1.8 0 3-1.6 4-3.4M13.5 9.4c1-1.6 2.2-2.4 4-2.4H20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M18 3.5l4 3.5-4 3.5zM18 13.5l4 3.5-4 3.5z"/></svg>
                  <svg class="nr-display__ind nr-display__ind--loop" data-radio-loop-ind viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13V11a5 5 0 0 1 5-5h9M20 11v2a5 5 0 0 1-5 5H6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M16 2.5L20 6l-4 3.5zM8 14.5L4 18l4 3.5z"/></svg>
                </div>
                <div class="nr-playlist" id="nr-playlist" data-radio-playlist role="group" aria-label="Playlist" hidden>
                  <ol class="nr-playlist__list" data-radio-tracks></ol>
                </div>
              </div>
              <p class="nr-sr" data-radio-status aria-live="polite"></p>
            </div>
            <div class="nr-transport" role="group" aria-label="Wiedergabe">
              <button class="nr-key" type="button" data-radio-prev aria-label="Vorheriger Titel" title="Vorheriger Titel"></button>
              <button class="nr-key" type="button" data-radio-play aria-label="Abspielen" title="Abspielen / Pause"></button>
              <button class="nr-key" type="button" data-radio-pause aria-label="Pause" title="Pause"></button>
              <button class="nr-key" type="button" data-radio-stop aria-label="Stopp" title="Stopp"></button>
              <button class="nr-key" type="button" data-radio-next aria-label="Nächster Titel" title="Nächster Titel"></button>
              <button class="nr-key" type="button" data-radio-shuffle aria-label="Zufälligen Titel abspielen" title="Zufälliger Titel"></button>
            </div>
            <button class="nr-key" type="button" data-radio-mode aria-pressed="false" aria-label="Anzeige auf Wellenform umschalten" title="Anzeige: Spektrum / Wellenform"></button>
            <div class="nr-volume">
              <img class="nr-volume__track" loading="lazy" decoding="async" src="nerd-radio/vol-track.webp?v=<?=filemtime(__DIR__.'/nerd-radio/vol-track.webp')?>" alt="">
              <img class="nr-volume__fill" loading="lazy" decoding="async" src="nerd-radio/vol-fill.webp?v=<?=filemtime(__DIR__.'/nerd-radio/vol-fill.webp')?>" alt="">
              <img class="nr-volume__knob" loading="lazy" decoding="async" src="nerd-radio/vol-knob.webp?v=<?=filemtime(__DIR__.'/nerd-radio/vol-knob.webp')?>" alt="">
              <input type="range" min="0" max="100" step="1" value="35" data-radio-volume aria-label="Lautstärke">
            </div>
            <button class="nr-key" type="button" data-radio-list aria-expanded="false" aria-controls="nr-playlist" aria-label="Playlist öffnen" title="Playlist"></button>
            </div>
          </div>
        </div>
      </div>
      </div>
    </aside>
      <div class="catalog-panel">
        <?php if($modules): ?>
        <div class="filterbar" role="group" aria-label="Lernmodule nach Thema">
          <button type="button" class="filter-btn active" data-filter="alle" aria-pressed="true">Alle Module</button>
          <?php foreach($topicLabels as $topic=>$label): ?>
          <button type="button" class="filter-btn" data-filter="<?=e($topic)?>" aria-pressed="false"><?=e($label)?></button>
          <?php endforeach; ?>
        </div>
        <?php endif; ?>
                  <?php if (!$modules): ?>
<div class="empty-state"><h2><?=e($c['empty_title'])?></h2><?php if($c['empty_text']!==''): ?><p><?=dtp_inline($c['empty_text'])?></p><?php endif; ?></div>
<?php else: ?>
<div class="module-grid" id="module-grid" data-count="<?=count($modules)?>">
<?php foreach($modules as $module): ?>
<?=dtp_module_card($module,'../',true,$learnerRow?($cardProgress[$module['slug']]??null):null,comingSoon:in_array($module['slug'],$comingSoonSlugs,true),note:nfm_card_note((string)$module['slug'],$nfmCodes))?>
<?php endforeach; ?>
</div>
<p id="search-empty" class="search-empty" hidden>Hier ist noch kein Lernmodul veröffentlicht. Wähle einen anderen Themenbereich.</p>
<?php endif; ?>
  <section class="hs-section hs-featured" id="highscore" aria-labelledby="hs-title">
    <div class="section-shell">
      <div class="hs-board">
          <?php require_once __DIR__.'/highscore-board.php'; ?>
          <?php dtp_highscore_board($hsRows, (int)($learnerRow['id']??0), $reveal); ?>
        <?php if (!$hsRows): ?>
          <p class="hs-public-empty">Noch keine sichtbaren Einträge im Highscore.</p>
        <?php endif; ?>
        <div class="hs-foot">
          <?php if ($hsMe && (!$hsMe['visible'] || $hsMe['blocked'])): ?><span>Du bist unsichtbar<?php if(!$hsMe['blocked']): ?>, mit <?=number_format($hsMe['level']['xp'],0,',','.')?> XP wärst du auf Platz <?=$hsRank?>. <a href="konto.php?einstellung=highscore#highscore">Sichtbarkeit einschalten</a><?php endif; ?></span><?php elseif($hsMe): ?><span<?=$reveal&&!in_array((int)$learnerRow['id'],array_map('intval',array_column($hsRows,'id')),true)?' data-highscore-reveal':''?>>Dein Platz: <b><?=$hsRank?></b> · <?=number_format($hsMe['level']['xp'],0,',','.')?> XP</span><?php endif; ?>
          <?php if ($learnerRow): ?><a href="highscore.php?ansicht=gast">Gästeansicht öffnen</a><?php endif; ?>
          <a class="secondary-action" href="highscore.php">Ganzer Highscore <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </div>
  </section>
<section class="bonus-collection" id="werkstatt" aria-labelledby="werkstatt-title">
  <div class="section-heading" id="bonusmodule">
    <div>
      <h2 id="werkstatt-title">Werk<span>statt</span></h2>
      <p>Hier kannst du ausprobieren, zeichnen und Fehler suchen.</p>
    </div>
  </div>
  <div class="module-grid bonus-grid">
    <a class="module-card" style="--mod:#edbb70" href="unterricht/er-diagramme-bauen.php">
      <div class="module-art"><span class="module-art-symbol" aria-hidden="true">ER ↔</span></div>
      <div class="module-body">
        <span class="module-category">Datenmodellierung</span>
        <h2>ER-Diagramme bauen</h2>
        <p>ER-Modelle nach Peter Chen frei zeichnen: Formen platzieren, direkt beschriften und verbinden. Vier Aufgaben sowie Projekt-, PNG-, PDF- und SVG-Export.</p>
        <div class="module-footer"><span>Werkstatt öffnen</span><b aria-hidden="true">↗</b></div>
      </div>
    </a>
    <a class="module-card" style="--mod:#79e2ce" href="csharp-lernwerkstatt.html">
      <div class="module-art unterricht-art">
        <span class="unterricht-art-orbit" aria-hidden="true"></span>
        <span class="module-art-symbol" aria-hidden="true">C<span>#</span></span>
      </div>
      <div class="module-body">
        <span class="module-category">C#</span>
        <h2>C#-Lernwerkstatt</h2>
        <p>Methoden, Klassen und Objekte mit Schaubildern und einem Gitarrenshop verstehen. Mit 129 Dozentenfragen zum Üben.</p>
        <div class="module-footer"><span>Lernwerkstatt öffnen</span><b aria-hidden="true">↗</b></div>
      </div>
    </a>
    <a class="module-card" style="--mod:#9ec8ff" href="csharp-blueprint.html" aria-label="C# Blueprint – Die Anatomie des Codes öffnen">
      <div class="module-art unterricht-art">
        <span class="unterricht-art-orbit" aria-hidden="true"></span>
        <span class="module-art-symbol" aria-hidden="true">C<span>#</span></span>
        <span class="unterricht-art-label">BLUEPRINT <b>08</b></span>
      </div>
      <div class="module-body">
        <span class="module-category">C# · Blueprints</span>
        <h2>C# BLUEPRINT – Die Anatomie des Codes</h2>
        <p>Acht technische Lernzeichnungen: Codebestandteile entdecken, Schreibtischtests durchgehen und Syntax selbst zusammenbauen. Mit Mini-Prüfung.</p>
        <div class="module-footer"><span>Blueprint öffnen</span><b aria-hidden="true">↗</b></div>
      </div>
    </a>
    <article class="module-card is-coming-soon" style="--mod:#e8b84a">
      <div class="module-art"><span class="module-art-symbol" aria-hidden="true">C#</span></div>
      <div class="module-body">
        <span class="module-category">C#</span>
        <h2>Finde den Fehler.</h2>
        <p>Programme ausführen und mit Testfällen prüfen, wo der Fehler steckt.</p>
        <div class="module-footer"><span>Bald verfügbar</span></div>
      </div>
    </article>
  </div>
</section>
 <?php $cheatTopics=[
  ['csharp-schleifen','C#-Schleifen','for, while, do … while, foreach und typische Fehler','i++','#79e2ce'],
  ['it-vi','IT.VI – ITIL & IT-Recht','Klausur: Incident, SLA, Verträge und Datenpannen','IT.VI','#f2c984'],
  ['datenbanken','Datenbanken & SQL','Schlüssel, JOINs und Normalformen','SQL','#89b4fa'],
  ['zahlen','Zahlensysteme','Bit, Byte, Hex und Datenraten','01','#f4aa5b'],
  ['osi','OSI-Modell','Schichten, Protokolle und Kapselung','07','#6cdad4'],
  ['subnet','Subnetting','CIDR, Netz-ID, Hosts und VLSM','/24','#89df8a'],
  ['netzwerk','Netzwerk','Switch, Router, VLAN und WLAN','LAN','#e1c16d'],
  ['ipv6','IPv6','Kürzen, SLAAC, Adressen und NDP','::','#a5a0ff'],
  ['dienste','Ports & Dienste','TCP, DNS, DHCP, Mail und TLS',':443','#ff9984'],
  ['sicherheit','IT-Sicherheit','Schutzziele, MFA, Backup und Hash','SEC','#f280b4'],
  ['datenschutz','Datenschutz','DSGVO, Betroffenenrechte und TOM','DSGVO','#79c8b0'],
  ['rechnung','Kalkulation','Rabatt, Skonto, TCO und Gewinn','€','#f7c36e'],
  ['csharp','C#-Grundlagen','Datentypen, if, Schleifen und Methoden','C#','#8eb7ff'],
  ['mix','Prüfungs-Mix','RAID, Hardware, SQL und Projekte','IT','#d6a3f4'],
  ['support','IT-Support','Tickets, SLA, Supportlevel und ITSM','HELP','#66dbe4']
]; ?>
<section class="work-shelf" id="cheatsheets-for-work" aria-labelledby="work-shelf-title">
  <h2 id="work-shelf-title">Cheatsheets for Work</h2>
  <p>Befehle, Schritt-für-Schritt-Anleitungen und kopierbare Praxisbeispiele.</p>
  <div class="work-tile-grid">
    <a class="cheat-mini" style="--cheat:#7dd8ec" href="cheat-sheet-work-sql.html">
      <span class="cheat-mini-bar"><span>WORK GUIDE 01</span><b>SQL</b></span>
      <span class="cheat-mini-icon" aria-hidden="true">SQL</span>
      <span class="cheat-mini-kind">MariaDB / MySQL</span>
      <strong class="cheat-mini-title">SQL</strong>
      <span class="cheat-mini-desc">Abfragen, JOINs und Tabellen ändern</span>
      <span class="cheat-mini-foot"><span>3 SEITEN</span><strong>ÖFFNEN ↗</strong></span>
    </a>
    <a class="cheat-mini" style="--cheat:#a8b8ff" href="cheat-sheet-work-csharp.html">
      <span class="cheat-mini-bar"><span>WORK GUIDE 02</span><b>C#</b></span>
      <span class="cheat-mini-icon" aria-hidden="true">C#</span>
      <span class="cheat-mini-kind">C# / .NET</span>
      <strong class="cheat-mini-title">C#</strong>
      <span class="cheat-mini-desc">Datentypen, Schleifen und Methoden</span>
      <span class="cheat-mini-foot"><span>3 SEITEN</span><strong>ÖFFNEN ↗</strong></span>
    </a>
    <a class="cheat-mini" style="--cheat:#ffd086" href="cheat-sheet-work-python.html">
      <span class="cheat-mini-bar"><span>WORK GUIDE 03</span><b>PY</b></span>
      <span class="cheat-mini-icon" aria-hidden="true">PY</span>
      <span class="cheat-mini-kind">Python 3</span>
      <strong class="cheat-mini-title">Python</strong>
      <span class="cheat-mini-desc">Einrückung, Skripte und Dateien</span>
      <span class="cheat-mini-foot"><span>3 SEITEN</span><strong>ÖFFNEN ↗</strong></span>
    </a>
  </div>
</section>
<section class="cheat-collection" id="cheat-sheets" aria-labelledby="cheat-title">
  <!-- Überschrift und Karten teilen sich beim Stapeln denselben Sticky-Anker. -->
  <div class="cheat-stack-frame">
  <header class="cheat-head">
    <div>
      <h3 id="cheat-title">EIN THEMA. <em>EIN SPICKZETTEL.</em></h3>
    </div>
  </header>
  <div class="cheat-mini-grid" id="cheat-mini-grid">
    <?php foreach($cheatTopics as $i=>$sheet): ?>
    <a class="cheat-mini" style="--cheat:<?=e($sheet[4])?>" href="cheat-sheet.html?thema=<?=e($sheet[0])?>" aria-label="Spickzettel <?=e($sheet[1])?> öffnen">
      <span class="cheat-mini-bar"><span>POCKET GUIDE <?=str_pad((string)($i+1),2,'0',STR_PAD_LEFT)?></span><b><?=e($sheet[3])?></b></span>
      <span class="cheat-mini-icon" aria-hidden="true"><?=e($sheet[3])?></span>
      <span class="cheat-mini-kind">SPICKZETTEL // <?=str_pad((string)($i+1),2,'0',STR_PAD_LEFT)?></span>
      <strong class="cheat-mini-title"><?=e($sheet[1])?></strong>
      <span class="cheat-mini-desc"><?=e($sheet[2])?></span>
      <span class="cheat-mini-foot"><span>1 THEMENBLATT</span><strong>ÖFFNEN ↗</strong></span>
    </a>
    <?php endforeach; ?>
  </div>
  <div class="cheat-cta-row">
    <p>Jeder Spickzettel enthält Fachwissen, Rechenwege, typische Prüfungsfragen und Denkfallen.</p>
    <a class="cheat-all" href="cheat-sheet.html">ALLE SPICKZETTEL ↗</a>
  </div>
  </div><!-- /.cheat-stack-frame -->
  <div class="cheat-stack-runway" aria-hidden="true"></div>
</section>

<section class="unterricht-collection" aria-labelledby="unterricht-title">
  <details id="unterrichtsmaterial" class="unterricht-accordion"<?=(isset($_GET['material']) || $learnerRow !== null) ? ' open' : ''?>>
    <summary>
      <span class="unterricht-summary-copy">
        <span class="unterricht-kicker">EIGENER BEREICH · DEINE LERNUNTERLAGEN</span>
        <span class="unterricht-headline" id="unterricht-title">UNTERRICHTS<em>MATERIAL</em></span>
        <span class="unterricht-summary-desc">Unterrichtsmaterialien aufklappen und gezielt öffnen – ohne endlos zu scrollen.</span>
      </span>
      <span class="unterricht-count">10 <small>MATERIALIEN</small></span>
      <span class="unterricht-arrow" aria-hidden="true">⌄</span>
    </summary>
    <?php if (dtp_material_unlocked($learnerRow)): ?>
    <div class="unterricht-content">
      <div class="unterricht-grid">
        <a class="module-card unterricht-card" style="--mod:#79e2ce" href="unterricht/csharp-schleifen.php" aria-label="C# Schleifenlabor öffnen">
          <div class="module-art unterricht-art">
            <span class="unterricht-art-orbit" aria-hidden="true"></span>
            <span class="module-art-symbol" aria-hidden="true">i<span>++</span></span>
            <span class="unterricht-art-label">SCHLEIFENLABOR <b>09</b></span>
          </div>
          <div class="module-body">
            <span class="module-category">UNTERRICHTSMATERIAL · C#</span>
            <h2>Schleifenlabor</h2>
            <p>for, while, do … while und foreach Schritt für Schritt ausführen, Ausgaben vorhersagen und typische Fehler finden.</p>
            <div class="module-footer"><span>4 SCHLEIFEN · 8 ÜBUNGEN</span><b aria-hidden="true">↗</b></div>
          </div>
        </a>
        <a class="module-card unterricht-card" style="--mod:#eac16f" href="unterricht/datenbanken-cap-acid-base.php" aria-label="CAP-Theorem, ACID und BASE interaktiv lernen">
          <div class="module-art unterricht-art">
            <span class="unterricht-art-orbit" aria-hidden="true"></span>
            <span class="module-art-symbol" aria-hidden="true">C<span>//</span>A</span>
            <span class="unterricht-art-label">DATENBANK-LAB <b>06</b></span>
          </div>
          <div class="module-body">
            <span class="module-category">UNTERRICHTSMATERIAL · DATENBANKEN</span>
            <h2>CAP, ACID &amp; BASE.</h2>
            <p>Was passiert beim Serverausfall? Drei interaktive Labore zu Netzwerkpartitionen, Überweisungen und Replikation – mit Diagrammen und Prüfungsfragen.</p>
            <div class="module-footer"><span>3 LABORE · 8 FRAGEN</span><b aria-hidden="true">↗</b></div>
          </div>
        </a>
        <a class="module-card unterricht-card" style="--mod:#79d6bc" href="unterricht/er-modelle-interaktiv.php" aria-label="ER-Modelle interaktiv verstehen und üben">
          <div class="module-art unterricht-art">
            <span class="unterricht-art-orbit" aria-hidden="true"></span>
            <span class="module-art-symbol" aria-hidden="true">1<span>:</span>n</span>
            <span class="unterricht-art-label">ER-MODELLE <b>07</b></span>
          </div>
          <div class="module-body">
            <span class="module-category">UNTERRICHTSMATERIAL · DATENMODELLIERUNG</span>
            <h2>Beziehungen statt Bauchgefühl.</h2>
            <p>Entitytypen, Attribute, 1:1 / 1:n / m:n, Schlüssel und Zwischentabellen. Interaktives ER-Diagramm, Zuordnung und Praxisaufgaben.</p>
            <div class="module-footer"><span>5 ABSCHNITTE · 5 TESTFRAGEN</span><b aria-hidden="true">↗</b></div>
          </div>
        </a>
        <a class="module-card unterricht-card" style="--mod:#edbb70" href="unterricht/er-diagramme-bauen.php" aria-label="ER-Werkstatt V8 mit vier Aufgaben und freiem Zeichenblatt öffnen">
          <div class="module-art unterricht-art">
            <span class="unterricht-art-orbit" aria-hidden="true"></span>
            <span class="module-art-symbol" aria-hidden="true">ER<span>↔</span></span>
            <span class="unterricht-art-label">ZEICHENLABOR <b>08</b></span>
          </div>
          <div class="module-body">
            <span class="module-category">UNTERRICHTSMATERIAL · DATENMODELLIERUNG</span>
            <h2>Begriffe rein. Beziehungen klar.</h2>
            <p>ER-Werkstatt V8: Formen frei platzieren, direkt bearbeiten und verbinden. Bibliothek, Schule, Fitnessstudio und Autovermietung mit getrennten Zeichenflächen.</p>
            <div class="module-footer"><span>4 AUFGABEN · PNG / PDF / SVG</span><b aria-hidden="true">↗</b></div>
          </div>
        </a>
        <a class="module-card unterricht-card" style="--mod:#a9bd94" href="unterricht/it-vi-ek-wiederholung.php" aria-label="IT VI EK Wiederholung öffnen">
          <div class="module-art unterricht-art"><span class="unterricht-art-orbit" aria-hidden="true"></span><span class="module-art-symbol" aria-hidden="true">EK<span>//</span>VI</span><span class="unterricht-art-label">EK TRAINING <b>10</b></span></div>
          <div class="module-body"><span class="module-category">UNTERRICHTSMATERIAL · IT VI</span><h2>EK Wiederholung</h2><p>18 Lernkarten mit Musterlösungen, Supportpraxis und SLA-Rechnungen.</p><div class="module-footer"><span>18 AUFGABEN · SWIPE TRAINING</span><b aria-hidden="true">↗</b></div></div>
        </a>
        <a class="module-card unterricht-card" style="--mod:#7fdbdb" href="unterricht/it-vi-01.php" aria-label="IT VI.01 – IT-Support und ITSM Unterrichtsmaterial öffnen">
          <div class="module-art unterricht-art">
            <span class="unterricht-art-orbit" aria-hidden="true"></span>
            <span class="module-art-symbol" aria-hidden="true">IT<span>//</span>VI</span>
            <span class="unterricht-art-label">SERVICE DESK <b>01</b></span>
          </div>
          <div class="module-body">
            <span class="module-category">UNTERRICHTSMATERIAL · IT VI.01</span>
            <h2>Kein Ticket ohne Plan.</h2>
            <p>IT-Support, Tickets, Priorisierung, SLA und ITSM. Lernkapitel, Rechenwege, Fragen und Praxisfälle.</p>
            <div class="module-footer"><span>12 KAPITEL · 34 AUFGABEN</span><b aria-hidden="true">↗</b></div>
          </div>
        </a>
        <a class="module-card unterricht-card" style="--mod:#6de3ce" href="support-serviceanfragen.html" aria-label="IT VI Supportpraxis – Lernmaterial öffnen">
          <div class="module-art unterricht-art">
            <span class="unterricht-art-orbit" aria-hidden="true"></span>
            <span class="module-art-symbol" aria-hidden="true">S<span>//</span>D</span>
            <span class="unterricht-art-label">SUPPORT PRAXIS <b>02</b></span>
          </div>
          <div class="module-body">
            <span class="module-category">UNTERRICHTSMATERIAL · IT VI</span>
            <h2>Vom Ticket zum Durchblick.</h2>
            <p>Der komplette Supportfall: Annahme, SLA, Diagnose, Fernwartung, Dokumentation und Servicequalität. Erklärungen, realistische Praxisfälle und Musterantworten.</p>
            <div class="module-footer"><span>6 THEMEN · 24 WISSENSFRAGEN</span><b aria-hidden="true">↗</b></div>
          </div>
        </a>
        <a class="module-card unterricht-card" style="--mod:#e8b84a" href="unterricht/csharp-aufgaben.html" aria-label="C# Übungsaufgaben öffnen">
          <div class="module-art unterricht-art">
            <span class="unterricht-art-orbit" aria-hidden="true"></span>
            <span class="module-art-symbol" aria-hidden="true">C<span>#</span>01</span>
            <span class="unterricht-art-label">CODE PRAXIS <b>03</b></span>
          </div>
          <div class="module-body">
            <span class="module-category">UNTERRICHTSMATERIAL · C# GRUNDLAGEN</span>
            <h2>Castastrophe? Nicht mit dir.</h2>
            <p>Datentypen umwandeln, Benutzereingaben verarbeiten und Entscheidungen mit if/else treffen. Neun Übungen mit aufklappbaren Lösungen.</p>
            <div class="module-footer"><span>3 THEMEN · 9 AUFGABEN</span><b aria-hidden="true">↗</b></div>
          </div>
        </a>
        <a class="module-card unterricht-card" style="--mod:#70e5d4" href="unterricht/csharp-bedingungen-t05.html" aria-label="C# Bedingungen und Eingaben prüfen öffnen">
          <div class="module-art unterricht-art">
            <span class="unterricht-art-orbit" aria-hidden="true"></span>
            <span class="module-art-symbol" aria-hidden="true">IF<span>&amp;&amp;</span></span>
            <span class="unterricht-art-label">LOGIK LAB <b>04</b></span>
          </div>
          <div class="module-body">
            <span class="module-category">UNTERRICHTSMATERIAL · C# T05</span>
            <h2>Wenn, dann, sonst ... Chaos.</h2>
            <p>UND, ODER, NICHT, Bereichsprüfungen und TryParse. Mit interaktiven Laboren, Selbsttest, Codeaufgaben und speicherbarem Lernstand im Browser.</p>
            <div class="module-footer"><span>12 ABSCHNITTE · 26 TESTFRAGEN</span><b aria-hidden="true">↗</b></div>
          </div>
        </a>
        <a class="module-card unterricht-card" style="--mod:#7fdbdb" href="unterricht/itil-recht.php" aria-label="ITIL und IT-Recht Unterrichtsmaterial öffnen">
          <div class="module-art unterricht-art">
            <span class="unterricht-art-orbit" aria-hidden="true"></span>
            <span class="module-art-symbol" aria-hidden="true">IT<span>//</span>VI</span>
            <span class="unterricht-art-label">ITIL &amp; RECHT <b>05</b></span>
          </div>
          <div class="module-body">
            <span class="module-category">UNTERRICHTSMATERIAL · IT VI</span>
            <h2>ITIL &amp; IT-Recht.</h2>
            <p>ITIL, Verträge, Datenschutz und NIS-2. Mit einem durchgehenden Praxisfall, Arbeitsblättern und Wissenscheck.</p>
            <div class="module-footer"><span>18 KAPITEL · 20 WISSENSFRAGEN</span><b aria-hidden="true">↗</b></div>
          </div>
        </a>
      </div>
      <p class="unterricht-account-hint">Alle Lernkonto-Mitglieder können die Unterrichtsmaterialien ohne zusätzliche Freischaltung öffnen. Einige Übungen speichern Fortschritt im Konto, andere nur lokal im Browser. Die ER-Werkstatt enthält vier Aufgaben und frei bearbeitbare Diagramme.</p>
    </div>
    <?php else: ?>
      <div class="unterricht-content">
        <p class="unterricht-account-hint">Mit einem kostenlosen Lernkonto stehen dir alle Unterrichtsmaterialien direkt zur Verfügung – kein zusätzliches Passwort.</p><a class="secondary-action" href="konto.php?material=1">Mit Lernkonto anmelden →</a>
      </div>
    <?php endif; ?>
  </details>
</section>
              </div>
    </div>
  </section>
  <section class="method-section" id="konzept" aria-labelledby="method-title">
    <div class="section-shell"><div class="section-heading" data-reveal><div><span class="eyebrow"><?=e($c['method_eyebrow'])?></span><h2 id="method-title"><?=e($c['method_title'])?><?php if($c['method_title_highlight']!==''): ?> <span><?=e($c['method_title_highlight'])?></span><?php endif; ?></h2><?php if($c['method_intro']!==''): ?><p><?=dtp_inline($c['method_intro'])?></p><?php endif; ?></div></div>
      <div class="steps">
        <?php foreach([['01','◎',1],['02','⌘',2],['03','◷',3]] as [$no,$symbol,$n]): ?>
        <article class="step" data-reveal><span class="step-no"><?=$no?></span><div class="step-symbol"><?=$symbol?></div><h3><?=e($c['step'.$n.'_title'])?></h3><?php if($c['step'.$n.'_text']!==''): ?><p><?=dtp_inline($c['step'.$n.'_text'])?></p><?php endif; ?><?php if($c['step'.$n.'_key']!==''): ?><span class="step-key"><?=e($c['step'.$n.'_key'])?></span><?php endif; ?></article>
<?php endforeach; ?>
      </div>
      <div class="end-cap method-conclusion" data-reveal>
        <?php if($c['end_text']!==''): ?><p><?=dtp_inline($c['end_text'])?></p><?php endif; ?>
        <a class="primary-action" href="#lernmodule"><?=e($c['end_cta'])?> <span aria-hidden="true">↑</span></a>
      </div>
    </div>
  </section>
  <section class="dtp-disclaimer" id="hinweis" aria-labelledby="dtp-disclaimer-title">
    <div class="section-shell">
      <details class="disclaimer-shell">
        <summary><span><span class="disclaimer-label"><?=e($c['disclaimer_label'])?></span><strong id="dtp-disclaimer-title"><?=e($c['disclaimer_title'])?></strong></span><span class="disclaimer-toggle" aria-hidden="true">+</span></summary>
        <div class="disclaimer-body">
          <p><?=dtp_inline($c['disclaimer_p1'])?></p>
          <?php if($c['disclaimer_p2']!==''): ?><p><?=dtp_inline($c['disclaimer_p2'])?></p><?php endif; ?>
          <?php if($c['disclaimer_p3']!==''): ?><p><?=dtp_inline($c['disclaimer_p3'])?></p><?php endif; ?>
        </div>
      </details>
    </div>
  </section>
</main>
<footer class="dtp-footer"><div class="footer-inner"><?=dtp_footer_brand()?><div class="footer-links"><a href="../index.php">Zurück zu Gering Digital</a><a href="../impressum.php">Impressum</a><a href="../datenschutz.php">Datenschutz</a><a href="#hinweis">Wichtiger Hinweis</a></div><small>© 2026 Willi Gering</small></div></footer>

<?=dtp_feedback_dialog('startseite')?>
<!-- Lernansicht bleibt im selben Tab; der Radio-AudioContext bleibt auf der Startseite aktiv. -->
<section class="dtp-module-shell" data-module-shell hidden aria-label="Lernmodul">
  <header class="dtp-module-bar">
    <button type="button" class="dtp-module-back" data-module-back>← Zur Modulauswahl</button>
    <div class="dtp-module-player" role="group" aria-label="NERD FM – Musiksteuerung">
      <span class="dtp-module-track"><strong data-module-radio-title>NERD FM</strong><small data-module-radio-time>00:00 / --:--</small></span>
      <button type="button" data-module-radio-prev aria-label="Vorheriger Titel">⏮</button>
      <button type="button" data-module-radio-play aria-label="Musik abspielen">▶</button>
      <button type="button" data-module-radio-next aria-label="Nächster Titel">⏭</button>
      <input type="range" min="0" max="100" step="1" value="35" data-module-radio-volume aria-label="Musiklautstärke">
    </div>
  </header>
  <iframe class="dtp-module-frame" data-module-frame src="about:blank" title="Lernmodul"></iframe>
</section>
</body></html>
