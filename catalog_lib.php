<?php
/**
 * Repo-tracked catalogue entries that should appear after a file deploy.
 * Production apps live in SQLite and are not replaced. This only inserts
 * a missing entry once; the admin can afterwards edit, unpublish or delete it.
 */
function catalog_sync(PDO $db): void {
    catalog_sync_app($db, 'catalog_sync_sharplab', 'C#Lab', [
        'Der interaktive C#-Trainer. Von Basics bis Profi – 28 Lektionen, 224 Übungen, Quiz und eingebauter Compiler.',
        'https://github.com/willigering/SharpLab/releases/latest/download/SharpLab-Setup.exe',
        '',
        'https://github.com/willigering/SharpLab',
        '/sharplab/',
        'assets/uploads/sharplab.png',
        1,
        0,
        'download',
        'windows',
    ]);
    catalog_sync_app($db, 'catalog_sync_pythonlab', 'PythonLab', [
        'Der interaktive Python-Trainer. Python von null an lernen – mit mitgeliefertem Python, Autovervollständigung und KI-Hilfe. Version 0.3.0: kompletter Kurs mit 28 Lektionen, 224 Übungen, 84 Quizfragen, 77 Begriffen und 75 freien Aufgaben.',
        'https://github.com/willigering/PythonLab/releases/latest/download/PythonLab-Setup.exe',
        '',
        'https://github.com/willigering/PythonLab',
        '/pythonlab/',
        'assets/uploads/pythonlab.png',
        1,
        0,
        'download',
        'windows',
    ]);
    catalog_sync_app($db, 'catalog_sync_jslab', 'JSLab', [
        'Der interaktive JavaScript-Trainer. JavaScript von null an lernen – mit mitgeliefertem Node.js, Autovervollständigung und KI-Hilfe. Version 0.2.0: kompletter Kurs mit 28 Lektionen, 224 Übungen, 84 Quizfragen, 73 Begriffen und 75 freien Aufgaben.',
        'https://github.com/willigering/JSLab/releases/latest/download/JSLab-Setup.exe',
        '',
        'https://github.com/willigering/JSLab',
        '/jslab/',
        'assets/uploads/jslab.png',
        1,
        0,
        'download',
        'windows',
    ]);
    catalog_sync_app($db, 'catalog_sync_desk_control', 'Desk Control', [
        'Virtuelle Desktops unter Windows 11 verwalten. Speichere deine Zuordnungen als Profil und verteile offene Fenster mit einem Klick.',
        'https://github.com/willigering/DeskRecall/releases/latest',
        '',
        'https://github.com/willigering/DeskRecall',
        '/deskcontrol/',
        'assets/uploads/desk-control.png',
        1,
        0,
        'download',
        'windows',
    ], '/deskrecall/');
    catalog_sync_app($db, 'catalog_sync_labsuite', 'DEV Suite', [
        'Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab, SQLLab, NetLab und LinuxLab.',
        'https://github.com/willigering/LabSuite/releases/latest/download/LabSuite-Setup.exe',
        '',
        'https://github.com/willigering/LabSuite',
        '/labsuite/',
        'assets/uploads/labsuite.png',
        1,
        0,
        'download',
        'windows',
    ]);
    // Einmalige, sichere Aktualisierung: nur den unveränderten Einfüge-Text von 0.1.0 ersetzen.
    // Admin-Änderungen und andere Felder bleiben unangetastet.
    catalog_update_description_if_stock(
        $db,
        'catalog_update_pythonlab_0_2_0',
        'PythonLab',
        'Der interaktive Python-Trainer. Python von null an lernen – mit mitgeliefertem Python, Autovervollständigung und KI-Hilfe. Version 0.1.0 mit Lektion 1, weitere folgen.',
        'Der interaktive Python-Trainer. Python von null an lernen – mit mitgeliefertem Python, Autovervollständigung und KI-Hilfe. Version 0.2.0: kompletter Kurs mit 27 Lektionen, 216 Übungen, 81 Quizfragen, 75 Begriffen und 75 freien Aufgaben.'
    );
    // Einmalige, sichere Umbenennung: nur den unveränderten Katalognamen SharpLab ersetzen.
    // Admin-Änderungen am Namen und alle anderen Felder bleiben unangetastet.
    catalog_rename_if_stock($db, 'catalog_update_csharplab_name', 'SharpLab', 'C#Lab', '/sharplab/');
    // Einmalig: nur die unveränderte Katalogzeile Lab Suite umbenennen und den alten Satz ersetzen.
    // Der Merker catalog_sync_labsuite bleibt gesetzt, damit kein zweiter Eintrag entsteht.
    catalog_rename_if_stock($db, 'catalog_rename_labsuite_devsuite', 'Lab Suite', 'DEV Suite', '/labsuite/');
    catalog_update_description_if_stock(
        $db,
        'catalog_update_labsuite_devsuite_text',
        'DEV Suite',
        'Die gemeinsame Zentrale für die IT-Lernprogramme. Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab und SQLLab. Version 0.1.0.',
        'Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab, SQLLab und NetLab.'
    );
    catalog_update_description_if_stock(
        $db,
        'catalog_update_labsuite_netlab_text',
        'DEV Suite',
        'Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab und SQLLab.',
        'Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab, SQLLab und NetLab.'
    );
    catalog_update_description_if_stock(
        $db,
        'catalog_update_labsuite_linuxlab_text',
        'DEV Suite',
        'Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab, SQLLab und NetLab.',
        'Installiert, öffnet und aktualisiert JSLab, PythonLab, C#Lab, SQLLab, NetLab und LinuxLab.'
    );
    catalog_update_description_if_stock(
        $db,
        'catalog_update_csharplab_1_0_28',
        'C#Lab',
        'Der interaktive C#-Trainer. Von Basics bis Profi – 27 Lektionen, 216 Übungen, Quiz und eingebauter Compiler.',
        'Der interaktive C#-Trainer. Von Basics bis Profi – 28 Lektionen, 224 Übungen, Quiz und eingebauter Compiler.'
    );
    catalog_update_description_if_stock(
        $db,
        'catalog_update_pythonlab_0_3_0',
        'PythonLab',
        'Der interaktive Python-Trainer. Python von null an lernen – mit mitgeliefertem Python, Autovervollständigung und KI-Hilfe. Version 0.2.0: kompletter Kurs mit 27 Lektionen, 216 Übungen, 81 Quizfragen, 75 Begriffen und 75 freien Aufgaben.',
        'Der interaktive Python-Trainer. Python von null an lernen – mit mitgeliefertem Python, Autovervollständigung und KI-Hilfe. Version 0.3.0: kompletter Kurs mit 28 Lektionen, 224 Übungen, 84 Quizfragen, 77 Begriffen und 75 freien Aufgaben.'
    );
    catalog_update_description_if_stock(
        $db,
        'catalog_update_jslab_0_2_0',
        'JSLab',
        'Der interaktive JavaScript-Trainer. JavaScript von null an lernen – mit mitgeliefertem Node.js, Autovervollständigung und KI-Hilfe. Version 0.1.0: kompletter Kurs mit 27 Lektionen, 216 Übungen, 81 Quizfragen, 72 Begriffen und 75 freien Aufgaben.',
        'Der interaktive JavaScript-Trainer. JavaScript von null an lernen – mit mitgeliefertem Node.js, Autovervollständigung und KI-Hilfe. Version 0.2.0: kompletter Kurs mit 28 Lektionen, 224 Übungen, 84 Quizfragen, 73 Begriffen und 75 freien Aufgaben.'
    );
}

/**
 * Insert one named catalogue row if the sync flag is unset and no row of that name exists.
 * An optional legacy detail URL migrates an existing row once. Sets the flag afterwards so later deploys stay put.
 *
 * @param list<string|int> $fields short_description, play_url, apple_url, source_url, details_url, icon, published, sort_order, status, category
 */
function catalog_sync_app(PDO $db, string $flagKey, string $name, array $fields, ?string $previousDetailsUrl = null): void {
    $flag = $db->prepare('SELECT value FROM settings WHERE key=?');
    $flag->execute([$flagKey]);
    if ((string)$flag->fetchColumn() === '1') {
        return;
    }

    // Rebrand the existing catalogue row so its visibility, order and ID are preserved.
    if ($previousDetailsUrl !== null) {
        $rename = $db->prepare(
            'UPDATE apps SET name=?, short_description=?, play_url=?, source_url=?, details_url=?, icon=?, category=?
             WHERE id=(SELECT id FROM apps WHERE details_url=? AND source_url=? ORDER BY id LIMIT 1)
             AND NOT EXISTS(SELECT 1 FROM apps WHERE name=?)'
        );
        $rename->execute([$name, $fields[0], $fields[1], $fields[3], $fields[4], $fields[5], $fields[9],
                          $previousDetailsUrl, $fields[3], $name]);
    }

    $insert = $db->prepare(
        'INSERT INTO apps(name, short_description, play_url, apple_url, source_url, details_url, icon, published, sort_order, status, category)
         SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM apps WHERE name=?)'
    );
    $insert->execute(array_merge([$name], $fields, [$name]));

    $db->prepare("INSERT INTO settings(key,value) VALUES(?,'1') ON CONFLICT(key) DO UPDATE SET value='1'")->execute([$flagKey]);
}

/**
 * Rename a catalogue app only if it still has the previous stock name and detail URL.
 * Sets a flag afterwards so later deploys never touch admin edits.
 */
function catalog_rename_if_stock(PDO $db, string $flagKey, string $fromName, string $toName, string $detailsUrl): void {
    $flag = $db->prepare('SELECT value FROM settings WHERE key=?');
    $flag->execute([$flagKey]);
    if ((string)$flag->fetchColumn() === '1') {
        return;
    }
    $upd = $db->prepare('UPDATE apps SET name=? WHERE name=? AND details_url=?');
    $upd->execute([$toName, $fromName, $detailsUrl]);
    $db->prepare("INSERT INTO settings(key,value) VALUES(?,'1') ON CONFLICT(key) DO UPDATE SET value='1'")->execute([$flagKey]);
}

/**
 * Update a catalogue description only if it still equals the previous stock text.
 * Sets a flag afterwards so later deploys never touch admin edits.
 */
function catalog_update_description_if_stock(PDO $db, string $flagKey, string $name, string $from, string $to): void {
    $flag = $db->prepare('SELECT value FROM settings WHERE key=?');
    $flag->execute([$flagKey]);
    if ((string)$flag->fetchColumn() === '1') {
        return;
    }
    $upd = $db->prepare('UPDATE apps SET short_description=? WHERE name=? AND short_description=?');
    $upd->execute([$to, $name, $from]);
    $db->prepare("INSERT INTO settings(key,value) VALUES(?,'1') ON CONFLICT(key) DO UPDATE SET value='1'")->execute([$flagKey]);
}
