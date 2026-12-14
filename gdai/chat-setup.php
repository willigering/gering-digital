<?php
declare(strict_types=1);

require_once __DIR__.'/chat-auth.php';

gdai_headers();
gdai_session();
if (!gdai_authenticated()) {
    header('Location: ./',true,303);
    exit;
}
$urls = gdai_chat_public_urls();
$external = gdai_chat_private_config() !== '';
$error = '';
$secret = '';
$client = '';
gdai_chat_client_settings();
$record = json_decode((string)gdai_query('SELECT settings FROM chat_client_settings WHERE id=1')->fetchColumn(),true);
$redirectInput = $_GET['redirect_uri'] ?? $record['redirect_uri'] ?? '';
$redirect = gdai_chat_valid_redirect($redirectInput) ? $redirectInput : '';
$limit = $record['max_credits'] ?? 25;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        gdai_csrf($_POST['csrf'] ?? null);
        if ($external) {
            throw new GdaiError(409,'Der Client wird bereits über die private Serverkonfiguration verwaltet.');
        }
        $candidate = $_POST['redirect_uri'] ?? '';
        $cap = filter_var($_POST['max_credits'] ?? '', FILTER_VALIDATE_INT, ['options'=>['min_range'=>16,'max_range'=>60]]);
        if (!gdai_chat_valid_redirect($candidate) || $cap === false) {
            throw new GdaiError(422,'Bitte prüfe die ChatGPT-Weiterleitungs-URL und das Creditlimit.');
        }
        gdai_verify_password(is_string($_POST['password'] ?? null) ? $_POST['password'] : '');
        $client = 'gdai-'.bin2hex(random_bytes(12));
        $secret = bin2hex(random_bytes(32));
        $settings = [
            'client_id'=>$client,'client_secret_hash'=>hash('sha256',$secret),'redirect_uri'=>$candidate,
            'file_hosts'=>['files.oaiusercontent.com'],'max_credits'=>$cap,
        ];
        gdai_query('INSERT INTO chat_client_settings(id,settings) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET settings=excluded.settings',
            [json_encode($settings,JSON_THROW_ON_ERROR)]);
        $redirect = $candidate;
        $limit = $cap;
    } catch (GdaiError $exception) {
        http_response_code($exception->status);
        $error = $exception->getMessage();
    }
}
$csrf = htmlspecialchars($_SESSION['token'],ENT_QUOTES,'UTF-8');
session_write_close();
?>
<!doctype html>
<html lang="de">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ChatGPT verbinden · GD AI Studio</title>
<link rel="stylesheet" href="studio.css">
<main class="login">
  <section class="login-box">
  <h1>ChatGPT verbinden</h1>
  <p><a href="./">Zurück zum Studio</a></p>
  <?php if ($external): ?>
    <p>Die Verbindung wird über die private Serverkonfiguration verwaltet.</p>
  <?php elseif ($secret !== ''): ?>
    <p>Kopiere beide Werte direkt in die erweiterten OAuth-Einstellungen des ChatGPT-Plugins. Das Client-Secret erscheint nur einmal.</p>
    <label>Server-URL <input readonly value="<?= htmlspecialchars($urls['resource'],ENT_QUOTES,'UTF-8') ?>"></label>
    <label>Client-ID <input readonly value="<?= htmlspecialchars($client,ENT_QUOTES,'UTF-8') ?>"></label>
    <label>Client-Secret <input readonly value="<?= htmlspecialchars($secret,ENT_QUOTES,'UTF-8') ?>"></label>
    <label>Scope <input readonly value="gdai.video"></label>
  <?php else: ?>
    <?php if ($error !== ''): ?><p role="alert"><?= htmlspecialchars($error,ENT_QUOTES,'UTF-8') ?></p><?php endif ?>
    <form method="post" action="chat-setup.php" class="chat-setup-fields">
      <input type="hidden" name="csrf" value="<?= $csrf ?>">
      <label>ChatGPT-Weiterleitungs-URL
        <input type="url" name="redirect_uri" required maxlength="200" value="<?= htmlspecialchars($redirect,ENT_QUOTES,'UTF-8') ?>">
      </label>
      <label>KIE-Creditlimit pro Auftrag
        <input type="number" name="max_credits" min="16" max="60" required value="<?= (int)$limit ?>">
      </label>
      <label>Studio-Passwort <input type="password" name="password" autocomplete="current-password" required></label>
      <?php if (is_array($record)): ?><p>Neue Zugangsdaten ersetzen die bestehende ChatGPT-Verbindung.</p><?php endif ?>
      <button class="primary" type="submit">OAuth-Zugangsdaten erstellen</button>
    </form>
  <?php endif ?>
  </section>
</main>
</html>
