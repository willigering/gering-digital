<?php
require_once __DIR__.'/../lib.php';
$download='https://github.com/willigering/LabSuite/releases/latest/download/LabSuite-Setup.exe';
$portable='https://github.com/willigering/LabSuite/releases/latest/download/LabSuite-Windows.zip';
$source='https://github.com/willigering/LabSuite';
$year=(int)date('Y');
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lab Suite – Die Zentrale für die IT-Lernprogramme | Gering Digital</title>
<meta name="description" content="Die Gering Digital Lab Suite installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab und SQLLab. Version 0.1.0 für Windows, ohne Anmeldung.">
<link rel="stylesheet" href="../style.css?v=<?=filemtime(__DIR__.'/../style.css')?>">
<link rel="stylesheet" href="../assets/personal.css?v=<?=filemtime(__DIR__.'/../assets/personal.css')?>">
<link rel="stylesheet" href="../assets/home-v3.css?v=<?=filemtime(__DIR__.'/../assets/home-v3.css')?>">
<link rel="stylesheet" href="labsuite.css?v=<?=filemtime(__DIR__.'/labsuite.css')?>">
<link rel="icon" type="image/png" sizes="64x64" href="/assets/project-icons/labsuite.png">
</head>
<body class="labsuite-page">
<a class="skip-link" href="#inhalt">Zum Inhalt</a>
<div class="ls-grid" aria-hidden="true"></div>
<div class="ls-glow" aria-hidden="true"></div>

<main id="inhalt">
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-inner">
      <div class="hero-copy">
        <div class="kicker"><img class="ls-logo" src="../assets/gering-digital-logo-icon.png" width="78" height="60" alt=""> LAB SUITE // die Zentrale für die IT-Lernprogramme</div>
        <h1 id="hero-title">Gering Digital <span>Lab Suite.</span></h1>
        <div class="hero-strip"><span>VERSION 0.1.0</span><i aria-hidden="true"></i><span>JSLAB</span><i aria-hidden="true"></i><span>PYTHONLAB</span><i aria-hidden="true"></i><span>C#LAB</span><i aria-hidden="true"></i><span>SQLLAB</span></div>
        <p class="hero-lead">Eine Übersicht für die Lernprogramme. Die Suite zeigt, was installiert ist, lädt neue Versionen von GitHub und öffnet das passende Lab. Eine Anmeldung gibt es nicht.</p>
        <div class="hero-actions">
          <a class="primary-action" href="<?=e($download)?>" id="download">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
          <a class="secondary-action" href="<?=e($source)?>" target="_blank" rel="noopener">Quellcode auf GitHub <span aria-hidden="true">↗</span></a>
        </div>
        <div class="hero-meta"><span><b>Version 0.1.0</b></span><span>Kostenlos · MIT-Lizenz</span><span>Windows, 64-Bit</span></div>
      </div>
      <div class="hero-visual">
        <a class="hero-art-wrap" href="../assets/labsuite-screenshot.webp" aria-label="Lab-Suite-Vorschau in voller Größe öffnen" aria-haspopup="dialog" aria-controls="ls-preview">
          <span class="ls-window-bar" aria-hidden="true"><span>Gering Digital Lab Suite</span><span>− &nbsp; □ &nbsp; ×</span></span>
          <img src="../assets/labsuite-screenshot.webp" width="1502" height="994" alt="Die Lab Suite mit den Karten von JSLab, PythonLab, C#Lab und SQLLab">
        </a>
        <p class="hero-caption">Vorschau der Oberfläche · Ansicht vergrößern</p>
      </div>
    </div>
  </section>

  <section class="ls-section" id="funktionen" aria-labelledby="features-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">WAS DRINSTECKT</span>
          <h2 id="features-title">Ein Ort für die Labs</h2>
          <p>Die Suite startet die Programme. Den Kurs machst du im jeweiligen Lab.</p>
        </div>
        <span class="section-count">4 Punkte</span>
      </div>
      <div class="steps">
        <article class="step"><span class="step-no">01</span><h3>Vier Labs</h3><p>JSLab, PythonLab, C#Lab und SQLLab stehen in einer Übersicht. C#Lab ist das veröffentlichte SharpLab und erscheint nur einmal. Weitere Lernmodule lassen sich später ergänzen.</p></article>
        <article class="step"><span class="step-no">02</span><h3>Installieren und öffnen</h3><p>Jede Karte zeigt die installierte und die verfügbare Version. Je nach Stand gibt es Installieren, Öffnen oder Aktualisieren, plus den Installationsordner und die Deinstallation.</p></article>
        <article class="step"><span class="step-no">03</span><h3>Lernstand bleibt</h3><p>Updates ersetzen nur das Programm. Lernstände, Projekte, Notizen und Einstellungen der Labs bleiben auf dem Rechner. Die Suite löscht diese Ordner nicht.</p></article>
        <article class="step"><span class="step-no">04</span><h3>Ohne Anmeldung</h3><p>Die Update-Prüfung fragt bei GitHub nach der neuesten Version. Es wird kein Konto angelegt und kein Lerninhalt hochgeladen. SQLLab lässt sich erst installieren, wenn dafür ein Release vorliegt.</p></article>
      </div>
    </div>
  </section>

  <section class="ls-section ls-facts" id="installation" aria-labelledby="install-title">
    <div class="section-shell ls-facts-grid">
      <div>
        <span class="eyebrow">INSTALLATION</span>
        <h2 id="install-title">Installieren oder entpacken</h2>
        <ul>
          <li>Windows, 64-Bit</li>
          <li>Keine weiteren Laufzeitumgebungen nötig.</li>
          <li>Download: Installer ca. 54,6&nbsp;MB, portable ZIP ca. 55,4&nbsp;MB.</li>
        </ul>
        <p>Der Installer <strong>LabSuite-Setup.exe</strong> braucht keine Administratorrechte. Er legt die Suite unter deinem Benutzerkonto ab und erstellt Verknüpfungen im Startmenü und auf dem Desktop.</p>
        <p>Wer kein Installationsprogramm möchte, lädt die portable ZIP-Version, entpackt sie und startet <strong>LabSuite.exe</strong>.</p>
        <div class="hero-actions ls-install-actions">
          <a class="primary-action" href="<?=e($download)?>">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <div>
        <span class="eyebrow">HINWEIS</span>
        <h2>SmartScreen</h2>
        <p>Die Lab Suite ist derzeit nicht digital signiert. Windows kann deshalb beim ersten Start SmartScreen anzeigen. Das ist bei neuen, unsignierten Programmen normal.</p>
        <p>Wenn SmartScreen warnt, prüfe bitte zuerst die Downloadquelle und die veröffentlichte SHA-256-Prüfsumme. Sicherheitswarnungen sollten nicht ungeprüft umgangen werden.</p>
        <p>Die Labs selbst lädst du aus der Suite oder von ihren eigenen Seiten. Die Prüfsumme prüft die Suite vor dem Start des Installers.</p>
      </div>
    </div>
  </section>

  <section class="ls-section" id="pruefsummen" aria-labelledby="sum-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">PRÜFSUMMEN</span>
          <h2 id="sum-title">SHA-256 zur Kontrolle</h2>
        </div>
      </div>
      <p class="ls-sum-intro">Die folgenden Prüfsummen gelten für Version 0.1.0. Bei späteren Updates ändern sie sich. Unter Windows berechnest du sie in der PowerShell mit <code>Get-FileHash Dateiname</code>.</p>
      <div class="ls-sum-grid">
        <article class="ls-sum-card">
          <h3>LabSuite-Setup.exe</h3>
          <p class="ls-sum-meta">Installer · Version 0.1.0 · 54,6&nbsp;MB</p>
          <p class="ls-hash"><span>SHA-256 für Version 0.1.0</span> <code>e1fd4792dc06dc9f696135d6bdfad1dd7737f466c1f54f2f811513ba16ca7d38</code></p>
        </article>
        <article class="ls-sum-card">
          <h3>LabSuite-Windows.zip</h3>
          <p class="ls-sum-meta">Portable Version · Version 0.1.0 · 55,4&nbsp;MB</p>
          <p class="ls-hash"><span>SHA-256 für Version 0.1.0</span> <code>54eac629a5dd6f404b955a126110ac0aed63b0c6974897f9b9b2e0f68fe1e050</code></p>
        </article>
      </div>
    </div>
  </section>

  <section class="ls-section ls-credit" aria-label="Lizenz und Urheber">
    <div class="section-shell">
      <p class="ls-sum-intro">Die Lab Suite steht unter der <strong>MIT-Lizenz</strong>. © <?=$year?> Willi Gering, Gering Digital. Datenschutz zur Update-Prüfung: <a href="../datenschutz.php#labsuite">Datenschutzhinweise zur Lab Suite</a>.</p>
    </div>
  </section>

  <section class="ls-back-section" aria-label="Zurück zur Projektübersicht">
    <div class="section-shell ls-back-wrap">
      <a class="ls-back-button" href="../#apps">← Zurück</a>
    </div>
  </section>
</main>

<dialog class="ls-preview" id="ls-preview" aria-labelledby="ls-preview-title">
  <div class="ls-preview-header"><span id="ls-preview-title">Lab Suite · Vorschau</span><button type="button" class="ls-preview-close" aria-label="Vorschau schließen" autofocus>×</button></div>
  <img src="../assets/labsuite-screenshot.webp" width="1502" height="994" alt="Die Lab Suite mit den Karten von JSLab, PythonLab, C#Lab und SQLLab">
</dialog>
<footer>
  <div class="wrap footer">
    <a class="brand" href="../">
      <picture><source media="(max-width:800px)" type="image/webp" srcset="../assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="../assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture>
      <span><strong>GERING <em>DIGITAL</em></strong><small>Eigene Ideen. Echte Probleme. Digitale Lösungen.</small></span>
    </a>
    <div><a href="../impressum.php">Impressum</a> · <a href="../datenschutz.php#labsuite">Datenschutz</a></div>
    <small>© <?=$year?> Willi Gering, Gering Digital</small>
  </div>
</footer>
<script src="preview.js?v=<?=filemtime(__DIR__.'/preview.js')?>" defer></script>
</body>
</html>
