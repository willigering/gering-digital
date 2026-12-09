<?php
require_once __DIR__.'/../lib.php';
$download='https://github.com/willigering/SQLLab/releases/latest/download/SQLLab-Setup.exe';
$portable='https://github.com/willigering/SQLLab/releases/latest/download/SQLLab-Windows.zip';
$source='https://github.com/willigering/SQLLab';
$year=(int)date('Y');
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SQLLab – Der interaktive SQL-Trainer | Gering Digital</title>
<meta name="description" content="SQLLab ist der interaktive SQL-Trainer von Willi Gering, Gering Digital. SQL lernen mit Kurs, Werkstatt und Prüfungssimulation für Windows. 33 Lektionen, 264 Übungen und eine eigene Übungsdatenbank.">
<link rel="stylesheet" href="../style.css?v=<?=filemtime(__DIR__.'/../style.css')?>">
<link rel="stylesheet" href="../assets/personal.css?v=<?=filemtime(__DIR__.'/../assets/personal.css')?>">
<link rel="stylesheet" href="../assets/home-v3.css?v=<?=filemtime(__DIR__.'/../assets/home-v3.css')?>">
<link rel="stylesheet" href="sqllab.css?v=<?=filemtime(__DIR__.'/sqllab.css')?>">
</head>
<body class="sqllab-page">
<a class="skip-link" href="#inhalt">Zum Inhalt</a>
<div class="ambient ambient-1" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>

<main id="inhalt">
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-inner">
      <div class="hero-copy">
        <div class="kicker"><span class="sl-logo" aria-hidden="true"><span>SQL</span></span> SQLLAB // der interaktive SQL-Trainer</div>
        <h1 id="hero-title">Der interaktive <span>SQL-Trainer.</span></h1>
        <div class="hero-strip"><span>AKTUELLER RELEASE</span><i aria-hidden="true"></i><span>33 LEKTIONEN</span><i aria-hidden="true"></i><span>264 ÜBUNGEN</span><i aria-hidden="true"></i><span>SQLITE DABEI</span></div>
        <p class="hero-lead">Lerne SQL direkt an einer Datenbank. Kurs, Übungen und eine Werkstatt laufen im Programm. SQLite ist enthalten. SQLLab lässt sich allein herunterladen, auch ohne die DEV Suite.</p>
        <div class="hero-actions">
          <a class="primary-action" href="<?=e($download)?>" id="download">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
          <a class="secondary-action" href="<?=e($source)?>" target="_blank" rel="noopener">Quellcode auf GitHub <span aria-hidden="true">↗</span></a>
        </div>
        <div class="hero-meta"><span><b>Aktuelle Version</b> · Kurs und Werkstatt</span><span>Kostenlos · MIT-Lizenz</span><span>Windows, 64-Bit</span></div>
      </div>
      <div class="hero-visual">
        <a class="hero-art-wrap" href="../assets/sqllab-kachel.webp?v=20261206-code" aria-label="SQLLab-Vorschau in voller Größe öffnen" aria-haspopup="dialog" aria-controls="sl-preview">
          <span class="sl-window-bar" aria-hidden="true"><span>SQLLab</span><span>− &nbsp; □ &nbsp; ×</span></span>
          <img src="../assets/sqllab-kachel.webp?v=20261206-code" width="1280" height="720" alt="SQLLab – drei schräge Fenster mit SQL-Beispielen, Logo links und Konsole darunter">
        </a>
        <p class="hero-caption">Titelbild der Anwendung · Ansicht vergrößern</p>
      </div>
    </div>
  </section>

  <section class="sl-section" id="stand" aria-labelledby="stand-title">
    <div class="section-shell">
      <p class="sl-note" id="stand-title"><b>Aktueller Lernumfang:</b> 33 Lektionen in 6 Stufen, 264 Übungen, 122 Quizfragen, 70 Begriffe und 75 freie Aufgaben mit Übungsdatenbanken zu IT-Tickets, Netzwerkgeräten, Klinik (frei erfundene Personen), Personal und Warenlager. Stufe 6 ist Fachinformatik. Die Prüfungssimulation verwendet IHK-Notenschlüssel, ist aber keine offizielle IHK-Prüfung und ändert den Lernstand nicht.</p>
    </div>
  </section>

  <section class="sl-section" id="funktionen" aria-labelledby="features-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">WAS DRINSTECKT</span>
          <h2 id="features-title">Abfragen, üben, prüfen</h2>
          <p>Vom ersten SELECT bis zu Normalformen, Sichten und Transaktionen.</p>
        </div>
        <span class="section-count">6 Punkte</span>
      </div>
      <div class="steps">
        <article class="step"><span class="step-no">01</span><h3>Kurs in sechs Stufen</h3><p>33 Lektionen mit Theorie, Quiz und Übungen. Jede Aufgabe hat mindestens zwei erfolgreiche Datenlagen. Stufe 6 behandelt Entitäten, Schlüssel, Integrität, ER- und Relationenmodell, Normalformen, ACID, Sichten, Indizes und Dialekte.</p></article>
        <article class="step"><span class="step-no">02</span><h3>SQLite ist dabei</h3><p>Übungen und die Spielwiese starten auf einer frischen Beispieldatenbank. Es ist keine eigene Datenbankinstallation nötig. F5 führt die Abfrage aus.</p></article>
        <article class="step"><span class="step-no">03</span><h3>Werkstatt</h3><p>Die Werkstatt ist ein eigener Modus mit eigener Datei, mehreren Reitern, Tabellenentwurf, ER-Diagramm, CSV-Import, Export und Transaktionen. Projekte bleiben Skripte gegen eine frische Beispieldatenbank.</p></article>
        <article class="step"><span class="step-no">04</span><h3>Prüfungssimulation</h3><p>Eine Übungssimulation mit IHK-Notenschlüsseln. Sie ist keine offizielle Prüfung. Musterlösung und KI-Hilfe bleiben währenddessen aus, und das Ergebnis zählt nicht zum Lernstand.</p></article>
        <article class="step"><span class="step-no">05</span><h3>KI-Hilfe in Stufen</h3><p>Auf Wunsch gibt es fünf Hinweisstufen. Übertragen werden Aufgabe, dein SQL, die erwartete und die tatsächliche Ausgabe. Der Inhalt der Datenbank wird nicht mitgesendet.</p></article>
        <article class="step"><span class="step-no">06</span><h3>Lernstand und Updates</h3><p>Lernstand, Werkstatt und Einstellungen bleiben lokal. Gespeicherte Stände aus Version 0.1.0 bleiben lesbar. SQLLab kann bei GitHub nach einer neuen Version suchen.</p></article>
      </div>
    </div>
  </section>

  <section class="sl-section sl-facts" id="installation" aria-labelledby="install-title">
    <div class="section-shell sl-facts-grid">
      <div>
        <span class="eyebrow">INSTALLATION</span>
        <h2 id="install-title">Installieren oder entpacken</h2>
        <ul>
          <li>Windows, 64-Bit</li>
          <li>Keine weitere Laufzeit nötig. SQLite ist enthalten.</li>
          <li>Download: Installer ca. 63&nbsp;MB, portable ZIP ca. 63&nbsp;MB.</li>
          <li>Auch ohne die DEV Suite nutzbar. Die Suite kann dieselbe veröffentlichte Version installieren.</li>
        </ul>
        <p>Der Installer <strong>SQLLab-Setup.exe</strong> braucht keine Administratorrechte. Er legt Verknüpfungen im Startmenü und auf dem Desktop an.</p>
        <p>Wer kein Installationsprogramm möchte, lädt die portable ZIP-Version, entpackt sie vollständig und startet <strong>SQLLab.exe</strong>.</p>
        <div class="hero-actions sl-install-actions">
          <a class="primary-action" href="<?=e($download)?>">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <div>
        <span class="eyebrow">HINWEIS</span>
        <h2>SmartScreen</h2>
        <p>SQLLab ist derzeit nicht digital signiert. Windows kann deshalb beim ersten Start SmartScreen anzeigen. Das ist bei neuen, unsignierten Programmen normal.</p>
        <p>Wenn SmartScreen warnt, prüfe bitte zuerst die Downloadquelle und die unten veröffentlichte SHA-256-Prüfsumme. Sicherheitswarnungen sollten nicht ungeprüft umgangen werden.</p>
        <p>Abfragen laufen mit deinen Benutzerrechten in der mitgelieferten SQLite-Datenbank. Führe deshalb nur SQL aus, dem du vertraust.</p>
      </div>
    </div>
  </section>

  <section class="sl-section" id="pruefsummen" aria-labelledby="sum-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">PRÜFSUMMEN</span>
          <h2 id="sum-title">SHA-256 zur Kontrolle</h2>
        </div>
      </div>
      <p class="sl-sum-intro">Die SHA-256-Prüfsummen werden mit jeder Version auf GitHub veröffentlicht. Lade Installationsdatei und Prüfsumme aus demselben <a href="https://github.com/willigering/SQLLab/releases/latest">Release</a>. Unter Windows berechnest du sie in der PowerShell mit <code>Get-FileHash Dateiname</code>.</p>
      <div class="sl-sum-grid">
        <article class="sl-sum-card">
          <h3>SQLLab-Setup.exe</h3>
          <p class="sl-sum-meta">Installer · aktuelle Version</p>
          <p class="sl-hash"><a href="https://github.com/willigering/SQLLab/releases/latest/download/SQLLab-Setup.exe.sha256">SHA-256-Datei herunterladen</a></p>
        </article>
        <article class="sl-sum-card">
          <h3>SQLLab-Windows.zip</h3>
          <p class="sl-sum-meta">Portable Version · aktuelle Version</p>
          <p class="sl-hash"><a href="https://github.com/willigering/SQLLab/releases/latest/download/SQLLab-Windows.zip.sha256">SHA-256-Datei herunterladen</a></p>
        </article>
      </div>
    </div>
  </section>

  <section class="sl-section sl-credit" aria-label="Lizenz und Urheber">
    <div class="section-shell">
      <p class="sl-sum-intro">SQLLab steht unter der <strong>MIT-Lizenz</strong>. © <?=$year?> Willi Gering, Gering Digital. Die Lizenzen der mitgelieferten Komponenten liegen dem Download bei. Datenschutz bei Feedback, KI-Hilfe und Update-Prüfung: <a href="../datenschutz.php#sqllab">Datenschutzhinweise zu SQLLab</a>.</p>
    </div>
  </section>

  <section class="sl-back-section" aria-label="Zurück zur Projektübersicht">
    <div class="section-shell sl-back-wrap">
      <a class="sl-back-button" href="../#apps">← Zurück</a>
    </div>
  </section>
</main>

<dialog class="sl-preview" id="sl-preview" aria-labelledby="sl-preview-title">
  <div class="sl-preview-header"><span id="sl-preview-title">SQLLab · Titelbild</span><button type="button" class="sl-preview-close" aria-label="Vorschau schließen" autofocus>×</button></div>
  <img src="../assets/sqllab-kachel.webp?v=20261206-code" width="1280" height="720" alt="SQLLab – drei schräge Fenster mit SQL-Beispielen, Logo links und Konsole darunter">
</dialog>
<footer>
  <div class="wrap footer">
    <a class="brand" href="../">
      <picture><source media="(max-width:800px)" type="image/webp" srcset="../assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="../assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture>
      <span><strong>GERING <em>DIGITAL</em></strong><small>Eigene Ideen. Echte Probleme. Digitale Lösungen.</small></span>
    </a>
    <div><a href="../impressum.php">Impressum</a> · <a href="../datenschutz.php#sqllab">Datenschutz</a></div>
    <small>© <?=$year?> Willi Gering, Gering Digital</small>
  </div>
</footer>
<script src="preview.js?v=<?=filemtime(__DIR__.'/preview.js')?>" defer></script>
</body>
</html>
