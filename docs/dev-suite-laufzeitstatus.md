# DEV Suite – Laufzeitstatus

Stand 7. Dezember 2026. Die App-Quellen und Installer liegen in eigenen Repositories. Dieses Repository enthält die Downloadseiten und die Website-Veröffentlichung.

| Modul und Quellrepository | Ausgangslage laut Quellcode | Änderung und Prüfung | Version und Veröffentlichung |
| --- | --- | --- | --- |
| [PythonLab](https://github.com/willigering/PythonLab) | Echtes eingebettetes CPython mit Lern-Runner. Vollständige lokale Python-Installation und projektbezogene Pakete bisher ohne Auswahl im Editor. | [PR #1](https://github.com/willigering/PythonLab/pull/1) ergänzt die Auswahl einer installierten CPython-Laufzeit oder venv für F5 im externen Terminal der Spielwiese. [Windows-Grafiktest erfolgreich](https://github.com/willigering/PythonLab/actions/runs/47828918053/job/146662328023) mit venv, pip, Tkinter, Pygame und synthetischer Spielsteuerung. Dateiimport geprüft. Der Paketbau enthält jetzt Pygame 2.6.1. [Windows-Test der eingebetteten Laufzeit](https://github.com/willigering/PythonLab/actions/runs/47837850882). F5 und Stopp in der App, vollständiger Snake-Test, Paketverwaltung und Projektordner stehen aus. | PR-Entwurf. Versionsnummer und Downloads unverändert. |
| [C#Lab / SharpLab](https://github.com/willigering/SharpLab) | Roslyn kompiliert C# und lädt die erzeugte Assembly im App-Prozess. Die App bringt .NET 10 mit. | Separater Prozess mit .NET SDK, Projektdateien, NuGet, WPF, WinForms und EXE-Export stehen aus. | Quellcode gesichtet. Kein neuer Build. |
| [JSLab](https://github.com/willigering/JSLab) | Eingebettetes Node.js als separater Prozess. TypeScript-Sprachdienst für den Editor. | npm-Projekte, TypeScript-Builds, Browser-Vorschau und Entwicklungsserver stehen aus. | Quellcode gesichtet. Kein neuer Build. |
| [SQLLab](https://github.com/willigering/SQLLab) | Echte SQLite-Engine. Werkstatt mit Datenbankdateien, SQL-Reitern, CSV-Import, Export und Transaktionen. | Laufzeitprüfungen der Werkstatt, weitere Datenbanktreiber und geschützte Zugangsdaten stehen aus. | Quellcode und Dokumentation gesichtet. Kein neuer Build. |
| [NetLab](https://github.com/willigering/NetLab) | Netzwerkwerkstatt mit eigenem Simulationsmodell. | Als Netzwerkwerkstatt im Suite-Katalog erfasst. | Quellcode und Dokumentation gesichtet. Kein neuer Build. |
| [DEV Suite](https://github.com/willigering/LabSuite) | Modulstarter und Updateverwaltung in einem eigenen Repository. | Zentraler Laufzeitmanager, Prüfung der Einzelinstaller und Updatepfade stehen aus. | Quellcode und Dokumentation gesichtet. Kein neuer Build. |

Freigabe nach Windows-Funktionstests über die normalen Bedienwege, danach Installer, portable Artefakte, Updates und Downloads prüfen.
