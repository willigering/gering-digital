<?php
declare(strict_types=1);

require_once __DIR__.'/auth.php';
gdai_headers();
gdai_session();
$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        gdai_csrf($_POST['token'] ?? null);
        if (isset($_POST['logout'])) {
            $_SESSION = [];
            session_destroy();
        } else {
            gdai_login(is_string($_POST['password'] ?? null) ? $_POST['password'] : '');
        }
        header('Location: ./', true, 303);
        exit;
    } catch (GdaiError $exception) {
        http_response_code($exception->status);
        $error = $exception->getMessage();
    } catch (Throwable $exception) {
        http_response_code(500);
        $error = 'Die Anmeldung ist vorübergehend nicht verfügbar.';
        error_log('GD AI Studio login: '.get_class($exception));
    }
}
$signedIn = gdai_authenticated();
$token = htmlspecialchars($_SESSION['token'], ENT_QUOTES, 'UTF-8');
$ready = gdai_password_hash() !== '';
session_write_close();
?>
<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#16191d">
  <meta name="color-scheme" content="dark">
  <meta name="gdai-csrf" content="<?= $token ?>">
  <link rel="icon" href="icon-192-gd.png" type="image/png">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="stylesheet" href="studio.css?v=catalog3">
  <script defer src="pwa.js"></script>
  <?php if ($signedIn): ?><script type="module" src="studio.js?v=catalog3"></script><?php endif ?>
  <title>GD AI Studio</title>
</head>
<body>
<?php if (!$signedIn): ?>
<main class="login">
  <form class="login-box" method="post">
    <h1 class="brand"><img src="gd-logo.webp" alt="GD" width="38" height="28"> <span>AI Studio</span></h1>
    <input type="hidden" name="token" value="<?= $token ?>">
    <label for="password">Studio-Passwort</label>
    <input id="password" name="password" type="password" autocomplete="current-password" maxlength="1024" required autofocus <?= $ready ? '' : 'disabled' ?>>
    <?php if ($error || !$ready): ?><p class="feedback" role="alert"><?= htmlspecialchars($error ?: 'Auf dem Server ist noch kein Studiopasswort eingerichtet.', ENT_QUOTES, 'UTF-8') ?></p><?php endif ?>
    <button class="primary" <?= $ready ? '' : 'disabled' ?>>Studio öffnen</button>
  </form>
</main>
<?php else: ?>
<header class="topbar">
  <div class="brand"><img src="gd-logo.webp" alt="GD" width="38" height="28"><span>AI Studio</span></div>
  <nav class="tabs" aria-label="Arbeitsbereiche">
    <button data-tab="image" type="button">Bild</button>
    <button data-tab="video" type="button" aria-current="page">Video</button>
    <button data-tab="audio" type="button">Audio</button>
    <button data-tab="music" type="button">Musik</button>
    <button data-tab="projects" type="button">Projekte</button>
    <button data-tab="usage" type="button">Verbrauch</button>
  </nav>
  <div class="top-actions">
    <span id="credit" class="credit" role="status">KIE AI</span>
    <details class="settings">
      <summary title="Studio-Menü" aria-label="Studio-Menü">⚙</summary>
      <div class="menu">
        <button id="install" type="button" hidden>Web-App installieren</button>
        <a href="https://github.com/willigering/gering-digital/releases?q=gdai-v" target="_blank" rel="noopener">Windows-App</a>
        <a href="chat-setup.php">ChatGPT verbinden</a>
        <button id="compact-open" type="button">Kompakte Ansicht</button>
        <form method="post"><input type="hidden" name="token" value="<?= $token ?>"><button name="logout" value="1">Abmelden</button></form>
      </div>
    </details>
  </div>
</header>
<div id="message" class="banner" role="status" hidden></div>

<main id="workspace">
  <section id="generator" aria-labelledby="job-mode">
    <header class="subbar">
      <h1 id="job-mode">Video</h1>
      <div class="panel-actions">
        <button id="settings-toggle" type="button" aria-controls="controls" aria-expanded="true">Einstellungen</button>
        <button id="history-toggle" type="button" aria-controls="history" aria-expanded="true">Verlauf</button>
      </div>
    </header>
    <div id="workbench" class="workbench">
      <aside id="controls" class="panel controls" aria-label="Modelleinstellungen">
        <label>Anbieter<select id="provider"><option>KIE AI</option></select></label>
        <label>Modell<select id="model"></select></label>
        <button id="model-catalog-open" class="outline" type="button">Im KIE-Modellkatalog suchen</button>
        <div id="fields"></div>
        <div id="references"></div>
      </aside>

      <div class="studio-main">
        <div id="stage" class="stage">
          <div class="empty"><img src="gd-logo.webp" alt="" width="44" height="32"><h2>Vorschau</h2><p>Deine Ergebnisse erscheinen hier.</p></div>
        </div>
        <form id="composer" class="composer">
          <label for="prompt" id="prompt-label">Prompt</label>
          <textarea id="prompt" rows="3" required placeholder="Beschreibe dein Motiv und die Bewegung …"></textarea>
          <div class="composer-actions">
            <span id="estimate" class="muted" aria-live="polite"></span>
            <label class="save-in"><span>Speichern in</span><select id="target"></select></label>
            <button type="submit" class="primary" id="generate" disabled>Generieren</button>
          </div>
        </form>
      </div>

      <aside id="history" class="panel history" aria-label="Auftragsverlauf">
        <div class="panel-heading"><h2>Verlauf</h2><button id="history-clear" type="button" title="Abgeschlossene Aufträge ausblenden">Leeren</button><button id="history-close" class="icon" type="button" aria-label="Verlauf einklappen">›</button></div>
        <div id="jobs"></div>
      </aside>
    </div>
  </section>

  <section id="projects-page" aria-labelledby="projects-heading" hidden>
    <header class="subbar"><h1 id="projects-heading">Projekte</h1></header>
    <div class="project-grid">
      <aside class="panel folders" aria-label="Projektordner">
        <h2>Projektordner</h2>
        <div id="folders"></div>
        <button id="new-project" class="outline" type="button">+ Neues Projekt</button>
      </aside>
      <div class="gallery">
        <div class="gallery-heading">
          <h2 id="folder-heading">Alle Dateien</h2>
          <button type="button" id="activate-project" hidden>Zum Generieren aktivieren</button>
        </div>
        <div class="gallery-controls">
          <div id="filters" class="filters" aria-label="Dateityp filtern">
            <button data-filter="all" type="button" aria-pressed="true">Alle</button>
            <button data-filter="image" type="button" aria-pressed="false">Bild</button>
            <button data-filter="video" type="button" aria-pressed="false">Video</button>
            <button data-filter="audio" type="button" aria-pressed="false">Audio</button>
            <button data-filter="music" type="button" aria-pressed="false">Musik</button>
          </div>
          <input type="search" id="search" placeholder="Name, Modell, Prompt suchen" aria-label="Dateien suchen">
          <button id="select-all" type="button" aria-pressed="false">Alle auswählen</button>
        </div>
        <div class="selection" id="selection" hidden><span id="selection-count"></span><button id="move-selected" type="button">Verschieben nach …</button><button id="download-selected" type="button">ZIP herunterladen</button><button id="delete-selected" type="button" class="danger-action">Löschen</button><button id="clear-selection" type="button">Auswahl aufheben</button></div>
        <div id="files" class="files"></div>
      </div>
      <aside class="panel file-panel" aria-label="Dateivorschau">
        <h2>Dateivorschau &amp; Details</h2>
        <div id="file-detail"></div>
      </aside>
    </div>
  </section>
  <section id="usage-page" aria-labelledby="usage-heading" hidden>
    <header class="subbar">
      <h1 id="usage-heading">Verbrauch</h1>
      <a class="muted" href="https://kie.ai/logs" target="_blank" rel="noopener">KIE-Kontoprotokoll öffnen ↗</a>
    </header>
    <div class="usage-content">
      <div class="usage-toolbar">
        <p class="muted">Aufträge aus diesem Studio, nach Startdatum.</p>
        <label>Zeitraum<select id="usage-days">
          <option value="7">7 Tage</option><option value="30" selected>30 Tage</option><option value="90">90 Tage</option>
        </select></label>
        <label>Bereich<select id="usage-category">
          <option value="">Alle Bereiche</option><option value="image">Bild</option><option value="video">Video</option>
          <option value="audio">Audio</option><option value="music">Musik</option>
        </select></label>
      </div>
      <p id="usage-state" class="muted" role="status" hidden></p>
      <div id="usage-result" hidden>
        <dl id="usage-totals" class="usage-totals"></dl>
        <section class="usage-card" aria-labelledby="usage-daily-heading">
          <div class="usage-title"><h2 id="usage-daily-heading">Credits pro Tag</h2>
            <p class="usage-legend"><span>Von KIE gemeldet</span><span>Nur geschätzt</span></p>
          </div>
          <div id="usage-chart"></div>
          <details class="usage-table"><summary>Tageswerte als Tabelle</summary><div id="usage-days-table"></div></details>
        </section>
        <section class="usage-card" aria-labelledby="usage-models-heading">
          <h2 id="usage-models-heading">Verbrauch nach Modell</h2>
          <div id="usage-models" class="usage-table"></div>
        </section>
      </div>
    </div>
  </section>
  <section id="compact" class="compact" hidden>
    <h1>Auftragsstatus</h1>
    <p id="compact-credit" class="muted"></p>
    <div id="compact-jobs"></div>
    <button id="compact-close" class="primary" type="button">Studio öffnen</button>
  </section>
</main>

<dialog id="model-catalog" aria-labelledby="model-catalog-heading">
  <header class="panel-heading">
    <h2 id="model-catalog-heading">KIE-Modellkatalog</h2>
    <form method="dialog"><button class="icon" aria-label="Modellkatalog schließen">×</button></form>
  </header>
  <div class="catalog-filters">
    <label>Modell suchen<input id="catalog-search" type="search" placeholder="z. B. Nano Banana, Seedance oder Suno"></label>
    <label>Bereich<select id="catalog-category">
      <option value="">Alle Bereiche</option><option value="image">Bild</option><option value="video">Video</option>
      <option value="audio">Audio</option><option value="music">Musik</option>
    </select></label>
  </div>
  <p id="catalog-summary" class="muted" role="status"></p>
  <div id="catalog-results" class="catalog-results"></div>
  <div id="catalog-pages" class="dialog-actions">
    <button id="catalog-prev" type="button">Zurück</button><button id="catalog-next" type="button">Weiter</button>
  </div>
</dialog>

<dialog id="voice-picker" aria-labelledby="voice-heading">
  <header class="panel-heading">
    <h2 id="voice-heading">Stimmen entdecken</h2>
    <form method="dialog"><button class="icon" aria-label="Stimmauswahl schließen">×</button></form>
  </header>
  <label>Stimme suchen<input id="voice-search" type="search" autofocus placeholder="Name oder Klang"></label>
  <p id="voice-status" class="muted" role="status"></p>
  <div id="voice-results" class="voice-results"></div>
  <audio id="voice-audio" preload="none" hidden></audio>
</dialog>

<dialog id="media-viewer" aria-labelledby="media-heading">
  <header class="panel-heading">
    <h2 id="media-heading">Medienvorschau</h2>
    <form method="dialog"><button class="icon" aria-label="Vorschau schließen" autofocus>×</button></form>
  </header>
  <div id="media-body"></div>
  <div class="viewer-actions">
    <button id="media-prev" type="button" aria-label="Vorherige Datei">←</button>
    <span id="media-position" aria-live="polite"></span>
    <button id="media-next" type="button" aria-label="Nächste Datei">→</button>
    <a id="media-download" class="primary">Herunterladen</a>
  </div>
</dialog>

<dialog id="dialog">
  <form method="dialog">
    <h2 id="dialog-title"></h2>
    <div id="dialog-content"></div>
    <div class="dialog-actions">
      <button value="cancel" type="submit" formnovalidate>Abbrechen</button>
      <button class="primary" id="dialog-submit" value="ok" type="submit">Speichern</button>
    </div>
  </form>
</dialog>
<?php endif ?>
</body>
</html>
