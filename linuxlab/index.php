<?php
require_once __DIR__.'/../lib.php';
$download='https://github.com/willigering/LinuxLab/releases/latest/download/LinuxLab-Setup.exe';
$portable='https://github.com/willigering/LinuxLab/releases/latest/download/LinuxLab-Windows.zip';
$source='https://github.com/willigering/LinuxLab';
$year=(int)date('Y');
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>LinuxLab – Der interaktive Linux-Trainer | Gering Digital</title>
<meta name="description" content="LinuxLab ist der interaktive Linux-Trainer von Willi Gering, Gering Digital. Linux im simulierten Terminal lernen: 30 Lektionen, 240 Übungen, freie Aufgaben und Projekte. Version 1.0.1 für Windows.">
<link rel="stylesheet" href="../style.css?v=<?=filemtime(__DIR__.'/../style.css')?>">
<link rel="stylesheet" href="../assets/personal.css?v=<?=filemtime(__DIR__.'/../assets/personal.css')?>">
<link rel="stylesheet" href="../assets/home-v3.css?v=<?=filemtime(__DIR__.'/../assets/home-v3.css')?>">
<link rel="stylesheet" href="linuxlab.css?v=<?=filemtime(__DIR__.'/linuxlab.css')?>">
</head>
<body class="linuxlab-page">
<a class="skip-link" href="#inhalt">Zum Inhalt</a>
<div class="ambient ambient-1" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>

<main id="inhalt">
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-inner">
      <div class="hero-copy">
        <div class="kicker"><span class="lx-logo" aria-hidden="true"><span>LX</span></span> LINUXLAB // der interaktive Linux-Trainer</div>
        <h1 id="hero-title">Der interaktive <span>Linux-Trainer.</span></h1>
        <div class="hero-strip"><span>VERSION 1.0.1</span><i aria-hidden="true"></i><span>30 LEKTIONEN</span><i aria-hidden="true"></i><span>240 ÜBUNGEN</span><i aria-hidden="true"></i><span>BASH</span><i aria-hidden="true"></i><span>CHMOD</span><i aria-hidden="true"></i><span>CRON</span></div>
        <p class="hero-lead">Lerne Linux da, wo es passiert: im Terminal. LinuxLab bringt eine simulierte Bash mit Dateisystem, Benutzern, Rechten und Diensten mit. Nichts davon läuft auf deinem echten Rechner, du kannst also gefahrlos ausprobieren. LinuxLab lässt sich allein herunterladen, auch ohne die DEV Suite.</p>
        <div class="hero-actions">
          <a class="primary-action" href="<?=e($download)?>" id="download">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
          <a class="secondary-action" href="<?=e($source)?>" target="_blank" rel="noopener">Quellcode auf GitHub <span aria-hidden="true">↗</span></a>
        </div>
        <div class="hero-meta"><span><b>Version 1.0.1</b> · Lernpfad, Terminal und Projekte</span><span>Kostenlos · MIT-Lizenz</span><span>Windows, 64-Bit</span></div>
      </div>
      <div class="hero-visual">
        <a class="hero-art-wrap" href="../assets/linuxlab-kachel.webp" aria-label="LinuxLab-Grafik in voller Größe öffnen" aria-haspopup="dialog" aria-controls="lx-preview">
          <span class="lx-window-bar" aria-hidden="true"><span>LinuxLab</span><span>− &nbsp; □ &nbsp; ×</span></span>
          <img src="../assets/linuxlab-kachel.webp" width="1280" height="720" alt="LinuxLab – Produktgrafik mit LX-Logo, Terminal, Dateibaum und Bash-Skript">
        </a>
        <p class="hero-caption">Produktgrafik · Ansicht vergrößern</p>
      </div>
    </div>
  </section>

  <section class="lx-section" id="stand" aria-labelledby="stand-title">
    <div class="section-shell">
      <p class="lx-note" id="stand-title"><b>Version 1.0.1.</b> Sechs Stufen von den Grundlagen bis zu Netzwerk und Skripten: 30 Lektionen mit 240 Übungen und 120 Quizfragen, 41 freie Aufgaben, 6 Projekte und 86 Begriffe. Das Terminal ist eine Simulation im Programm. Es führt keine Befehle in Windows aus und verändert keine Dateien auf deinem Rechner. Der Prompt lautet neutral user@linuxlab.</p>
    </div>
  </section>

  <section class="lx-section" id="funktionen" aria-labelledby="features-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">WAS DRINSTECKT</span>
          <h2 id="features-title">Tippen, prüfen, verstehen</h2>
          <p>Jede Übung nennt nur das Ziel. Den Befehl findest du selbst, die Prüfung schaut auf das Ergebnis.</p>
        </div>
        <span class="section-count">6 Punkte</span>
      </div>
      <div class="steps">
        <article class="step"><span class="step-no">01</span><h3>Simulierte Bash</h3><p>Ein eigenes Linux-Dateisystem mit /home/user, /etc und /var/log. Pipes, Umleitungen, Wildcards, Verlauf und Tab-Vervollständigung. Mit nano und crontab -e bearbeitest du Dateien direkt im Terminal.</p></article>
        <article class="step"><span class="step-no">02</span><h3>Lernpfad</h3><p>30 Lektionen in sechs Stufen: Grundlagen, Dateien, Text und Suchen, Rechte und Benutzer, System sowie Netzwerk und Skripte. Jede Lektion hat Theorie, 8 Übungen und ein Quiz.</p></article>
        <article class="step"><span class="step-no">03</span><h3>Ergebnis zählt</h3><p>Die Prüfung spielt deine Eingaben auf einem frischen System nach und vergleicht Ausgabe und Zustand. So zählen auch andere richtige Wege, zum Beispiel chmod 640 oder chmod u=rw,g=r,o=.</p></article>
        <article class="step"><span class="step-no">04</span><h3>Rechte und Benutzer</h3><p>ls -l lesen, chmod, chown, Gruppen, sudo und Sonderrechte. Rechte zeigt der Dateibaum neben dem Terminal als Tabelle.</p></article>
        <article class="step"><span class="step-no">05</span><h3>Freie Aufgaben und Projekte</h3><p>41 freie Aufgaben nach Schwierigkeit und 6 Projekte wie „Webserver einrichten“, „Logauswertung“ oder „Backup-Automatik“ mit Skript und cron.</p></article>
        <article class="step"><span class="step-no">06</span><h3>Hilfe und Updates</h3><p>Tipps, Begriffe, Code-Notizen und auf Wunsch die KI-Hilfe. LinuxLab fragt beim Start bei GitHub nach Updates. Der Installer startet erst nach Bestätigung und nur, wenn die SHA-256-Prüfsumme stimmt. Dein Lernstand bleibt unter %AppData%\LinuxLab.</p></article>
      </div>
    </div>
  </section>

  <section class="lx-section" id="ansichten" aria-labelledby="shots-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">ANSICHTEN</span>
          <h2 id="shots-title">So sieht Version 1.0.1 aus</h2>
          <p>Aufnahmen des Programmfensters, keine Montage.</p>
        </div>
      </div>
      <div class="lx-shots">
        <figure>
          <img src="../assets/linuxlab-uebung.webp" width="1600" height="960" alt="LinuxLab-Übung: Aufgabe, simuliertes Terminal und Dateibaum mit Rechtetabelle" loading="lazy">
          <figcaption>Übung mit Terminal und Dateibaum</figcaption>
        </figure>
        <figure>
          <img src="../assets/linuxlab-lernpfad.webp" width="1600" height="960" alt="LinuxLab-Lernpfad mit sechs Stufen und dreißig Lektionen" loading="lazy">
          <figcaption>Lernpfad</figcaption>
        </figure>
      </div>
    </div>
  </section>

  <section class="lx-section lx-facts" id="installation" aria-labelledby="install-title">
    <div class="section-shell lx-facts-grid">
      <div>
        <span class="eyebrow">INSTALLATION</span>
        <h2 id="install-title">Installieren oder entpacken</h2>
        <ul>
          <li>Windows, 64-Bit</li>
          <li>Keine weitere Laufzeit nötig</li>
          <li>Download: Installer ca. 54&nbsp;MB, portable ZIP ca. 55&nbsp;MB</li>
          <li>Auch ohne die DEV Suite nutzbar. Die Suite kann dieselbe veröffentlichte Version installieren.</li>
        </ul>
        <p>Der Installer <strong>LinuxLab-Setup.exe</strong> braucht keine Administratorrechte. Er legt eine Verknüpfung im Startmenü an.</p>
        <p>Wer kein Installationsprogramm möchte, lädt die portable ZIP-Version, entpackt sie vollständig und startet <strong>LinuxLab.exe</strong>.</p>
        <p>Die Deinstallation löscht Lernstand, Notizen und Projekte unter %AppData%\LinuxLab nicht.</p>
        <div class="hero-actions lx-install-actions">
          <a class="primary-action" href="<?=e($download)?>">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <div>
        <span class="eyebrow">HINWEIS</span>
        <h2>SmartScreen</h2>
        <p>LinuxLab ist derzeit nicht digital signiert. Windows kann deshalb beim ersten Start SmartScreen anzeigen. Das ist bei neuen, unsignierten Programmen normal.</p>
        <p>Wenn SmartScreen warnt, prüfe bitte zuerst die Downloadquelle und die unten veröffentlichte SHA-256-Prüfsumme. Sicherheitswarnungen sollten nicht ungeprüft umgangen werden.</p>
        <p>Befehle wie rm -rf oder sudo wirken nur in der Simulation.</p>
      </div>
    </div>
  </section>

  <section class="lx-section" id="pruefsummen" aria-labelledby="sum-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">PRÜFSUMMEN</span>
          <h2 id="sum-title">SHA-256 zur Kontrolle</h2>
        </div>
      </div>
      <p class="lx-sum-intro">Die folgenden Prüfsummen gelten für Version 1.0.1. Bei späteren Updates ändern sie sich. Unter Windows berechnest du sie in der PowerShell mit <code>Get-FileHash Dateiname</code>.</p>
      <div class="lx-sum-grid">
        <article class="lx-sum-card">
          <h3>LinuxLab-Setup.exe</h3>
          <p class="lx-sum-meta">Installer · Version 1.0.1 · ca. 54&nbsp;MB</p>
          <p class="lx-hash"><span>SHA-256 für Version 1.0.1</span> <code>3b45225c4b3e5e0a750e78cc2ca93e0cee525c9d2b09e248c295b68755b15bd9</code></p>
        </article>
        <article class="lx-sum-card">
          <h3>LinuxLab-Windows.zip</h3>
          <p class="lx-sum-meta">Portable Version · Version 1.0.1 · ca. 55&nbsp;MB</p>
          <p class="lx-hash"><span>SHA-256 für Version 1.0.1</span> <code>3f38dcbe785a4104cff4f100a7cea55bd1c88a7b9d52fe9e1165e4f999edb27c</code></p>
        </article>
      </div>
    </div>
  </section>

  <section class="lx-section lx-credit" aria-label="Lizenz und Urheber">
    <div class="section-shell">
      <p class="lx-sum-intro">LinuxLab steht unter der <strong>MIT-Lizenz</strong>. © <?=$year?> Willi Gering, Gering Digital. Die Lizenzen der mitgelieferten Komponenten liegen dem Download bei. Linux ist eine eingetragene Marke von Linus Torvalds; LinuxLab ist ein unabhängiges Lernprogramm. Datenschutz bei Feedback, KI-Hilfe und Update-Prüfung: <a href="../datenschutz.php#linuxlab">Datenschutzhinweise zu LinuxLab</a>.</p>
    </div>
  </section>

  <section class="lx-back-section" aria-label="Zurück zur Projektübersicht">
    <div class="section-shell lx-back-wrap">
      <a class="lx-back-button" href="../#apps">← Zurück</a>
    </div>
  </section>
</main>

<dialog class="lx-preview" id="lx-preview" aria-labelledby="lx-preview-title">
  <div class="lx-preview-header"><span id="lx-preview-title">LinuxLab · Produktgrafik</span><button type="button" class="lx-preview-close" aria-label="Vorschau schließen" autofocus>×</button></div>
  <img src="../assets/linuxlab-kachel.webp" width="1280" height="720" alt="LinuxLab – Produktgrafik mit LX-Logo, Terminal, Dateibaum und Bash-Skript">
</dialog>
<footer>
  <div class="wrap footer">
    <a class="brand" href="../">
      <picture><source media="(max-width:800px)" type="image/webp" srcset="../assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="../assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture>
      <span><strong>GERING <em>DIGITAL</em></strong><small>Eigene Ideen. Echte Probleme. Digitale Lösungen.</small></span>
    </a>
    <div><a href="../impressum.php">Impressum</a> · <a href="../datenschutz.php#linuxlab">Datenschutz</a></div>
    <small>© <?=$year?> Willi Gering, Gering Digital</small>
  </div>
</footer>
<script src="preview.js?v=<?=filemtime(__DIR__.'/preview.js')?>" defer></script>
</body>
</html>
