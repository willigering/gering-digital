<?php
require_once __DIR__.'/../lib.php';
$version='2.0.0';
$portableHash='af53ad450e1a859e60a3f71a9d82ca0696e3a2db10d9e0cb1eb630f0b189dfc0';
$smallHash='ca8b136bf8a52e246d22f07ca0bf64885faacc343d46314a92636360c5d99f3b';
$vt='https://www.virustotal.com/gui/file/';
$source='https://github.com/willigering/DeskRecall';
$releases=$source.'/releases/latest';
$release=$source.'/releases/download/v'.$version.'/';
$portable=$release.'DeskControl-'.$version.'-portable-win-x64.zip';
$small=$release.'DeskControl-'.$version.'-win-x64.zip';
$runtime='https://dotnet.microsoft.com/download/dotnet/10.0';
$notices=$source.'/blob/main/THIRD-PARTY-NOTICES.md';
$license=$source.'/blob/main/LICENSE';
$icon='../assets/uploads/desk-control.png';
$art='../assets/desk-control-preview.webp';
$year=(int)date('Y');
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Desk Control – Virtuelle Desktops für Windows 11 | Gering Digital</title>
<meta name="description" content="Desk Control verwaltet virtuelle Desktops unter Windows 11. Speichere Desktop-Zuordnungen als Profil und verteile offene Fenster mit einem Klick.">
<link rel="canonical" href="https://geringdigital.de/deskcontrol/">
<link rel="stylesheet" href="../style.css?v=<?=filemtime(__DIR__.'/../style.css')?>">
<link rel="stylesheet" href="../assets/personal.css?v=<?=filemtime(__DIR__.'/../assets/personal.css')?>">
<link rel="stylesheet" href="../assets/home-v3.css?v=<?=filemtime(__DIR__.'/../assets/home-v3.css')?>">
<link rel="stylesheet" href="../sharplab/sharplab.css?v=<?=filemtime(__DIR__.'/../sharplab/sharplab.css')?>">
<link rel="stylesheet" href="deskcontrol.css?v=<?=filemtime(__DIR__.'/deskcontrol.css')?>">
<link rel="icon" type="image/png" href="<?=e($icon)?>">
</head>
<body class="sharplab-page deskcontrol-page">
<a class="skip-link" href="#inhalt">Zum Inhalt</a>
<div class="ambient ambient-1" aria-hidden="true"></div><div class="grain" aria-hidden="true"></div>
<main id="inhalt">
<section class="hero" aria-labelledby="hero-title">
  <div class="hero-inner">
    <div class="hero-copy">
      <div class="kicker">WINDOWS 11 · DESKTOP-MANAGER</div>
      <h1 id="hero-title">Desk <span>Control</span></h1>
      <p class="hero-lead">Verwalte deine virtuellen Desktops aus einem Widget. Speichere die Zuordnung deiner Fenster als Profil und verteile offene Fenster mit einem Klick.</p>
      <div class="hero-actions">
        <a class="primary-action" href="<?=e($portable)?>" id="download">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
        <a class="portable-action" href="<?=e($small)?>">Kleine Version (ZIP) <span aria-hidden="true">↓</span></a>
        <a class="secondary-action" href="<?=e($source)?>" target="_blank" rel="noopener">Quellcode auf GitHub <span aria-hidden="true">↗</span></a>
      </div>
      <div class="hero-meta"><span>Windows 11 x64</span><span>Kostenlos</span><span>Version <?=e($version)?></span><span>Keine Installation</span></div>
    </div>
    <div class="hero-visual">
      <a class="hero-art-wrap" href="<?=e($art)?>" aria-label="Desk-Control-Logo vergrößern" aria-haspopup="dialog" aria-controls="sl-preview">
        <img src="<?=e($art)?>" width="1280" height="720" alt="Drei diagonal verschränkte Silberrahmen auf Anthrazit">
      </a>
    </div>
  </div>
</section>
<section class="sl-section" id="funktionen" aria-labelledby="features-title">
  <div class="section-shell">
    <div class="section-heading"><div><h2 id="features-title">Virtuelle Desktops verwalten</h2></div></div>
    <div class="steps">
      <article class="step"><h3>Fenster verteilen</h3><p>Öffne deine Programme wie gewohnt. Wähle ein Profil und klicke auf „Fenster verteilen“, um die offenen Fenster ihren Desktops zuzuordnen.</p></article>
      <article class="step"><h3>Profile speichern</h3><p>Speichere eine Anordnung für Arbeit, Gaming oder Kreatives. Wechsle zwischen Profilen und behalte bestehende DeskRecall-Profile beim Update.</p></article>
      <article class="step"><h3>Neue Fenster zuordnen</h3><p>Wenn Desk Control läuft, kann es selbst geöffnete Fenster kurz nach dem Öffnen anhand ihres Profils oder einer Programmregel verschieben.</p></article>
      <article class="step"><h3>Desktops im Widget</h3><p>Lege Desktops an, benenne sie um und wechsle zwischen ihnen. Einzelne Fenster kannst du direkt auf einen anderen Desktop ziehen.</p></article>
    </div>
  </div>
</section>
<section class="sl-section sl-facts" id="installation" aria-labelledby="install-title">
  <div class="section-shell sl-facts-grid">
    <div>
      <span class="eyebrow">INSTALLATION</span><h2 id="install-title">Systemanforderungen</h2>
      <ul><li>Windows 11 (x64) für den vollständigen Funktionsumfang.</li><li>Portable Version: Laufzeit bereits enthalten, keine Installation notwendig.</li><li>Kleine Version: .NET 10 Desktop Runtime x64 erforderlich.</li></ul>
      <a class="sl-runtime-action" href="<?=e($runtime)?>" target="_blank" rel="noopener">.NET 10 Desktop Runtime bei Microsoft laden ↗</a>
      <p>ZIP entpacken und <strong>DeskRecall.exe</strong> öffnen. Desk Control wird manuell gestartet und verschiebt Fenster bereits laufender Programme.</p>
      <p>Du hast DeskRecall schon installiert? Öffne in der App <strong>Einstellungen → Allgemein → Jetzt suchen</strong>. Die Aktualisierung übernimmt deine Profile.</p>
      <div class="hero-actions sl-install-actions"><a class="primary-action" href="<?=e($portable)?>">Portable Version (ZIP) ↓</a><a class="portable-action" href="<?=e($small)?>">Kleine Version (ZIP) ↓</a><a class="secondary-action" href="<?=e($releases)?>">Aktuellste GitHub-Version ↗</a></div>
    </div>
    <div>
      <span class="eyebrow">HINWEISE</span><h2>Datenschutz &amp; SmartScreen</h2>
      <p>Desk Control speichert Profile und den Sicherungsverlauf lokal. Die optionale Update-Prüfung bei GitHub überträgt die IP-Adresse und kann abgeschaltet werden. <a href="../datenschutz.php#deskrecall">Datenschutzerklärung</a>.</p>
      <p>Die EXE ist derzeit nicht digital signiert. Windows kann beim ersten Start SmartScreen anzeigen. Prüfe Downloadquelle und Prüfsumme; Sicherheitswarnungen nicht ungeprüft umgehen.</p>
      <p>Kostenlos und ohne Gewähr. Die Haftung ist auf Vorsatz und grobe Fahrlässigkeit beschränkt. <a href="<?=e($license)?>">Lizenz</a> · <a href="<?=e($notices)?>">Drittanbieter-Hinweise (MIT)</a>. Windows ist eine Marke der Microsoft Corporation.</p>
    </div>
  </div>
</section>
<section class="sl-section" id="scan" aria-labelledby="scan-title">
  <div class="section-shell">
    <div class="section-heading"><div><h2 id="scan-title">Prüfsummen und VirusTotal</h2></div></div>
    <p class="sl-scan-intro">Die SHA-256-Werte stammen aus den GitHub-Release-Metadaten für Version <?=e($version)?>. Die Links führen zur jeweiligen Dateihash-Abfrage bei VirusTotal. Die Prüfsummendateien gehören zu den unten verlinkten ZIP-Paketen.</p>
    <div class="sl-scan-grid">
      <article class="sl-scan-card"><h3>DeskControl-<?=e($version)?>-portable-win-x64.zip</h3><p class="sl-scan-meta">Portable Version</p><p><a href="<?=e($vt.$portableHash)?>" target="_blank" rel="noopener">Bei VirusTotal prüfen ↗</a> · <a href="<?=e($portable.'.sha256')?>">Prüfsummendatei ↓</a></p><p class="sl-hash"><span>SHA-256 für Version <?=e($version)?></span><code><?=e($portableHash)?></code></p></article>
      <article class="sl-scan-card"><h3>DeskControl-<?=e($version)?>-win-x64.zip</h3><p class="sl-scan-meta">Kleine Version</p><p><a href="<?=e($vt.$smallHash)?>" target="_blank" rel="noopener">Bei VirusTotal prüfen ↗</a> · <a href="<?=e($small.'.sha256')?>">Prüfsummendatei ↓</a></p><p class="sl-hash"><span>SHA-256 für Version <?=e($version)?></span><code><?=e($smallHash)?></code></p></article>
    </div>
  </div>
</section>
<section class="sl-back-section" aria-label="Zurück zur Projektübersicht"><div class="section-shell sl-back-wrap"><a class="sl-back-button" href="../#apps">← Zurück</a></div></section>
</main>
<dialog class="sl-preview dr-preview" id="sl-preview" aria-labelledby="sl-preview-title">
  <div class="sl-preview-header"><span id="sl-preview-title">Desk Control · Logo</span><button type="button" class="sl-preview-close" aria-label="Vorschau schließen" autofocus>×</button></div>
  <img src="<?=e($art)?>" width="1280" height="720" alt="Drei diagonal verschränkte Silberrahmen auf Anthrazit">
</dialog>
<footer><div class="wrap footer"><a class="brand" href="../"><picture><source media="(max-width:800px)" type="image/webp" srcset="../assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="../assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture><span><strong>GERING <em>DIGITAL</em></strong><small>Eigene Ideen. Echte Probleme. Digitale Lösungen.</small></span></a><div><a href="../impressum.php">Impressum</a> · <a href="../datenschutz.php#deskrecall">Datenschutz</a></div><small>© <?=$year?> Gering Digital</small></div></footer>
<script src="../sharplab/preview.js?v=<?=filemtime(__DIR__.'/../sharplab/preview.js')?>" defer></script>
</body>
</html>
