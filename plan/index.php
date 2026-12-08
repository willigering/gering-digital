<?php
require __DIR__.'/auth.php';
header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex, nofollow');
header("Content-Security-Policy: default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
header('X-Content-Type-Options: nosniff');
$error='';
if ($_SERVER['REQUEST_METHOD']==='POST' && ($_POST['action']??'')==='login') {
    if (!hash_equals(csrf(),(string)($_POST['csrf']??''))) { http_response_code(403); exit('Ungültige Anfrage.'); }
    $bucket=hash('sha256','plan:'.($_SERVER['REMOTE_ADDR']??'unknown'));
    $q=db()->prepare('SELECT COUNT(*) FROM learner_attempts WHERE bucket=? AND created_at>?'); $q->execute([$bucket,time()-900]);
    if ((int)$q->fetchColumn()>=10) { http_response_code(429); $error='Zu viele Versuche. Bitte in 15 Minuten erneut versuchen.'; }
    else {
        $q=plan_account_db()->query('SELECT id,password_hash,session_version FROM plan_users WHERE id=1');$u=$q->fetch(PDO::FETCH_ASSOC);
        if($u && password_verify((string)($_POST['password']??''),$u['password_hash'])) { plan_initial_projects(plan_account_db(),(string)($_POST['password']??''));session_regenerate_id(true);$_SESSION['plan_user_id']=$u['id'];$_SESSION['plan_session_version']=$u['session_version'];header('Location: /plan/');exit; }
        db()->prepare('INSERT INTO learner_attempts(bucket,created_at) VALUES(?,?)')->execute([$bucket,time()]);$error='Das Passwort stimmt nicht.';
    }
}
$auth=plan_logged();
?>
<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="csrf-token" content="<?=e(csrf())?>"><title>Projektplan · Gering Digital</title><link rel="icon" href="/assets/gering-digital-logo-icon.png"><link rel="stylesheet" href="/plan/plan.css?v=<?=filemtime(__DIR__ . '/plan.css')?>"></head><body data-admin="<?= $auth ? '1' : '0' ?>">
<header><a class="brand" href="/"><img src="/assets/gering-digital-logo-icon.png" alt="GD"><span>GERING <b>DIGITAL</b></span></a><span class="private">Projektübersicht &amp; Änderungslog</span><?php if($auth): ?><button id="account" class="quiet">Mein Zugang</button><button id="logout" class="quiet">Abmelden</button><?php else: ?><details class="backup-menu"<?php if($error): ?> open<?php endif ?>><summary class="quiet">Verwaltung</summary><div><form method="post" action="/plan/"><input type="hidden" name="action" value="login"><input type="hidden" name="csrf" value="<?=e(csrf())?>"><label>Passwort<input type="password" name="password" autocomplete="current-password" required></label><?php if($error): ?><p role="alert"><?=e($error)?></p><?php endif ?><button class="gold">Anmelden</button></form></div></details><?php endif ?></header>
<main><section class="hero"><div><h1>Projektplan</h1></div><div class="hero-actions owner-only"><button id="new-project" class="gold">+ Neues Projekt</button><details class="backup-menu"><summary class="quiet">Sicherung</summary><div><button id="export" class="quiet">Projektdaten exportieren</button><label class="quiet import">Projekte importieren<input type="file" id="import" accept="application/json,.json" hidden></label></div></details></div></section>
<section id="stats" class="stats" aria-label="Projektübersicht"></section>
<nav id="categories" class="categories" aria-label="Projektkategorien"></nav>
<section class="toolbar"><label class="search"><span class="sr">Projekte durchsuchen</span><input id="search" type="search" placeholder="Projekt, Idee oder nächsten Schritt suchen …"></label><label><span class="sr">Status filtern</span><select id="status"><option value="">Alle Status</option><option>Idee</option><option>Geplant</option><option>In Arbeit</option><option>Prüfen</option><option>Pausiert</option><option>Abgeschlossen</option></select></label></section>
<div class="plan-workspace">
<section class="project-list" aria-labelledby="project-list-title">
<div class="section-title"><h2 id="project-list-title">Deine Projekte <span id="count"></span></h2>
<label>Sortieren nach <select id="sort"><option value="updated_at">Zuletzt bearbeitet</option><option value="started_on">Projektbeginn</option></select></label></div>
<p id="message" role="status" aria-live="polite"></p><div id="projects"></div>
</section>
<dialog id="detail" class="project-detail" aria-labelledby="detail-title"><div class="dialog-head"><p class="eyebrow">PROJEKT / GEDANKEN / FORTSCHRITT</p><button class="quiet" data-close="detail" aria-label="Schließen">✕</button></div><div class="detail-scroll"><div id="detail-content"></div><div class="owner-only"><section class="task-section"><div class="notes-heading"><h3>Aufgaben & Fortschritt</h3></div><form id="task-form"><label>Neue Aufgabe<input name="title" maxlength="500" required placeholder="Was ist zu tun?"></label><label>Status<select name="status"><option>Offen</option><option>In Bearbeitung</option><option>Erledigt</option></select></label><button class="gold">+ Aufgabe hinzufügen</button><p class="form-error" role="alert"></p></form><div id="task-board"></div><p id="task-message" role="status" aria-live="polite"></p></section><section class="notes-heading"><h3>Notizen</h3><button class="gold" id="add-note">+ Neue Notiz</button></section><form id="note-form" hidden><label>Deine neue Notiz<textarea name="body" rows="4" maxlength="10000" required placeholder="Was möchtest du festhalten?"></textarea></label><p>Datum und Uhrzeit werden automatisch ergänzt.</p><p class="form-error" role="alert"></p><button class="gold">Notiz speichern</button> <button type="button" id="cancel-note" class="quiet">Abbrechen</button></form><div id="notes"></div>
<section aria-labelledby="art-title">
<div class="notes-heading"><h3 id="art-title">Konzept-Art</h3><button type="button" class="quiet" id="add-art">+ Bild hinzufügen</button></div>
<form id="art-form" hidden>
<label>Bilddatei<input type="file" name="image" accept="image/jpeg,image/png,image/webp" required></label>
<label>Bildbeschreibung <input name="caption" maxlength="160" placeholder="Optional"></label>
<p class="form-error" role="alert"></p><button class="gold">Bild speichern</button>
</form>
<div id="art-gallery" class="art-gallery"></div><p id="art-message" role="status" aria-live="polite"></p>
</section></div><section class="activity-section" aria-labelledby="activity-title"><div class="notes-heading"><h3 id="activity-title">Änderungslog</h3></div><p class="activity-hint">Einträge sind öffentlich sichtbar. Bitte keine Zugangsdaten oder privaten Informationen eintragen.</p><form id="log-form"><label>Was wurde geändert?<textarea name="body" rows="3" maxlength="2000" required placeholder="Version, Änderung, Test oder aktueller Stand …"></textarea></label><p class="form-error" role="alert"></p><button class="gold">+ Log-Eintrag speichern</button></form><p id="log-message" role="status" aria-live="polite"></p><div id="activity-log"></div></section></div></dialog>
</div></main>
<dialog id="account-dialog"><form id="password-form"><div class="dialog-head"><p class="eyebrow">DEIN PERSÖNLICHER ZUGANG</p><button type="button" class="quiet" data-close="account-dialog" aria-label="Schließen">✕</button></div><h2>Passwort ändern</h2><p>Dieser Zugang gilt ausschließlich für deinen Projektplan.</p><label>Aktuelles Passwort<input type="password" name="current_password" autocomplete="current-password" required></label><label>Neues Passwort<input type="password" name="new_password" autocomplete="new-password" minlength="12" maxlength="72" required></label><label>Neues Passwort wiederholen<input type="password" name="confirm_password" autocomplete="new-password" minlength="12" maxlength="72" required></label><p>Mindestens 12 Zeichen. Andere angemeldete Sitzungen werden abgemeldet.</p><p class="form-error" role="alert"></p><button class="gold">Passwort speichern</button></form></dialog>
<dialog id="editor"><form id="project-form"><div class="dialog-head"><p class="eyebrow">PROJEKT BEARBEITEN</p><button type="button" class="quiet" data-close="editor" aria-label="Schließen">✕</button></div><h2 id="editor-title">Neues Projekt</h2><input name="id" type="hidden"><input name="version" type="hidden"><label>Projektname<input name="title" maxlength="160" required></label><div class="fields"><label>Kategorie<select name="category"><option>Apps & Tools</option><option>Lernen</option><option>Spiele</option><option>Musik & Kreativ</option><option>Website & Infrastruktur</option><option>Sonstiges</option></select></label><label>Status<select name="status"><option>Idee</option><option>Geplant</option><option>In Arbeit</option><option>Prüfen</option><option>Pausiert</option><option>Abgeschlossen</option></select></label></div><div class="fields"><label>Beginn / erstmals besprochen<input name="started_on" type="date"></label><label>Datumsangabe<select name="date_kind"><option>Beginn</option><option>Erstmals besprochen</option><option>Unbekannt</option></select></label></div><label>Die Idee<textarea name="description" rows="3" maxlength="10000"></textarea></label><label>Nächster Schritt<textarea name="next_step" rows="2" maxlength="2000"></textarea></label><label>Projektlink<input name="url" type="url" placeholder="https://…" maxlength="2000"></label><p class="form-error" role="alert"></p><button class="gold">Projekt speichern</button></form></dialog>

<script src="/plan/plan.js?v=<?=filemtime(__DIR__ . '/plan.js')?>" defer></script>
</body></html>
