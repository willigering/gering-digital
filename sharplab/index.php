<?php
require_once __DIR__.'/../lib.php';
$download='https://github.com/willigering/SharpLab/releases/latest/download/SharpLab-Setup.exe';
$portable='https://github.com/willigering/SharpLab/releases/latest/download/SharpLab-Windows.zip';
$source='https://github.com/willigering/SharpLab';
$runtime='https://dotnet.microsoft.com/download/dotnet/10.0';
$year=(int)date('Y');
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>C#Lab – Der interaktive C#-Trainer | Gering Digital</title>
<meta name="description" content="C#Lab ist der interaktive C#-Trainer von Willi Gering, Gering Digital. Von den Basics bis zum Profi: 28 Lektionen, 224 Übungen, Quiz und eingebauter Compiler für Windows.">
<link rel="stylesheet" href="../style.css?v=<?=filemtime(__DIR__.'/../style.css')?>">
<link rel="stylesheet" href="../assets/personal.css?v=<?=filemtime(__DIR__.'/../assets/personal.css')?>">
<link rel="stylesheet" href="../assets/home-v3.css?v=<?=filemtime(__DIR__.'/../assets/home-v3.css')?>">
<link rel="stylesheet" href="sharplab.css?v=<?=filemtime(__DIR__.'/sharplab.css')?>">
<link rel="icon" type="image/png" sizes="64x64" href="/assets/project-icons/sharplab.png">
</head>
<body class="sharplab-page">
<a class="skip-link" href="#inhalt">Zum Inhalt</a>
<div class="ambient ambient-1" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>
<canvas class="sharplab-matrix sl-page-matrix" width="1440" height="900" aria-hidden="true"></canvas>

<main id="inhalt">
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-inner">
      <div class="hero-copy">
        <div class="kicker"><span class="live-dot" aria-hidden="true"></span> C#LAB // der interaktive C#-Trainer</div>
        <h1 id="hero-title">Der interaktive <span>C#-Trainer.</span></h1>
        <div class="hero-strip"><span>28 LEKTIONEN</span><i aria-hidden="true"></i><span>224 ÜBUNGEN</span><i aria-hidden="true"></i><span>QUIZ</span><i aria-hidden="true"></i><span>COMPILER</span></div>
        <p class="hero-lead">Lerne C# von null an – von den Basics bis zum Profi. Aufgaben, Quiz und ein eingebauter Compiler laufen direkt im Programm, mit Autovervollständigung wie in Visual Studio. Dein Lernstand bleibt erhalten, auch auf mehreren Rechnern.</p>
        <div class="hero-actions">
          <a class="primary-action" href="<?=e($download)?>" id="download">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
          <a class="secondary-action" href="<?=e($source)?>" target="_blank" rel="noopener">Quellcode auf GitHub <span aria-hidden="true">↗</span></a>
        </div>
        <div class="hero-meta"><span><b>28</b> Lektionen</span><span>Kostenlos unter MIT</span><span>Windows 10/11</span></div>
      </div>
      <div class="hero-visual">
        <a class="hero-art-wrap" href="../assets/sharplab-screenshot.webp" aria-label="C#Lab-Vorschau in voller Größe öffnen" aria-haspopup="dialog" aria-controls="sl-preview">
          <span class="sl-window-bar" aria-hidden="true"><span>C#Lab</span><span>− &nbsp; □ &nbsp; ×</span></span>
          <img src="../assets/sharplab-screenshot.webp" width="1600" height="900" alt="C#Lab im Überblick: Lernpfad, Lektionstext und Code-Editor mit Ausgabe">
        </a>
        <p class="hero-caption">Ansicht vergrößern</p>
      </div>
    </div>
  </section>

  <section class="sl-section" id="funktionen" aria-labelledby="features-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">WAS DRINSTECKT</span>
          <h2 id="features-title">Lernen, üben, ausführen</h2>
          <p>Alles, was du zum Einstieg in C# brauchst.</p>
        </div>
        <span class="section-count">6 Punkte</span>
      </div>
      <div class="steps">
        <article class="step"><span class="step-no">01</span><h3>Von null an</h3><p>28 Lektionen führen dich Schritt für Schritt von den Grundlagen bis zu anspruchsvolleren Themen.</p></article>
        <article class="step"><span class="step-no">02</span><h3>224 Übungen und Quiz</h3><p>Jede Lektion hat Aufgaben und Fragen. Du siehst sofort, ob deine Lösung stimmt.</p></article>
        <article class="step"><span class="step-no">03</span><h3>Eingebauter Compiler</h3><p>Dein Code wird mit Roslyn übersetzt, dem Compiler, den auch Visual Studio nutzt – direkt in C#Lab.</p></article>
        <article class="step"><span class="step-no">04</span><h3>Autovervollständigung</h3><p>Vorschläge wie in Visual Studio, inklusive deiner eigenen Variablen und bekannter Kürzel wie <code>cw</code>.</p></article>
        <article class="step"><span class="step-no">05</span><h3>Lernstand überall</h3><p>Den Speicherort kannst du selbst wählen, zum Beispiel einen OneDrive-Ordner, und so auf mehreren Rechnern weitermachen.</p></article>
        <article class="step"><span class="step-no">06</span><h3>Auto-Update</h3><p>C#Lab prüft auf Wunsch bei GitHub nach neuen Versionen und hilft beim Aktualisieren.</p></article>
      </div>
    </div>
  </section>

  <section class="sl-section sl-facts" id="installation" aria-labelledby="install-title">
    <div class="section-shell sl-facts-grid">
      <div>
        <span class="eyebrow">INSTALLATION</span>
        <h2 id="install-title">Systemanforderungen</h2>
        <ul>
          <li>Windows 10 oder Windows 11</li>
          <li>Keine zusätzliche Laufzeit. .NET ist im Installer und in der ZIP enthalten.</li>
        </ul>
        <a class="sl-runtime-action" href="<?=e($runtime)?>" target="_blank" rel="noopener">.NET 10, nur zum Selberbauen aus dem Quellcode <span aria-hidden="true">↗</span></a>
        <p>Der Installer <strong>SharpLab-Setup.exe</strong> braucht keine Administratorrechte. Er legt Verknüpfungen im Startmenü und auf dem Desktop an, und C#Lab kann sich danach per Auto-Update selbst aktualisieren.</p>
        <p>Wer kein Installationsprogramm möchte, lädt die portable ZIP-Version, entpackt sie und startet <strong>SharpLab.exe</strong>.</p>
        <div class="hero-actions sl-install-actions">
          <a class="primary-action" href="<?=e($download)?>">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <div>
        <span class="eyebrow">HINWEIS</span>
        <h2>SmartScreen</h2>
        <p>C#Lab ist derzeit nicht digital signiert. Windows kann deshalb beim ersten Start SmartScreen anzeigen. Das ist normal.</p>
        <p>Wenn SmartScreen warnt, prüfe bitte zuerst die Downloadquelle und die veröffentlichte SHA-256-Prüfsumme. Sicherheitswarnungen sollten nicht ungeprüft umgangen werden.</p>
      </div>
    </div>
  </section>

  <section class="sl-section" id="scan" aria-labelledby="scan-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">PRÜFSUMME UND SCAN</span>
          <h2 id="scan-title">Virenscan-Nachweis</h2>
        </div>
      </div>
      <p class="sl-scan-intro">Die Prüfsummen gelten für Version 1.0.28 (Installer ca. 72&nbsp;MB, portable ZIP ca. 72,5&nbsp;MB). Die Virenscan-Berichte vom 20.11.2026 gelten für Version 1.0.5 (Installer damals ca. 7,8&nbsp;MB) und nicht für die aktuellen Dateien.</p>
      <div class="sl-scan-grid">
        <article class="sl-scan-card">
          <h3>SharpLab-Setup.exe</h3>
          <p class="sl-scan-meta">Version 1.0.28 · ca. 72&nbsp;MB</p>
          <p>Virenscan von Version 1.0.5 (VirusTotal, 20.11.2026): 69 von 70 Scannern ohne Befund – 1 Heuristik-Meldung (Fehlalarm bei neuen, unsignierten Programmen). <a href="https://www.virustotal.com/gui/file/15b3cf6764902aa141cf30825403c1025faa9afc3e842cc5510e842701d15f1e" target="_blank" rel="noopener">Bericht zu Version 1.0.5 ↗</a></p>
          <p class="sl-hash"><span>SHA-256 für Version 1.0.28</span> <code>ecf392fa8a709c90bdc1bb0a90f17c15033a9298b7db2d91c92fba6be64cf7ca</code></p>
        </article>
        <article class="sl-scan-card">
          <h3>SharpLab-Windows.zip</h3>
          <p class="sl-scan-meta">Portable Version · Version 1.0.28 · ca. 72,5&nbsp;MB</p>
          <p>Virenscan von Version 1.0.5 (VirusTotal, 20.11.2026): Kein Befund. <a href="https://www.virustotal.com/gui/file/152839c07bcb6413712435d7e258ca4db22f9c7916dcc177ac16bb959a61b28f" target="_blank" rel="noopener">Bericht zu Version 1.0.5 ↗</a></p>
          <p class="sl-hash"><span>SHA-256 für Version 1.0.28</span> <code>b3b40ad5f4db3aad0cf904711cd22dfbf446a885e751d8d18e9aee59bf5136c1</code></p>
        </article>
      </div>
    </div>
  </section>

  <section class="sl-back-section" aria-label="Zurück zur Projektübersicht">
    <div class="section-shell sl-back-wrap">
      <a class="sl-back-button" href="../#apps">← Zurück</a>
    </div>
  </section>
</main>

<dialog class="sl-preview" id="sl-preview" aria-labelledby="sl-preview-title">
  <div class="sl-preview-header"><span id="sl-preview-title">C#Lab · App-Vorschau</span><button type="button" class="sl-preview-close" aria-label="Vorschau schließen" autofocus>×</button></div>
  <img src="../assets/sharplab-screenshot.webp" width="1600" height="900" alt="C#Lab im Überblick: Lernpfad, Lektionstext und Code-Editor mit Ausgabe">
</dialog>
<footer>
  <div class="wrap footer">
    <a class="brand" href="../">
      <picture><source media="(max-width:800px)" type="image/webp" srcset="../assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="../assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture>
      <span><strong>GERING <em>DIGITAL</em></strong><small>Eigene Ideen. Echte Probleme. Digitale Lösungen.</small></span>
    </a>
    <div><a href="../impressum.php">Impressum</a> · <a href="../datenschutz.php#sharplab">Datenschutz</a></div>
    <small>© <?=$year?> Willi Gering, Gering Digital</small>
  </div>
</footer>
<script src="../assets/sharplab-matrix.js?v=<?=filemtime(__DIR__.'/../assets/sharplab-matrix.js')?>" defer></script>
<script src="preview.js?v=<?=filemtime(__DIR__.'/preview.js')?>" defer></script>
</body>
</html>
