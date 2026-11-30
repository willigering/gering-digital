# Netcup-Umzug

## Stand
Dateisicherung und Erstupload wurden vom Nutzer ausgeführt. Live-Abnahme steht aus.
PHP der Website: 8.3 laut Panel. SSH-CLI: 8.6 laut Ausgabe.

## Umfang
Netrix, Tick-it und My Ground werden nicht übernommen. MySQL für diese Apps entfällt.
Keine Löschung bei STRATO oder im Repository. Bereits hochgeladene Kopien auf netcup
vor öffentlicher Freigabe außerhalb von httpdocs archivieren und Katalogeinträge deaktivieren.

## Deployment
Der neue Workflow deploy-netcup.yml startet ausschließlich manuell, in der GitHub-Umgebung netcup.
Benötigte Secrets: NETCUP_HOST, NETCUP_USER, NETCUP_SSH_KEY, NETCUP_KNOWN_HOSTS,
NETCUP_REMOTE_PATH; optional NETCUP_PORT und NETCUP_KEY_PASSPHRASE.
Ziel: /hosting257326.a9814.netcup.net/httpdocs. Hostschlüsselprüfung bleibt aktiv.
Nur versionierter Code wird hochgeladen; Daten, Uploads und die ausgeschlossenen Apps bleiben ausgenommen.
Remote-Dateien werden nicht gelöscht. Vorhandener STRATO-Workflow bleibt erhalten.

## Noch zu prüfen
- Gültiges TLS-Zertifikat; alternativ eigene Test-Subdomain mit DNS auf netcup.
- Dateirechte: httpdocs durchsuchbar, .htaccess lesbar; keine pauschalen rekursiven Freigaben.
- Standard-index.html außerhalb des Webroots archivieren, falls sie index.php überlagert.
- SQLite-Dateien aus der vollständigen Sicherung auf Integrität und erwartete Datensätze prüfen.
- PHP-Web-Erweiterungen pdo_sqlite, sqlite3, mbstring, openssl, fileinfo, zip, gd nach tatsächlicher Nutzung prüfen.
- Login, Lernstände, XP, Homework, Uploads und Downloads über HTTPS testen.
- Kontaktformular-Mailversand und externe SMTP-Verbindung testen, ohne unaufgeforderte Nachrichten zu senden.
- Schlussabgleich der auf STRATO seit der Sicherung geänderten Daten vor DNS-Umschaltung.
- E-Mail-Postfächer und DNS erfassen; Transfer erst nach erfolgreicher Abnahme.

## Prüfung dieser Vorbereitung
YAML und eingebetteter Python-Code werden lokal syntaktisch geprüft.
Kein netcup-SSH-Zugang in dieser Ausführungsumgebung; noch kein Deployment ausgeführt.
