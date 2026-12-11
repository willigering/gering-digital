# Ausführliche Texte und Installationsschritte je Werkzeug.
# Eintrag: Name -> (lange Beschreibung, Schritte oder None, Hinweis oder "")
# Schritte, die mit "$ " beginnen, werden als kopierbarer Befehl dargestellt.
# Konkrete Befehle stehen nur dort, wo sie sicher bekannt sind; sonst gilt der übliche Weg
# und der Hinweis verweist auf das README des Projekts.

README = "Die genauen Schritte stehen im README des Projekts; der Befehl kann dort abweichen."

def skill(repo, extra=""):
    return ["Voraussetzung: Claude Code ist installiert.",
            f"$ /plugin marketplace add {repo}",
            "$ /plugin install <Name aus dem README>",
            "Bietet das Projekt kein Plugin an: den Ordner mit den Skills nach ~/.claude/skills/ kopieren (Windows: %USERPROFILE%\\.claude\\skills\\)."] + ([extra] if extra else [])

def mcp(name, cmd, extra=None):
    s = ["Voraussetzung: Claude Code und Node.js sind installiert.", f"$ claude mcp add {name} -- {cmd}"]
    return s + (extra or []) + ["Danach Claude Code neu starten und mit /mcp prüfen, ob der Server läuft."]

def docker(repo, what):
    return ["Voraussetzung: Docker (Desktop) ist installiert.", f"Docker-Anleitung im README von {repo} folgen.",
            f"Nach dem Start {what} im Browser öffnen und den ersten Benutzer anlegen."]

def lib_cmake(repo):
    return ["Voraussetzung: C++-Compiler und CMake.", f"$ git clone https://github.com/{repo}.git", "$ cd " + repo.split('/')[1],
            "Mit CMake bauen und in dein Projekt einbinden, siehe README."]

D = {}

# ---------- Animation & VFX ----------
D["OpenToonz"] = ("Ein vollwertiges Studio für klassische 2D-Animation. Die Basis ist Toonz, das auch bei Spielfilmen im Einsatz war. Du zeichnest Bild für Bild oder mit Vektoren, scannst Zeichnungen ein, koloriert sie und fügst alles im Compositing zusammen. Für den Einstieg ist es groß, für richtige Projekte aber gebaut.",
  ["Auf der Webseite opentoonz.github.io den Installer für dein System laden.", "Windows und macOS: Installer starten und durchklicken.", "Linux: Paket deiner Distribution oder AppImage von der Download-Seite nutzen.", "Beim ersten Start einen Ordner für Projekte wählen."], "")
D["Synfig Studio"] = ("Vektor-Animation, bei der du nur Schlüsselbilder setzt: Die Zwischenbilder rechnet das Programm selbst. Dazu gibt es Ebenen, Knochen für Figuren und Filter. Gut für Erklärvideos und Cartoons, wenn du nicht jedes Bild zeichnen willst.",
  ["Auf synfig.org den Download für dein System wählen.", "Windows: Installer ausführen. macOS: Datei in den Programme-Ordner ziehen.", "Linux: AppImage oder Flatpak der Download-Seite.", "Programm starten und die Beispiele aus dem Menü Datei öffnen."], "")
D["Pencil2D"] = ("Ein sehr schlankes Zeichenprogramm für Frame-für-Frame-Animation mit Stift, Radierer und einfacher Zeitleiste. Es gibt Raster- und Vektorebenen. Ideal für Skizzen, kurze Cartoons und Übungen, ohne dass du dich in Menüs verlierst.",
  ["Auf pencil2d.org den Download für dein System wählen.", "Windows: ZIP entpacken oder Installer starten. macOS: DMG öffnen und ins Programme-Verzeichnis ziehen.", "Linux: AppImage herunterladen, ausführbar machen und starten."], "")
D["Friction"] = ("Ein Programm für Motion Graphics, das Vektor- und Rastergrafik mischt, ähnlich wie Werkzeuge zum Animieren von Logos und Titeln. Es ist ein Open-Source-Projekt und wird aktiv weiterentwickelt, deshalb können sich Bedienung und Funktionen noch ändern.",
  ["Auf friction.graphics bzw. unter Releases im GitHub-Projekt die passende Version laden.", "Windows: Installer oder ZIP entpacken. Linux: AppImage oder Paket.", "Programm starten und ein neues Projekt anlegen."], "Genaue Dateinamen unterscheiden sich je Version.")
D["Natron"] = ("Node-basiertes Compositing: Du verbindest Bausteine für Keying, Farbkorrektur, Tracking und Effekte zu einem Graphen. Das Prinzip kennst du, falls du schon Nuke oder DaVinci Fusion gesehen hast. Gedacht für Effekte in Videos und Filmen.",
  ["Auf natrongithub.github.io die Version für dein System laden.", "Windows: Installer ausführen. macOS: DMG öffnen. Linux: Archiv entpacken.", "Natron starten und die mitgelieferten Beispielprojekte laden."], "")
D["Effekseer"] = ("Ein Editor, mit dem du Partikeleffekte wie Explosionen, Feuer, Rauch und Magie baust und in Spielen einsetzt. Für gängige Engines gibt es Plugins; du gestaltest den Effekt im Editor und lädst ihn im Spiel.",
  ["Auf effekseer.github.io die Windows- oder macOS-Version laden.", "ZIP entpacken, ein Installer ist nicht nötig.", "Die Programmdatei starten und einen Beispieleffekt öffnen.", "Für deine Engine das passende Plugin aus dem Projekt einbinden."], "")
D["FreeMoCap"] = ("Motion Capture mit normalen Kameras: Du filmst eine Person mit mehreren Webcams oder Handys, das Programm rechnet daraus ein 3D-Skelett. Das Ergebnis kannst du in Blender oder in eine Engine übernehmen. Du brauchst Python-Kenntnisse für die Installation und einen halbwegs starken Rechner.",
  ["Voraussetzung: Python 3.11 (am besten in einer eigenen Umgebung, etwa mit Conda).", "$ pip install freemocap", "$ freemocap", "In der Oberfläche Kameras anschließen und die Kalibrierung nach der Anleitung des Projekts durchführen."], "Version von Python und Pakete können sich ändern, das README ist verbindlich.")
D["OpenVDB"] = ("Eine C++-Bibliothek der Academy Software Foundation für spärlich gefüllte 3D-Daten wie Rauch, Wolken, Flüssigkeiten und Nebel. Sie steckt in vielen Filmwerkzeugen und ist nichts zum Anklicken, sondern etwas für Entwickler.",
  ["Voraussetzung: C++-Compiler und CMake.", "$ vcpkg install openvdb", "Alternative macOS: $ brew install openvdb", "In CMake mit find_package(OpenVDB) einbinden."], "")
D["Theatre.js"] = ("Ein Animations-Editor für das Web. Du legst Objekte und Kameras in einer Zeitleiste fest, ohne Werte in Code umzurechnen, und spielst das Ergebnis in deiner Seite oder in Three.js ab. Praktisch für Intros, Produktseiten und Szenen mit Kamerafahrt.",
  ["Voraussetzung: Node.js.", "$ npm install @theatre/core @theatre/studio", "Studio im Entwicklungsmodus laden, Animation bauen und das gespeicherte Projekt im Livebetrieb ohne Studio einbinden."], "")
D["SVG.js"] = ("Eine kleine JavaScript-Bibliothek, die SVG-Grafiken im Browser zeichnet und animiert. Sie nimmt dir das Rohe an SVG ab: Formen anlegen, verschieben, ineinander überblenden. Gut für Diagramme, Logos und Mikroanimationen.",
  ["Voraussetzung: Node.js oder ein einfacher Script-Tag.", "$ npm install @svgdotjs/svg.js", "Alternativ als Datei über ein CDN laden und im HTML mit <script> einbinden."], "")

# ---------- Video & Motion ----------
D["yt-dlp"] = ("Ein Kommandozeilenprogramm, das Videos und Ton von sehr vielen Seiten herunterlädt, Formate wählt und Untertitel mitnimmt. Es ist der aktiv gepflegte Nachfolger von youtube-dl. Wichtig: Lade nur Inhalte, für die du die Rechte hast oder die ausdrücklich zum Laden freigegeben sind.",
  ["Windows: $ winget install yt-dlp", "macOS: $ brew install yt-dlp", "Überall mit Python: $ pip install -U \"yt-dlp[default]\"", "Für das Zusammenfügen von Bild und Ton zusätzlich ffmpeg installieren.", "Test: $ yt-dlp <Adresse des Videos>"], "")
D["HyperFrames"] = ("Du schreibst ein Video als HTML-Seite mit Animationen, das Werkzeug rendert daraus ein fertiges MP4 mit Motion Graphics. Gedacht für automatisch erzeugte Videos, auch zusammen mit einem KI-Agenten.",
  ["Voraussetzung: Node.js und FFmpeg.", "Projekt im Browser unter github.com/heygen-com/hyperframes öffnen und die Schnellstart-Befehle aus dem README ausführen.", "Eine HTML-Datei mit deiner Szene anlegen und rendern lassen."], README)
D["Remotion"] = ("Mit Remotion programmierst du Videos in React: Jede Szene ist eine Komponente, die Zeit ist ein Wert. Dadurch lassen sich Videos aus Daten erzeugen, zum Beispiel Jahresrückblicke oder personalisierte Clips. Die Lizenz ist frei für Einzelpersonen und kleine Teams, größere Firmen zahlen.",
  ["Voraussetzung: Node.js.", "$ npx create-video@latest", "Projekt öffnen: $ npm run dev", "Fertiges Video rendern: $ npx remotion render"], "Lizenzbedingungen auf remotion.dev prüfen, bevor du es geschäftlich nutzt.")
D["MotionClone"] = ("Ein Forschungsprojekt, das die Bewegung aus einem Referenzvideo auf neue KI-Videos überträgt. Du brauchst eine eigene NVIDIA-Grafikkarte mit viel Speicher und musst Modelle separat laden. Im Repository liegt keine Lizenzdatei, prüfe vor einer Nutzung die Bedingungen.",
  ["Voraussetzung: Python, Git und eine NVIDIA-Grafikkarte mit ausreichend Speicher.", "$ git clone https://github.com/LPengYang/MotionClone.git", "Umgebung und Modelle nach dem README einrichten."], README)
D["Awesome Claude Video Skills"] = ("Eine gepflegte Liste mit Video-Skills und Empfehlungen für Claude. Du installierst nichts daraus selbst, sondern suchst dir die passenden Werkzeuge heraus und installierst diese einzeln.",
  ["Liste im Browser öffnen.", "Passenden Skill auswählen und dessen eigene Installationsanleitung folgen."], "")
D["ffmpeg-skill"] = ("Ein Skill für Claude, der 42 lokale FFmpeg-Aufgaben abdeckt: schneiden, zusammenfügen, Untertitel einbrennen, Format ändern, exportieren. Alles läuft auf deinem Rechner, die Dateien verlassen ihn nicht.",
  ["Voraussetzung: FFmpeg ist installiert (Windows: $ winget install ffmpeg)."] + skill("kajisho5/ffmpeg-skill")[:], "Lizenz laut Projekt: MIT.")
D["OpenMontage"] = ("Macht aus deinem KI-Agenten ein kleines Videostudio mit vielen Skills für Planung, Schnitt und Ausgabe. Gedacht für Leute, die Videos per Anweisung statt per Timeline bauen.", skill("OpenMontageInc/OpenMontage"), README)
D["Claude Shorts"] = ("Nimmt ein langes Video und schneidet daraus Shorts und Reels mit eingeblendeten Untertiteln. Du gibst dem Agenten das Material und beschreibst, was du suchst.", skill("AgriciDaniel/claude-shorts"), README)
D["Ghost Editor"] = ("Aus einem Video, in dem jemand spricht, entsteht ein fertiges Reel mit Untertiteln und Übergängen. Gedacht für schnelle Beiträge ohne manuellen Schnitt.", skill("kurbaitaev/ghost-editor"), README)
D["Motion Skills"] = ("Über 50 Skills für Motion Graphics und bewegte Typografie, die Claude beim Bauen von Titeln und Animationen unterstützen.", skill("iart-ai/motion-skills"), README)

# ---------- Audio ----------
D["Handy"] = ("Eine kleine Diktier-App, die komplett lokal läuft. Du hältst eine Taste, sprichst, und der Text erscheint in dem Feld, in dem du gerade tippst. Es ist eine freie Alternative zu bezahlten Diktierdiensten und braucht dafür kein Konto.",
  ["Unter Releases im GitHub-Projekt cjpais/Handy die Datei für dein System laden.", "Windows: Installer (.exe oder .msi) starten. macOS: DMG öffnen und ins Programme-Verzeichnis ziehen. Linux: AppImage oder Paket.", "Beim ersten Start ein Sprachmodell wählen und das Mikrofon freigeben.", "Tastenkürzel im Programm festlegen und in einem beliebigen Textfeld ausprobieren."], "")
D["Whisper"] = ("Das freie Spracherkennungsmodell von OpenAI. Es wandelt Aufnahmen in Text um, auf Wunsch mit Zeitstempeln, und kann viele Sprachen erkennen und ins Englische übersetzen. Ideal für Untertitel, Protokolle und Interviews. Läuft auf dem eigenen Rechner, mit Grafikkarte schneller.",
  ["Voraussetzung: Python und FFmpeg.", "$ pip install -U openai-whisper", "Test: $ whisper aufnahme.mp3 --model small --language German", "Größere Modelle wie medium oder large erkennen besser, brauchen aber mehr Speicher."], "")
D["Chatterbox"] = ("Ein freies Sprachmodell von Resemble AI, das Sprache erzeugt und eine Stimme aus einer kurzen Aufnahme nachbilden kann. Verwende fremde Stimmen nur mit ausdrücklicher Einwilligung der Person.",
  ["Voraussetzung: Python 3.11 und für gute Geschwindigkeit eine Grafikkarte.", "$ pip install chatterbox-tts", "Beispiel-Code aus dem README ausführen und eine eigene Referenzaufnahme angeben."], "Die Modelle werden beim ersten Aufruf geladen.")
D["ElevenLabs MCP"] = ("Verbindet Claude mit ElevenLabs. Du lässt Texte vorlesen, wählst Stimmen und erzeugst Voiceover, ohne die Webseite zu öffnen. Du brauchst ein ElevenLabs-Konto mit API-Schlüssel. Die Gratis-Stufe erlaubt keine kommerzielle Nutzung.",
  ["Voraussetzung: Konto bei elevenlabs.io und ein API-Schlüssel.", "Voraussetzung: uv ist installiert.", "$ claude mcp add elevenlabs -e ELEVENLABS_API_KEY=<dein Schlüssel> -- uvx elevenlabs-mcp", "Claude Code neu starten und mit /mcp prüfen."], "Schlüssel niemals in Dateien einchecken oder weitergeben.")
D["Google Flow Music"] = ("Musik per Beschreibung erzeugen: Du schreibst, welche Stimmung, welches Genre und welche Instrumente du willst. Das Ergebnis kannst du anhören und weiter anpassen. Ein Gratis-Kontingent ist enthalten.",
  ["Webseite öffnen und mit einem Google-Konto anmelden.", "Beschreibung eingeben und erzeugen lassen.", "Ergebnis anhören, anpassen und herunterladen."], "")

# ---------- Spiele-Engines ----------
D["Terrain3D"] = ("Ein Plugin für Godot 4, mit dem du große Landschaften modellierst: Höhen formen, Texturen malen, Wege und Bereiche markieren. Sehr weite Karten und Level-of-Detail sind eingebaut.",
  ["Voraussetzung: Godot 4.", "Im Godot-Editor unter AssetLib nach Terrain3D suchen und herunterladen, oder die ZIP unter Releases im GitHub-Projekt laden.", "Den Ordner addons/terrain_3d in dein Projekt kopieren.", "Unter Projekt > Projekteinstellungen > Plugins Terrain3D aktivieren und die Szene neu laden."], "")
D["Jolt Physics"] = ("Eine schnelle, mehrfach eingesetzte Physik-Bibliothek in C++ für Kollisionen, Körper, Fahrzeuge und Gelenke. Sie ist in mehreren Spielen im Einsatz und steckt auch in manchen Engines.", lib_cmake("jrouwe/JoltPhysics"), "")
D["ozz-animation"] = ("Eine C++-Bibliothek für Skelett-Animation: Posen berechnen, überblenden, komprimieren. Dazu gibt es Werkzeuge, mit denen du Animationen für die Laufzeit aufbereitest.", lib_cmake("guillaumeblanc/ozz-animation"), "")
D["Recast Navigation"] = ("Erzeugt aus 3D-Level ein Navigationsnetz und findet darauf Wege für Figuren. Der Standard hinter vielen Spiel-KIs, auch in Godot, Unity und Unreal anzutreffen.", lib_cmake("recastnavigation/recastnavigation"), "")
D["meshoptimizer"] = ("Macht 3D-Modelle kleiner und schneller zu zeichnen: Dreiecke vereinfachen, Daten komprimieren, Reihenfolge optimieren. Wirkt direkt auf Ladezeiten und Bildraten.",
  ["Für Web und Node.js: $ npm install meshoptimizer", "Für C++: Repository klonen und mit CMake bauen, siehe README."], "")
D["Game-Dev Agent Skills"] = ("79 Skills für Unity, Unreal, Godot und Web-Spiele mit automatischer Auswahl, welcher gerade passt. Die Quelle im Beitrag war nicht eindeutig angegeben, prüfe daher das Repository selbst.", skill("gamedev-skills/awesome-gamedev-agent-skills"), README)
D["Unity MCP"] = ("Verbindet Claude mit dem Unity-Editor. Die KI kann Objekte anlegen, Skripte schreiben und die Szene verändern. Dafür läuft ein Plugin im Editor und ein MCP-Server auf deinem Rechner.",
  ["Voraussetzung: Unity und Python mit uv.", "In Unity über den Package Manager die Git-Adresse des Projekts hinzufügen (siehe README).", "Den MCP-Server nach README starten und mit $ claude mcp add eintragen."], README)
D["Godot AI"] = ("Bindet einen KI-Agenten an den Godot-Editor an, sodass er Szenen und Skripte bearbeiten kann.", 
  ["Voraussetzung: Godot und Claude Code.", "Das Plugin aus dem Repository in den Ordner addons deines Projekts kopieren.", "Plugin unter Projekteinstellungen > Plugins aktivieren und den Server nach README verbinden."], README)
D["Unreal MCP"] = ("Steuert die Unreal Engine über einen KI-Assistenten, zum Beispiel Actors anlegen und Blueprints verändern. Im Repository liegt keine Lizenzdatei.",
  ["Voraussetzung: Unreal Engine, Python mit uv, Claude Code.", "$ git clone https://github.com/chongdashu/unreal-mcp.git", "Plugin in dein Unreal-Projekt kopieren und den Server nach README eintragen."], README)
D["GameFactory-3A"] = ("Ein Agenten-Framework, das Spiele und deren Assets automatisch erzeugen soll. Eher für Forschung und Experimente.",
  ["Voraussetzung: Python und Git.", "$ git clone https://github.com/OpenDCAI/GameFactory-3A.git", "Abhängigkeiten installieren und das Beispiel aus dem README starten."], README)
D["Three.js Skills"] = ("Aktuelles Wissen über Three.js, damit die KI saubere 3D-Szenen im Browser baut statt veralteter Beispiele.", skill("CloudAI-X/threejs-skills"), README)

# ---------- Art ----------
D["Pixel Plays"] = ("Kleine Browserspiele im Stil isometrischer Pixel-Dioramen. Du brauchst nichts zu installieren, sondern öffnest die Seite oder die HTML-Dateien aus dem Repository im Browser. Dient auch als Vorlage zum Selberbauen.",
  ["Repository im Browser öffnen.", "Dateien als ZIP laden, entpacken und index.html im Browser öffnen."], "")
D["SpriteCook"] = ("KI-Sprites, Animationen und Tiles für Spiele. Du beschreibst eine Figur oder Kulisse und bekommst fertige Pixelbilder. Es lässt sich auch direkt aus Claude heraus nutzen. 40 Credits je 30 Tage sind gratis.",
  ["Webseite öffnen und Konto anlegen.", "Figur oder Kachel beschreiben und erzeugen.", "Ergebnis als Bilddatei herunterladen und in die Engine laden."], "")
D["Scenario Skills"] = ("Skills, mit denen Claude über Scenario Spiel-Assets in einheitlichem Stil erzeugt. Du brauchst ein Scenario-Konto; 50 Credits pro Tag sind gratis.", skill("scenario-labs/skills"), README)
D["Ludo.ai"] = ("Aus einem Prompt entstehen Sprites in vielen Kunststilen, die sich danach animieren lassen. Außerdem gibt es Hilfen für Spielideen und Marktanalyse. Preise ab etwa 15 Dollar im Monat.",
  ["Webseite öffnen und Konto anlegen.", "Prompt und Stil wählen, Sprite erzeugen.", "Animieren und exportieren."], "")

# ---------- Design ----------
WEBSTEPS = lambda *s: list(s)
D["Pomelli"] = ("Ein Google-Labs-Werkzeug, das aus deiner Webseite die Marke herausliest (Farben, Schrift, Ton) und dazu passende Kampagnen-Motive erzeugt. Läuft im Browser und ist in der Beta gratis.",
  ["Webseite öffnen und mit Google-Konto anmelden.", "Adresse deiner Seite angeben, damit die Marke erkannt wird.", "Kampagnenideen wählen, Motive anpassen und herunterladen."], "Verfügbarkeit kann nach Land variieren.")
D["Google Stitch"] = ("Entwirft Oberflächen für Web und App aus einer Beschreibung oder einer Skizze und exportiert sie als Code oder nach Figma. Gratis mit Monatslimit.",
  ["Webseite öffnen und mit Google-Konto anmelden.", "Beschreibe die Seite oder lade eine Skizze hoch.", "Entwurf verfeinern und den Code kopieren oder exportieren."], "")
D["UI UX Pro Max"] = ("Ein Skill mit Design-Wissen für Apps und Webseiten: Stile, Farbpaletten, Schriftkombinationen und Regeln für Bedienbarkeit. Claude greift darauf zurück, wenn es Oberflächen baut.", skill("nextlevelbuilder/ui-ux-pro-max-skill"), README)
D["Taste Skill"] = ("Verhindert, dass KI-Seiten alle gleich aussehen. Der Skill gibt Claude Regeln für eigenständigere Gestaltung mit.", skill("Leonxlnx/taste-skill"), README)
D["Impeccable"] = ("Findet Schwächen im Design einer Seite, etwa schlechten Kontrast oder unruhige Abstände, und behebt sie.", skill("pbakaus/impeccable"), README)
D["Archify"] = ("Erzeugt aus einem System ein anklickbares Architekturdiagramm, das du im Browser erkunden kannst.", skill("tt-a1i/archify"), README)
D["Diagram Design"] = ("Baut aus Text saubere, redaktionell wirkende Diagramme, die nicht nach Standardvorlage aussehen.", skill("cathrynlavery/diagram-design"), README)
D["Understand Anything"] = ("Zeigt eine Codebasis als visuelle Landkarte, damit du dich in fremdem Code schneller zurechtfindest.", skill("Egonex-AI/Understand-Anything"), README)

# ---------- Modelle ----------
D["Ollama"] = ("Führt Sprachmodelle auf dem eigenen Rechner aus, ohne Konto und ohne Cloud. Du lädst ein Modell mit einem Befehl und sprichst im Terminal oder über eine lokale Schnittstelle mit ihm. Wie flott es ist, hängt von deinem Arbeitsspeicher und der Grafikkarte ab.",
  ["Auf ollama.com den Installer für dein System laden und ausführen.", "Terminal öffnen und ein Modell starten:", "$ ollama run llama3.2", "Weitere Modelle ansehen: $ ollama list"], "Kleine Modelle laufen auch ohne starke Grafikkarte.")
D["MiniMind"] = ("Ein sehr kleines Sprachmodell, das du in wenigen Stunden von Grund auf selbst trainierst, um zu verstehen, wie so etwas funktioniert. Ein Lernprojekt, kein Ersatz für große Modelle. Für das Training reicht eine gemietete Grafikkarte für Centbeträge.",
  ["Voraussetzung: Python und eine NVIDIA-Grafikkarte (eigene oder gemietete).", "$ git clone https://github.com/jingyaogong/minimind.git", "$ pip install -r requirements.txt", "Trainingsschritte nach README ausführen."], README)
D["Magpie"] = ("Bündelt deine vorhandenen KI-Abos und schaltet automatisch auf das nächste um, wenn bei einem das Limit erreicht ist.",
  ["Projekt im Browser öffnen.", "Installationsbefehl aus dem README ausführen und deine Abos verbinden."], README)
D["Google Gemini"] = ("Googles Chat-KI für Texte, Bilder und Code. Im Beitrag wird aus einem Foto ein 3D-Truck erzeugt. Eine Gratis-Stufe ist enthalten, stärkere Modelle gibt es im kostenpflichtigen Abo.",
  ["Webseite öffnen und mit Google-Konto anmelden.", "Frage eingeben oder Datei hochladen."], "")
D["Gemini Notebook"] = ("Du lädst eigene Dokumente, Webseiten oder Videos hoch, und die KI beantwortet Fragen nur daraus. Daraus lassen sich Podcast-ähnliche Audiozusammenfassungen, Lernkarten und Folien machen. Heißt bei Google NotebookLM.",
  ["Webseite öffnen und mit Google-Konto anmelden.", "Neues Notizbuch anlegen und Quellen hinzufügen.", "Fragen stellen oder eine Zusammenfassung als Audio erzeugen."], "")
D["Google AI Studio"] = ("Arbeitsplatz zum Ausprobieren der Gemini-Modelle: Prompts testen, Einstellungen verändern, kleine Apps bauen und einen API-Schlüssel erzeugen. Die Oberfläche ist gratis, die Nutzung der Schnittstelle kann teilweise kosten.",
  ["Webseite öffnen und mit Google-Konto anmelden.", "Neuen Prompt anlegen und Modell wählen.", "Für eigene Programme einen API-Schlüssel erzeugen."], "")
D["Google Flow"] = ("Ein Studio für KI-Videos und -Bilder mit Zeitleiste und Szenenaufbau. Mit Gratis-Credits, mehr gibt es im Abo.",
  ["Webseite öffnen und mit Google-Konto anmelden.", "Neues Projekt anlegen, Szene beschreiben und erzeugen.", "Clips anordnen und exportieren."], "")

# ---------- Agenten ----------
D["Superpowers"] = ("Bringt Claude eine Arbeitsweise bei: erst Anforderungen klären, einen Plan schreiben, Tests anlegen, dann programmieren. Das Ergebnis ist ordentlicher als bei spontanem Drauflosprogrammieren.", skill("obra/superpowers"), README)
D["Skills von Anthropic"] = ("Die offiziellen Beispiel-Skills von Anthropic, mit denen Claude echte Word-, Excel-, PDF- und PowerPoint-Dateien erzeugt. Du kannst sie als Vorlage für eigene Skills nutzen.",
  ["Voraussetzung: Claude Code.", "$ /plugin marketplace add anthropics/skills", "$ /plugin install <Name aus der Liste>", "In claude.ai: Einstellungen > Fähigkeiten > Skills hochladen."], "")
D["Ponytail"] = ("Bringt Claude bei, mit weniger Code dasselbe zu erreichen, also knapper, einfacher und ohne überflüssige Schichten.", skill("DietrichGebert/ponytail"), README)
D["Caveman"] = ("Lässt Claude knapp antworten, damit das Nutzungslimit länger reicht. Weniger Text, gleiche Aussage.", skill("JuliusBrussee/caveman"), README)
D["Claude-Mem"] = ("Gibt Claude ein Gedächtnis über Sitzungen hinweg: Was früher besprochen wurde, wird gespeichert und später wieder herangezogen.", skill("thedotmack/claude-mem"), README)
D["CLI-Anything"] = ("Macht Desktop-Programme wie Blender für KI steuerbar, indem es dafür Kommandozeilen-Zugänge erzeugt.",
  ["Voraussetzung: Python und Claude Code.", "$ git clone https://github.com/HKUDS/CLI-Anything.git", "Anleitung im Ordner des gewünschten Programms folgen."], README)
D["Paperclip"] = ("Baut eine ganze Firma aus KI-Agenten mit Organigramm, Aufgaben und Budgets. Du verteilst Ziele, die Agenten arbeiten sie ab.",
  ["Voraussetzung: Node.js.", "Befehle aus dem README im Terminal ausführen.", "Oberfläche im Browser öffnen und Firma anlegen."], README)
D["OpenMausBot"] = ("Ein Team aus Bots im Chat, jeder Bot mit eigenem Computer. Gedacht für Aufgaben, die parallel laufen sollen.",
  ["Repository klonen und README lesen.", "Zugang zum Chat-Dienst einrichten und Bots starten."], README)
D["The Agency"] = ("Eine große Sammlung spezialisierter Agentenrollen wie Designer, Tester oder Vertriebler, die du Claude zuweisen kannst.",
  ["Repository öffnen.", "Gewünschte Rollendateien in den Ordner ~/.claude/agents/ kopieren (Windows: %USERPROFILE%\\.claude\\agents\\)."], README)
D["100+ Subagents"] = ("Über hundert Subagenten für Claude Code, jeder mit einem eigenen Fachgebiet. Claude ruft den passenden selbst auf.",
  ["Repository öffnen und passende Agentendateien auswählen.", "In den Ordner ~/.claude/agents/ kopieren (Windows: %USERPROFILE%\\.claude\\agents\\).", "Alternativ Plugin-Weg nach README."], README)
D["LLM Council"] = ("Stellt deine Frage mehreren Sprachmodellen gleichzeitig, lässt sie sich gegenseitig bewerten und liefert am Ende ein gemeinsames Urteil. Du brauchst API-Guthaben bei einem Anbieter, der viele Modelle bündelt.",
  ["Voraussetzung: Python und Node.js.", "$ git clone https://github.com/karpathy/llm-council.git", "API-Schlüssel in einer .env-Datei eintragen.", "Backend und Oberfläche nach README starten."], "Experimenteller Beispielcode, nicht für Produktion gedacht.")
D["Council Skill"] = ("Fünf Berater mit unterschiedlichen Blickwinkeln und ein Vorsitzender besprechen deine Entscheidung. Hilft gegen Tunnelblick.", skill("aiwithremy/claude-skills-llm-council"), README)
D["Google Antigravity"] = ("Eine Entwicklungsumgebung von Google, in der Agenten selbstständig Aufgaben in Code, Terminal und Browser erledigen. Gratis mit Wochenlimit, mehr im Abo.",
  ["Auf antigravity.google den Installer für dein System laden.", "Installieren und mit Google-Konto anmelden.", "Projektordner öffnen und dem Agenten eine Aufgabe geben."], "")

# ---------- Recherche ----------
D["Agent Reach"] = ("Gibt deinem Agenten Zugang zu Plattformen wie X, Reddit und YouTube, damit er dort lesen und zusammenfassen kann.",
  ["Voraussetzung: Python.", "$ git clone https://github.com/Panniantong/Agent-Reach.git", "Konfiguration nach README und Zugangsdaten eintragen."], README)
D["Last 30 Days"] = ("Fasst zusammen, was in den letzten 30 Tagen zu einem Thema im Netz gesagt wurde, etwa auf Reddit und X.", skill("mvanhorn/last30days-skill"), README)
D["Graphify"] = ("Verwandelt Dateien in einen Wissensgraphen, den du befragen kannst, statt sie einzeln zu durchsuchen.", skill("Graphify-Labs/graphify"), README)
D["Context7"] = ("Liefert Claude aktuelle Dokumentation und Codebeispiele für Bibliotheken, damit keine veralteten Aufrufe entstehen. Du schreibst nur use context7 in deinen Auftrag.",
  mcp("context7", "npx -y @upstash/context7-mcp"), "Gratis-Stufe; ein API-Schlüssel erhöht das Limit.")
D["Firecrawl MCP"] = ("Liest Webseiten und gibt sie als saubere Daten zurück, auch bei Seiten mit viel Script. Du brauchst einen API-Schlüssel von firecrawl.dev.",
  mcp("firecrawl", "npx -y firecrawl-mcp", ["Hinterlege deinen Schlüssel dazu: $ claude mcp add firecrawl -e FIRECRAWL_API_KEY=<dein Schlüssel> -- npx -y firecrawl-mcp"]), "1.000 Credits im Monat gratis.")
D["Exa MCP"] = ("Eine Websuche, die für KI gebaut ist und gute Treffer für Recherche, Firmen und Quellen liefert. Du brauchst einen API-Schlüssel von exa.ai.",
  ["Voraussetzung: Konto bei exa.ai und API-Schlüssel.", "Eintrag für Claude Code nach README des Projekts anlegen.", "Mit /mcp prüfen, ob der Server läuft."], README)

# ---------- Automation ----------
D["n8n MCP"] = ("Gibt Claude Zugriff auf die Dokumentation und die Bausteine von n8n, damit es Workflows richtig zusammensetzt statt zu raten.",
  mcp("n8n-mcp", "npx n8n-mcp", ["Schlüssel und Adresse deiner n8n-Instanz nach README als Umgebungsvariablen setzen."]), README)
D["n8n Skills"] = ("Skills, die Claude beibringen, saubere n8n-Workflows zu bauen: Ausdrücke, Code-Knoten, typische Fehler.", skill("czlonkowski/n8n-skills"), README)
D["Browser Use"] = ("Lässt eine KI beliebige Webseiten bedienen: klicken, tippen, Formulare ausfüllen. Das Projekt steuert einen echten Browser.",
  ["Voraussetzung: Python.", "$ pip install browser-use", "$ playwright install chromium", "Beispiel aus dem README mit deinem Sprachmodell-Schlüssel starten."], README)
D["Playwright MCP"] = ("Von Microsoft: Claude öffnet deine Webseite in einem Browser, klickt sich durch und kann sie testen. Hilfreich, um eigene Änderungen zu prüfen.",
  mcp("playwright", "npx @playwright/mcp@latest"), "")
D["Google Workspace MCP"] = ("Verbindet Gmail, Kalender, Drive, Docs und weitere Google-Dienste mit Claude. Du legst dafür einmal Zugangsdaten bei Google an.",
  ["Voraussetzung: Google-Cloud-Projekt mit OAuth-Zugang und Python mit uv.", "Zugangsdaten nach Projekt-Anleitung erzeugen.", "Server mit $ claude mcp add eintragen, wie im README beschrieben."], README)
D["Nod"] = ("Ein Assistent für Postfach, Termine, Nachfassen und Rechnungen von n8n. Im Repository liegt der Quellcode, eine Lizenzdatei fehlt.",
  ["Repository öffnen und Setup nach README ausführen."], README)
D["Composio"] = ("Eine Schicht, über die du hunderte Apps mit einer einzigen Verbindung an einen Agenten hängst. Gratis-Stufe vorhanden.",
  ["Konto bei composio.dev anlegen und API-Schlüssel erzeugen.", "SDK für Python oder JavaScript nach Anleitung installieren.", "Apps verbinden und im Agenten verwenden."], "")
D["Activepieces"] = ("Eine offene Automatisierungsplattform ähnlich Zapier mit MCP-Unterstützung. Selbst gehostet ist sie gratis, die Cloud kostet ab etwa 25 Dollar im Monat.",
  docker("Activepieces", "die Weboberfläche"), "")

# ---------- Marketing ----------
D["Claude SEO"] = ("Prüft eine Webseite in Minuten auf SEO-Probleme: Technik, Inhalte, Struktur, Links. Am Ende steht eine Liste mit Handlungsempfehlungen.", skill("AgriciDaniel/claude-seo"), README)
D["Claude Blog"] = ("Schreibt Blogartikel und bewertet sie vorab auf Qualität und Auffindbarkeit.", skill("AgriciDaniel/claude-blog"), README)
D["GEO-SEO"] = ("Optimiert Inhalte so, dass sie von KI-Suchen zitiert werden, nicht nur bei Google gut stehen.", skill("zubair-trabzada/geo-seo-claude"), README)
D["Open SEO"] = ("Bindet Search Console, Google Analytics 4 und Ranking-Daten an Claude an. Im Repository liegt keine Lizenzdatei.", skill("Ryze-AI-Adgent/open-seo-mcp-claude-skills"), README)
D["Search Console MCP"] = ("Holt echte Daten aus der Google Search Console in Claude: Suchanfragen, Klicks, Positionen.",
  ["Voraussetzung: Python und Zugang zur Google Search Console.", "$ git clone https://github.com/AminForou/mcp-gsc.git", "Zugangsdaten bei Google einrichten und Server nach README eintragen."], "Läuft lokal.")
D["Marketing Skills"] = ("Ein Paket mit Skills für Conversion, Texte und Wachstum. Claude greift darauf zurück, wenn du Seiten, Texte oder Kampagnen planst.", skill("coreyhaines31/marketingskills"), README)
D["AI Marketing"] = ("Audits, Strategie und Kampagnenhilfe in einem Skill-Paket für Claude.", skill("zubair-trabzada/ai-marketing-claude"), README)
D["AI Marketing Skills"] = ("Das Vorgehen einer Marketing-Agentur als Sammlung von Skills.", skill("ericosiu/ai-marketing-skills"), README)
D["Social Media Skills"] = ("Skills für Beiträge, Formate und Reichweite in sozialen Netzwerken.", skill("charlie947/social-media-skills"), README)
D["Humanizer"] = ("Nimmt Texten den typischen KI-Klang, indem er Floskeln und Muster erkennt und natürlicher umschreibt.", skill("blader/humanizer"), README)
D["Viral Content Skills"] = ("Leitet aus erfolgreichen Videos Hooks und Strukturen ab. Die Skills sind frei, der zugehörige Datendienst kann kosten.", skill("vyralcontent/content-skills"), README)
D["Postiz"] = ("Plant Beiträge für viele soziale Netzwerke an einer Stelle. Selbst gehostet gratis, Cloud ab 29 Dollar im Monat.", docker("Postiz", "die Weboberfläche"), "")
D["Resend MCP"] = ("Lässt Claude E-Mails über Resend versenden. Du brauchst ein Resend-Konto und einen API-Schlüssel.",
  ["Voraussetzung: Konto bei resend.com, verifizierte Domain und API-Schlüssel.", "Eintrag für Claude Code nach README anlegen.", "Mit /mcp prüfen, ob der Server läuft."], "Vor dem Versand von Mails immer erst eine Testadresse nutzen.")
D["PostHog MCP"] = ("Beantwortet Fragen zu deinen Produktdaten in normaler Sprache. Die Gratis-Stufe von PostHog ist großzügig.",
  ["Voraussetzung: PostHog-Konto und API-Schlüssel.", "Eintrag für Claude Code nach README anlegen."], README)
D["DataForSEO MCP"] = ("Live-Daten zu Keywords, Suchvolumen und Wettbewerb. Abgerechnet wird nach Verbrauch, die Mindesteinzahlung liegt bei 50 Dollar.",
  mcp("dataforseo", "npx -y dataforseo-mcp-server", ["Zugangsdaten nach README als Umgebungsvariablen hinterlegen."]), "Paketname und Variablen im README prüfen.")

# ---------- Ads ----------
D["Claude Ads"] = ("Prüft alle deine Werbekonten mit einem Befehl und zeigt, wo Budget verloren geht.", skill("AgriciDaniel/claude-ads"), README)
D["Ads Audit"] = ("Bewertet jedes Werbekonto nach festen Kriterien und gibt Verbesserungen aus.", skill("tapanshah/ads-audit-claude"), README)
D["Google Ads MCP"] = ("Der offizielle Connector von Google, über den Claude deine Google-Ads-Konten liest. Das Anzeigenbudget zahlst du extra.",
  ["Voraussetzung: Google-Ads-Konto, Entwickler-Token und Python.", "Zugangsdaten nach README einrichten.", "Server mit $ claude mcp add eintragen."], README)
D["Google Analytics MCP"] = ("Bringt Daten aus Google Analytics 4 in Claude, damit du Fragen zu Besuchern und Verhalten stellen kannst.",
  ["Voraussetzung: Google-Analytics-4-Konto und Python.", "Zugang nach README einrichten.", "Server mit $ claude mcp add eintragen."], README)
D["Meta Ads MCP"] = ("Steuert Facebook- und Instagram-Anzeigen aus Claude heraus. Der Start ist gratis, größere Pläne kosten.",
  ["Voraussetzung: Meta-Werbekonto.", "Anleitung auf dem Projekt folgen und Konto verbinden."], README)
D["Facebook Ads MCP"] = ("Liest deine Kampagnen und findet Streuverluste. Die Basis ist gratis, Plus kostet ab 49 Dollar im Monat.",
  ["Voraussetzung: Meta-Werbekonto und Python.", "Zugang nach README einrichten.", "Server mit $ claude mcp add eintragen."], README)

# ---------- Business ----------
D["Knowledge Work Plugins"] = ("Von Anthropic: Plugins für Vertrieb, Finanzen, Support und andere Fachbereiche.",
  ["Voraussetzung: Claude Code oder Claude Desktop mit Plugin-Unterstützung.", "$ /plugin marketplace add anthropics/knowledge-work-plugins", "$ /plugin install <Name des Plugins>"], "")
D["Hormozi Audit"] = ("Prüft ein Geschäftsmodell nach Alex Hormozis Kriterien, zum Beispiel Angebot, Preis und Kundengewinnung.", skill("viclaranja/hormozi-ai-skill"), README)
D["Hormozi Skills"] = ("Hilft, Angebote, Hooks und Verkaufsbotschaften im Stil von Hormozi zu entwickeln.", skill("alexsmedile/hormozi-skills"), README)
D["Cold Outreach"] = ("Schreibt Kaltakquise-Nachrichten im Hormozi-Stil.", skill("rediumvex/hormozi-sales-cold-outreach-claude"), README)
D["Wondel Skills"] = ("Playbooks für Vertrieb und Überzeugungsarbeit als Skills.", skill("wondelai/skills"), README)
D["Twenty CRM"] = ("Ein offenes CRM, das Claude bedienen kann. Selbst gehostet gratis, Cloud ab 9 Dollar pro Nutzer.", docker("Twenty", "die Weboberfläche"), "")
D["Stripe Agent Toolkit"] = ("Offizielle Werkzeuge von Stripe, mit denen Agenten Zahlungen, Rechnungen und Umsatz abfragen. Du zahlst nur Gebühren je Zahlung.",
  ["Voraussetzung: Stripe-Konto und ein eingeschränkter API-Schlüssel.", "Nach README von github.com/stripe/ai das Paket für deine Sprache oder den MCP-Server einrichten."], "Zuerst mit dem Testmodus arbeiten.")
D["Shopify AI Toolkit"] = ("Werkzeuge, mit denen KI einen Shopify-Shop baut und führt. Das Toolkit ist frei, du brauchst ein Shopify-Abo.",
  ["Voraussetzung: Shopify-Konto.", "Nach README Toolkit installieren und mit dem Shop verbinden."], README)

# ---------- Sicherheit ----------
D["Sherlock"] = ("Sucht einen Benutzernamen auf hunderten Webseiten und zeigt, wo er vergeben ist. Nutze es für dich selbst oder mit Erlaubnis, nicht um Personen nachzustellen.",
  ["Voraussetzung: Python.", "$ pipx install sherlock-project", "Suche starten: $ sherlock deinname"], "")
D["Claude-BugHunter"] = ("Skills für Bug-Bounty-Programme. Teste nur Systeme, bei denen du ausdrücklich dazu berechtigt bist.", skill("elementalsouls/Claude-BugHunter"), README)

# Automatisch: Namen müssen alle in data.CATS vorkommen
