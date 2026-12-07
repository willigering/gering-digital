<?php
require_once __DIR__.'/../lib.php';
$download='https://github.com/willigering/NetLab/releases/latest/download/NetLab-Setup.exe';
$portable='https://github.com/willigering/NetLab/releases/latest/download/NetLab-Windows.zip';
$source='https://github.com/willigering/NetLab';
$year=(int)date('Y');
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>NetLab – Die interaktive Netzwerkwerkstatt | Gering Digital</title>
<meta name="description" content="NetLab ist die interaktive Netzwerkwerkstatt von Willi Gering, Gering Digital. Netze bauen, Pakete verfolgen und Fehler suchen. Version 0.4.0 für Windows. Die Simulation bleibt im Programm.">
<link rel="stylesheet" href="../style.css?v=<?=filemtime(__DIR__.'/../style.css')?>">
<link rel="stylesheet" href="../assets/personal.css?v=<?=filemtime(__DIR__.'/../assets/personal.css')?>">
<link rel="stylesheet" href="../assets/home-v3.css?v=<?=filemtime(__DIR__.'/../assets/home-v3.css')?>">
<link rel="stylesheet" href="netlab.css?v=<?=filemtime(__DIR__.'/netlab.css')?>">
</head>
<body class="netlab-page">
<a class="skip-link" href="#inhalt">Zum Inhalt</a>
<div class="ambient ambient-1" aria-hidden="true"></div>
<div class="grain" aria-hidden="true"></div>

<main id="inhalt">
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-inner">
      <div class="hero-copy">
        <div class="kicker"><span class="nl-logo" aria-hidden="true"><span>NL</span></span> NETLAB // die interaktive Netzwerkwerkstatt</div>
        <h1 id="hero-title">Die interaktive <span>Netzwerkwerkstatt.</span></h1>
        <div class="hero-strip"><span>VERSION 0.4.0</span><i aria-hidden="true"></i><span>20 LEKTIONEN</span><i aria-hidden="true"></i><span>DHCP</span><i aria-hidden="true"></i><span>DNS</span><i aria-hidden="true"></i><span>NAT</span></div>
        <p class="hero-lead">Baue Netze, verfolge Pakete und suche Fehler. Die Simulation läuft nur im Programm. Sie öffnet keine Sockets und verändert kein physisches Netz. NetLab lässt sich allein herunterladen, auch ohne die DEV Suite.</p>
        <div class="hero-actions">
          <a class="primary-action" href="<?=e($download)?>" id="download">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
          <a class="secondary-action" href="<?=e($source)?>" target="_blank" rel="noopener">Quellcode auf GitHub <span aria-hidden="true">↗</span></a>
        </div>
        <div class="hero-meta"><span><b>Version 0.4.0</b> · Werkstatt und Lernpfad</span><span>Kostenlos · MIT-Lizenz</span><span>Windows, 64-Bit</span></div>
      </div>
      <div class="hero-visual">
        <a class="hero-art-wrap" href="../assets/netlab-kachel.webp" aria-label="NetLab-Grafik in voller Größe öffnen" aria-haspopup="dialog" aria-controls="nl-preview">
          <span class="nl-window-bar" aria-hidden="true"><span>NetLab</span><span>− &nbsp; □ &nbsp; ×</span></span>
          <img src="../assets/netlab-kachel.webp" width="1280" height="720" alt="NetLab – Produktgrafik mit Topologie, GERING DIGITAL und den Bereichen VLAN, DHCP, DNS, TCP, NAT, Firewall und IPv6">
        </a>
        <p class="hero-caption">Produktgrafik · Ansicht vergrößern</p>
      </div>
    </div>
  </section>

  <section class="nl-section" id="stand" aria-labelledby="stand-title">
    <div class="section-shell">
      <p class="nl-note" id="stand-title"><b>Version 0.4.0.</b> Zwanzig Lektionen für die Systemintegration und zehn Werkstattaufgaben. Die gezeigte Ausgabe kommt aus der Simulation. Dazu Subnetting und eine Übungsprüfung. Die Prüfung ist keine amtliche Prüfung. Der lokale Hinweis sendet nichts aus dem Projekt. Nicht simuliert: Spanning Tree, SLAAC, DHCPv6, TLS-Inhalt, FTP-Dateien und Funkverschlüsselung. Glasfaser und WAN leiten wie Ethernet.</p>
    </div>
  </section>

  <section class="nl-section" id="funktionen" aria-labelledby="features-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">WAS DRINSTECKT</span>
          <h2 id="features-title">Bauen, verfolgen, verstehen</h2>
          <p>Sichtbare Funktionen sind in der Engine geprüft. Was nicht simuliert wird, steht so dabei.</p>
        </div>
        <span class="section-count">6 Punkte</span>
      </div>
      <div class="steps">
        <article class="step"><span class="step-no">01</span><h3>Arbeitsfläche</h3><p>PC, Server, Switch, Router, Firewall und Access Point. Ethernet, VLAN als Access oder Trunk, und WLAN als Leitung an einem Access-Point-Port.</p></article>
        <article class="step"><span class="step-no">02</span><h3>Adressen und Wege</h3><p>IPv4 einschließlich /31 und /32, statisches IPv6, ARP, Nachbarermittlung, ICMP-Ping und tracert über die TTL. Statische Routen, der nächste Hop muss direkt erreichbar sein.</p></article>
        <article class="step"><span class="step-no">03</span><h3>Dienste</h3><p>DHCP nur mit einem Server im selben VLAN. DNS nur für einen eingetragenen Namen. TCP-Handshake auf offenen Ports, ein UDP-Datagramm, NAT und Firewall-Regeln. Ohne Angebot oder Eintrag wird keine Adresse erfunden.</p></article>
        <article class="step"><span class="step-no">04</span><h3>Paketverfolgung</h3><p>Jeder Schritt zeigt, was die Engine berechnet hat. Die OSI-Markierung nennt nur die Schichten dieses Pakets. Es gibt keine Bit-Animation.</p></article>
        <article class="step"><span class="step-no">05</span><h3>Lernen</h3><p>Zwanzig Lektionen, zehn Fehlersuchen, Subnetting und eine Übungsprüfung mit Zeitlimit. Während der Prüfung gibt es keinen Hinweis. Die erwartete Ausgabe bleibt während der Aufgabe sichtbar.</p></article>
        <article class="step"><span class="step-no">06</span><h3>Updates</h3><p>NetLab kann beim Start bei GitHub nach einer neueren Version fragen. Der Installer startet erst nach Bestätigung und nur, wenn die SHA-256-Prüfsumme stimmt. Projekte bleiben unter %AppData%\NetLab.</p></article>
      </div>
    </div>
  </section>

  <section class="nl-section" id="ansichten" aria-labelledby="shots-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">ANSICHTEN</span>
          <h2 id="shots-title">So sieht Version 0.4.0 aus</h2>
          <p>Aufnahmen des Programmfensters, keine Montage.</p>
        </div>
      </div>
      <div class="nl-shots">
        <figure>
          <img src="../assets/netlab-werkstatt.webp" width="1920" height="1080" alt="NetLab-Werkstatt: Firmennetz mit erfolgreichem Ping von PC-01 nach 192.168.20.10 und der Paketverfolgung">
          <figcaption>Werkstatt mit Firmennetz und Paketverfolgung</figcaption>
        </figure>
        <figure>
          <img src="../assets/netlab-lernpfad.webp" width="1920" height="1080" alt="NetLab-Lernpfad mit zwanzig Lektionen, die erste Lektion ist geöffnet">
          <figcaption>Lernpfad</figcaption>
        </figure>
      </div>
    </div>
  </section>

  <section class="nl-section nl-facts" id="installation" aria-labelledby="install-title">
    <div class="section-shell nl-facts-grid">
      <div>
        <span class="eyebrow">INSTALLATION</span>
        <h2 id="install-title">Installieren oder entpacken</h2>
        <ul>
          <li>Windows, 64-Bit</li>
          <li>Keine weitere Laufzeit nötig</li>
          <li>Download: Installer ca. 40&nbsp;MB, portable ZIP ca. 55&nbsp;MB</li>
          <li>Auch ohne die DEV Suite nutzbar. Die Suite kann dieselbe veröffentlichte Version installieren.</li>
        </ul>
        <p>Der Installer <strong>NetLab-Setup.exe</strong> braucht keine Administratorrechte. Er legt eine Verknüpfung im Startmenü an.</p>
        <p>Wer kein Installationsprogramm möchte, lädt die portable ZIP-Version, entpackt sie vollständig und startet <strong>NetLab.exe</strong>.</p>
        <p>Die Deinstallation löscht Projekte und Lernstand unter %AppData%\NetLab nicht.</p>
        <div class="hero-actions nl-install-actions">
          <a class="primary-action" href="<?=e($download)?>">Installer herunterladen <span aria-hidden="true">↓</span></a>
          <a class="portable-action" href="<?=e($portable)?>">Portable Version (ZIP) <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <div>
        <span class="eyebrow">HINWEIS</span>
        <h2>SmartScreen</h2>
        <p>NetLab ist derzeit nicht digital signiert. Windows kann deshalb beim ersten Start SmartScreen anzeigen. Das ist bei neuen, unsignierten Programmen normal.</p>
        <p>Wenn SmartScreen warnt, prüfe bitte zuerst die Downloadquelle und die unten veröffentlichte SHA-256-Prüfsumme. Sicherheitswarnungen sollten nicht ungeprüft umgangen werden.</p>
        <p>Die Simulation sendet keine Pakete in dein physisches Netz.</p>
      </div>
    </div>
  </section>

  <section class="nl-section" id="pruefsummen" aria-labelledby="sum-title">
    <div class="section-shell">
      <div class="section-heading">
        <div>
          <span class="eyebrow">PRÜFSUMMEN</span>
          <h2 id="sum-title">SHA-256 zur Kontrolle</h2>
        </div>
      </div>
      <p class="nl-sum-intro">Die folgenden Prüfsummen gelten für Version 0.4.0. Bei späteren Updates ändern sie sich. Unter Windows berechnest du sie in der PowerShell mit <code>Get-FileHash Dateiname</code>.</p>
      <div class="nl-sum-grid">
        <article class="nl-sum-card">
          <h3>NetLab-Setup.exe</h3>
          <p class="nl-sum-meta">Installer · Version 0.4.0 · ca. 40&nbsp;MB</p>
          <p class="nl-hash"><span>SHA-256 für Version 0.4.0</span> <code>1e564261ad9c6dc58db91170feca0bb64329e3568c8fe7eece3ec1633a5cc518</code></p>
        </article>
        <article class="nl-sum-card">
          <h3>NetLab-Windows.zip</h3>
          <p class="nl-sum-meta">Portable Version · Version 0.4.0 · ca. 55&nbsp;MB</p>
          <p class="nl-hash"><span>SHA-256 für Version 0.4.0</span> <code>39f85c41714ffc6174d230054c4b906ff1736b20a4fe9ace5ce3b73195c9718a</code></p>
        </article>
      </div>
    </div>
  </section>

  <section class="nl-section nl-credit" aria-label="Lizenz und Urheber">
    <div class="section-shell">
      <p class="nl-sum-intro">NetLab steht unter der <strong>MIT-Lizenz</strong>. © <?=$year?> Willi Gering, Gering Digital. Datenschutz zur Updateprüfung: <a href="../datenschutz.php#netlab">Datenschutzhinweise zu NetLab</a>.</p>
    </div>
  </section>

  <section class="nl-back-section" aria-label="Zurück zur Projektübersicht">
    <div class="section-shell nl-back-wrap">
      <a class="nl-back-button" href="../#apps">← Zurück</a>
    </div>
  </section>
</main>

<dialog class="nl-preview" id="nl-preview" aria-labelledby="nl-preview-title">
  <div class="nl-preview-header"><span id="nl-preview-title">NetLab · Produktgrafik</span><button type="button" class="nl-preview-close" aria-label="Vorschau schließen" autofocus>×</button></div>
  <img src="../assets/netlab-kachel.webp" width="1280" height="720" alt="NetLab – Produktgrafik mit Topologie, GERING DIGITAL und den Bereichen VLAN, DHCP, DNS, TCP, NAT, Firewall und IPv6">
</dialog>
<footer>
  <div class="wrap footer">
    <a class="brand" href="../">
      <picture><source media="(max-width:800px)" type="image/webp" srcset="../assets/gering-digital-logo-icon-312.webp"><img class="brand-logo" src="../assets/gering-digital-logo-icon.png" alt="Gering Digital Logo"></picture>
      <span><strong>GERING <em>DIGITAL</em></strong><small>Eigene Ideen. Echte Probleme. Digitale Lösungen.</small></span>
    </a>
    <div><a href="../impressum.php">Impressum</a> · <a href="../datenschutz.php#netlab">Datenschutz</a></div>
    <small>© <?=$year?> Willi Gering, Gering Digital</small>
  </div>
</footer>
<script src="preview.js?v=<?=filemtime(__DIR__.'/preview.js')?>" defer></script>
</body>
</html>
