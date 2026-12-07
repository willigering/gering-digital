<?php
require_once __DIR__.'/../lib.php';
$download='https://github.com/willigering/PythonLab/releases/latest/download/PythonLab-Setup.exe';
$portable='https://github.com/willigering/PythonLab/releases/latest/download/PythonLab-Windows.zip';
$source='https://github.com/willigering/PythonLab';
$year=(int)date('Y');
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>PythonLab – Der interaktive Python-Trainer | Gering Digital</title>
<meta name="description" content="PythonLab ist der interaktive Python-Trainer von Willi Gering, Gering Digital. Python lernen von null an, mit mitgeliefertem Python, Autovervollständigung und KI-Hilfe für Windows. Version 0.3.0: kompletter Kurs mit 28 Lektionen, 224 Übungen und 75 freien Aufgaben.">
<link rel="stylesheet" href="../style.css?v=<?=filemtime(__DIR__.'/../style.css')?>">
<link rel="stylesheet" href="../assets/personal.css?v=<?=filemtime(__DIR__.'/../assets/personal.css')?>">
<link rel="stylesheet" href="../assets/home-v3.css?v=<?=filemtime(__DIR__.'/../assets/home-v3.css')?>">
<link rel="stylesheet" href="pythonlab.css?v=<?=filemtime(__DIR__.'/pythonlab.css')?>">
<link rel="icon" type="image/png" sizes="64x64" href="/assets/project-icons/pythonlab.png">
</head>
<body class="pythonlab-page">
<a class="skip-link" href="#inhalt">Zum Inhalt</a>
<div class="ambient ambient-1" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>
<canvas class="pythonlab-matrix pl-page-matrix" width="1440" height="900" aria-hidden="true"></canvas>

<main id="inhalt">
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-inner">
      <div class="hero-copy">
        <div class="kicker"><span class="pl-logo" aria-hidden="true"><span>PY</span></span> PYTHONLAB // der interaktive Python-Trainer</div>
        <h1 id="hero-title">Der interaktive <span>Python-Trainer.</span></h1>
        <div class="hero-strip"><span>VERSION 0.3.0</span><i aria-hidden="true"></i><span>28 LEKTIONEN</span><i aria-hidden="true"></i><span>224 ÜBUNGEN</span><i aria-hidden="true"></i><span>PYTHON DABEI</span></div>
        <p class="hero-lead">Lerne Python von null an. Aufgaben, Theorie und ein eingebauter Editor laufen direkt im Programm – mit mitgeliefertem Python, Autovervollständigung und KI-Hilfe. Du musst nichts installieren, außer PythonLab selbst.</p>
        <div class="hero-actions">
          <a class="primary-action" href="<?=e($download)?>" id="download">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
          <a class="secondary-action" href="<?=e($source)?>" target="_blank" rel="noopener">Quellcode auf GitHub <span aria-hidden="true">↗</span></a>
        </div>
        <div class="hero-meta"><span><b>Version 0.3.0</b> · kompletter Kurs</span><span>Kostenlos · MIT-Lizenz</span><span>Windows, 64-Bit</span></div>
      </div>
      <div class="hero-visual">
        <a class="hero-art-wrap" href="../assets/pythonlab-screenshot.webp" aria-label="PythonLab-Vorschau in voller Größe öffnen" aria-haspopup="dialog" aria-controls="pl-preview">
          <span class="pl-window-bar" aria-hidden="true"><span>PythonLab</span><span>− &nbsp; □ &nbsp; ×</span></span>
          <img src="../assets/pythonlab-screenshot.webp" width="1600" height="900" alt="Darstellung der PythonLab-Oberfläche: Lernpfad, Aufgabentext und Code-Editor mit Autovervollständigung und Ausgabe">
        </a>
        <p class="hero-caption">Vorschau-Darstellung der Oberfläche · Ansicht vergrößern</p>
      </div>
    </div>
  </section>

  <section class="pl-section" id="stand" aria-labelledby="stand-title">
    <div class="section-shell">
      <p class="pl-note" id="stand-title"><b>Version 0.3.0.</b> PythonLab bringt den kompletten Kurs: 28 Lektionen in 5 Stufen, 224 Übungen, 84 Quizfragen, 77 Begriffe und 75 freie Aufgaben in drei Schwierigkeitsgraden. Rückmeldungen sind willkommen – in der App über den Knopf „Feedback“.</p>
    </div>
  </section>

  <section class="pl-section" id="funktionen" aria-labelledby="features-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">WAS DRINSTECKT</span>
          <h2 id="features-title">Lernen, üben, ausführen</h2>
          <p>Alles, was du zum Einstieg in Python brauchst.</p>
        </div>
        <span class="section-count">6 Punkte</span>
      </div>
      <div class="steps">
        <article class="step"><span class="step-no">01</span><h3>Kompletter Kurs</h3><p>28 Lektionen in 5 Stufen – von den Grundlagen über Schleifen, Daten und Funktionen bis zu Klassen und eigenen Projekten. Jede Lektion hat Theorie, ein Quiz und 8 Übungen mit direkter Rückmeldung. Dazu kommen 75 freie Aufgaben.</p></article>
        <article class="step"><span class="step-no">02</span><h3>Python ist dabei</h3><p>PythonLab bringt Python 3.13 mit. Du musst Python nicht selbst installieren, und dein Code läuft in einem eigenen Prozess.</p></article>
        <article class="step"><span class="step-no">03</span><h3>Autovervollständigung</h3><p>Vorschläge von Jedi, inklusive deiner eigenen Variablen. Mit Tab übernimmst du sie, Kürzel wie <code>pr</code>, <code>for</code> oder <code>def</code> werden mit Tab Tab zu Codeausschnitten.</p></article>
        <article class="step"><span class="step-no">04</span><h3>Eingaben und Fehlermeldungen</h3><p><code>input()</code> funktioniert direkt in der Konsole. Fehlermeldungen werden auf Deutsch aufbereitet und zeigen die Zeile, in der es hakt.</p></article>
        <article class="step"><span class="step-no">05</span><h3>KI-Hilfe</h3><p>Wenn du nicht weiterkommst, gibt die KI erst Hinweise und auf Wunsch die Lösung. Dafür werden Aufgabe, Code und Ausgabe übertragen – nur, wenn du die KI-Hilfe ausdrücklich benutzt.</p></article>
        <article class="step"><span class="step-no">06</span><h3>Lernstand und Updates</h3><p>Dein Lernstand liegt lokal, den Speicherort kannst du selbst wählen. PythonLab kann auf Wunsch bei GitHub nach neuen Versionen suchen.</p></article>
      </div>
    </div>
  </section>

  <section class="pl-section pl-facts" id="installation" aria-labelledby="install-title">
    <div class="section-shell pl-facts-grid">
      <div>
        <span class="eyebrow">INSTALLATION</span>
        <h2 id="install-title">Installieren oder entpacken</h2>
        <ul>
          <li>Windows, 64-Bit</li>
          <li>Keine weiteren Programme nötig – Python ist enthalten.</li>
          <li>Download: Installer ca. 91&nbsp;MB, portable ZIP ca. 102&nbsp;MB.</li>
        </ul>
        <p>Der Installer <strong>PythonLab-Setup.exe</strong> braucht keine Administratorrechte. Er legt Verknüpfungen im Startmenü und auf dem Desktop an.</p>
        <p>Wer kein Installationsprogramm möchte, lädt die portable ZIP-Version, entpackt sie <strong>vollständig</strong> (inklusive Ordner <strong>python</strong>) und startet <strong>PythonLab.exe</strong>.</p>
        <div class="hero-actions pl-install-actions">
          <a class="primary-action" href="<?=e($download)?>">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <div>
        <span class="eyebrow">HINWEIS</span>
        <h2>SmartScreen</h2>
        <p>PythonLab ist derzeit nicht digital signiert. Windows kann deshalb beim ersten Start SmartScreen anzeigen. Das ist bei neuen, unsignierten Programmen normal.</p>
        <p>Wenn SmartScreen warnt, prüfe bitte zuerst die Downloadquelle und die unten veröffentlichte SHA-256-Prüfsumme. Sicherheitswarnungen sollten nicht ungeprüft umgangen werden.</p>
        <p>Dein Python-Code läuft mit deinen Benutzerrechten und nicht in einer abgeschotteten Umgebung. Führe deshalb nur Code aus, dem du vertraust.</p>
      </div>
    </div>
  </section>

  <section class="pl-section" id="pruefsummen" aria-labelledby="sum-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">PRÜFSUMMEN</span>
          <h2 id="sum-title">SHA-256 zur Kontrolle</h2>
        </div>
      </div>
      <p class="pl-sum-intro">Die folgenden Prüfsummen gelten für Version 0.3.0. Bei späteren Updates ändern sie sich. Unter Windows berechnest du sie in der PowerShell mit <code>Get-FileHash Dateiname</code>.</p>
      <div class="pl-sum-grid">
        <article class="pl-sum-card">
          <h3>PythonLab-Setup.exe</h3>
          <p class="pl-sum-meta">Installer · Version 0.3.0 · ca. 91&nbsp;MB</p>
          <p class="pl-hash"><span>SHA-256 für Version 0.3.0</span> <code>f08af8be58ec76a17392cfca340fcb00158046b84b51ec8e836e3c74092634dc</code></p>
        </article>
        <article class="pl-sum-card">
          <h3>PythonLab-Windows.zip</h3>
          <p class="pl-sum-meta">Portable Version · Version 0.3.0 · ca. 102&nbsp;MB</p>
          <p class="pl-hash"><span>SHA-256 für Version 0.3.0</span> <code>6038072a7ea5c4745169f539b6a20825b3a6374f1a946b5b1c06be2fa5f095ec</code></p>
        </article>
      </div>
    </div>
  </section>

  <section class="pl-section pl-credit" aria-label="Lizenz und Urheber">
    <div class="section-shell">
      <p class="pl-sum-intro">PythonLab steht unter der <strong>MIT-Lizenz</strong>. © <?=$year?> Willi Gering, Gering Digital. Die Lizenzen der mitgelieferten Komponenten (Python, Jedi, parso, AvalonEdit, JetBrains Mono, .NET) liegen dem Download bei. Datenschutz bei Feedback, KI-Hilfe und Update-Prüfung: <a href="../datenschutz.php#pythonlab">Datenschutzhinweise zu PythonLab</a>.</p>
    </div>
  </section>

  <section class="pl-back-section" aria-label="Zurück zur Projektübersicht">
    <div class="section-shell pl-back-wrap">
      <a class="pl-back-button" href="../#apps">← Zurück</a>
    </div>
  </section>
</main>

<dialog class="pl-preview" id="pl-preview" aria-labelledby="pl-preview-title">
  <div class="pl-preview-header"><span id="pl-preview-title">PythonLab · Vorschau-Darstellung</span><button type="button" class="pl-preview-close" aria-label="Vorschau schließen" autofocus>×</button></div>
  <img src="../assets/pythonlab-screenshot.webp" width="1600" height="900" alt="Darstellung der PythonLab-Oberfläche: Lernpfad, Aufgabentext und Code-Editor mit Autovervollständigung und Ausgabe">
</dialog>
<footer>
  <div class="wrap footer">
    <a class="brand" href="../">
      <picture><source media="(max-width:800px)" type="image/webp" srcset="../assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="../assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture>
      <span><strong>GERING <em>DIGITAL</em></strong><small>Eigene Ideen. Echte Probleme. Digitale Lösungen.</small></span>
    </a>
    <div><a href="../impressum.php">Impressum</a> · <a href="../datenschutz.php#pythonlab">Datenschutz</a></div>
    <small>© <?=$year?> Willi Gering, Gering Digital</small>
  </div>
</footer>
<script src="../assets/pythonlab-matrix.js?v=<?=filemtime(__DIR__.'/../assets/pythonlab-matrix.js')?>" defer></script>
<script src="preview.js?v=<?=filemtime(__DIR__.'/preview.js')?>" defer></script>
</body>
</html>
