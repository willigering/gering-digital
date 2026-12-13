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
  <link rel="icon" href="icon.svg" type="image/svg+xml">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="stylesheet" href="studio.css">
  <script defer src="pwa.js"></script>
  <?php if ($signedIn): ?><script type="module" src="studio.js"></script><?php endif ?>
  <title>GD AI Studio</title>
</head>
<body>
<?php if (!$signedIn): ?>
<main class="login">
  <form class="login-box" method="post">
    <h1 class="brand"><img src="mark.svg" alt="GD" width="38" height="28"> <span>AI Studio</span></h1>
    <input type="hidden" name="token" value="<?= $token ?>">
    <label for="password">Studio-Passwort</label>
    <input id="password" name="password" type="password" autocomplete="current-password" maxlength="1024" required autofocus <?= $ready ? '' : 'disabled' ?>>
    <?php if ($error || !$ready): ?><p class="feedback" role="alert"><?= htmlspecialchars($error ?: 'Auf dem Server ist noch kein Studiopasswort eingerichtet.', ENT_QUOTES, 'UTF-8') ?></p><?php endif ?>
    <button class="primary" <?= $ready ? '' : 'disabled' ?>>Studio öffnen</button>
  </form>
</main>
<?php else: ?>
<header class="topbar">
  <div class="brand"><img src="mark.svg" alt="GD" width="38" height="28"><span>AI Studio</span></div>
  <nav class="tabs" aria-label="Arbeitsbereiche">
    <button data-tab="image" type="button">Bild</button>
    <button data-tab="video" type="button" aria-current="page">Video</button>
    <button data-tab="audio" type="button">Audio</button>
    <button data-tab="music" type="button">Musik</button>
    <button data-tab="projects" type="button">Projekte</button>
  </nav>
  <div class="top-actions">
    <span id="credit" class="credit" role="status">KIE AI</span>
    <details class="settings">
      <summary title="Studio-Menü" aria-label="Studio-Menü">⚙</summary>
      <div class="menu">
        <button id="install" type="button" hidden>Web-App installieren</button>
        <a href="https://github.com/willigering/gering-digital/releases?q=gdai-v" target="_blank" rel="noopener">Windows-App</a>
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
        <div id="fields"></div>
        <div id="references"></div>
      </aside>

      <div class="studio-main">
        <div id="stage" class="stage">
          <div class="empty"><img src="mark.svg" alt="" width="44" height="32"><h2>Vorschau</h2><p>Deine Ergebnisse erscheinen hier.</p></div>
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
        <div class="panel-heading"><h2>Verlauf</h2><button id="history-close" class="icon" type="button" aria-label="Verlauf einklappen">›</button></div>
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
          <input type="search" id="search" placeholder="Suchen" aria-label="Dateien suchen">
        </div>
        <div class="selection" id="selection" hidden><span id="selection-count"></span><button id="move-selected" type="button">Verschieben nach …</button><button id="clear-selection" type="button">Auswahl aufheben</button></div>
        <div id="files" class="files"></div>
      </div>
      <aside class="panel file-panel" aria-label="Dateivorschau">
        <h2>Dateivorschau</h2>
        <div id="file-detail"></div>
      </aside>
    </div>
  </section>
  <section id="compact" class="compact" hidden>
    <h1>Auftragsstatus</h1>
    <p id="compact-credit" class="muted"></p>
    <div id="compact-jobs"></div>
    <button id="compact-close" class="primary" type="button">Studio öffnen</button>
  </section>
</main>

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
