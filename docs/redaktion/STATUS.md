# Redaktionsstand: Sprache und Humor

Dieser Stand beschreibt die Repository-Fassungen. Ob dieselben Fassungen im Admin installiert und öffentlich ausgeliefert sind, ist hier **nicht nachgewiesen**. Keine vollständige Überarbeitung oder Live-Prüfung behaupten, bevor sie erfolgt ist.

## 26.11.2026 – B2 Netzwerkgrundlagen: Lehrtexte überarbeitet; Richtig/Falsch-Sprüche seltener

**Auftrag (Willi):** Module sprachlich komplett überarbeiten, beginnend mit einem Modul nach Wahl. Innerhalb der Module sachlich, verständlich, mit anschaulichen Beispielen und guten Erklärungen. Der Witz in der Modulauswahl bleibt. Die Richtig/Falsch-Sprüche sollen nur etwa jedes fünfte Mal kommen. Das Design bleibt unverändert.

**Gewähltes Modul: B2 `netzwerke-sprint.html` („Jetzt ma Router bei die Switche!“).** Die Lektionen lasen sich wie ein Lehrbuch (Definition vor Situation).

Überarbeitet (nur Inhalte, keine Überschriften):
- Alle 37 Lektionen im Nachschlagwerk (Kapitel 1–9): Jede beginnt mit einem konkreten Beispiel, danach kurze Erklärung (Listen statt Textblöcken), Fachbegriffe an der Stelle erklärt, am Ende „Merke“, Falle oder Hinweis. Tabellen, Rechenbeispiele und Fachaussagen unverändert übernommen.
- Neun Kapiteleinleitungen sachlich und ohne Gag neu geschrieben.
- Lernpfad: Einstiegstexte aller zehn Stufen als kurze Absätze (Beispiel, Erklärung, Aufbau). Schritte, Merksätze, Aufgaben und Lösungen unverändert.
- Der Aufbau in Absätzen ist über einen kleinen Anpassungsschritt im Renderer möglich (Einstieg wird nur dann zusätzlich in `<p>` gesetzt, wenn er nicht schon mit `<p>` beginnt). Kein CSS geändert.

Gemeinsame Rückmeldungen (`tools/module-wrong-answer.js`, in allen 13 Moduldateien eingebettet): Witzige Sprüche erscheinen nur noch mit 20 % Wahrscheinlichkeit (1:5), sonst eine kurze sachliche Zeile („Nicht ganz.“, „Richtig gelöst.“ usw.). Der Spruchvorrat und die Bewertung sind unverändert. Tests angepasst: `module_wrong_answer_test.cjs` (Häufigkeit ≈ 20 %, keine direkt wiederholte Sachzeile), `module_wrong_answer_browser.cjs`.

Geprüft: Skriptsyntax; B2 im Browser bei 1280 und 390 px ohne Konsolenfehler, ohne seitlichen Überlauf, Stufe 1 ohne leere Absätze; `module_wrong_answer_test.cjs`, `module_wrong_answer_browser.cjs`, `module_design_browser.cjs`, `module_entry_test.cjs`, `bundled_module_delivery_test.php`. Fachliche Neuprüfung der umformulierten Lektionen durch Lesen gegen das Original; keine Fachaussage geändert.

**Offen (nicht als erledigt darstellen):** Aufgabentexte, Tooltips, Hinweise, Lösungswege und Laborbeschriftungen von B2 sind noch nicht überarbeitet. Alle anderen Module sind unverändert. Humor-Abnahme durch Willi, Merge und Live-Prüfung stehen aus.

## 10.11.2026 – Spickzettel: ursprüngliche Klausurvorlage und mobiles Wischen

- Alle zwölf Themenblätter verwenden wieder die kantigen Lesekarten und die dauerhaft erreichbare Sprungleiste der früheren `cheat-sheet.html` (Stand `0a9262c`). Desktop: zweispaltige Abschnitte; Fragen als lesbarer Bereich in zwei/drei Spalten. Mobil bis 900 px: native horizontale Scroll-Snap-Seiten, aktive Navigation, Seitenzähler und passende Höhe je Abschnitt. Die Leiste selbst lässt sich ebenfalls horizontal verschieben.
- Tabs sind anklickbar, mit Pfeiltasten/Home/End bedienbar und per Fragment direkt adressierbar. Inaktive mobile Abschnitte sind nicht fokussierbar. ResizeObserver passt die Höhe nach Textumbruch an; der Druckstil zeigt alle Abschnitte und Fragen. Thematische Parallaxtexturen, alle Inhalte und Links erhalten; keine redaktionelle oder fachliche Änderung.
- Geprüft: JS-Syntax; beide Node-Prüfblöcke aus `cheat-sheets-deploy.yml` erfolgreich (zwölf Blätter, 576 Q&A, Unterrichtsmaterial). Browser: Desktop sowie 390-/360-px-Frames; kein horizontaler Seitenüberlauf, Tabklick, horizontales Scrollen mit synchroner aktiver Navigation, 48 Fragen im mobilen Fragen-Tab und dynamische Höhe erfolgreich. Touch-Geste auf echtem Smartphone und physischer PDF-Ausdruck nicht geprüft. CI/STRATO-Deployment zum Commit-Zeitpunkt noch ausstehend.

## 09.11.2026 – Startseite: Highscore vor Spickzetteln & Unterrichtsmaterial

- Startseite `dau-to-pro/index.php`: Highscore-Sektion unmittelbar nach der Modulübersicht, vor den zwölf Spickzetteln und dem eingeklappten Unterrichtsmaterial; deutlichere Ranglistenfläche mit bestehendem Opt-in-/Privatsphäre-Verhalten.
- `support-serviceanfragen.html`: sechs bestehende Kapitel in drei jederzeit erreichbare Reiter (je zwei Kapitel) überführt; Kapitel nicht länger per Haupt-Akkordeon verschachtelt. Die 24 ausklappbaren Wissensantworten und vorhandenen Praxisfälle bleiben unverändert.
- Kapitelkarten wie bei `Kein Ticket ohne Plan` sticky überlappend; dynamischer Topversatz bei langen Inhalten; auf schmalen Bildschirmen/reduzierter Bewegung statisch. Suchfeld filtert themenübergreifend. Reiter und Zustandswechsel bleiben über Tastatur und Direktlinks erreichbar.
- Thematische Hintergründe aus dem auf `main` vorhandenen Ordner `assets/dau-backgrounds` (`network-ports`, `server`, `circuit-signal`) ausschließlich als Parallaxebene hinter den Karten. Ein anderer explizit als Grok-Unterrichtsmaterial-Ordner gekennzeichneter Hintergrundordner war auf `main` nicht vorhanden.
- Vorab geprüft: Dateistruktur, Abschnittsreihenfolge, sechs Kapitel, 24 Antworten, drei Reiter, relative BG-Dateipfade. Browserregression `tests/unterricht_support_browser.cjs` und JS-Syntaxprüfung in `xp2.yml` integriert; Laufstatus erst nach PR-Checks. **Live-Auslieferung noch nicht bestätigt.**

| Modul | Datei | Redaktionsstand | Nächster Umfang |
| --- | --- | --- | --- |
| B5 Netzwerkdienste | `b5-netzwerkdienste.html` | Erneuter vollständiger Humor-Durchlauf am 05.11.2026; lokal fachlich und technisch geprüft, siehe Protokoll | Automatische Prüfungen, Merge und Live-Abnahme dieses Durchlaufs |
| A1 Zahlensysteme | `a1-zahlensysteme.html` | Workflow gilt; vollständiger Durchlauf offen | Alle Textbereiche nach Workflow |
| B1 OSI | `osi-sprint.html` | Lehrtexte und Aufgaben redigiert, Generatorvergleich bestanden | Browserprüfungen und öffentliche Auslieferung bestätigen |
| B2 Netzwerke | `netzwerke-sprint.html` | Workflow gilt; vollständiger Durchlauf offen | Alle Textbereiche nach Workflow |
| B3 Subnetting | `subnet-sprint.html` | Lehrtexte und Aufgaben redigiert, Generatorvergleich bestanden | Browserprüfungen und öffentliche Auslieferung bestätigen |
| D1 Datenschutz | `d1-datenschutz.html` | Workflow gilt; vollständiger Durchlauf offen | Alle Textbereiche; rechtliche Bedingungen und Ausnahmen erhalten |
| D2 IT-Sicherheit | `d2-it-sicherheit.html` | Workflow gilt; vollständiger Durchlauf offen | Alle Textbereiche; Bedrohungs-/Schutzbegriffe sauber unterscheiden |
| B4 IPv6 | `b4-ipv6.html` | Workflow gilt; vollständiger Durchlauf offen | Alle Textbereiche; Regeln und Sonderfälle erhalten |
| CS1 C# | `cs1-csharp.html` | Am 09.11.2026 neu aufgebaut als „Compiler sagt nein“ (Einstieg in die Programmierung). Neue Kapitel 1–6 und 10 vom Autor geschrieben, Kapitel 7–9 aus dem Vorgänger übernommen. Code und alle Behauptungen über Compilerfehler und Ausnahmen mit dem C#-Compiler geprüft. Willis Humor-Abnahme offen | Vorstellung bei Willi, danach Merge und Live-Prüfung |
| CS2 C# (geparkt) | `tools/build-cs2.py` | Bisheriges C#-Modul bis 09.11.2026, nicht veröffentlicht, auf der Plattform vollständig ausgeblendet | Überarbeitung als „C# für Fortgeschrittene“ nach Vielfaltsregel |
| F2 Kalkulation | `f2-kalkulation.html` | Workflow gilt; vollständiger Durchlauf offen | Alle Textbereiche; Zahlen, Einheiten und Kalkulationsreihenfolge erhalten |
| W4 Unternehmensformen & Märkte | `w4-unternehmen.html` | Neu erstellt (09.11.2026); alle Lektionen und je eine Aufgabe jedes Typs vom Autor gelesen, Rechtsstand inkl. MoPeG geprüft, Willis Humor-Abnahme offen | Humor-Abnahme durch Willi, öffentliche Auslieferung prüfen |

Weitere Module beim Anlegen oder beim nächsten Bestandsabgleich ergänzen. Diese Tabelle ist eine Arbeitsliste, kein Beleg für den Live-Veröffentlichungsstatus.

## Erster Durchlauf: B5-Beispiel (03.11.2026)

- Ausgangspunkt: Nutzer beanstandet die abstrakte Gegenüberstellung von Dateiübertragung und Live-Sprache sowie konstruierte Witze.
- Einstieg in Lernpfad und Nachschlagwerk identisch vereinfacht. Dateivollständigkeit und rechtzeitige Sprache werden ausdrücklich erklärt. Die Formulierung sagt nun, dass verspätete Sprachdaten verworfen werden können; sie behauptet nicht, ein reales Telefon würde alte Wörter nachträglich einspielen.
- Eine kurze Datei-Pointe als redaktioneller Vorschlag eingesetzt. Witz bleibt Geschmackssache und kann nach Willis Rückmeldung entfernt werden.
- 21 Feedbacktexte in drei Pools überarbeitet. Unverständliche Bilder wie ein Lease im Kopf oder applaudierende Kabel durch kurze Rückmeldungen ersetzt. Keine Zufalls-Schimpfwörter, die unabhängig vom Kontext auftauchen.
- Umfang bewusst begrenzt: übrige B5-Texte und andere Module sind noch nicht vollständig redigiert.
- Prüfungen: siehe PR. Fachregeln, Lösungen, IDs, Speicherpräfixe und Bewertungen bleiben bei dieser Redaktion unverändert.
- Merge und öffentliche Auslieferung sind erst nach tatsächlicher Durchführung als erledigt einzutragen.


## Vollständiger B5-Inhaltsdurchlauf (03.11.2026)

Geprüfter Umfang: alle zehn Lernpfad-Lektionen und Nachschlagekapitel einschließlich Beispielen, Rechenschritten, Fallen und Laboren; alle 50 Generator-Typen mit ihren Fallvarianten, sichtbaren Fragen, vereinfachten Tooltips und Lösungen; zehn Themenhinweise; Feedback- und Notentexte sowie Sprint-/Prüfungsregeln. Bereits klare Texte und die Beispielrechnungen wurden erhalten. Keine fachliche Neuentwicklung und keine neuen Aufgaben.

Überarbeitet: insbesondere abstrakte Fachsprache (Bytestrom, Nachrichtengrenzen, Flags, Rebinding, DNS-Zone, Cache, API und Integrität). Passende kurze Pointen in den Erklärungen; eine situationsbezogene derbe Telnet-Pointe. Unverständliche IT-Metaphern und unterstelltes Schummeln bei einem Tabwechsel entfernt.

Nutzergrenzen: sämtliche vorhandenen HTML-Überschriften, Stufentitel, Labortitel, Typ-IDs und Labels bleiben gleich. Der zusätzliche Darstellungsauftrag ändert nur `letter-spacing` der großen Hero-Überschrift von -0,055 em auf +0,03 em, damit die T in BITTE nicht mehr aneinanderkleben.

Downloadname: **Port 80, bitte kommen.html**. Technischer Repository-Pfad und Modul-URL bleiben erhalten. Die Regel „nur Inhalte, keine Überschriften; Downloadname wie Haupttitel“ ist in AGENTS.md, Projektanleitung und Redaktionsworkflow dauerhaft festgehalten.

Technisch geprüft: 50.000 Aufgaben gegen identisch gesetzte Zufallsfolgen der vorherigen Fassung verglichen. Lösungen, Antwortarten, Alternativantworten, Einheiten und Rundungsvorgaben unverändert. Alle Musterantworten werden weiterhin akzeptiert. Skriptsyntax und unveränderte Überschriften separat geprüft. Browserabnahme prüft Lernpfad, Training, alle Prüfungsgrößen, Tabwechsel und 1440/390/320 px.

Humor bleibt eine redaktionelle Einschätzung. Willis Rückmeldung ist die abschließende Stilkontrolle. Kein Live-Update behaupten, solange die öffentlich ausgelieferte Modulversion nicht geprüft wurde.


## Übungsfokus als Standard aufgenommen (03.11.2026)

Willi hat den B5-Effekt abgenommen und die Aufnahme in den Workflow beauftragt. Projektanleitung, Redaktionsworkflow und AGENTS.md schreiben ihn für neue Module und den nächsten Durchlauf bestehender Module vor: gemeinsamer Fade von Blur, Abdunklung, reduzierter Helligkeit und Sättigung; Aufgabe und Rückweg bleiben scharf. Enthalten sind Referenzwerte, Fokus-/Scrollverhalten, Bereichswechsel, schnelle Richtungswechsel, mobile Abnahme und reduzierte Bewegung.

PR #76 hat den Fokusdialog in alle neun bestehenden Moduldateien übernommen und die gemeinsamen Modul- und Browsertests erweitert. Die veralteten B5-Einzellösungen und ihre testspezifischen Selektoren werden nicht erneut eingespielt. B5-Textredaktion und die neuere Fokusfunktion werden auf dem aktuellen `main` gemeinsam integriert; öffentliche Auslieferung ist erst nach erfolgreicher Deploymentprüfung bestätigt.

## Zusammenführung der Lehrtexte und Fortschrittskacheln (04.11.2026)

Die neueren Lektionseinstiege und das Rechnerdesign aus der veröffentlichten Fassung wurden bei Überschneidungen beibehalten. Ergänzt wurden weitere Aufgaben- und Erklärungstexte in A1 und B1 sowie Willis gewünschte Formulierung in B5. Die vollständige redaktionelle Durchsicht aller Aufgabenvarianten und Inhaltsbereiche bleibt außerhalb von B5 offen.

Die Modulübersicht zeigt angemeldeten Lernenden den persönlichen Lernpfad, Prüfungsbestwerte und freigeschaltete Achievements. Historische Fortschrittsdaten fließen ein.

## B3 Subnetting – Wer teilt, gewinnt

- Überarbeitet: Einstieg, Einleitungen aller zehn Lektionen und Nachschlagekapitel, ausgewählte Fragen, Lösungshinweise und Rückmeldungen sowie Trainings-, Prüfungseinstieg und Modulbeschreibung. Bestehende Rechenbeispiele und Aufgabengeneratoren fachlich beibehalten.
- Ergänzt: Kapiteltexte und Rechenbeispiele, Laboranweisungen, weitere Aufgabenstellungen, Hinweise und Fehlerdiagnosen.
- Lokal geprüft: Syntax und identische HTML-Überschriften. 58.000 Aufgaben aus allen 58 Typen mit gleicher Zufallsfolge verglichen. Aufgabenschlüssel, Antwortformate, Lösungen, Auswahloptionen, Punkte und AND-Zwischenfelder stimmen überein. Browserabnahme und öffentliche Auslieferung stehen noch aus.

## B1 – Easy OSI for FISI

- Redigiert: Lektionen, Nachschlagewerk, Beispiele, Laboranweisungen, Aufgabenformulierungen, Lösungshinweise und Rückmeldungen. Ein erfolgreicher Ping wird als Nachweis der IP-Erreichbarkeit für den konkreten Test beschrieben.
- Lokal geprüft: JavaScript-Syntax, Überschriften und 40.600 generierte Aufgaben aus 58 Typen. Aufgabenschlüssel, Antwortarten, Lösungen, Optionen und Punkte stimmen mit der Ausgangsfassung überein.

## B3 – Humor und Sprache nach Willis Rückmeldung (04.11.2026)

- Zehn Lektionseinstiege gestrafft, Nachschlagekapitel und ausgewählte Labortexte, Aufgabenformulierungen, Hinweise und Lösungsrückmeldungen überarbeitet. Die freigegebenen Pointen zum Broadcast und zum zu kleinen /28 stehen im Lernpfad und im Nachschlagwerk. Trainings- und Prüfungstexte, Ergebnisrückmeldungen und Kartenbeschreibung auf denselben Ton abgestimmt.
- Fachlich präzisiert: IPv4-Link-Local kann bei automatischer Konfiguration auf eine ausgebliebene DHCP-Zuweisung hinweisen. Für die direkte Zustellung müssen sich beide Geräte gegenseitig als lokal einstufen.
- Lokal geprüft: Skriptsyntax und identische HTML-Überschriften. 58.000 Aufgaben aus allen 58 Typen mit identischer Zufallsfolge verglichen. Schlüssel, Antworten, Antwortformate, Auswahloptionen, Punkte und AND-Zwischenfelder sind identisch. Musterantworten für die Eingabefelder wurden akzeptiert. Lokale Browserprüfung durch fehlgeschlagenen Chromium-Download blockiert. Die öffentliche URL lieferte vor der Änderung den bisherigen Text aus.



## 05.11.2026 – Klausurvorbereitung zur Begutachtung
Neues Spezialmodul mit 415 Fragen und 43 Nachschlageabschnitten, einschließlich vollständigem IPv4-Subnetting. Eigenständige HTML-Datei, gemeinsamer Fokus/Rechner/Handy-Baustein, dezentes Parallax und zentrale Konto-/Achievement-Registrierung vorbereitet. Verständlichkeit, Fragen/Lösungen und situationsbezogenen Humor getrennt geprüft. Keine Liveveröffentlichung: Willi möchte die Datei zuerst begutachten. Tatsächliche Testergebnisse im PR beachten.

## B5 – vollständiger erneuter Humor-Durchlauf (05.11.2026)

- Gelesen: Einstieg, alle zehn Lektionen und die identischen Nachschlagekapitel, Beispiele, Fallen, zehn Labore, sämtliche 50 Aufgabentypen mit festen Fallvarianten, vereinfachte Fragen, Hinweise, Trainings- und Prüfungstexte, Ergebnisrückmeldungen und Achievement-Texte. Bereits klare Fragen, Rechenschritte und die von Willi bestätigte Pointe zur halben Datei bleiben erhalten.
- Überarbeitet: 82 gezielte Ersetzungen an 107 Textstellen, dazu neue Erfolgs-, Fehler-, Meisterungs- und Notenrückmeldungen. Konkreter Humor zu RST gegenüber Timeout, DHCP-Angebot gegenüber Zuteilung, DNS-Cache, Ports, NAT, ARP, Ping, HTTPS und Telnet. Keine persönliche Abwertung; Prüfungsfragen bleiben sachlich eindeutig. Humor und Fachinhalt wurden in getrennten Lesedurchgängen geprüft.
- Beispiele: Aus „Ein ausbleibendes Paket wäre dagegen ein Timeout, kein RST“ wird zusätzlich „Eine klare Absage und betretenes Schweigen sind auch im Mitschnitt verschieden.“ Beim DNS-Cache: „Der Speichern-Knopf löscht nicht sämtliche Caches der Welt.“ Telnet erklärt erst die lesbaren Anmeldedaten und danach: „Ein anderer Port zieht ihm nichts an.“
- Veröffentlichung umfasst auch die Modulauswahl: B5 aus der bisherigen Liste „Bald verfügbar“ genommen und Karten-/Manifestbeschreibung auf den Modulton abgestimmt. Achievement-Namen, IDs, Bedingungen und XP erhalten; nur drei Rätseltexte neu formuliert.
- Lokal geprüft: JavaScript-Syntax; sämtliche HTML-Überschriften unverändert; alle zehn Lernpfad-/Nachschlagtexte stimmen überein. 50.000 Aufgabenpaare mit derselben Zufallsfolge verglichen: Antwortschlüssel, Formate, Einheiten, Aliase, IDs, Stufen und Labortitel identisch; sämtliche Musterantworten akzeptiert. Bestehender B5-Browsertest bestanden: weitere 50.000 Generatoraufrufe, Lernpfad-Meisterung, 20 Trainingsantworten, drei vollständige Prüfungen, 10 Labore, Abgabe bei Seitenwechsel und Darstellung bei 1440/390/320 px. Keine Skriptfehler oder externen Modul-Anfragen.
- PHP-/Konto-/XP-Prüfungen laufen über die bestehenden GitHub-Checks. Merge und öffentliche Auslieferung dieses Durchlaufs sind mit diesem Eintrag noch nicht als erfolgt behauptet.


## 05.11.2026 – Fehlantwort-Sprüche in allen Modulen

- Umfang: alle zehn Module aus dem Manifest (A1, OSI, Subnetting, Netzwerkgrundlagen, D1, D2, B4, B5, F2 und Klausurvorbereitung). Die 50 ausdrücklich gewünschten Klausur-Sprüche wortgleich als gemeinsamen Vorrat übernommen. Eigene alte Fehlerspruch-Listen ersetzt; F2-Builder mitgezogen.
- Anzeige in Lernpfad, freiem Training, Kurz-Checks, Zuordnungen und nach Prüfungsabgabe. Lösung und Erklärung erhalten; ungültige/unvollständige Eingaben lösen weiterhin keine gewertete Fehlantwort aus. Keine Aufgaben, richtigen Antworten, Punkte, Speicherformate oder Überschriften geändert.
- Technisch: gemeinsamer Mischbeutel ohne Wiederholung vor allen 50 Einträgen und ohne unmittelbare Wiederholung am Beutelübergang. Eigenständige HTMLs enthalten den Baustein; Servereinbindung aktualisiert ihn auch bei älteren importierten Modulen.
- Lokal bestanden: 100 vollständige Mischbeutel, erneute Einbindung, alle zehn HTML-Einbindungen und sämtliche eingebetteten JavaScript-Syntaxprüfungen. Browser-/PHP-/GitHub- und Live-Ergebnisse werden nach der tatsächlichen Prüfung ergänzt.

- Veröffentlichungsblocker behoben: Sechs kurze Multiple-Choice-Fälle in A1 hatten keinen `plain`-Text; je eine einfach formulierte Zweiterklärung ergänzt. Dadurch ist das Fragezeichen auch bei diesen zufällig gezogenen Aufgaben vorhanden. Bestehender Handytest über alle zehn Module bei 360/390 px lokal bestanden.
- GitHub-Abnahme im ersten PR-Durchlauf bestanden: neue Browserprüfung aller zehn Module mit echten Fehlantworten bei 1440/390 px sowie PHP-/Konto-/Auslieferungsprüfungen und XP-Regression. Die B5-Sonderprüfung scheiterte bereits bei der Installation, weil das unversionierte Playwright eine noch nicht verfügbare `playwright-core@1.65.0` verlangte. Sie verwendet nun wie die übrigen Modulprüfungen die feste Version 1.62.1. Vollständiger neuer PR-Durchlauf und Veröffentlichung bleiben bis zum Ergebnis offen.

## 05.11.2026 – 85 neue Fehlantwort-Sprüche, noch nicht aktiv

- Willi hat 15 Sprüche sprachlich abgestimmt, dazu kommen 70 weitere im Muster „Falsch. + Zusatz“. Alle 85 stehen im gemeinsamen Baustein `tools/module-wrong-answer.js` und in allen zehn Modulen.
- Status: bewusst inaktiv (`NEW_QUIPS_LIVE = false`). Lernende sehen weiter die bisherigen 50 Sprüche. Auftrag: mergen ja, noch nicht live. Der Merge-Commit trägt `[skip ci]`, damit dieser Push keine Veröffentlichung auslöst.
- Dazu 33 Sprüche für richtige Antworten („Richtig. + Zusatz“) hinter demselben Schalter. Bis dahin zeigt jedes Modul nur seine eigene Liste; nach dem Aktivieren kommen die 33 zur jeweiligen Modulliste dazu.
- Aktivieren: Schalter in `tools/module-wrong-answer.js` auf `true` setzen, Baustein in alle Module übernehmen und regulär mergen. Die alten 50 Sprüche bleiben dann erhalten; der Vorrat wächst auf 135.
- Achtung: Der nächste reguläre Push auf main lädt auch diese Dateien hoch und löst bei den Modulen den Update-Hinweis aus, die Sprüche bleiben dabei aber inaktiv.

## 05.11.2026 – Humor-, Verständlichkeits- und Fachdurchlauf über neun Module

- Umfang: A1, OSI, Subnetting, Netzwerkgrundlagen, D1, D2, B4, B5 und F2. Die Klausurvorbereitung ist unverändert. IPv6, Datenschutz und Netzwerkgrundlagen wurden danach auf Willis Wunsch freigeschaltet. Guter vorhandener Humor blieb erhalten, schwache oder unklare Pointen wurden ersetzt.
- Gelesen: A1 und OSI (Nachschlagwerk, Stufen, Rückmeldungen und viele, nicht alle Aufgabentexte), F2 (alle Lehrinhalte, je eine Aufgabe jedes Typs), D2 (Stufen, Rückmeldungen und viele, nicht alle Aufgabentexte). Ein lückenloser Durchlauf aller Aufgabentexte steht aus.
- Teilweise gelesen: Subnetting, Netzwerkgrundlagen, D1, B4 und B5 nur Stufeneinstiege, Rückmeldungen und Stichproben erzeugter Aufgaben. Ihre Nachschlagekapitel und nicht gezogene Fallvarianten sind in diesem Durchlauf nicht vollständig gelesen und bleiben offen.
- Fachlich korrigiert: OSI „UDP schneller“ entfernt, B5 Port-Definition (Nummer statt Endpunkt je Verbindung), Grammatik generierter Aufgaben in F2, Subnetting und B4, Tippfehler in D2.
- Geprüft: `tests/redaktion_vergleich.cjs` gegen afebd61 für alle neun Module, Überschriften, IDs, Lösungsschlüssel und Antworten gleich. Auf Willis Wunsch „alles veröffentlichen“ sind die neuen Sprüche mit `NEW_QUIPS_LIVE = true` aktiv.

## 06.11.2026 – Zweite Humor-Runde über alle neun Module

- Willi: Die erste Runde war zu dünn. Deshalb weitere Pointen vor allem in den Erklärungen nach einer Antwort: F2 22, B4 11, D2 12, D1 11, A1 7, B5 7, Netzwerke 4, OSI 4, Subnetting 1.
- Richtig-Sprüche kommen immer aus der gemeinsamen Liste, die 50 alten Falsch-Sprüche bleiben auf Willis Wunsch.
- Gelesen wurde dafür eine erzeugte Aufgabe je Typ, in mehreren Modulen nur jeder zweite oder dritte Typ. Die Nachschlagekapitel von Subnetting, Netzwerkgrundlagen, D1, B4 und B5 sind weiterhin nicht vollständig gelesen.

## 06.11.2026 – A1 als Muster für den Spielmodus

- A1 hat jetzt einen Szenensatz vor jeder Aufgabe, konkrete Beispiele im Fragezeichen und im Hinweis sowie Leuchteffekte, Serie und Rekord (`tools/module-game.css`, `tools/module-game.js`).
- Lösungen und Überschriften sind per Vergleichstest unverändert. Willi testet das Muster, erst danach folgen andere Module.

## 06.11.2026 – Modulstapel und weniger direkte Wiederholungen

- Startseite: Ab 900 px Breite schieben sich die Dreierreihen beim Scrollen übereinander (`dau-to-pro/site.js`, `style.css`). Bei 10 Modulen braucht die Übersicht 1.409 statt 2.116 px Scrollstrecke, bei 24 Modulen 2.267 statt 4.256 px. Auf Handy, ohne JavaScript und bei reduzierter Bewegung bleibt das Raster.
- A1, OSI, Subnetting, Netzwerke: Ein Unterthema kommt erst wieder, wenn bis zu drei andere dran waren. Gemessen in Stufen: direkte Wiederholung des Unterthemas vorher 26 bis 36 %, danach 0 % (Netzwerke 10 %, wo Stufen nur wenige Unterthemen haben).
- Offen: inhaltliche Prüfung aller Fragen auf Sinngleichheit, Kompetenzmix, verratene Antworten und schwache Distraktoren; dieselbe Auswahl-Logik in D1, D2, B4, B5, F2 und C#, die eigene Generatoren haben.


## 09.11.2026 – CS1 „Compiler sagt nein“ und Regel zur Aufgabenvielfalt

- Anlass: Willi bemängelte im alten C#-Modul Lernpfade mit immer gleichen Fragen und anderen Werten. Messung vorher: Stufe 3 bestand zu 100 % aus „Was gibt der Code aus?“, Stufen 4–6 zu 73–79 %.
- CS1 neu als Einstieg: Was ist ein Programm, Compiler/Interpreter/.NET, Programmaufbau, Datentypen, Variablen deklarieren/initialisieren/zuweisen, Typumwandlung und Ein-/Ausgabe, Operatoren, Verzweigungen, Schleifen, Arrays und erste Methoden. Methoden vertieft, OOP, Fehlerbehandlung und Projekt sind als CS2 geparkt.
- 95 Aufgabentypen in 9 Formen, Multiple Choice 16 %. Messung je Stufe (400 Lernpfad-Aufgaben): direkte Wiederholung von Typ und Form 0 %, 7–9 Typen und 4–6 Formen je 10 Aufgaben, häufigste Form höchstens 42 %.
- Humor: neue Texte nach Workflow geschrieben, Pointen situationsbezogen (Compiler, Semikolon, Überlauf, HTML-Lebenslauf). Inhaltliche Humorprüfung durch Willi steht aus.
- Neue Regel „Aufgabenvielfalt im Lernpfad“ in der Projektanleitung; ältere Module sind danach noch nachzuziehen.
- Willi hat die Veröffentlichung am 09.11.2026 freigegeben und CS2 vollständig ausblenden lassen.

## 09.11.2026 – Spickzettel IT-Support (PR-Entwurf)

- Ein neues Themenblatt `support` ergänzt den DAU-to-PRO-Spickzettelbereich: 8 Grundabschnitte, 6 Vertiefungen und 48 Fragen mit Musterantworten. Basis sind die bereitgestellten Arbeitsblätter zu Service- und Supportanfragen sowie IT-Dienstleistungen/ITSM; die zusätzlichen Fragen sind eigenständige Übungsfragen.
- Inhaltliche Schwerpunkte: Supportlevel, SPOC, Ticket-Workflow, Incidents/Requests/Problems/Changes, Impact/Urgency, SLA und Rechenwege, Eskalation, Cloudmodelle, Service-Lebenszyklus, ITIL 4 und PDCA.
- Eingebunden in Landing-Kachel und Pocket-Guide-Ansicht; Verifikationsworkflow auf zwölf Themen und 576 Fragen angepasst. Die Ergebnisse von PR-Checks, Merge, STRATO-Deploy und Liveprüfung werden gesondert festgestellt; dieser Stand behauptet noch keine Live-Auslieferung.

## 09.11.2026 – Unterrichtsmaterial IT VI.01 (separat vom Spickzettel)

- Neue eingeklappte Sektion „Unterrichtsmaterial“ direkt unter den Spickzetteln auf DAU-to-PRO; bestehende Modul-Kartenoptik, standardmäßig geschlossen.
- Lehrseite „IT VI.01 – Kein Ticket ohne Plan“ mit Themenreitern, 12 Lernkapiteln, 24 Wissensfragen, 10 Praxisaufgaben, Erklärungs-/Rücksprungnavigation, Suche und PDF-Druck.
- „HTML speichern“, „Fortschritt sichern“ und „Laden“ auf der Online-Lernseite entfernt.
- Konto-Speicherung: angemeldete Lernende erhalten eigene Antwort-/Notizstände über `learner_progress` mit eigenem Speicherschlüssel; POST mit CSRF, Origin-Prüfung, Ratenbegrenzung und Datenlimits. Gäste speichern weiterhin nur im lokalen Browser.
- Spickzettel-Karten und bestehende Module/XP-Daten bleiben unangetastet.
- Browser/Live-Prüfung und erfolgreicher STRATO-Deploy werden erst nach dem Merge separat bestätigt.

## 09.11.2026 – IT VI.01: Modul-Design und Themen-Parallax

- Das bestehende Unterrichtsmaterial „Kein Ticket ohne Plan“ bleibt in Themenreitern, Kapiteln, Fragen, Praxisfällen und Lernkonto-Speicherung strukturell unverändert.
- Neue separate CSS- und JS-Dateien für deutlich hochwertigere, modulartige Gestaltung: Gold-/Türkis-Akzente, dunkle Panels, Halation, thematische Kapitelbilder (vorhandene BG-Ordner-Dateien), sanfter Hintergrund-Parallax via requestAnimationFrame. Keine globale Tapeten-Hintergrundgrafik; der Sticky-Überstapelungseffekt bleibt unberührt.
- Sichtbare PDF-/Originalmaterial-Herkunftsformulierungen sowie Footer-Attribution entfernt; der aktuelle HTML-Stand enthielt bereits keine namentlichen Autoren wie Wollenberg.
- Themenbilder aus `assets/dau-backgrounds/` werden nicht kopiert: tatsächliche Referenzen auf bestehende WebP-Assets; reduzierte Bewegung und Druckansicht berücksichtigt.
- Einstiegs-Karte unter „Unterrichtsmaterial“ gestalterisch ebenfalls aufgewertet, Sektion bleibt initial eingeklappt.
- Checks für die Stylesheet-/Skriptintegration, vorhandene Assets, Autorenfreiheit und Druckansicht in den GitHub-Workflow ergänzt; Merge, STRATO-Deployment und Liveabnahme müssen separat bestätigt werden.

## 09.11.2026 – IT VI.01: korrigierter zweiter Reiter und Hintergrund

- Zweiter Themenreiter „Priorität, SLA & Fälle“ mit Kapiteln 05–08 nutzt denselben vollständigen Sticky-/Überlappungsscroll wie „Support & Tickets“. Die Messung erfolgt bei jedem Reiterwechsel erneut, auch in den anschließenden Browser-Frames.
- Themenbilder aus dem bestehenden BG-Ordner sind **nicht mehr auf Text-/Kapitelkarten**, sondern auf einer separaten fixierten Parallax-Ebene hinter der gesamten Unterrichtsseite. Kapitelkarten und Hero bleiben lesbare dunkle Panels. Themenbildwechsel über den aktiven Reiter; Reduced-Motion und Druckansicht berücksichtigt.
- Automatisierter Playwright-Browsertest für tatsächliche Überlagerung der Kapitel 01–02 und 05–06 sowie BG-Lage und Mobilansicht ergänzt; Kontospeicherformat, Fragen und Lernstände unverändert.
- GitHub/Browser-Checks, Merge, STRATO-Deploy und Liveabnahme werden getrennt kontrolliert.

## 09.11.2026 – Homepage V3 sicher vom aktuellen Hauptbranch veröffentlicht

- Die bisher nur als Designvorschau vorhandene hochwertige Homepage wurde in die echte `index.php` integriert. Enthalten sind kurzer Hero-Text, markante Gold-/Türkis-Typografie, Projektkacheln nebeneinander mit großer DAU-TO-PRO-Karte und Filter „Alle Projekte“, eine verkürzte „Über mich“-Zeitleiste, kompakte Entwicklungs-Prozesskarten sowie dezenter unabhängiger Parallax.
- Originales interaktives Smartphone inklusive Dreh- und Zeitanzeige im HTML unverändert. Bestehende Styles und das vorhandene `assets/site.js` sind unangetastet; neue Stile/Skripte sind isoliert in `assets/home-v3.css` und `assets/home-v3.js`.
- Ein Playwright/PHP-Test stellt Desktop- und Mobilansichten (1440, 820, 390, 320 px), Filter, 3D-Smartphone, Original-Quellsegment und JS-Fehlerfreiheit sicher.
- Die parallele Radio-Vorspuländerung aus dem aktuellen Hauptbranch wurde erhalten und das Seek-Verhalten in Chromium abgesichert.
- Erst erfolgreich geprüfter GitHub-Merge und abgeschlossener STRATO-Upload bestätigen die Live-Auslieferung.

## 16.11.2026 – E2 Datenbanken & SQL

- Zehn neue Lektionen und zehn Nachschlagekapitel mit Fällen aus einer Helpdesk-Datenbank. Historische Eckpunkte und die Nutzungserhebung sind im Modul mit Primärquellen verlinkt.
- Eigener SQL-Mini-Interpreter für kontrollierte Lese- und Schreibbeispiele. 60 Aufgaben-IDs, davon sechs pro Stufe. Der Spickzettel enthält acht Basisabschnitte, drei Vertiefungen und 48 Fragen.
- Sprach- und Fachprüfung für Lektionen, Aufgaben, Labore, Spickzettel und Kartenbeschreibung. Beispiel aus dem JOIN-Kapitel: „Ein Team ohne Ticket hätte plötzlich eins. Schöne Statistik, falscher Bericht.“ Die Erklärung benennt davor die ergänzte LEFT-JOIN-Zeile.
- Lokal geprüft: 1.000 Generierungen pro Typ, 400 Ziehungen je Stufe ohne direkte Typ- oder Formwiederholung, sechs Typen und mindestens vier Formen in jedem Fenster von zehn Aufgaben, häufigste Form höchstens 40 %. Alle drei Prüfungslängen ergeben 100 Punkte. Laborergebnisse, NULL-Vergleiche und lokale Schreibsimulation geprüft.
- Die DOM-Prüfung deckt Stufenfreigabe, Aufgabenbewertung, Zuordnen und Prüfungsabgabe ab. Das tatsächliche mobile Layout, Anmeldung und Produktionsdeployment stehen in der lokalen Abnahme noch aus.

### 18.11.2026 – C#-Schleifenlabor und Spickzettel

Neue Unterrichtseinheit mit vier schrittweisen Simulationen und acht Übungen. Der öffentliche Themenzettel erklärt Auswahl, Ablauf, Bedingungen, Methoden und typische Fehler. Beispiele und Lösungen fachlich durchgegangen. Live-Status hängt vom STRATO-Deployment ab.

## 22.11.2026 – CS1: klare Aufgaben und gebundene Antworten (Pilot)

- Auftrag gilt zunächst nur für „Compiler sagt nein“. Titel, Untertitel, Aufgaben-IDs, Speicherpräfixe, Stufen, XP und Konto-Verträge bleiben erhalten. Neue ausdrückliche Vorgabe hat Vorrang vor früheren Humor-/Freitextvorgaben: Aufgaben sachlich formulieren; Humor auf Titel, Untertitel und Bewertungsrückmeldungen begrenzen.
- Automatische Humor-Einleitungen entfernt, situationsbezogene Pointen in Aufgaben und Erklärungen redigiert. Ausgangssituation, Aufgabe und Antwortbereich sichtbar getrennt. Aus „Buchstaben eingeben“ werden sortierbare Schritte bzw. anklickbare Aussagen.
- Freie Begründungen durch sieben redaktionell formulierte Lückentexte mit thematischen Ablenkern ersetzt. Code wird aus vorgegebenen Bausteinen ergänzt, Ergebnisse und Fachbegriffe werden gewählt. Ziehen sowie Maus-/Tastaturauswahl, Sortierknöpfe als Alternative auch für Touch. Gleiche Steuerelemente in Lernpfad, Kurzcheck, Training, Sprint und Prüfung. Prüfungsauswahl bleibt bis Abgabe veränderbar.
- Lokal: 95.000 Generierungen (1.000 je Typ), Musterlösungen und Rekonstruktion aus den angebotenen Bausteinen akzeptiert; keine Freitextfelder, alle Lücken vollständig lösbar, jede Auswahl mit Ablenker. JavaScript-Syntax und reproduzierbarer HTML-Build geprüft.
- Lokale Browserprozesse können in dieser Umgebung nicht starten; PHP ist hier nicht installiert. Browser-/PHP-/Kontotests laufen deshalb über die bestehenden verpflichtenden GitHub-Prüfungen. Visuelle Funktionsprüfung zusätzlich über die bereitgestellte Browservorschau; Merge, Deployment und Liveprüfung werden separat kontrolliert.
- Browservorschau: Reihenfolge des Messwert-Algorithmus mit Sortierknöpfen korrekt gelöst; EVA-Lücken mit auswählbaren Begriffen bedient; Nachschlagwerk erreichbar; Prüfungsauswahl nach Vor-/Zurück-Navigation erhalten; klare Trennung und Sortierkarten visuell geprüft. Automatisierte vollständige Browser-/PHP-Abnahme steht noch aus.
- Upload-Ziel und anschließendes STRATO-Deployment wurden nach der anfänglichen automatischen Ablehnung ausdrücklich vom Nutzer bestätigt. PR #325 ist angelegt; vollständige GitHub-Prüfungen laufen. Deployment und Liveabnahme werden erst nach erfolgreichem Abschluss bestätigt.


## ER-Werkstatt V8 – Austausch im Werkstattbereich (23.11.2026)

- Ersetzt das alte Zeichenlabor unter `dau-to-pro/unterricht/er-diagramme-bauen.php` durch Willis freigegebene V8. Beide bestehenden Karten behalten ihre Zieladresse; Beschreibung und Funktionsangaben aktualisiert. Das eigenständige ER-Nachschlagemodul bleibt erhalten.
- Vier unveränderte Aufgaben, Platzierung mit Formvorschau am Zeiger, Inline-Beschriftung, vier leuchtende Verbindungspunkte, formgetreue Auswahl, einheitliche Kardinalitätsposition, Zoom bis 0,1 %, JSON-Import/-Export und PNG/PDF/SVG.
- Bestehender Lernkonto-Zugang bleibt vorgeschaltet. Browserprojekte sind pro Konto getrennt; alte Zeichenlabor-Daten werden nicht gelöscht. Eigenständige V8-Projekte lassen sich über JSON übernehmen.
- Lokale Skriptsyntax und gezielte Integrationsprüfung durchgeführt. Browserabnahme und PHP-/Plattformregression über GitHub Actions; Veröffentlichung erst nach erfolgreichen Prüfungen. Kein lokaler Browsernachweis behauptet.

### Freitext entfernt (26.11.2026)
- B2 (Netzwerke-Sprint): Trainingsmodus „Freitext“, KI-Freitextprüfung und die zugehörigen 111 Fragen entfernt; Klausurmodus und Reset-Schlüssel bereinigt. Der Eintrag `mesh_freitext` ist aus dem Modul-Rechner gestrichen.
- CS1: Die beiden Typen `w_frei` und `u_frei` haben im Modul keine Eingabefelder mehr; sie erscheinen als Lückentext mit Wortbank und werden eindeutig ausgewertet. Nur der interne Typname bleibt.
- Serverseitige KI-Korrektur (`api/ai.php`, Bridge, Test, Skripte, Doku) am 27.11.2026 vollständig entfernt; kein Modul nutzte sie noch.

### B2: neue Auswahl-Aufgabentypen (26.11.2026)
- Neu als Ersatz für Freitext: Lückentext mit Wortbank (inkl. Begriffen, die nicht passen), Zuordnen (Zeile ↔ Auswahl) und Fall-Entscheidung (Multiple Choice mit Szenario). Zehn Lückentext-Typen (je Thema einer), neun Zuordnen-Typen (alle Themen außer Szenarien) und ein Fall-Typ: 20 neue Aufgabentypen, insgesamt 91.
- Wertung eindeutig: Alle Lücken/Zeilen müssen stimmen, sonst gilt die Aufgabe als falsch; unvollständig wird nicht gewertet. Gilt in Lernpfad, Training und Probeprüfung (Antwort wird als `a|b|c` zwischengespeichert, Prüfung zeigt Auswahl und Lösung).
- Neues Element: `select.gap` und `.cloze`, Optik angelehnt an die vorhandenen Zuordnen-Zeilen. Keine Änderung an Überschriften, IDs, XP oder Speicherschlüsseln.
- Noch offen: Wiederholung falscher Aufgaben, Mehr-Schritt-Fälle, Review durch Willi.

### Begriffs-Freitext durch Auswahl ersetzt (27.11.2026)
- Umgestellt auf Multiple Choice mit themenbezogenen falschen Antworten: D1 (Datenschutz), W4 (21 Typen), F2 (2), D2 (ca. 30), OSI-Sprint (2), B4 (Begriffe und Ja/Nein), E2 (25), CS1 (Begriffe, Operatoren, Schlüsselwörter, Methodenteile).
- Bewusst getippt geblieben: exakt auswertbare Rechen- und Formatantworten (Zahlen, IP-/Binär-/Hex-Eingaben, B4-Interface-ID/MAC, E2-Zeilenanzahlen) sowie SQL- und Codeaufgaben mit Normalisierung.
- Ohne Änderung: Subnetz-Sprint und A1 (nur Rechenaufgaben, kein Begriffs-Freitext) und Klausurvorbereitung (auf Wunsch ausgenommen).
- Lehrtexte: B2 und D1 vollständig überarbeitet; B5 mit Auf-einen-Blick-Blöcken; W4, F2 waren bereits strukturiert.
- Testanpassungen: Optionszahl 2–4 statt fest 4 (d2, e2, w4), B4-Browser-/Unit-Test klicken Auswahl, wenn eine Aufgabe MC ist.
- Offen: Review durch Willi (Humor, Texte), Wiederholung falscher Aufgaben, serverseitige KI unverändert.

### Nachtrag 27.11.2026
- Lerntexte der übrigen Module geprüft (D2, OSI, B4, E2, CS1, A1): bereits im Aufbau Fall, Erklärung, Merke; keine Überarbeitung nötig. Subnetz-Sprint nicht gesondert geprüft.
- „Nochmal versuchen“ (Wiederholung falscher Aufgaben) wurde in B2 ausprobiert und auf Wunsch wieder entfernt.
- Mehr-Schritt-Fälle: nicht umgesetzt.

## Portal mobil (27.11.)

- DAU TO PRO Portal: auf dem Handy von ca. 8300 px auf ca. 5600 px Seitenhöhe gekürzt (`dau-to-pro/portal-mobile.css`).
- Modul-, Werkstatt- und Unterrichtskarten sind kompakte Zeilen; Spickzettel sind eine seitlich wischbare Leiste statt Sticky-Stapel; Highscore zeigt mobil die Top 7.
- Bereiche unterhalb des Bildschirms rendern erst beim Heranscrollen (`content-visibility`); Schatten und Hover-Übergänge auf Touchgeräten entfernt.

### HomeWork KI-Auswertung (01.12.2026)

Gemeinsame Arbeitsblatt-Oberfläche erweitert: Einzel-/Gesamtauswertung, Teilpunkte,
IHK-Notenschlüssel, Erklärung, Musterlösung und Punkteverteilung. Vorhandene
Originaldateien und Antwort-IDs bleiben erhalten. Dynamisch hinzugefügte Felder
werden berücksichtigt; Exporte verweisen für KI-Auswertung auf die Onlinefassung.
KI-Ausgabe wird als Text dargestellt, geänderte Antworten entwerten alte Ergebnisse.
Authentifizierung und CSRF des privaten HomeWork-Endpunkts werden wiederverwendet;
Schlüssel bleibt in der vorhandenen geschützten SharpLab-Konfiguration. Gemeinsames
Stundenlimit: 120 Aufgaben. Netcup-Deployment ergänzt dieselbe Secret-Bereitstellung.

Geprüft: JavaScript-Syntax; PHP-Syntax über PHP-Parser (8.3); Workflow-YAML;
DOM-Integration mit simuliertem API-Aufruf (Aufgabengruppen, Gesamtnote,
HTML-Injection-Abwehr, geänderte Antworten, API-Fehler und erneute Bedienbarkeit);
Schutzprüfung für private Deploy-Daten; Diff-Whitespace.
Browser-Regression um Auswertung erweitert, hier mangels Browser-Binary nicht
lauffähig. Native PHP-/HTTP-Tests und echte OpenAI-Anfrage noch nicht durchgeführt.
Nicht als live geprüft freigegeben. Keine redaktionelle Überarbeitung der Lernmodule.


## ER-Werkstatt – Relationsmodell (03.12.2026)

- Werkzeugwechsel in der linken Seitenleiste zwischen Chen-Formen und Tabellen. Beide Modelle teilen sich die Zeichenfläche, die Projektspeicherung und den Grafikexport.
- Tabellenname und Spalten lassen sich per Doppelklick oder im Kontextmenü bearbeiten. PK und FK können in den Spaltenbeschriftungen ausgewiesen werden.
- Lokal geprüft: JavaScript-Syntax, Tabellen-SVG und Validierung eines Projekts mit ER-Entität, Tabelle und Verbindung. Browser- und Live-Prüfung stehen aus.


## ER-Werkstatt – Relationale Schemata und Beispieldaten (03.12.2026)

- Tabellen zeigen Schlüssel, Spaltennamen und Datentypen oder Beispieldatensätze. Gruppenbeschriftung und markierte Verteilungsschlüssel machen Shards sichtbar.
- Kanten unterstützen Krähenfuß, UML-Multiplizitäten, Fremdschlüssel- und Verteilungspfeile mit auswählbaren Spalten- oder Zeilenankern. Vorhandene Tabellen bleiben lesbar.
- Lokale Prüfungen für JavaScript-Syntax, Tabellenlayout, Altdaten, Anker und Kantensymbole bestanden. Browserprüfung für Bearbeitung, Wiederherstellung und Exporte in CI ergänzt.

## ER-Werkstatt – Projekte im Benutzerkonto (03.12.2026)

- Eigene Datenbanktabelle für ER-/Relationsprojekte je Lernkonto; Anmeldung und CSRF erforderlich. Versionsprüfung verhindert stilles Überschreiben durch andere Geräte.
- Browserprojekte und der aktuelle Arbeitsstand werden übernommen; unterschiedliche Fassungen bleiben als Browser-Sicherung erhalten. Alte lokale Schlüssel werden nicht gelöscht.
- Benannte Projekte speichern Änderungen verzögert im Konto. Anzeige unterscheidet lokal gesichert, ausstehend und vom Server bestätigt. JSON-Export bleibt verfügbar.
- Synchronisation mit zwei Geräten, Konflikten, Migration und Löschmarkierungen lokal getestet. Datenbanktest und Browser-Regression in CI; Veröffentlichung und Liveprüfung noch offen. Keine redaktionelle Überarbeitung der Aufgaben.


## Chen–Codd-Werkstatt – Einbau 03.12.2026

Vom Nutzer bestätigte Dreiteilung ersetzt unter unverändertem Pfad die bisherige ER-Werkstatt: Chen links, gemeinsame Zeichenfläche, Codd rechts. 12 ER- und 18 Relationsaufgaben mit vollständigen Ausgangssituationen; lautloses Intro und eingebettete Avatare. Keine redaktionelle Komplettabnahme anderer Lernmodule. Werkstattauftrag weicht ausdrücklich vom Standardaufbau mit vier Lernpfad-Kacheln ab.

Kontogebundener Speicherpräfix, CSRF, alte Aufgaben-IDs und vorhandene Projektsynchronisierung bleiben erhalten. Erweiterte Tabellenansicht, Zeilenreferenzen, Gruppierung und Exporte bleiben zusätzlich zur direkten Spaltenbearbeitung zugänglich. KI-Endpoint verwendet vorhandene serverseitige Konfiguration und Aufgabenbank mit fester Punkteverteilung. Kein Schlüssel im Frontend oder Repository.

Lokal: Projektspeicher-Synchronisierung und Schutz privater Deploy-Daten bestanden; JavaScript-Syntax bestanden. PHP-Laufzeit hier nicht installiert; PHP-/Browser-Integration und Hauptseiten-/Design-/XP-Regression über GitHub Actions vor Merge prüfen. Live-Status erst nach erfolgreichem Deployment verifizieren.


### 04.12.2026 · Codd-Tabellenraster

Bedienung überarbeitet: Tabellen am 112×32-Raster aufziehen, Zellen direkt bearbeiten, Zellverbindungen und PK/FK-Markierungen; Ausgangstabelle aus Aufgabenbank unveränderlich, als Ganzes verschiebbar. Chen-Editor, Aufgaben-IDs und Kontospeicherung erhalten. KI erhält nur Lösungstabellen und versteht Zellports. Browser-Stichprobe: Aufziehen, Spalten-/Datenbearbeitung und Tastaturnavigation geprüft. Regression für Altprojekte, Exporte, Vorgabeschutz und Zellpersistenz erweitert; CI und Veröffentlichung werden separat verifiziert. Kein neuer Redaktionsdurchlauf der 30 Aufgaben.

### 05.12.2026 · ER-/Relationen-Werkstatt – Bedienung

Umfang: Auftrag zuerst mit vergrößerbarer Leseansicht, einheitlicher Einstieg ins freie Experimentieren, expliziter Aufgabenstart und Vorschau, erhaltene Arbeitsstände und Undo-Verlauf je Aufgabe, gemischte Zeichenfläche, sichtbare Undo-/Redo- und Kardinalitätssteuerung, PK/FK-Auswahl statt Durchschalten, Speicherort und Namensdialog, grafische Strukturübersichten für alle 30 Musterlösungen. Bestehende Aufgaben-IDs und gespeicherte Dokumente bleiben erhalten. Die bisherigen Notizfelder bleiben privat; nur die Zeichnung einschließlich ihrer Textobjekte wird an die KI übergeben. Schutz vor Projektwechsel sichert den bisherigen Arbeitsstand als benanntes Browserprojekt.

Fachprüfung: Die Strukturübersichten wurden gegen die vorhandenen Musterlösungen gelesen. Schrittweise Normalisierung wird in den Übersichten als Endzustand gezeigt; die Schritte und Sonderregeln bleiben im Lösungstext. Bestehende Titel, Punkte und Geschäftsregeln unverändert. Kein allgemeiner Humor-/Redaktionsdurchlauf.

Prüfstatus: JavaScript-Syntax lokal geprüft. Lokale PHP-Ausführung nicht verfügbar. Browserausführung über das offizielle npm-Paket @sparticuz/chromium ermöglicht. Altprojekt-/Exportregression und neuer Bedienungstest lokal erfolgreich (alle 30 Übersichten, konkrete PK-Spalte, Undo/Redo, Notiz-Ausschluss, 360/390px). Gezielte Browserregression für Aufgabenwechsel, konkrete PK-Spalte, Undo/Redo, Speichern, alle 30 Übersichten, private Notizen und 360/390px ergänzt; Browserregression im PR-Workflow erfolgreich (Radio-Kontinuität, Altprojekte/Exporte und neue Bedienungstests). PHP-, Konto- und XP-Prüfungen erfolgreich. Anschließend aufgabenspezifisches Undo isoliert, damit spätere Änderungen anderer Aufgaben erhalten bleiben; zusätzliche Regression lokal erfolgreich. Letzter Gesamtprüflauf und Veröffentlichung noch ausstehend.


### 05.12.2026 – Chen-Kardinalitäten an der Entität
Gezielte Bedienungsänderung: pro Entität–Beziehung-Verbindung eine Kardinalität nahe der Entität, unabhängig von Zeichenrichtung. Vorhandene Werte am Beziehungsende werden übernommen; vorhandener Entitätswert hat Vorrang. Kontextmenü, Dialog, Picker, Tastatur und SVG verwenden dieselbe Darstellung. Tabellenverbindungen behalten zwei Enden. Kein vollständiger Redaktionsdurchlauf.
Prüfung: Chromium-Browsertest für beide Zeichenrichtungen, Altprojekt, Position, Dialog und Shift+N erfolgreich. Bestehender er_relation_browser.cjs mit lokalem Chromium erfolgreich; eingebettete Skripte syntaktisch geprüft. Deployment/Liveprüfung noch offen.

## 09.12.2026 – ER- und Relationen-Werkstatt

- Technische Überarbeitung der Zeichenfläche. Formen folgen beim Ziehen dem Zeiger. Raster und Ausrichtung greifen beim Loslassen. Beim Verschieben bleiben die SVG-Kacheln erhalten.
- Links und rechts lassen sich unabhängig einklappen. Kardinalitäten erscheinen nach Auswahl einer vorhandenen Verbindung.
- Chromium-Regression erfolgreich. Geprüft wurden Ziehen aus der Palette, Zeigerversatz, Vorschau, Verbindungen und Seitenleisten bei Desktop- und Smartphone-Breite sowie vorhandene Tests für Projekte, Tabellen, Kardinalitäten und Exporte.

- Nach der Rückmeldung vom selben Tag sitzen die Einklapppfeile mittig an den Kanten des Zeichenfelds. Der Bedienhinweis steht unter der Fläche. Kardinalitäten werden über Rechtsklick oder Doppelklick auf eine Verbindung bearbeitet. Chromium-Regression für Position, Platzgewinn, Verbindungsziehen und bewusstes Öffnen des Editors bestanden.
- Die Werkzeugleiste bündelt Zeichenwerkzeuge und Konvertierung. Speicherstatus und Bedienhinweis stehen unter der Fläche. Die Leiste bricht bei kleineren Breiten um.

- Die Werkstatt bietet vier Chen-und-Codd-Szenen unter „Design“ an. Neue Zeichnungen starten ohne Bild. Die Auswahl wird beim Projekt gespeichert und liegt als abgedunkelte Ebene unter dem Diagramm. In Chromium sind Rastereinrasten beim Loslassen, Hintergrundauswahl, Wiederherstellen und Entfernen geprüft.
- Designänderungen sichern den aktuellen Arbeitsstand bei angemeldeten Lernenden automatisch als Kontoprojekt. Der Chromium-Test prüft Hintergrund und Rastereinrasten beim Speichern, Öffnen ohne Browserdaten und erneuten Ändern.
- Die Deckkraft der Motive ist von 0 bis 100 Prozent einstellbar. PNG-, SVG- und PDF-Export übernehmen das Motiv auf Wunsch in der gewählten Deckkraft. Chromium prüft den Export mit und ohne Bild und das Wiederherstellen der Deckkraft.


### HomeWork / IT V · Lernbuch (13.12.2026)

Import und Design-/Navigationsüberarbeitung nach bestätigtem Graphit-Mint-Mockup. Inhalt, 13 Kapitelüberschriften, 236 Lösungsschlüssel und 278 Abbildungen erhalten; keine fachliche oder redaktionelle Neubewertung beauftragt. PHP-Syntax, vorhandene HomeWork-HTTP-Integration, einmalige Installation ohne Überschreiben und Löschverhalten geprüft. Browserprüfung: Reiter, Kapitel, Suche, Auswertung, Autosave/Reload, HTML-Kapitelexport, PDF, 390/360 px, reduzierte Bewegung und private Zugriffssperren erfolgreich. Details: `homework-lessons/README.md`. Status: technisch geprüft; Veröffentlichung über den bestehenden Workflow, Liveprüfung nach Deployment.


## 13.12.2026 – HA / IT V: Vorbereitung auf Klausur: Syntax

Neue private HA-Lernseite nach dem bestätigten Dark-Mode-Mockup, keine Änderung eines DAU-TO-PRO-Moduls. Neun Erklärkapitel und 180 eigene Aufgaben: Syntax 25, Methoden 35, Klassen 25, Schleifen 35, Schreibtischtests 30, gemischte Klausuraufgaben 30 (drei Blöcke). Kurze Ergebnisantworten und enge Codeergänzungen automatisch; offene Codeaufgaben ausdrücklich per Selbstvergleich mit Prüfkriterien. Keine behauptete C#-Codeausführung.

Alle Kapitel sowie Aufgaben zu Wertübergabe/Referenzen, Arraygrenzen, Endlosschleifen, alle drei gemischten Klausurblöcke und zehn Schreibtischtest-Fallgruppen inhaltlich gelesen. Fragen und Lösungen sachlich. Quellen: Microsoft Learn, öffentliches C#-Lehrmaterial, BIBB-Umsetzungshilfe als ergänzende Orientierung, keine behauptete DAA-Aufgabenstatistik.

Technik: additive Installation unter it-5, ohne bestehende Dateien/Status zu ersetzen oder gelöschte Module wiederherzustellen. Vorhandene HomeWork-Speicherung, 720 stabile Antwortfelder; Tabellenhilfsfelder und Filter nicht separat speichern. Neue PHP- und Chromium-Regressionen für Installation, Löschverhalten, automatische Antworten, Selbstvergleich, Escape, lokale/native Wiederherstellung und 1440/390/360 px. Erneute technische Abnahme und CI vor Veröffentlichung erforderlich, da die lokale Arbeitsumgebung neu gestartet wurde. Reproduzierbarer Builder: tools/ha-syntax/build.py.

Erneute lokale Abnahme erfolgreich: PHP-Syntax/Installationsregression, vorhandener HomeWork-Smoke-Test und HTTP-Integration, Chromium für 180 Aufgaben, automatische Antworten, Selbstvergleich, Rückwege/Escape, schnelle Dialogwechsel, Tabellen-/Antwortpersistenz und 1440/390/360 px; bestehende HomeWork-Browserregression für Antworten, PDF/Blanko-HTML, Filter, Metadaten und reduzierte Bewegung. Die ausdrückliche Zustimmung für den öffentlichen Repository-Zielort und die HA-Veröffentlichung liegt vor. Veröffentlichung erst nach erfolgreicher CI; Live-Nachweis nach Deployment.
