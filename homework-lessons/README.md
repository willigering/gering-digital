# Privates IT-V-Lernbuch

Die PHP-Datei enthält das vom Nutzer bereitgestellte Lernbuch einschließlich Abbildungen, verlustfrei gzip/base64-kodiert. Ein direkter HTTP-Aufruf liefert 404. Der Inhalt wird ausschließlich über den angemeldeten HomeWork-Modulcontroller ausgeliefert.

`homework-lessons.php` installiert die Datei einmalig unter der stabilen Modul-ID `it-v-lernbook` in Kategorie `it-5`. Der Installationsmarker verhindert eine erneute Anlage nach Löschen. Bestehende Titel, Status, Zuordnung und Antworten werden nicht überschrieben. Nutzerdaten bleiben in `data/` und sind kein Bestandteil der Veröffentlichung.

Zum Bearbeiten zunächst dekodieren:

```sh
php -r "define('HW_LESSON_SOURCE', true); echo require 'homework-lessons/it-v-lernbook.php';" > /tmp/it-v-lernbook.html
```

Die HTML-Datei bewahrt den Copyright-Hinweis von Adrian Janković (Watt & Byte) und die Microsoft-Zuordnung für Northwind. Sie dient dem persönlichen Lerngebrauch.

## Umsetzung und Prüfung vom 13.12.2026

Reine Design-, Navigations- und Importänderung für HomeWork; kein neues DAU-TO-PRO-Lernmodul. Das vom Nutzer freigegebene Mockup bestimmt Graphit/Mint, kantige Flächen, Kapitel links, Bereiche als Reiter und zusätzliche Bereiche unter „Mehr“. CSS-Hintergrundebenen bewegen sich beim Scrollen unterschiedlich; bei reduzierter Bewegung bleiben sie stehen.

13 Kapitel, 236 Antwortfelder und 278 eingebettete Abbildungen erhalten. Alle Lösungsschlüssel, Haupt- und Kapitelüberschriften wurden gegen die Eingabedatei verglichen. Wortbank-Klicks und Drag-and-drop melden Änderungen an die vorhandene Antwortspeicherung.

Geprüft: PHP-Syntax, bestehende HTTP-Integration (Anmeldung, Upload, Bearbeitung, Status, Suche, Export und Datenschutz), idempotente Installation, Erhalt gespeicherter Antworten und Status sowie kein Wiederauftauchen nach Löschen. Browser: Kapitel/Reiter, Antwortauswertung, Autosave/Reload, Suche, eigenständiger Kapitel-HTML-Export, PDF-Ausgabe, 390/360 px ohne Überbreite, reduzierte Bewegung und direkte Zugriffssperren. Keine vollständige fachliche/redaktionelle Neubewertung des gelieferten Lernbuchs.
