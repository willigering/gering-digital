<?php
require_once __DIR__.'/../lib.php';
$download='https://github.com/willigering/JSLab/releases/latest/download/JSLab-Setup.exe';
$portable='https://github.com/willigering/JSLab/releases/latest/download/JSLab-Windows.zip';
$source='https://github.com/willigering/JSLab';
$year=(int)date('Y');
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>JSLab – Der interaktive JavaScript-Trainer | Gering Digital</title>
<meta name="description" content="JSLab ist der interaktive JavaScript-Trainer von Willi Gering, Gering Digital. JavaScript lernen von null an, mit mitgeliefertem Node.js, Autovervollständigung und KI-Hilfe für Windows. Version 0.1.0: kompletter Kurs mit 27 Lektionen, 216 Übungen und 75 freien Aufgaben.">
<link rel="stylesheet" href="../style.css?v=<?=filemtime(__DIR__.'/../style.css')?>">
<link rel="stylesheet" href="../assets/personal.css?v=<?=filemtime(__DIR__.'/../assets/personal.css')?>">
<link rel="stylesheet" href="../assets/home-v3.css?v=<?=filemtime(__DIR__.'/../assets/home-v3.css')?>">
<link rel="stylesheet" href="jslab.css?v=<?=filemtime(__DIR__.'/jslab.css')?>">
<link rel="icon" type="image/png" sizes="64x64" href="/assets/project-icons/jslab.png">
</head>
<body class="jslab-page">
<a class="skip-link" href="#inhalt">Zum Inhalt</a>
<div class="ambient ambient-1" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>
<canvas class="jslab-matrix jl-page-matrix" width="1440" height="900" aria-hidden="true"></canvas>

<main id="inhalt">
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-inner">
      <div class="hero-copy">
        <div class="kicker"><span class="jl-logo" aria-hidden="true"><span>JS</span></span> JSLAB // der interaktive JavaScript-Trainer</div>
        <h1 id="hero-title">Der interaktive <span>JavaScript-Trainer.</span></h1>
        <div class="hero-strip"><span>VERSION 0.1.0</span><i aria-hidden="true"></i><span>27 LEKTIONEN</span><i aria-hidden="true"></i><span>216 ÜBUNGEN</span><i aria-hidden="true"></i><span>NODE.JS DABEI</span></div>
        <p class="hero-lead">Lerne JavaScript von null an. Aufgaben, Theorie und ein eingebauter Editor laufen direkt im Programm – mit mitgeliefertem Node.js, Autovervollständigung und KI-Hilfe. Du musst nichts installieren, außer JSLab selbst.</p>
        <div class="hero-actions">
          <a class="primary-action" href="<?=e($download)?>" id="download">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
          <a class="secondary-action" href="<?=e($source)?>" target="_blank" rel="noopener">Quellcode auf GitHub <span aria-hidden="true">↗</span></a>
        </div>
        <div class="hero-meta"><span><b>Version 0.1.0</b> · kompletter Kurs</span><span>Kostenlos · MIT-Lizenz</span><span>Windows, 64-Bit</span></div>
      </div>
      <div class="hero-visual">
        <a class="hero-art-wrap" href="../assets/jslab-screenshot.webp" aria-label="JSLab-Vorschau in voller Größe öffnen" aria-haspopup="dialog" aria-controls="jl-preview">
          <span class="jl-window-bar" aria-hidden="true"><span>JSLab</span><span>− &nbsp; □ &nbsp; ×</span></span>
          <img src="../assets/jslab-screenshot.webp" width="1400" height="762" alt="Darstellung der JSLab-Oberfläche: Lernpfad JavaScript, Theorie und Code-Editor">
        </a>
        <p class="hero-caption">Vorschau der Oberfläche · Ansicht vergrößern</p>
      </div>
    </div>
  </section>

  <section class="jl-section" id="stand" aria-labelledby="stand-title">
    <div class="section-shell">
      <p class="jl-note" id="stand-title"><b>Version 0.1.0.</b> JSLab bringt den kompletten Kurs: 27 Lektionen in 5 Stufen, 216 Übungen, 81 Quizfragen, 72 Begriffe und 75 freie Aufgaben in drei Schwierigkeitsgraden. Rückmeldungen sind willkommen – in der App über den Knopf „Feedback“.</p>
    </div>
  </section>

  <section class="jl-section" id="funktionen" aria-labelledby="features-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">WAS DRINSTECKT</span>
          <h2 id="features-title">Lernen, üben, ausführen</h2>
          <p>Alles, was du zum Einstieg in JavaScript brauchst.</p>
        </div>
        <span class="section-count">6 Punkte</span>
      </div>
      <div class="steps">
        <article class="step"><span class="step-no">01</span><h3>Kompletter Kurs</h3><p>27 Lektionen in 5 Stufen – von den Grundlagen über Schleifen, Daten und Funktionen bis zu Klassen und eigenen Projekten. Jede Lektion hat Theorie, ein Quiz und 8 Übungen mit direkter Rückmeldung. Dazu kommen 75 freie Aufgaben.</p></article>
        <article class="step"><span class="step-no">02</span><h3>Node.js ist dabei</h3><p>JSLab bringt Node.js 24.18.0 mit. Du musst Node.js nicht selbst installieren, und dein Code läuft in einem eigenen Prozess.</p></article>
        <article class="step"><span class="step-no">03</span><h3>Autovervollständigung</h3><p>Vorschläge über TypeScript 5.9.3, inklusive deiner eigenen Namen. Mit Tab übernimmst du sie. Kürzel wie <code>cl</code>, <code>for</code>, <code>if</code> oder <code>fun</code> werden mit Tab Tab zu Codeausschnitten.</p></article>
        <article class="step"><span class="step-no">04</span><h3>Eingaben und Fehlermeldungen</h3><p><code>input()</code> funktioniert direkt in der Konsole. Fehlermeldungen werden auf Deutsch aufbereitet und zeigen die Zeile, in der es hakt.</p></article>
        <article class="step"><span class="step-no">05</span><h3>KI-Hilfe</h3><p>Wenn du nicht weiterkommst, gibt die KI erst Hinweise und auf Wunsch die Lösung. Dafür werden Aufgabe, Code und Ausgabe übertragen – nur, wenn du die KI-Hilfe ausdrücklich benutzt.</p></article>
        <article class="step"><span class="step-no">06</span><h3>Lernstand und Updates</h3><p>Dein Lernstand liegt lokal, den Speicherort kannst du selbst wählen. JSLab kann auf Wunsch bei GitHub nach neuen Versionen suchen.</p></article>
      </div>
    </div>
  </section>

  <section class="jl-section jl-facts" id="installation" aria-labelledby="install-title">
    <div class="section-shell jl-facts-grid">
      <div>
        <span class="eyebrow">INSTALLATION</span>
        <h2 id="install-title">Installieren oder entpacken</h2>
        <ul>
          <li>Windows, 64-Bit</li>
          <li>Keine weiteren Programme nötig – Node.js ist enthalten.</li>
          <li>Download: Installer ca. 88&nbsp;MB, portable ZIP ca. 103&nbsp;MB.</li>
        </ul>
        <p>Der Installer <strong>JSLab-Setup.exe</strong> braucht keine Administratorrechte. Er legt Verknüpfungen im Startmenü und auf dem Desktop an.</p>
        <p>Wer kein Installationsprogramm möchte, lädt die portable ZIP-Version, entpackt sie <strong>vollständig</strong> (inklusive Ordner <strong>node</strong>) und startet <strong>JSLab.exe</strong>.</p>
        <div class="hero-actions jl-install-actions">
          <a class="primary-action" href="<?=e($download)?>">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <div>
        <span class="eyebrow">HINWEIS</span>
        <h2>SmartScreen</h2>
        <p>JSLab ist derzeit nicht digital signiert. Windows kann deshalb beim ersten Start SmartScreen anzeigen. Das ist bei neuen, unsignierten Programmen normal.</p>
        <p>Wenn SmartScreen warnt, prüfe bitte zuerst die Downloadquelle und die veröffentlichte SHA-256-Prüfsumme. Sicherheitswarnungen sollten nicht ungeprüft umgangen werden.</p>
        <p>Dein JavaScript-Code läuft mit deinen Benutzerrechten und nicht in einer abgeschotteten Umgebung. Führe deshalb nur Code aus, dem du vertraust.</p>
      </div>
    </div>
  </section>

  <section class="jl-section" id="pruefsummen" aria-labelledby="sum-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">PRÜFSUMMEN</span>
          <h2 id="sum-title">SHA-256 zur Kontrolle</h2>
        </div>
      </div>
      <p class="jl-sum-intro">Die folgenden Prüfsummen gelten für Version 0.1.0. Bei späteren Updates ändern sie sich. Unter Windows berechnest du sie in der PowerShell mit <code>Get-FileHash Dateiname</code>.</p>
      <div class="jl-sum-grid">
        <article class="jl-sum-card">
          <h3>JSLab-Setup.exe</h3>
          <p class="jl-sum-meta">Installer · Version 0.1.0 · ca. 88&nbsp;MB</p>
          <p class="jl-hash"><span>SHA-256 für Version 0.1.0</span> <code>17b8d1e532e25723c6c4192e2f2942921366feb00c9837eb0482cf63e4719073</code></p>
        </article>
        <article class="jl-sum-card">
          <h3>JSLab-Windows.zip</h3>
          <p class="jl-sum-meta">Portable Version · Version 0.1.0 · ca. 103&nbsp;MB</p>
          <p class="jl-hash"><span>SHA-256 für Version 0.1.0</span> <code>fbe687ee86af5dbac1c13c955181b78a6fc483303e0cc622e421d2760de177d9</code></p>
        </article>
      </div>
    </div>
  </section>

  <section class="jl-section jl-credit" aria-label="Lizenz und Urheber">
    <div class="section-shell">
      <p class="jl-sum-intro">JSLab steht unter der <strong>MIT-Lizenz</strong>. © <?=$year?> Willi Gering, Gering Digital. Die Lizenzen der mitgelieferten Komponenten (Node.js, TypeScript, AvalonEdit, JetBrains Mono, .NET) liegen dem Download bei. Datenschutz bei Feedback, KI-Hilfe und Update-Prüfung: <a href="../datenschutz.php#jslab">Datenschutzhinweise zu JSLab</a>.</p>
    </div>
  </section>

  <section class="jl-back-section" aria-label="Zurück zur Projektübersicht">
    <div class="section-shell jl-back-wrap">
      <a class="jl-back-button" href="../#apps">← Zurück</a>
    </div>
  </section>
</main>

<dialog class="jl-preview" id="jl-preview" aria-labelledby="jl-preview-title">
  <div class="jl-preview-header"><span id="jl-preview-title">JSLab · Vorschau</span><button type="button" class="jl-preview-close" aria-label="Vorschau schließen" autofocus>×</button></div>
  <img src="../assets/jslab-screenshot.webp" width="1400" height="762" alt="Darstellung der JSLab-Oberfläche: Lernpfad JavaScript, Theorie und Code-Editor">
</dialog>
<footer>
  <div class="wrap footer">
    <a class="brand" href="../">
      <picture><source media="(max-width:800px)" type="image/webp" srcset="../assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="../assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture>
      <span><strong>GERING <em>DIGITAL</em></strong><small>Eigene Ideen. Echte Probleme. Digitale Lösungen.</small></span>
    </a>
    <div><a href="../impressum.php">Impressum</a> · <a href="../datenschutz.php#jslab">Datenschutz</a></div>
    <small>© <?=$year?> Willi Gering, Gering Digital</small>
  </div>
</footer>
<script src="../assets/jslab-matrix.js?v=<?=filemtime(__DIR__.'/../assets/jslab-matrix.js')?>" defer></script>
<script src="preview.js?v=<?=filemtime(__DIR__.'/preview.js')?>" defer></script>
</body>
</html>
