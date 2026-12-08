<?php
require_once __DIR__.'/../lib.php';
require_once __DIR__.'/release.php';

$release = labsuite_release_laden(__DIR__.'/../data/labsuite-release.json', null, __DIR__.'/release-stand.json');
$version = (string)($release['version'] ?? '');
$installer = is_array($release['installer'] ?? null) ? $release['installer'] : null;
$zip = is_array($release['portable'] ?? null) ? $release['portable'] : null;
$download = (string)($installer['url'] ?? '');
$portable = (string)($zip['url'] ?? '');
$source = 'https://github.com/willigering/LabSuite';
$releases = 'https://github.com/willigering/LabSuite/releases';
$hinweis = (string)($release['hinweis'] ?? '');
$year = (int)date('Y');
$beschreibung = 'DEV Suite installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab, SQLLab, NetLab und LinuxLab.';
if ($version !== '') {
    $beschreibung .= ' Version '.$version.'.';
}
$beschreibung .= ' Für Windows, ohne Anmeldung.';

function labsuite_summe(string $titel, string $art, ?array $datei, string $version): void
{
    $groesse = (string)($datei['groesse'] ?? '');
    $hash = (string)($datei['sha256'] ?? '');
    $teile = [$art];
    if ($version !== '') {
        $teile[] = 'Version '.$version;
    }
    if ($groesse !== '') {
        $teile[] = $groesse;
    }
    echo '<article class="ls-sum-card"><h3>'.e($titel).'</h3>';
    echo '<p class="ls-sum-meta">'.e(implode(' · ', $teile)).'</p>';
    if ($hash !== '') {
        $label = $version !== '' ? 'SHA-256 für Version '.$version : 'SHA-256';
        echo '<p class="ls-hash"><span>'.e($label).'</span> <code>'.e($hash).'</code>';
        echo '<button type="button" class="hash-copy" data-copy="'.e($hash).'">Prüfsumme kopieren</button></p>';
    } else {
        echo '<p class="ls-hash"><span>SHA-256</span> Die Prüfsumme wird für diese Datei nicht angezeigt.</p>';
    }
    echo '</article>';
}
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>DEV Suite | Gering Digital</title>
<meta name="description" content="<?=e($beschreibung)?>">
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
        <div class="kicker"><img class="ls-logo" src="../assets/gering-digital-logo-icon.png" width="78" height="60" alt=""> GERING DIGITAL</div>
        <h1 id="hero-title"><img src="../assets/dev-suite-logo.svg" width="64" height="64" alt=""> DEV Suite</h1>
        <div class="hero-strip"><?php if ($version !== ''): ?><span>VERSION <?=e($version)?></span><i aria-hidden="true"></i><?php endif; ?><span>JSLAB</span><i aria-hidden="true"></i><span>PYTHONLAB</span><i aria-hidden="true"></i><span>C#LAB</span><i aria-hidden="true"></i><span>SQLLAB</span><i aria-hidden="true"></i><span>NETLAB</span><i aria-hidden="true"></i><span>LINUXLAB</span></div>
        <p class="hero-lead">Alle Labs in einem Manager: Mit der DEV Suite installierst, öffnest und aktualisierst du JSLab, PythonLab, C#Lab, SQLLab, NetLab und LinuxLab an einem Ort. Du wählst selbst, welche Module du nutzen möchtest. Ohne Anmeldung.</p>
        <?php if ($hinweis !== ''): ?><p class="ls-hinweis" role="status"><?=e($hinweis)?></p><?php endif; ?>
        <div class="hero-actions">
          <?php if ($download !== ''): ?>
          <a class="primary-action" href="<?=e($download)?>" id="download">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <?php else: ?>
          <p class="ls-unavailable">Der Installer ist gerade nicht verfügbar.</p>
          <?php endif; ?>
          <?php if ($portable !== ''): ?>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
          <?php else: ?>
          <p class="ls-unavailable">Die portable Version ist gerade nicht verfügbar.</p>
          <?php endif; ?>
          <a class="source-link" href="<?=e($source)?>" target="_blank" rel="noopener">Quellcode auf GitHub</a>
          <a class="source-link" href="<?=e($releases)?>" target="_blank" rel="noopener">Versionshinweise auf GitHub</a>
        </div>
        <div class="hero-meta"><?php if ($version !== ''): ?><span><b>Version <?=e($version)?></b></span><?php endif; ?><span>Kostenlos · MIT-Lizenz</span><span>Windows, 64-Bit</span></div>
      </div>
      <div class="hero-visual">
        <a class="hero-art-wrap" href="../assets/labsuite-screenshot.webp?v=20261208-linuxlab" aria-label="DEV-Suite-Fenster in voller Größe öffnen" aria-haspopup="dialog" aria-controls="ls-preview">
          <div class="ls-suite-art">
            <div class="ls-suite-art-header"><span>DEV Suite · Module</span><span>6 Apps</span></div>
            <div class="ls-suite-app-grid">
              <div class="ls-suite-app ls-lab-cs"><div><strong>C#Lab</strong><span>C# / .NET</span></div><img src="../assets/sharplab-screenshot.webp" alt="" width="1280" height="720"></div>
              <div class="ls-suite-app ls-lab-py"><div><strong>PythonLab</strong><span>Python</span></div><img src="../assets/pythonlab-screenshot.webp" alt="" width="1280" height="720"></div>
              <div class="ls-suite-app ls-lab-js"><div><strong>JSLab</strong><span>JavaScript</span></div><img src="../assets/jslab-screenshot.webp" alt="" width="1280" height="720"></div>
              <div class="ls-suite-app ls-lab-sql"><div><strong>SQLLab</strong><span>Datenbanken</span></div><img src="../assets/sqllab-kachel.webp" alt="" width="1280" height="720"></div>
              <div class="ls-suite-app ls-lab-net"><div><strong>NetLab</strong><span>Netzwerke</span></div><img src="../assets/netlab-werkstatt.webp" alt="" width="1280" height="720"></div>
              <div class="ls-suite-app ls-lab-lx"><div><strong>LinuxLab</strong><span>Linux</span></div><img src="../assets/linuxlab-uebung.webp" alt="" width="1600" height="960"></div>
            </div>
            <div class="ls-suite-art-footer">Installieren <span>·</span> Öffnen <span>·</span> Aktualisieren</div>
          </div>
        </a>
        <p class="hero-caption">Alle sechs Apps · Originalansicht der DEV Suite öffnen</p>
      </div>
    </div>
  </section>

  <section class="ls-section" id="labs" aria-labelledby="labs-title"><div class="section-shell">
<div class="section-heading"><div><span class="eyebrow">EINZELNE MODULE</span><h2 id="labs-title">Einzelne Labs herunterladen</h2><p>Alle Labs lassen sich auch einzeln installieren. Auf der jeweiligen Unterseite findest du Bilder, Funktionen und weitere Downloads.</p></div><span class="section-count">6 Labs</span></div>
<div class="ls-module-downloads"><article class="ls-module-card ls-lab-js"><a class="ls-module-art" href="../jslab/" aria-label="Mehr über JSLab"><img src="../assets/jslab-kachel.webp" alt="JSLab" loading="lazy" width="1280" height="720"></a><div class="ls-module-body"><h3>JSLab</h3><p>JavaScript lernen und ausprobieren.</p><div class="ls-module-actions"><a class="primary-action" href="https://github.com/willigering/JSLab/releases/latest/download/JSLab-Setup.exe">Einzeln herunterladen</a><a class="portable-action" href="../jslab/">Details &amp; weitere Downloads</a></div></div></article><article class="ls-module-card ls-lab-py"><a class="ls-module-art" href="../pythonlab/" aria-label="Mehr über PythonLab"><img src="../assets/pythonlab-kachel.webp" alt="PythonLab" loading="lazy" width="1280" height="720"></a><div class="ls-module-body"><h3>PythonLab</h3><p>Python lernen und eigene Programme schreiben.</p><div class="ls-module-actions"><a class="primary-action" href="https://github.com/willigering/PythonLab/releases/latest/download/PythonLab-Setup.exe">Einzeln herunterladen</a><a class="portable-action" href="../pythonlab/">Details &amp; weitere Downloads</a></div></div></article><article class="ls-module-card ls-lab-cs"><a class="ls-module-art" href="../sharplab/" aria-label="Mehr über C#Lab"><img src="../assets/sharplab-kachel.webp" alt="C#Lab" loading="lazy" width="1280" height="720"></a><div class="ls-module-body"><h3>C#Lab</h3><p>C# und .NET lernen – mit Kurs und Compiler.</p><div class="ls-module-actions"><a class="primary-action" href="https://github.com/willigering/SharpLab/releases/latest/download/SharpLab-Setup.exe">Einzeln herunterladen</a><a class="portable-action" href="../sharplab/">Details &amp; weitere Downloads</a></div></div></article><article class="ls-module-card ls-lab-sql"><a class="ls-module-art" href="../sqllab/" aria-label="Mehr über SQLLab"><img src="../assets/sqllab-kachel.webp" alt="SQLLab" loading="lazy" width="1280" height="720"></a><div class="ls-module-body"><h3>SQLLab</h3><p>SQL und Datenbanken verstehen und praktisch üben.</p><div class="ls-module-actions"><a class="primary-action" href="https://github.com/willigering/SQLLab/releases/latest/download/SQLLab-Setup.exe">Einzeln herunterladen</a><a class="portable-action" href="../sqllab/">Details &amp; weitere Downloads</a></div></div></article><article class="ls-module-card ls-lab-net"><a class="ls-module-art" href="../netlab/" aria-label="Mehr über NetLab"><img src="../assets/netlab-kachel.webp" alt="NetLab" loading="lazy" width="1280" height="720"></a><div class="ls-module-body"><h3>NetLab</h3><p>Netze bauen, Pakete verfolgen und Fehler suchen.</p><div class="ls-module-actions"><a class="primary-action" href="https://github.com/willigering/NetLab/releases/latest/download/NetLab-Setup.exe">Einzeln herunterladen</a><a class="portable-action" href="../netlab/">Details &amp; weitere Downloads</a></div></div></article><article class="ls-module-card ls-lab-lx"><a class="ls-module-art" href="../linuxlab/" aria-label="Mehr über LinuxLab"><img src="../assets/linuxlab-kachel.webp" alt="LinuxLab" loading="lazy" width="1280" height="720"></a><div class="ls-module-body"><h3>LinuxLab</h3><p>Linux im Terminal lernen – Befehle, Rechte und Skripte.</p><div class="ls-module-actions"><a class="primary-action" href="https://github.com/willigering/LinuxLab/releases/latest/download/LinuxLab-Setup.exe">Einzeln herunterladen</a><a class="portable-action" href="../linuxlab/">Details &amp; weitere Downloads</a></div></div></article></div></div></section>

  <section class="ls-section" id="funktionen" aria-labelledby="features-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">WAS DRINSTECKT</span>
          <h2 id="features-title">Installieren, öffnen, aktualisieren</h2>
          <p>Den Kurs machst du im jeweiligen Lab. Die Suite ersetzt dabei keine Lernstände.</p>
        </div>
        <span class="section-count">4 Punkte</span>
      </div>
      <div class="steps">
        <article class="step"><span class="step-no">01</span><h3>Sechs Labs</h3><p>JSLab, PythonLab, C#Lab, SQLLab, NetLab und LinuxLab stehen in einer Übersicht. Jedes Programm bleibt einzeln installierbar.</p></article>
        <article class="step"><span class="step-no">02</span><h3>Installieren und öffnen</h3><p>Jede Karte zeigt die installierte und die verfügbare Version. Je nach Stand gibt es Installieren, Öffnen oder Aktualisieren, plus den Installationsordner und die Deinstallation.</p></article>
        <article class="step"><span class="step-no">03</span><h3>Lernstand bleibt</h3><p>Updates ersetzen nur das Programm. Lernstände, Projekte, Notizen und Einstellungen der Labs bleiben auf dem Rechner. Die Suite löscht diese Ordner nicht.</p></article>
        <article class="step"><span class="step-no">04</span><h3>Ohne Anmeldung</h3><p>Die Update-Prüfung fragt bei GitHub nach der neuesten Version. Es wird kein Konto angelegt und kein Lerninhalt hochgeladen. SQLLab, NetLab und LinuxLab haben eigene Download-Seiten und lassen sich auch ohne die Suite installieren.</p></article>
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
          <?php
            $installerGroesse = (string)($installer['groesse'] ?? '');
            $zipGroesse = (string)($zip['groesse'] ?? '');
            $groessen = [];
            if ($installerGroesse !== '') {
                $groessen[] = 'Installer '.$installerGroesse;
            }
            if ($zipGroesse !== '') {
                $groessen[] = 'portable ZIP '.$zipGroesse;
            }
          ?>
          <?php if ($groessen !== []): ?><li>Download: <?=e(implode(', ', $groessen))?>.</li><?php endif; ?>
        </ul>
        <p>Der Installer <strong>LabSuite-Setup.exe</strong> braucht keine Administratorrechte. Er legt die Suite unter deinem Benutzerkonto ab und erstellt Verknüpfungen im Startmenü und auf dem Desktop.</p>
        <p>Wer kein Installationsprogramm möchte, lädt die portable ZIP-Version, entpackt sie und startet <strong>LabSuite.exe</strong>.</p>
        <div class="hero-actions ls-install-actions">
          <?php if ($download !== ''): ?>
          <a class="primary-action" href="<?=e($download)?>">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <?php else: ?>
          <p class="ls-unavailable">Der Installer ist gerade nicht verfügbar.</p>
          <?php endif; ?>
          <?php if ($portable !== ''): ?>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
          <?php else: ?>
          <p class="ls-unavailable">Die portable Version ist gerade nicht verfügbar.</p>
          <?php endif; ?>
        </div>
      </div>
      <div>
        <span class="eyebrow">HINWEIS</span>
        <h2>SmartScreen</h2>
        <p>DEV Suite ist derzeit nicht digital signiert. Windows kann deshalb beim ersten Start SmartScreen anzeigen. Das ist bei neuen, unsignierten Programmen normal.</p>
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
      <p class="ls-sum-intro">Version, Dateigröße und SHA-256 stammen aus demselben GitHub-Release wie der Download. Unter Windows berechnest du die Prüfsumme in der PowerShell mit <code>Get-FileHash Dateiname</code>.</p>
      <div class="ls-sum-grid">
        <?php labsuite_summe('LabSuite-Setup.exe', 'Installer', $installer, $version); ?>
        <?php labsuite_summe('LabSuite-Windows.zip', 'Portable Version', $zip, $version); ?>
      </div>
    </div>
  </section>

  <section class="ls-section ls-credit" aria-label="Lizenz und Urheber">
    <div class="section-shell">
      <p class="ls-sum-intro">DEV Suite steht unter der <strong>MIT-Lizenz</strong>. © <?=$year?> Willi Gering, Gering Digital. Datenschutz zur Update-Prüfung: <a href="../datenschutz.php#labsuite">Datenschutzhinweise zur DEV Suite</a>.</p>
    </div>
  </section>

  <section class="ls-back-section" aria-label="Zurück zur Projektübersicht">
    <div class="section-shell ls-back-wrap">
      <a class="ls-back-button" href="../#apps">← Zurück</a>
    </div>
  </section>
</main>

<dialog class="ls-preview" id="ls-preview" aria-labelledby="ls-preview-title">
  <div class="ls-preview-header"><span id="ls-preview-title">DEV Suite · Fenster</span><button type="button" class="ls-preview-close" aria-label="Vorschau schließen" autofocus>×</button></div>
  <img src="../assets/labsuite-screenshot.webp?v=20261208-linuxlab" width="1480" height="980" alt="DEV Suite mit den Karten von JSLab, PythonLab, C#Lab, SQLLab, NetLab und LinuxLab">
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
