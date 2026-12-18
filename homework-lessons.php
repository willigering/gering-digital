<?php
declare(strict_types=1);
/** Install the supplied private workbook once, without replacing existing work. */
function hw_install_lessons(PDO $db): void {
    hw_install_practice_exams($db);
    hw_install_exam_guide($db);
    $id='it-v-lernbook';
    $source=__DIR__.'/homework-lessons/'.$id.'.php';
    if (!is_file($source)) return; // Compatible with a partially uploaded release.
    $marker='installed:'.$id.':1';
    $q=$db->prepare('SELECT 1 FROM homework WHERE id=?');
    $q->execute([$marker]);
    if ($q->fetchColumn()) return;
    if (!defined('HW_LESSON_SOURCE')) define('HW_LESSON_SOURCE',true);
    $html=require $source;
    if (!is_string($html) || !str_contains($html,'id="gd-itv-theme"')) throw new RuntimeException('Lernbuchquelle unvollständig.');
    $dir=__DIR__.'/data/homework';
    if (!is_dir($dir) && !mkdir($dir,0700,true) && !is_dir($dir)) throw new RuntimeException('Lernbuchordner fehlt.');
    if (!is_file($dir.'/.htaccess') && file_put_contents($dir.'/.htaccess',"Require all denied\n",LOCK_EX)===false) throw new RuntimeException('Schutzregel fehlt.');
    $db->beginTransaction();
    try {
        // Recheck under the write lock; never reinstall a user-deleted lesson.
        $db->exec("UPDATE homework SET value=value WHERE id='__lesson_lock__'");
        $q->execute([$marker]);
        if (!$q->fetchColumn()) {
            $exists=$db->prepare('SELECT 1 FROM modules WHERE id=?');$exists->execute([$id]);
            $file=$dir.'/'.$id.'.html';
            if (!$exists->fetchColumn()) {
                if (!file_exists($file)) {
                    $tmp=tempnam($dir,'.lesson-');
                    if ($tmp===false) throw new RuntimeException('Temporäre Datei fehlt.');
                    try {
                        if (file_put_contents($tmp,$html,LOCK_EX)!==strlen($html)) throw new RuntimeException('Lernbuch konnte nicht geschrieben werden.');
                        chmod($tmp,0600);
                        if (!rename($tmp,$file)) throw new RuntimeException('Lernbuch konnte nicht aktiviert werden.');
                    } finally { if (is_file($tmp)) unlink($tmp); }
                }
                $insert=$db->prepare("INSERT OR IGNORE INTO modules(id,title,topic,date,status,filename,created,category_id) VALUES(?,?,?,?,'offen',?,?,?)");
                $insert->execute([$id,'Grundlagen der Programmierung','IT V · Lernbuch mit Übungen und Lückentexten','2026-12-13',$id.'.html',gmdate('c'),'it-5']);
            }
            $db->prepare('INSERT OR IGNORE INTO homework(id,value,updated) VALUES(?,?,?)')->execute([$marker,'done',gmdate('c')]);
        }
        $db->commit();
    } catch (Throwable $e) { if ($db->inTransaction()) $db->rollBack(); throw $e; }
}

/** Add both practice exams once; existing files, workbooks and deletions are respected. */
function hw_install_practice_exams(PDO $db): void {
    $items = [
        ['probe-ek-05', 'Probe-EK 05 – IT-Support', 'IT V · Ticketverwaltung · 90 Minuten · 100 Punkte'],
        ['probe-ek-06', 'Probe-EK 06 – Netzwerkverwaltung', 'IT V · Switches und Racks · 90 Minuten · 100 Punkte'],
        ['probe-ek-iv-trainer', 'Probe-EK IV – Syntax & Logik', 'IT V · Interaktiver Prüfungstrainer · 60 Aufgaben · 14 Diagramme · KI-Auswertung'],
        ['letzte-probe-ek-05', 'LETZTE PROBE EK – Probe-EK 05', 'IT V · Kino und Sportverein · 90 Minuten · 100 Punkte · KI-Auswertung'],
    ];
    $markerQuery = $db->prepare('SELECT 1 FROM homework WHERE id=?');
    foreach ($items as [$id,$title,$topic]) {
        $marker='installed:'.$id.':1';
        $markerQuery->execute([$marker]);
        if ($markerQuery->fetchColumn()) continue;
        $markerQuery->closeCursor();
        if (in_array($id, ['probe-ek-iv-trainer','letzte-probe-ek-05'], true)) {
            $source = __DIR__.'/homework-lessons/'.$id.'.html';
            // Incremental deploys may upload the installer before the workbook.
            if (!is_file($source)) continue;
            $html = file_get_contents($source);
            $expectedTasks = $id === 'letzte-probe-ek-05' ? 30 : 60;
            if (!is_string($html) || substr_count($html, 'data-task=') !== $expectedTasks) continue;
            if ($id === 'letzte-probe-ek-05') {
                preg_match_all('/data-points="(\d+)"/', $html, $points);
                if (count($points[1]) !== 30 || array_sum($points[1]) !== 100) continue;
            }
        } else {
            $html = hw_practice_exam_html($id);
        }
        $dir=__DIR__.'/data/homework';
        if (!is_dir($dir) && !mkdir($dir,0700,true) && !is_dir($dir)) throw new RuntimeException('Klausurordner fehlt.');
        if (!is_file($dir.'/.htaccess') && file_put_contents($dir.'/.htaccess',"Require all denied\n",LOCK_EX)===false) throw new RuntimeException('Schutzregel fehlt.');
        $db->beginTransaction();
        try {
            $db->exec("UPDATE homework SET value=value WHERE id='__lesson_lock__'");
            $markerQuery->execute([$marker]);
            $installed=$markerQuery->fetchColumn();
            $markerQuery->closeCursor();
            if (!$installed) {
                $exists=$db->prepare('SELECT 1 FROM modules WHERE id=?');
                $exists->execute([$id]);
                if (!$exists->fetchColumn()) {
                    $target=$dir.'/'.$id.'.html';
                    if (!is_file($target)) {
                        $temp=tempnam($dir,'.exam-');
                        if ($temp===false) throw new RuntimeException('Klausur konnte nicht vorbereitet werden.');
                        try {
                            if (file_put_contents($temp,$html,LOCK_EX)!==strlen($html) || !chmod($temp,0600) || !rename($temp,$target)) throw new RuntimeException('Klausur konnte nicht installiert werden.');
                        } finally { if (is_file($temp)) unlink($temp); }
                    }
                    $insert=$db->prepare("INSERT OR IGNORE INTO modules(id,title,topic,date,status,filename,created,category_id) VALUES(?,?,?,?,'offen',?,?,?)");
                    $insert->execute([$id,$title,$topic,$id === 'letzte-probe-ek-05' ? '2026-12-17' : '2026-12-15',$id.'.html',gmdate('c'),'it-5']);
                }
                $db->prepare('INSERT OR IGNORE INTO homework(id,value,updated) VALUES(?,?,?)')->execute([$marker,'done',gmdate('c')]);
            }
            $db->commit();
        } catch (Throwable $e) { if ($db->inTransaction()) $db->rollBack(); throw $e; }
    }
}

function hw_practice_exam_html(string $id): string {
    if ($id==='probe-ek-05') return <<<'EXAM_FIVE'
<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Probe-EK 05 – IT-Support · Ticketverwaltung</title><style>
:root{color-scheme:dark;--bg:#101820;--panel:#17242d;--line:#354956;--ink:#e7edf0;--accent:#70d1bd;--muted:#a9bcc5}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 85% 0,#223e47 0,transparent 45%),var(--bg);color:var(--ink);font:16px/1.65 system-ui,sans-serif}main{max-width:980px;margin:auto;padding:32px 18px 70px}.hero,.blockhead,.task-card{border:1px solid var(--line);border-radius:12px;padding:24px;background:var(--panel)}.hero{background:linear-gradient(130deg,#203b43,#18252e);margin-bottom:24px}h1{font-size:clamp(28px,5vw,43px);line-height:1.15;margin:12px 0}h2,h3{line-height:1.3;margin:0 0 12px}.eyebrow,.blockhead>span{font-size:12px;letter-spacing:2px;color:var(--accent);font-weight:700}.meta{display:flex;flex-wrap:wrap;gap:12px;margin:18px 0}.meta b{border:1px solid #52736f;padding:7px 12px;border-radius:6px;color:var(--accent)}nav{display:flex;flex-wrap:wrap;gap:12px}nav a{color:var(--accent)}.block{margin:28px 0}.blockhead{border-left:4px solid var(--accent);margin-bottom:12px}.blockhead p{color:var(--muted);margin:0}.task-card{margin:12px 0}.task-card h3{display:flex;justify-content:space-between;color:var(--accent)}.task-card h3 span{font-size:14px;color:var(--muted)}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.65 ui-monospace,Consolas,monospace;background:#0d141a;padding:15px;border:1px solid #354956;border-radius:8px;color:#cbe3e3}label{display:block;color:var(--muted);font-size:13px;margin:12px 0 5px}textarea{width:100%;resize:vertical;min-height:84px;background:#0e171e;border:1px solid #536a74;border-radius:8px;color:var(--ink);padding:12px;font:15px/1.6 ui-monospace,Consolas,monospace}textarea:focus{outline:2px solid var(--accent)}details{margin-top:14px;border:1px solid #47685d;border-radius:8px;padding:12px}summary{cursor:pointer;color:var(--accent);font-weight:600}footer{color:var(--muted);font-size:13px}@media print{:root{color-scheme:light}body,main,.hero,.blockhead,.task-card,pre,textarea{background:white!important;color:#111!important}main{padding:0}.task-card{break-inside:avoid}details:not([open]),nav{display:none}.blockhead{break-after:avoid}.task-card h3,.task-card h3 span,.eyebrow,.blockhead>span{color:#111}.hero,.blockhead,.task-card{border-color:#bbb}textarea{border-color:#aaa}} </style></head><body><main><header class="hero"><span class="eyebrow">IT V · PRÜFUNGSTRAINING · PROBE-EK 05</span><h1>IT-Support · Ticketverwaltung</h1><div class="meta"><b>90 Minuten</b><b>100 Punkte</b><b>28 Teilaufgaben</b></div><p><strong>Ausgangssituation:</strong> Sie arbeiten in der IT-Abteilung eines Bildungszentrums. Eine C#-Anwendung soll Supporttickets, Ersatzteile und die Bearbeitungszeit verwalten. Vor der Einführung prüfen Sie Programmteile anhand von Testfällen. Für die spätere gemeinsame Nutzung wird eine relationale Datenbank vorbereitet.</p><p>82 Minuten Bearbeitung, 8 Minuten Lesen und Kontrolle. Die Codeausschnitte sind unabhängig; kurze Begründungen genügen. Keine Hilfsmittel im Prüfungsmodus. Musterlösungen erst nach Bearbeitung öffnen. Bei Chen-Kardinalitäten sind die maximalen Zuordnungen gefragt.</p><p>Eigenständig erstellte Übung nach dem Aufbau der Probe-EK 04, keine offizielle IHK-Prüfung.</p></header><section class="block"><header class="blockhead"><span>AUFGABE 01</span><h2>Variablen und Aufrufe</h2><p>20 Minuten · 26 Punkte</p></header><article class="task-card" data-task="1a" data-points="3"><h3>1a) <span>3 Punkte</span></h3><p>Für ein Supportticket sind die Ticketkennung T-042, die Anzahl betroffener PCs 6 und der Standort Ost zu speichern. Ordnen Sie jeder Angabe int oder string zu.</p><label for="answer-1a">Ihre Antwort</label><textarea id="answer-1a" name="answer-1a" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Ticketkennung: string; Anzahl: int; Standort: string. Die Anzahl ist eine ganze Zahl, die beiden anderen Angaben sind Text.</pre></details></article><article class="task-card" data-task="1b" data-points="3"><h3>1b) <span>3 Punkte</span></h3><p>Erläutern Sie die Funktion beider Anweisungen. Nennen Sie den Datentyp.</p><pre>int offen;
offen = 12;</pre><label for="answer-1b">Ihre Antwort</label><textarea id="answer-1b" name="answer-1b" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Die erste Zeile deklariert offen als int. Die zweite weist der bereits deklarierten Variablen den Wert 12 zu.</pre></details></article><article class="task-card" data-task="1c" data-points="4"><h3>1c) <span>4 Punkte</span></h3><p>Die Arbeitsplatzkennung 0042 muss einschließlich führender Nullen erhalten bleiben. Deklarieren und initialisieren Sie die Variable platz mit expliziter Typangabe.</p><label for="answer-1c">Ihre Antwort</label><textarea id="answer-1c" name="answer-1c" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>string platz = &quot;0042&quot;;</pre><p>Die Kennung ist Text, keine Rechengröße. 0042 als int würde als 42 gespeichert.</p></details></article><article class="task-card" data-task="1d" data-points="4"><h3>1d) <span>4 Punkte</span></h3><p>Geben Sie die Werte von offen und alt direkt nach A und B an.</p><pre>int offen = 14;
int alt = offen;
offen = 9; // A
alt = offen;
offen = 11; // B</pre><label for="answer-1d">Ihre Antwort</label><textarea id="answer-1d" name="answer-1d" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>A: offen = 9, alt = 14.
B: offen = 11, alt = 9.</pre><p>int-Werte werden bei der Zuweisung kopiert.</p></details></article><article class="task-card" data-task="1e" data-points="4"><h3>1e) <span>4 Punkte</span></h3><p>Für sieben PCs soll ein Etikett mit der Aufschrift „Service Süd“ gedruckt werden. Schreiben Sie den vollständigen Methodenaufruf.</p><pre>static void Etikett(string text, int anzahl)</pre><label for="answer-1e">Ihre Antwort</label><textarea id="answer-1e" name="answer-1e" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Etikett(&quot;Service Süd&quot;, 7);</pre></details></article><article class="task-card" data-task="1f" data-points="4"><h3>1f) <span>4 Punkte</span></h3><p>Die Methode Melden schreibt jeweils „Ticket “ gefolgt von der Kennung in eine neue Zeile. Notieren Sie die vier Ausgaben in Reihenfolge.</p><pre>● → Ausgabe &quot;Beginn&quot; → Melden(&quot;A12&quot;) → Melden(&quot;B03&quot;) → Ausgabe &quot;Fertig&quot; → Ende</pre><label for="answer-1f">Ihre Antwort</label><textarea id="answer-1f" name="answer-1f" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Beginn
Ticket A12
Ticket B03
Fertig</pre></details></article><article class="task-card" data-task="1g" data-points="4"><h3>1g) <span>4 Punkte</span></h3><p>Fünf PCs sollen zwei Stunden geprüft werden. Der Aufruf meldet zwei PCs für fünf Stunden. Erklären Sie die Zuordnung, warum der Compiler den Fehler nicht erkennt, und korrigieren Sie den Aufruf.</p><pre>Pruefen(5, 2);
static void Pruefen(int stunden, int anzahl)</pre><label for="answer-1g">Ihre Antwort</label><textarea id="answer-1g" name="answer-1g" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>5 wird stunden und 2 wird anzahl zugewiesen. Beide Parameter sind int; der Aufruf ist typkorrekt. Richtig: Pruefen(2, 5);</pre></details></article></section><section class="block"><header class="blockhead"><span>AUFGABE 02</span><h2>Rückgaben und Klassen</h2><p>21 Minuten · 25 Punkte</p></header><article class="task-card" data-task="2a" data-points="3"><h3>2a) <span>3 Punkte</span></h3><p>Geben Sie pro Methodenkopf den Rückgabetyp an. Bei void schreiben Sie „keiner“.</p><pre>static string TicketCode(int nr)
static int OffeneTickets()
static void Abschliessen(int nr)</pre><label for="answer-2a">Ihre Antwort</label><textarea id="answer-2a" name="answer-2a" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>string; int; keiner (void).</pre></details></article><article class="task-card" data-task="2b" data-points="4"><h3>2b) <span>4 Punkte</span></h3><p>Schreiben Sie die Methode Restzeit. Sie erhält zuerst die geplante und dann die verbrauchte Zeit in Minuten als int und liefert deren Differenz als int zurück.</p><label for="answer-2b">Ihre Antwort</label><textarea id="answer-2b" name="answer-2b" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>static int Restzeit(int geplant, int verbraucht)
{
    return geplant - verbraucht;
}</pre></details></article><article class="task-card" data-task="2c" data-points="4"><h3>2c) <span>4 Punkte</span></h3><p>Die Ausgabe soll nach einer Zeitverlängerung 40 ergeben, zeigt aber 30. Erklären Sie den Rückgabewert und berichtigen Sie die zweite Zeile.</p><pre>int minuten = 30;
Verlaengern(minuten);
Console.WriteLine(minuten);
static int Verlaengern(int zeit)
{
    return zeit + 10;
}</pre><label for="answer-2c">Ihre Antwort</label><textarea id="answer-2c" name="answer-2c" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Die Methode liefert 40 zurück, der Wert wird aber verworfen. minuten bleibt 30. Richtig: minuten = Verlaengern(minuten);</pre></details></article><article class="task-card" data-task="2d" data-points="3"><h3>2d) <span>3 Punkte</span></h3><p>Ermitteln Sie die Rückgabewerte der Methode Dringlichkeit für die Testfälle 3, 4 und 5 betroffene PCs.</p><pre>● → Anzahl entgegennehmen → Entscheidung: Anzahl &lt; 4?
  ja   → Rückgabe 1
  nein → Rückgabe 2</pre><label for="answer-2d">Ihre Antwort</label><textarea id="answer-2d" name="answer-2d" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>3 → 1; 4 → 2; 5 → 2. Der Grenzwert 4 fällt in den Nein-Zweig.</pre></details></article><article class="task-card" data-task="2e" data-points="3"><h3>2e) <span>3 Punkte</span></h3><p>Nennen Sie die Klasse und die Anzahl erzeugter Objekte. Begründen Sie die Anzahl.</p><pre>Ticket a = new Ticket(&quot;T1&quot;, 2);
Ticket b = new Ticket(&quot;T2&quot;, 4);</pre><label for="answer-2e">Ihre Antwort</label><textarea id="answer-2e" name="answer-2e" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Klasse Ticket; zwei Objekte, weil new Ticket(...) zweimal ausgeführt wird.</pre></details></article><article class="task-card" data-task="2f" data-points="4"><h3>2f) <span>4 Punkte</span></h3><p>Erzeugen Sie mit den vorhandenen Variablen ein Objekt der Klasse Arbeitsplatz in der neu deklarierten Variablen pc.</p><pre>public Arbeitsplatz(string code, string raum, int baujahr)
int jahr = 2024;
string ort = &quot;R12&quot;;
string kennung = &quot;PC-18&quot;;</pre><label for="answer-2f">Ihre Antwort</label><textarea id="answer-2f" name="answer-2f" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Arbeitsplatz pc = new Arbeitsplatz(kennung, ort, jahr);</pre></details></article><article class="task-card" data-task="2g" data-points="4"><h3>2g) <span>4 Punkte</span></h3><p>Erklären Sie den Typfehler und korrigieren Sie die Anweisung für paket.</p><pre>public Ersatzteil(string name, int menge)
Ersatzteil paket = new Ersatzteil(&quot;SSD&quot;, &quot;5&quot;);</pre><label for="answer-2g">Ihre Antwort</label><textarea id="answer-2g" name="answer-2g" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Der zweite Parameter erwartet int, &quot;5&quot; ist string. Richtig: Ersatzteil paket = new Ersatzteil(&quot;SSD&quot;, 5);</pre></details></article></section><section class="block"><header class="blockhead"><span>AUFGABE 03</span><h2>Arrays und Schleifen</h2><p>21 Minuten · 25 Punkte</p></header><article class="task-card" data-task="3a" data-points="3"><h3>3a) <span>3 Punkte</span></h3><p>Die Zahl der täglich gelösten Tickets wird bisher in fünf Variablen gespeichert. Erläutern Sie einen Vorteil eines int-Arrays. Gehen Sie auf Einzelzugriff und Wochenauswertung ein.</p><label for="answer-3a">Ihre Antwort</label><textarea id="answer-3a" name="answer-3a" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Ein Tageswert ist über seinen Index erreichbar; alle Werte können mit einer Schleife verarbeitet werden, ohne fünf unterschiedliche Variablennamen zu verwenden.</pre></details></article><article class="task-card" data-task="3b" data-points="3"><h3>3b) <span>3 Punkte</span></h3><p>Nennen Sie Elementanzahl, letzten gültigen Index und Anfangswert des letzten Elements.</p><pre>int[] tickets = new int[6];</pre><label for="answer-3b">Ihre Antwort</label><textarea id="answer-3b" name="answer-3b" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>6 Elemente; Index 5; Anfangswert 0.</pre></details></article><article class="task-card" data-task="3c" data-points="3"><h3>3c) <span>3 Punkte</span></h3><p>Die Supportteams sind von 1 bis 5 nummeriert. Die Werte sind in derselben Reihenfolge gespeichert. Geben Sie die Ticketanzahl für Team 3, 1 und 5 an.</p><pre>int[] anzahl = { 7, 11, 4, 16, 9 };</pre><label for="answer-3c">Ihre Antwort</label><textarea id="answer-3c" name="answer-3c" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Team 3: 4; Team 1: 7; Team 5: 9. Teamnummer minus 1 ist der Index.</pre></details></article><article class="task-card" data-task="3d" data-points="4"><h3>3d) <span>4 Punkte</span></h3><p>Erstellen Sie ein Testprotokoll für i = 0, 1, 2, 3. Geben Sie jeweils summe nach der Addition an.</p><pre>int[] werte = { 3, 8, 5, 7 };
int summe = 0;
for (int i = 0; i &lt; werte.Length; i++)
{
    summe = summe + werte[i];
}</pre><label for="answer-3d">Ihre Antwort</label><textarea id="answer-3d" name="answer-3d" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>i=0: 3; i=1: 11; i=2: 16; i=3: 23.</pre></details></article><article class="task-card" data-task="3e" data-points="4"><h3>3e) <span>4 Punkte</span></h3><p>Der Zugriff auf den letzten Ticketwert führt zu einer Ausnahme. Erklären Sie verwendeten und letzten gültigen Index. Korrigieren Sie den Zugriff für jedes nicht leere Array.</p><pre>int[] zahlen = { 8, 5, 12, 4 };
Console.WriteLine(zahlen[zahlen.Length]);</pre><label for="answer-3e">Ihre Antwort</label><textarea id="answer-3e" name="answer-3e" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Length ist 4, letzter Index 3. Index 4 existiert nicht. Richtig: Console.WriteLine(zahlen[zahlen.Length - 1]);</pre></details></article><article class="task-card" data-task="3f" data-points="4"><h3>3f) <span>4 Punkte</span></h3><p>Der erste Wert gehört zur vorherigen Schicht. Bestimmen Sie die drei Ausgaben und i beim Schleifenende.</p><pre>werte = { 20, 7, 12, 5 }
● → i = 1 → Entscheidung: i &lt; 4?
  ja   → Ausgabe werte[i] → i = i + 1 → zurück zur Entscheidung
  nein → Ende</pre><label for="answer-3f">Ihre Antwort</label><textarea id="answer-3f" name="answer-3f" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Ausgaben: 7, 12, 5; i am Ende: 4.</pre></details></article><article class="task-card" data-task="3g" data-points="4"><h3>3g) <span>4 Punkte</span></h3><p>Erwartet wird die Gesamtzahl 19. Geben Sie den tatsächlichen Rückgabewert an, erklären Sie die Ursache und nennen Sie die zu entfernende Zeile.</p><pre>static int Summe(int[] werte)
{
    int gesamt = 0;
    for (int i = 0; i &lt; werte.Length; i++)
    {
        gesamt += werte[i];
        return gesamt; // A
    }
    return gesamt; // B
}
// Aufruf mit { 6, 8, 5 }</pre><label for="answer-3g">Ihre Antwort</label><textarea id="answer-3g" name="answer-3g" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>6. return in der Schleife beendet die gesamte Methode beim ersten Durchlauf. Zeile A entfernen; B bleibt.</pre></details></article></section><section class="block"><header class="blockhead"><span>AUFGABE 04</span><h2>Datenmodell und SQL</h2><p>20 Minuten · 24 Punkte</p></header><article class="task-card" data-task="4a" data-points="3"><h3>4a) <span>3 Punkte</span></h3><p>Erläutern Sie den Unterschied zwischen Entität und Entitätstyp anhand eines konkreten Supporttickets.</p><label for="answer-4a">Ihre Antwort</label><textarea id="answer-4a" name="answer-4a" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Entitätstyp Ticket beschreibt gleichartige Tickets mit gemeinsamen Attributen; Entität ist z. B. das konkrete Ticket T-042.</pre></details></article><article class="task-card" data-task="4b" data-points="3"><h3>4b) <span>3 Punkte</span></h3><p>Ein Arbeitsplatz trägt die Bezeichnung PC-18. Erklären Sie ein Attribut und nennen Sie Attribut und Attributwert.</p><label for="answer-4b">Ihre Antwort</label><textarea id="answer-4b" name="answer-4b" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Attribut = Eigenschaft einer Entität; Attribut Bezeichnung, Attributwert PC-18.</pre></details></article><article class="task-card" data-task="4c" data-points="4"><h3>4c) <span>4 Punkte</span></h3><p>Ein Techniker bearbeitet mehrere Tickets; jedes Ticket ist genau einem Techniker zugeordnet. Ergänzen Sie die Chen-Kardinalitäten links und rechts und begründen Sie beide.</p><pre>[ Techniker ] ── (1) ── ◇ bearbeitet ◇ ── (2) ── [ Ticket ]</pre><label for="answer-4c">Ihre Antwort</label><textarea id="answer-4c" name="answer-4c" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Links 1, weil jedes Ticket einen Techniker hat. Rechts n, weil ein Techniker mehrere Tickets bearbeiten kann.</pre></details></article><article class="task-card" data-task="4d" data-points="4"><h3>4d) <span>4 Punkte</span></h3><p>Jeder PC besitzt höchstens eine aktive Inventarmarke, jede Marke gehört genau einem PC. Ein Mitarbeiter kann mehrere Schulungen besuchen und jede Schulung mehrere Mitarbeiter haben. Nennen Sie die Chen-Kardinalitäten beider Beziehungen links/rechts.</p><pre>[ PC ] ── (?) ── ◇ besitzt ◇ ── (?) ── [ Marke ]
[ Mitarbeiter ] ── (?) ── ◇ besucht ◇ ── (?) ── [ Schulung ]</pre><label for="answer-4d">Ihre Antwort</label><textarea id="answer-4d" name="answer-4d" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>PC–Marke: 1:1 (maximale Kardinalität); Mitarbeiter–Schulung: n:m.</pre></details></article><article class="task-card" data-task="4e" data-points="3"><h3>4e) <span>3 Punkte</span></h3><p>In der Tabelle ticket kommt der Betreff „Drucker defekt“ mehrfach vor. Erläutern Sie die Funktion von ticket_id als PK und begründen Sie, warum Betreff ungeeignet ist.</p><label for="answer-4e">Ihre Antwort</label><textarea id="answer-4e" name="answer-4e" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Ein PK identifiziert jeden Datensatz eindeutig und darf nicht NULL sein. Betreff ist nicht eindeutig, da er mehrfach vorkommt.</pre></details></article><article class="task-card" data-task="4f" data-points="3"><h3>4f) <span>3 Punkte</span></h3><p>In ticket ist techniker_id ein FK auf techniker(techniker_id). Erklären Sie die Funktion anhand des Technikers mit ID 12.</p><label for="answer-4f">Ihre Antwort</label><textarea id="answer-4f" name="answer-4f" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>ticket.techniker_id = 12 verweist auf den Techniker mit Primärschlüssel 12. Der FK stellt die Beziehung her und eine FK-Constraint schützt die referenzielle Integrität.</pre></details></article><article class="task-card" data-task="4g" data-points="4"><h3>4g) <span>4 Punkte</span></h3><p>Erstellen Sie eine SQL-Abfrage, die alle Tickets ausschließlich mit Kennung und Betreff in dieser Reihenfolge ausgibt.</p><pre>Tabelle ticket
 ticket_id | betreff       | kennung | prioritaet
 1         | Drucker       | T-01    | 2
 2         | Bildschirm    | T-02    | 1
 3         | Anmeldung     | T-03    | 3</pre><label for="answer-4g">Ihre Antwort</label><textarea id="answer-4g" name="answer-4g" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>SELECT kennung, betreff
FROM ticket;</pre></details></article></section><footer>Ende der Klausur · 100 Punkte · Kontrollieren Sie Ihre Antworten, bevor Sie die Musterlösungen öffnen.</footer></main></body></html>
EXAM_FIVE;
    if ($id==='probe-ek-06') return <<<'EXAM_SIX'
<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Probe-EK 06 – Netzwerkverwaltung · Switches und Racks</title><style>
:root{color-scheme:dark;--bg:#101820;--panel:#17242d;--line:#354956;--ink:#e7edf0;--accent:#70d1bd;--muted:#a9bcc5}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 85% 0,#223e47 0,transparent 45%),var(--bg);color:var(--ink);font:16px/1.65 system-ui,sans-serif}main{max-width:980px;margin:auto;padding:32px 18px 70px}.hero,.blockhead,.task-card{border:1px solid var(--line);border-radius:12px;padding:24px;background:var(--panel)}.hero{background:linear-gradient(130deg,#203b43,#18252e);margin-bottom:24px}h1{font-size:clamp(28px,5vw,43px);line-height:1.15;margin:12px 0}h2,h3{line-height:1.3;margin:0 0 12px}.eyebrow,.blockhead>span{font-size:12px;letter-spacing:2px;color:var(--accent);font-weight:700}.meta{display:flex;flex-wrap:wrap;gap:12px;margin:18px 0}.meta b{border:1px solid #52736f;padding:7px 12px;border-radius:6px;color:var(--accent)}nav{display:flex;flex-wrap:wrap;gap:12px}nav a{color:var(--accent)}.block{margin:28px 0}.blockhead{border-left:4px solid var(--accent);margin-bottom:12px}.blockhead p{color:var(--muted);margin:0}.task-card{margin:12px 0}.task-card h3{display:flex;justify-content:space-between;color:var(--accent)}.task-card h3 span{font-size:14px;color:var(--muted)}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.65 ui-monospace,Consolas,monospace;background:#0d141a;padding:15px;border:1px solid #354956;border-radius:8px;color:#cbe3e3}label{display:block;color:var(--muted);font-size:13px;margin:12px 0 5px}textarea{width:100%;resize:vertical;min-height:84px;background:#0e171e;border:1px solid #536a74;border-radius:8px;color:var(--ink);padding:12px;font:15px/1.6 ui-monospace,Consolas,monospace}textarea:focus{outline:2px solid var(--accent)}details{margin-top:14px;border:1px solid #47685d;border-radius:8px;padding:12px}summary{cursor:pointer;color:var(--accent);font-weight:600}footer{color:var(--muted);font-size:13px}@media print{:root{color-scheme:light}body,main,.hero,.blockhead,.task-card,pre,textarea{background:white!important;color:#111!important}main{padding:0}.task-card{break-inside:avoid}details:not([open]),nav{display:none}.blockhead{break-after:avoid}.task-card h3,.task-card h3 span,.eyebrow,.blockhead>span{color:#111}.hero,.blockhead,.task-card{border-color:#bbb}textarea{border-color:#aaa}} </style></head><body><main><header class="hero"><span class="eyebrow">IT V · PRÜFUNGSTRAINING · PROBE-EK 06</span><h1>Netzwerkverwaltung · Switches und Racks</h1><div class="meta"><b>90 Minuten</b><b>100 Punkte</b><b>28 Teilaufgaben</b></div><p><strong>Ausgangssituation:</strong> Ein IT-Systemhaus modernisiert die Netzwerkdokumentation eines Kunden. Die C#-Anwendung erfasst Switches, Patchfelder, Ports und Prüfergebnisse. Die Daten sollen künftig in einer relationalen Datenbank verwaltet werden. Sie überprüfen die Software und das Datenmodell vor dem produktiven Einsatz.</p><p>82 Minuten Bearbeitung, 8 Minuten Lesen und Kontrolle. Die Codeausschnitte sind unabhängig; kurze Begründungen genügen. Keine Hilfsmittel im Prüfungsmodus. Musterlösungen erst nach Bearbeitung öffnen. Bei Chen-Kardinalitäten sind die maximalen Zuordnungen gefragt.</p><p>Eigenständig erstellte Übung nach dem Aufbau der Probe-EK 04, keine offizielle IHK-Prüfung.</p></header><section class="block"><header class="blockhead"><span>AUFGABE 01</span><h2>Variablen und Aufrufe</h2><p>20 Minuten · 26 Punkte</p></header><article class="task-card" data-task="1a" data-points="3"><h3>1a) <span>3 Punkte</span></h3><p>Ordnen Sie int oder string zu: Switchname SW-02, Anzahl freier Ports 16, Gebäudeteil B-West. Mit der Anzahl soll gerechnet werden.</p><label for="answer-1a">Ihre Antwort</label><textarea id="answer-1a" name="answer-1a" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>SW-02: string; 16: int; B-West: string.</pre></details></article><article class="task-card" data-task="1b" data-points="3"><h3>1b) <span>3 Punkte</span></h3><p>Erläutern Sie, was in den beiden Zeilen geschieht. Nennen Sie den Datentyp.</p><pre>int ports;
ports = 24;</pre><label for="answer-1b">Ihre Antwort</label><textarea id="answer-1b" name="answer-1b" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Deklaration der int-Variablen ports; anschließend Zuweisung des Werts 24.</pre></details></article><article class="task-card" data-task="1c" data-points="4"><h3>1c) <span>4 Punkte</span></h3><p>Die Patchfeldkennung 009 muss exakt so gespeichert werden. Deklarieren und initialisieren Sie die Variable patch mit explizitem Datentyp.</p><label for="answer-1c">Ihre Antwort</label><textarea id="answer-1c" name="answer-1c" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>string patch = &quot;009&quot;;</pre><p>string erhält die führenden Nullen.</p></details></article><article class="task-card" data-task="1d" data-points="4"><h3>1d) <span>4 Punkte</span></h3><p>Ermitteln Sie die Werte von aktiv und kopie direkt nach A und B.</p><pre>int aktiv = 18;
int kopie = aktiv;
aktiv = 12; // A
kopie = aktiv;
aktiv = 20; // B</pre><label for="answer-1d">Ihre Antwort</label><textarea id="answer-1d" name="answer-1d" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>A: aktiv = 12, kopie = 18.
B: aktiv = 20, kopie = 12.</pre></details></article><article class="task-card" data-task="1e" data-points="4"><h3>1e) <span>4 Punkte</span></h3><p>Beim Einbau müssen neun Netzwerkkabel mit dem Text „Rack 4“ gekennzeichnet werden. Schreiben Sie einen Methodenaufruf.</p><pre>static void Beschriften(string kennung, int menge)</pre><label for="answer-1e">Ihre Antwort</label><textarea id="answer-1e" name="answer-1e" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Beschriften(&quot;Rack 4&quot;, 9);</pre></details></article><article class="task-card" data-task="1f" data-points="4"><h3>1f) <span>4 Punkte</span></h3><p>Pro Aufruf schreibt Status den Text „Switch “ und die übergebene Kennung in eine neue Zeile. Geben Sie die vier Ausgaben in Reihenfolge an.</p><pre>● → Ausgabe &quot;Test&quot; → Status(&quot;S1&quot;) → Status(&quot;S3&quot;) → Ausgabe &quot;OK&quot; → Ende</pre><label for="answer-1f">Ihre Antwort</label><textarea id="answer-1f" name="answer-1f" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Test
Switch S1
Switch S3
OK</pre></details></article><article class="task-card" data-task="1g" data-points="4"><h3>1g) <span>4 Punkte</span></h3><p>Es sollen acht Ports auf VLAN 30 eingestellt werden. Erklären Sie, welche Werte aktuell zugeordnet werden, warum kein Compilerfehler entsteht, und korrigieren Sie den Aufruf.</p><pre>Konfigurieren(8, 30);
static void Konfigurieren(int vlan, int ports)</pre><label for="answer-1g">Ihre Antwort</label><textarea id="answer-1g" name="answer-1g" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>vlan=8, ports=30. Beide Argumente und Parameter sind int, daher typkorrekt. Richtig: Konfigurieren(30, 8);</pre></details></article></section><section class="block"><header class="blockhead"><span>AUFGABE 02</span><h2>Rückgaben und Klassen</h2><p>21 Minuten · 25 Punkte</p></header><article class="task-card" data-task="2a" data-points="3"><h3>2a) <span>3 Punkte</span></h3><p>Geben Sie für jede Methode den Rückgabetyp an. Für void schreiben Sie „keiner“.</p><pre>static void Neustart(int nr)
static int FreiePorts(int nr)
static string Hostname(int nr)</pre><label for="answer-2a">Ihre Antwort</label><textarea id="answer-2a" name="answer-2a" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>keiner (void); int; string.</pre></details></article><article class="task-card" data-task="2b" data-points="4"><h3>2b) <span>4 Punkte</span></h3><p>Erstellen Sie die Methode Belegt. Sie erhält zuerst die Gesamtanzahl und dann die freien Ports als int und gibt die Anzahl belegter Ports als int zurück.</p><label for="answer-2b">Ihre Antwort</label><textarea id="answer-2b" name="answer-2b" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>static int Belegt(int gesamt, int frei)
{
    return gesamt - frei;
}</pre></details></article><article class="task-card" data-task="2c" data-points="4"><h3>2c) <span>4 Punkte</span></h3><p>Nach einem Ausbau sollen 24 Ports gemeldet werden; die Ausgabe zeigt aber 16. Erläutern Sie den Rückgabewert und korrigieren Sie Zeile 2.</p><pre>int ports = 16;
Erweitern(ports);
Console.WriteLine(ports);
static int Erweitern(int bisher)
{
    return bisher + 8;
}</pre><label for="answer-2c">Ihre Antwort</label><textarea id="answer-2c" name="answer-2c" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Erweitern liefert 24, aber ohne Zuweisung bleibt ports 16. Richtig: ports = Erweitern(ports);</pre></details></article><article class="task-card" data-task="2d" data-points="3"><h3>2d) <span>3 Punkte</span></h3><p>Bestimmen Sie die Rückgabewerte der Methode Alarmstufe für Temperaturen 39, 40 und 41 Grad.</p><pre>● → Temperatur entgegennehmen → Entscheidung: Temperatur &lt; 40?
  ja   → Rückgabe 0
  nein → Rückgabe 1</pre><label for="answer-2d">Ihre Antwort</label><textarea id="answer-2d" name="answer-2d" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>39 → 0; 40 → 1; 41 → 1.</pre></details></article><article class="task-card" data-task="2e" data-points="3"><h3>2e) <span>3 Punkte</span></h3><p>Nennen Sie die Klasse und die Anzahl erzeugter Objekte. Begründen Sie anhand des Codes.</p><pre>Switchgeraet a = new Switchgeraet(&quot;SW1&quot;, 24);
Switchgeraet b = new Switchgeraet(&quot;SW2&quot;, 48);</pre><label for="answer-2e">Ihre Antwort</label><textarea id="answer-2e" name="answer-2e" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Klasse Switchgeraet; zwei Objekte, denn es gibt zwei new-Aufrufe.</pre></details></article><article class="task-card" data-task="2f" data-points="4"><h3>2f) <span>4 Punkte</span></h3><p>Erzeugen Sie ein Objekt der Klasse Patchfeld mit den vorhandenen Variablen und weisen Sie es der neu deklarierten Variablen feld zu.</p><pre>public Patchfeld(string name, string rack, int ports)
int anschluesse = 24;
string schrank = &quot;R-03&quot;;
string nummer = &quot;PF-08&quot;;</pre><label for="answer-2f">Ihre Antwort</label><textarea id="answer-2f" name="answer-2f" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Patchfeld feld = new Patchfeld(nummer, schrank, anschluesse);</pre></details></article><article class="task-card" data-task="2g" data-points="4"><h3>2g) <span>4 Punkte</span></h3><p>Erklären Sie die Abweichung vom erwarteten Datentyp und korrigieren Sie die Anweisung.</p><pre>public Kabelpaket(string typ, int anzahl)
Kabelpaket paket = new Kabelpaket(&quot;Cat6&quot;, &quot;12&quot;);</pre><label for="answer-2g">Ihre Antwort</label><textarea id="answer-2g" name="answer-2g" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>&quot;12&quot; ist string, anzahl erwartet int. Richtig: Kabelpaket paket = new Kabelpaket(&quot;Cat6&quot;, 12);</pre></details></article></section><section class="block"><header class="blockhead"><span>AUFGABE 03</span><h2>Arrays und Schleifen</h2><p>21 Minuten · 25 Punkte</p></header><article class="task-card" data-task="3a" data-points="3"><h3>3a) <span>3 Punkte</span></h3><p>Pro Switch wird die Anzahl freier Ports bisher in einer eigenen Variablen gespeichert. Erläutern Sie einen Vorteil eines int-Arrays für Einzelzugriff und Gesamtauswertung.</p><label for="answer-3a">Ihre Antwort</label><textarea id="answer-3a" name="answer-3a" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Zugriff auf einen Switch über den Index; eine Schleife kann alle Werte z. B. summieren oder vergleichen.</pre></details></article><article class="task-card" data-task="3b" data-points="3"><h3>3b) <span>3 Punkte</span></h3><p>Nennen Sie die Anzahl der Elemente, den letzten gültigen Index und den Anfangswert des letzten Elements.</p><pre>int[] frei = new int[4];</pre><label for="answer-3b">Ihre Antwort</label><textarea id="answer-3b" name="answer-3b" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>4 Elemente; letzter Index 3; Anfangswert 0.</pre></details></article><article class="task-card" data-task="3c" data-points="3"><h3>3c) <span>3 Punkte</span></h3><p>Die Racks 1 bis 5 sind in dieser Reihenfolge im Array hinterlegt. Wie viele Anschlüsse haben Rack 2, Rack 5 und Rack 4?</p><pre>int[] anschluesse = { 24, 48, 16, 32, 12 };</pre><label for="answer-3c">Ihre Antwort</label><textarea id="answer-3c" name="answer-3c" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Rack 2: 48; Rack 5: 12; Rack 4: 32.</pre></details></article><article class="task-card" data-task="3d" data-points="4"><h3>3d) <span>4 Punkte</span></h3><p>Geben Sie die Werte von gesamt nach jeder Addition für i=0 bis i=3 an.</p><pre>int[] frei = { 2, 9, 6, 4 };
int gesamt = 0;
for (int i = 0; i &lt; frei.Length; i++)
{
    gesamt += frei[i];
}</pre><label for="answer-3d">Ihre Antwort</label><textarea id="answer-3d" name="answer-3d" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>i=0: 2; i=1: 11; i=2: 17; i=3: 21.</pre></details></article><article class="task-card" data-task="3e" data-points="4"><h3>3e) <span>4 Punkte</span></h3><p>Die Schleife soll alle Ports ausgeben, bricht jedoch mit einer Ausnahme ab. Benennen Sie den ungültigen Index und den letzten gültigen Index. Korrigieren Sie den Schleifenkopf.</p><pre>int[] ports = { 4, 12, 7 };
for (int i = 0; i &lt;= ports.Length; i++)
{
    Console.WriteLine(ports[i]);
}</pre><label for="answer-3e">Ihre Antwort</label><textarea id="answer-3e" name="answer-3e" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Ungültig: Index 3; letzter gültiger Index 2. Richtig: for (int i = 0; i &lt; ports.Length; i++)</pre></details></article><article class="task-card" data-task="3f" data-points="4"><h3>3f) <span>4 Punkte</span></h3><p>Der erste Messwert ist ein Kalibrierwert. Ermitteln Sie die drei Ausgaben und i am Ende des dargestellten Ablaufs.</p><pre>werte = { 99, 14, 3, 8 }
● → i = 1 → Entscheidung: i &lt; 4?
  ja   → Ausgabe werte[i] → i = i + 1 → zurück zur Entscheidung
  nein → Ende</pre><label for="answer-3f">Ihre Antwort</label><textarea id="answer-3f" name="answer-3f" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>14, 3, 8; i am Ende: 4.</pre></details></article><article class="task-card" data-task="3g" data-points="4"><h3>3g) <span>4 Punkte</span></h3><p>Die Methode soll die Anzahl belegter Ports summieren. Erwartet wird 26. Nennen Sie tatsächlichen Rückgabewert, Ursache und die zu entfernende Zeile.</p><pre>static int Summe(int[] ports)
{
    int gesamt = 0;
    foreach (int port in ports)
    {
        gesamt += port;
        return gesamt; // A
    }
    return gesamt; // B
}
// Aufruf mit { 10, 4, 12 }</pre><label for="answer-3g">Ihre Antwort</label><textarea id="answer-3g" name="answer-3g" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>10. return A beendet die Methode bereits nach dem ersten Element; A entfernen, B stehen lassen.</pre></details></article></section><section class="block"><header class="blockhead"><span>AUFGABE 04</span><h2>Datenmodell und SQL</h2><p>20 Minuten · 24 Punkte</p></header><article class="task-card" data-task="4a" data-points="3"><h3>4a) <span>3 Punkte</span></h3><p>Erläutern Sie anhand eines konkreten Switches den Unterschied zwischen Entität und Entitätstyp.</p><label for="answer-4a">Ihre Antwort</label><textarea id="answer-4a" name="answer-4a" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Entitätstyp Switch beschreibt die gemeinsamen Eigenschaften aller Switches. Eine Entität ist ein konkreter Switch, z. B. SW-02.</pre></details></article><article class="task-card" data-task="4b" data-points="3"><h3>4b) <span>3 Punkte</span></h3><p>Ein Switch besitzt 48 Ports. Erläutern Sie Attribut und nennen Sie Attribut sowie Attributwert.</p><label for="answer-4b">Ihre Antwort</label><textarea id="answer-4b" name="answer-4b" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Ein Attribut ist eine Eigenschaft einer Entität. Attribut Portanzahl; Attributwert 48.</pre></details></article><article class="task-card" data-task="4c" data-points="4"><h3>4c) <span>4 Punkte</span></h3><p>Jedes Patchfeld befindet sich in genau einem Rack. Ein Rack kann mehrere Patchfelder enthalten. Geben Sie die Chen-Kardinalitäten und je eine Begründung an.</p><pre>[ Rack ] ── (1) ── ◇ enthält ◇ ── (2) ── [ Patchfeld ]</pre><label for="answer-4c">Ihre Antwort</label><textarea id="answer-4c" name="answer-4c" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Links 1: ein Patchfeld hat genau ein Rack. Rechts n: ein Rack kann mehrere Patchfelder enthalten.</pre></details></article><article class="task-card" data-task="4d" data-points="4"><h3>4d) <span>4 Punkte</span></h3><p>Jedes Gerät hat höchstens eine aktive Inventarmarke, jede Marke gehört genau einem Gerät. Ein Switch kann mehrere VLANs führen und ein VLAN auf mehreren Switches vorkommen. Ergänzen Sie die maximalen Chen-Kardinalitäten.</p><pre>[ Gerät ] ── (?) ── ◇ hat ◇ ── (?) ── [ Marke ]
[ Switch ] ── (?) ── ◇ führt ◇ ── (?) ── [ VLAN ]</pre><label for="answer-4d">Ihre Antwort</label><textarea id="answer-4d" name="answer-4d" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Gerät–Marke: 1:1; Switch–VLAN: n:m.</pre></details></article><article class="task-card" data-task="4e" data-points="3"><h3>4e) <span>3 Punkte</span></h3><p>Mehrere Switches haben dasselbe Modell. Erläutern Sie die Funktion der switch_id als PK und begründen Sie, warum modell hier als PK ungeeignet ist.</p><label for="answer-4e">Ihre Antwort</label><textarea id="answer-4e" name="answer-4e" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>Der PK identifiziert jede Zeile eindeutig und ist nicht NULL. modell ist nicht eindeutig, da mehrere Switches dasselbe Modell besitzen.</pre></details></article><article class="task-card" data-task="4f" data-points="3"><h3>4f) <span>3 Punkte</span></h3><p>In switchgeraet verweist rack_id als FK auf rack(rack_id). Erklären Sie die Funktion anhand eines Geräts im Rack mit ID 7.</p><label for="answer-4f">Ihre Antwort</label><textarea id="answer-4f" name="answer-4f" rows="3" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>switchgeraet.rack_id=7 verweist auf den Datensatz rack mit PK 7. Der Fremdschlüssel stellt die Zuordnung her und erzwingt bei definierter Constraint referenzielle Integrität.</pre></details></article><article class="task-card" data-task="4g" data-points="4"><h3>4g) <span>4 Punkte</span></h3><p>Geben Sie eine SQL-Abfrage an, die sämtliche Switches ausschließlich mit Hostname und Portanzahl in dieser Reihenfolge ausgibt.</p><pre>Tabelle switchgeraet
 switch_id | ports | hostname | rack_id
 1         | 24    | SW-01    | 7
 2         | 48    | SW-02    | 7
 3         | 16    | SW-03    | 9</pre><label for="answer-4g">Ihre Antwort</label><textarea id="answer-4g" name="answer-4g" rows="5" spellcheck="false" placeholder="Antwort hier eingeben …"></textarea><details class="solution"><summary>Musterlösung und Erklärung anzeigen</summary><pre>SELECT hostname, ports
FROM switchgeraet;</pre></details></article></section><footer>Ende der Klausur · 100 Punkte · Kontrollieren Sie Ihre Antworten, bevor Sie die Musterlösungen öffnen.</footer></main></body></html>
EXAM_SIX;
    throw new InvalidArgumentException('Unbekannte Klausur.');
}

/** Install the IT V exam guide "Besser spät als nie!" once; respect edits and deletions. */
function hw_install_exam_guide(PDO $db): void {
    $id='besser-spaet-als-nie';
    $source=__DIR__.'/homework-lessons/'.$id.'.html';
    if (!is_file($source)) return; // Compatible with a partially uploaded release.
    $marker='installed:'.$id.':1';
    $q=$db->prepare('SELECT 1 FROM homework WHERE id=?');
    $q->execute([$marker]);
    $installed=$q->fetchColumn();
    $q->closeCursor();
    if ($installed) { hw_update_exam_guide_diagrams($db,$id,$source); return; }
    $dir=__DIR__.'/data/homework';
    if (!is_dir($dir) && !mkdir($dir,0700,true) && !is_dir($dir)) throw new RuntimeException('Lernhilfeordner fehlt.');
    if (!is_file($dir.'/.htaccess') && file_put_contents($dir.'/.htaccess',"Require all denied\n",LOCK_EX)===false) throw new RuntimeException('Schutzregel fehlt.');
    $db->beginTransaction();
    try {
        $db->exec("UPDATE homework SET value=value WHERE id='__lesson_lock__'");
        $q->execute([$marker]);
        $installed=$q->fetchColumn();
        $q->closeCursor();
        if (!$installed) {
            $exists=$db->prepare('SELECT 1 FROM modules WHERE id=?');
            $exists->execute([$id]);
            if (!$exists->fetchColumn()) {
                $target=$dir.'/'.$id.'.html';
                if (!is_file($target)) {
                    $temp=tempnam($dir,'.guide-');
                    if ($temp===false) throw new RuntimeException('Lernhilfe konnte nicht vorbereitet werden.');
                    try {
                        if (!copy($source,$temp) || !chmod($temp,0600) || !rename($temp,$target)) throw new RuntimeException('Lernhilfe konnte nicht installiert werden.');
                    } finally { if (is_file($temp)) unlink($temp); }
                }
                $insert=$db->prepare("INSERT OR IGNORE INTO modules(id,title,topic,date,status,filename,created,category_id) VALUES(?,?,?,?,'offen',?,?,?)");
                $insert->execute([$id,'Besser spät als nie!','IT V · Lernhilfe zu Probe-EK 02/03. Besser spät als nie – schlechter wäre: gar nicht.','2026-12-15',$id.'.html',gmdate('c'),'it-5']);
            }
            $db->prepare('INSERT OR IGNORE INTO homework(id,value,updated) VALUES(?,?,?)')->execute([$marker,'done',gmdate('c')]);
            // Fresh installs already contain the diagrams.
            $db->prepare('INSERT OR IGNORE INTO homework(id,value,updated) VALUES(?,?,?)')->execute(['updated:'.$id.':diagramme:1','done',gmdate('c')]);
        }
        $db->commit();
    } catch (Throwable $e) { if ($db->inTransaction()) $db->rollBack(); throw $e; }
    if ($installed) hw_update_exam_guide_diagrams($db,$id,$source);
}

/**
 * One-time update of an already installed guide: add the original activity diagrams.
 * Replaces the installed file only if it is still exactly the previously delivered version.
 * Edited files stay untouched, and a deleted module is never recreated.
 */
function hw_update_exam_guide_diagrams(PDO $db, string $id, string $source): void {
    $previous='bbc19c75a7973afcd1f6ef88c11783cbaccc872758a3883edb4e92e08be37e9f';
    $done='updated:'.$id.':diagramme:1';
    $q=$db->prepare('SELECT 1 FROM homework WHERE id=?');
    $q->execute([$done]);
    $finished=$q->fetchColumn();
    $q->closeCursor();
    if ($finished) return;
    $db->beginTransaction();
    try {
        $db->exec("UPDATE homework SET value=value WHERE id='__lesson_lock__'");
        $q->execute([$done]);
        $finished=$q->fetchColumn();
        $q->closeCursor();
        if (!$finished) {
            $exists=$db->prepare('SELECT 1 FROM modules WHERE id=?');
            $exists->execute([$id]);
            $target=__DIR__.'/data/homework/'.$id.'.html';
            if ($exists->fetchColumn() && is_file($target) && hash_file('sha256',$target)===$previous) {
                $temp=tempnam(dirname($target),'.guide-');
                if ($temp===false) throw new RuntimeException('Lernhilfe konnte nicht vorbereitet werden.');
                try {
                    if (!copy($source,$temp) || !chmod($temp,0600) || !rename($temp,$target)) throw new RuntimeException('Lernhilfe konnte nicht aktualisiert werden.');
                } finally { if (is_file($temp)) unlink($temp); }
            }
            $db->prepare('INSERT OR IGNORE INTO homework(id,value,updated) VALUES(?,?,?)')->execute([$done,'done',gmdate('c')]);
        }
        $db->commit();
    } catch (Throwable $e) { if ($db->inTransaction()) $db->rollBack(); throw $e; }
}
