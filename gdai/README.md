# GD AI Studio

Private Studio-Web-App unter [geringdigital.de/gdai/](https://geringdigital.de/gdai/).
Der Zugang erfolgt über ein gemeinsames Studiopasswort. Lege dafür ein eigenes,
langes Passwort fest. Die Medien und Projekte gehören zu diesem gemeinsamen Studio.

## Studiopasswort über GitHub einrichten

1. Im Repository unter [Actions Secrets](https://github.com/willigering/gering-digital/settings/secrets/actions)
   ein Repository-Secret namens `GDAI_STUDIO_PASSWORD` anlegen. Unter **Secret**
   das selbst gewählte Studiopasswort eingeben. PHP unterstützt hier bis zu 72 Bytes.
2. Unter [GD AI Studio Passwort](https://github.com/willigering/gering-digital/actions/workflows/gdai-password.yml)
   auf **Run workflow** klicken und den Branch `main` verwenden. Der Lauf
   speichert nur den Hash in der geschützten Serverdatei. Ein regulärer
   Website-Deploy kann die Datei ebenfalls erstmals anlegen, wenn das Secret
   bereits gesetzt ist.
3. Sobald der Lauf erfolgreich ist, das Studio öffnen und mit diesem Passwort
   anmelden. Das GitHub-Secret kann danach gelöscht werden. Beim erneuten Start
   mit einem neuen Secret ersetzt der Workflow das Studiopasswort und beendet die
   bisherigen Studio-Sitzungen.

Dieser Weg setzt den aktuellen Stand der Studio-Anmeldung auf dem Hosting voraus.
Ein bereits per Serverkonfiguration gesetztes Passwort hat Vorrang.

## KIE-Schlüssel über GitHub einrichten

Den KIE-Schlüssel als Repository-Secret `KIE_API_KEY` unter
[Actions Secrets](https://github.com/willigering/gering-digital/settings/secrets/actions)
hinterlegen. Unter [GD AI Studio KIE-Key](https://github.com/willigering/gering-digital/actions/workflows/gdai-kie.yml)
auf **Run workflow** klicken und `main` verwenden. Der Workflow prüft den
Schlüssel vom Webserver aus über den Guthabenendpunkt und speichert ihn in
`gdai-private/kie.key` außerhalb des öffentlichen Webverzeichnisses. Die Prüfung
startet keine Generierung. Zum Ersetzen eines Schlüssels das Secret aktualisieren
und den Workflow erneut starten.

## Hosting einrichten

PHP 8.2 oder neuer mit PDO SQLite, cURL und Fileinfo. Der Webserver muss
in `data/gdai/` schreiben können. Das vorhandene `data/` wird über die
Apache-Regeln vor HTTP-Zugriff geschützt. PHP-Uploads bis zur gewünschten
Dateigröße zulassen. Das Studio erlaubt höchstens 10 MB je Referenzbild.
Für mehrere Dateien muss `post_max_size` entsprechend größer sein.

1. Per SSH im **übergeordneten Ordner des öffentlichen Webverzeichnisses** den
   Ordner `gdai-private` anlegen. PHP muss diesen Ordner lesen können.
2. Auf dem Hosting eine Passwort-Datei mit PHP erzeugen. Das Passwort wird
   beim Tippen ausgeblendet und als Hash in der Datei gespeichert.

   ```bash
   umask 077
   mkdir -p gdai-private
   read -rs -p 'Studio-Passwort: ' studio_password
   printf '%s' "$studio_password" | php -r 'echo password_hash(stream_get_contents(STDIN), PASSWORD_DEFAULT), PHP_EOL;' > gdai-private/password.hash
   unset studio_password
   ```

3. In KIE AI einen eigenen Schlüssel für das Studio erstellen. Den Schlüssel
   als einzige Zeile in `gdai-private/kie.key` speichern. Die Datei über die
   Hosting-Oberfläche oder einen Editor auf dem Server erstellen.
4. Bei abweichenden Pfaden `GDAI_PASSWORD_FILE` und `GDAI_KEY_FILE` als absolute
   Pfade für PHP setzen. Alternativ können `GDAI_PASSWORD_HASH` und
   `KIE_API_KEY` direkt als Umgebungsvariablen gesetzt werden.
5. Die Seite öffnen und anmelden. Bei erfolgreicher KIE-Verbindung erscheint
   das aktuelle Guthaben oben rechts. Das Abrufen des Guthabens startet keine
   Generierung.

Manuell hinterlegte Zugangsdaten gehören außerhalb des Webroots. Das Studio
verweigert solche Konfigurationsdateien im öffentlichen Verzeichnis. Der GitHub-Lauf
legt seinen Passwort-Hash im gesperrten Serverordner `data/` ab. Die Umgebungsvariablen müssen PHP-FPM und einem optionalen
CLI-Aufruf zur Verfügung stehen. Bei einer Testdomain
`GDAI_PUBLIC_URL=https://test.example/gdai/` setzen, damit KIE seinen
Benachrichtigungseinstieg am richtigen Ort aufruft.

Für Aufträge prüft das Studio die offiziell dokumentierten Kosten von
Nano Banana 2 und Seedance 2.0 (Fast) als Schätzung. Andere Kosten werden
vor dem Start als unbekannt angezeigt. Der endgültige Preis ergibt sich
bei KIE. In KIE kann für den Schlüssel ein verbindliches Ausgabenlimit
gesetzt werden. Das Studio erzwingt keine eigenen Parallel-, Tages- oder
Credit-Limits mehr. Guthabenprüfungen, Schutz vor doppelten Aufträgen und
anbieterbedingte Limits bleiben bestehen.

In Projekte lassen sich sichtbare Dateien per Checkbox, Umschalt-Klick oder
Alle auswählen markieren, gesammelt verschieben, löschen oder als ZIP mit
Metadaten-JSON herunterladen. Der Verlauf kann ausgeblendet werden, ohne
Dateien, Auftragsmetadaten oder Verbrauchsdaten zu löschen. Die Zeit in den
Dateidetails bezeichnet den Start des zugehörigen Auftrags.

Für dauerhaftes Abrufen offener Aufträge bei geschlossenem Studio kann
das Hosting ergänzend alle zwei Minuten `php /absoluter/webroot/gdai/worker.php`
starten. KIE-Benachrichtigungen funktionieren auch bei geschlossenem Studio.
Die Oberfläche fragt offene Aufträge beim Besuch ebenfalls ab.

## Windows

In Edge lässt sich das Studio über **Apps → Diese Website als App installieren**
als PWA installieren. Für das native Fenster steht nach dem ersten
Windows-Release die Setup-EXE in den GitHub Releases bereit, erkennbar am Tag
`gdai-v…`. Das x64-Paket verwendet Microsoft Edge WebView2 und speichert
sein Profil lokal. Die Downloads landen über den Speicherdialog auf dem PC.
Projekte und Generierungen liegen auf dem Hosting.

Das Projekt in `windows/gdai/` verwendet Velopack. Der Installer installiert
pro Nutzer. Die App prüft beim Start und alle vier Stunden auf eine neue
Windows-Version und lädt sie automatisch. Beim Schließen wird eine
bereitstehende Version installiert. Änderungen auf der Website erscheinen
unabhängig von Updates der EXE. Für ein neues Windows-Release in der
Projektdatei `Version` erhöhen und den GitHub Workflow ausführen. Er verwendet
den Kanal `gdai-win-x64`. Das erste Setup ist ohne bereitgestelltes
Code-Signing-Zertifikat unsigniert und kann einen SmartScreen-Hinweis zeigen.

## Modelle und Verbrauch

Der Modellkatalog verwendet den offiziellen OpenAPI-Index von KIE für Bild,
Video, Sprache, Audio und Musik. Im Katalog sind auch Einträge mit
Dokumentationslink sichtbar, deren Aufgabenformat oder Ergebnis das Studio
noch nicht verarbeitet. Mit `python3 scripts/update_gdai_catalog.py`
(PyYAML) lässt sich die versionierte Liste aktualisieren.

Unter **Verbrauch** stehen Aufträge aus diesem Studio pro Tag und Modell.
Gemeldete Credits kommen aus KIE-Auftragsdetails. Schätzungen und Aufträge
ohne Rückmeldung erscheinen separat. Das KIE-Kontoprotokoll umfasst darüber
hinaus Nutzung außerhalb des Studios.

## Provider-Dokumentation

- [KIE Task-Status](https://docs.kie.ai/market/common/get-task-detail)
- [Nano Banana 2](https://docs.kie.ai/market/google/nanobanana2)
- [Seedance 2.0](https://docs.kie.ai/32356532e0)
- [Seedance-Kosten](https://kie.ai/seedance-2-0)
- [ElevenLabs V4](https://docs.kie.ai/market/elevenlabs/text-to-speech-v4)
- [Suno](https://docs.kie.ai/suno-api/generate-music/)

### Verständliche Modelleinstellungen

Die Oberfläche trennt technische API-Werte von deutschen Anzeigenamen.
Optionale fortgeschrittene Parameter lassen sich einklappen. Wertebereiche,
Vorgaben und die ursprüngliche Anbieterbeschreibung (bei künftigen
Katalogimporten) bleiben zugänglich. Fehlende Beschreibungen werden als
solche gekennzeichnet. Die ElevenLabs-Stimmen aus den von KIE dokumentierten
Listen haben Namen und verlinkte MP3-Hörproben; es werden keine neuen
Stimmen-IDs zu einem Modell hinzugefügt. Die Hörproben werden erst auf Klick
vom dokumentierten CDN geladen und lösen keinen Generierungsauftrag aus.

### Private ChatGPT-Anbindung (MCP)

`/gdai/mcp.php` stellt eine Kostenschätzung, das Starten eines ausdrücklich
freigegebenen Seedance-2.0-Mini-Auftrags und dessen Status bereit. Der Clip wird
im Studio archiviert. Das Status-Tool gibt einen Link zum Studio zurück.
Es gibt keine öffentliche Datei-URL und keinen GIF-Export aus dem MCP-Tool.

Die Anbindung ist ohne private Konfiguration deaktiviert. Das Studio
ist selbst der OAuth-Server. Es verwendet die vorhandene Anmeldung,
eine eigene Verbindungsfreigabe und Authorization Code mit PKCE S256.
Zugriffstokens gelten zwölf Stunden. Das Ändern des Studio-Passworts
oder des Client-Secrets macht sämtliche bisherigen Tokens ungültig.

Unter **Studio-Menü → ChatGPT verbinden** kann der Studio-Inhaber die
exakte Weiterleitungs-URL eintragen, sein Studio-Passwort bestätigen und
die Zugangsdaten erzeugen. Das Client-Secret erscheint einmalig. Zugangsdaten
direkt in die OAuth-Einstellungen von ChatGPT eintragen. Das Studio
speichert nur den Hash. Eine neue Einrichtung ersetzt den bisherigen
Studio-Client samt bestehenden Freigaben. Der Studio-Client erlaubt die
Dateiübernahme von den in der Anbindung hinterlegten ChatGPT-Dateihosts.

Für Hosting-Konfigurationen mit weiteren Dateihosts steht alternativ die
unten beschriebene private Konfigurationsdatei zur Verfügung. Sie hat
Vorrang vor der Einrichtung im Studio.

Eine zufällige Client-ID und ein mindestens 32 Byte langes zufälliges
Client-Secret außerhalb der Website erzeugen. Das Secret wird in
ChatGPT bei der OAuth-Verbindung hinterlegt. In der privaten
Datei liegt nur sein SHA-256-Hash. Die exakte ChatGPT-Weiterleitungs-URL
aus der Plugin-Konfiguration übernehmen.

Konfiguration als private `chat-mcp.json` neben `kie.key` oder über
`GDAI_CHAT_CONFIG_FILE` außerhalb des Webroots hinterlegen. Die Felder:

- `client_id`: Zufällige Client-ID mit 8 bis 80 Zeichen.
- `client_secret_hash`: Klein geschriebener hexadezimaler SHA-256-Hash.
- `redirect_uri`: Exakte OAuth-Weiterleitungs-URL aus der ChatGPT-Konfiguration.
- `file_hosts`: Optionale zusätzliche, exakte, kleingeschriebene Dateihosts. Die
  eingebauten ChatGPT-Dateihosts sind immer verfügbar. Weiterleitungen
  unterliegen derselben Prüfung.
- `max_credits`: Obergrenze für die geschätzten KIE-Credits pro Start.

Als MCP-URL `https://geringdigital.de/gdai/mcp.php` und OAuth mit
statischer Client-ID und Client-Secret einrichten. Die OAuth-Metadaten
liegen unter `/.well-known/oauth-authorization-server/gdai`.

Der Scope lautet `gdai.video`. Freigabe und Limit beziehen sich auf die
Schätzung, da KIE den tatsächlichen Preis abrechnet. Der vorhandene KIE-Key
bleibt serverseitig. KIE-Tarif für 480p ohne Video-Referenz: 3,8 Credits pro
Sekunde, siehe [Preise](https://kie.ai/seedance-2-0-MINI). Bei Änderungen
Tarif in `chat-tools.php` aktualisieren.
