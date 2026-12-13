lessons=[
('Überblick','Code lesen heißt: den Ablauf verfolgen', '''<p>Du verwaltest Tickets für Drucker, WLAN und PCs. Eine <strong>Klasse</strong> beschreibt Daten und Fähigkeiten eines Tickets. Eine <strong>Methode</strong> erledigt eine benannte Aufgabe. Eine <strong>Schleife</strong> wiederholt Anweisungen.</p><p><strong>Syntax</strong> sind die Schreibregeln der Sprache. <strong>Semantik</strong> ist die Bedeutung: Was bewirkt der gültige Code? Ein syntaktisch korrektes Programm kann trotzdem das falsche Ergebnis berechnen.</p><table><tr><th>Erkennungszeichen</th><th>Bedeutung</th></tr><tr><td><code>class Ticket { … }</code></td><td>Klasse definieren</td></tr><tr><td><code>int Summe(int a, int b) { … }</code></td><td>Methode definieren</td></tr><tr><td><code>Summe(2, 3)</code></td><td>Methode aufrufen</td></tr><tr><td><code>for</code>, <code>while</code>, <code>do</code>, <code>foreach</code></td><td>Schleifen</td></tr><tr><td><code>if</code>, <code>else</code></td><td>Verzweigungen</td></tr></table><p>Lies die Erklärungen und rechne die Beispiele von Hand nach. Löse dann die Aufgaben, bevor du den Code ausführst. Nutze Hinweise, wenn du festhängst. Die drei Klausurblöcke enthalten jeweils zehn Aufgaben; du kannst dir dafür je 25 Minuten stellen.</p><p>Die Aufgaben sind eigene Übungen. Die Quellen stützen Inhalte und Aufgabenformen. Sie sagen nicht voraus, welche Aufgaben deine DAA-Klausur enthält.</p>'''),
('Syntax','Klammern, Typen und Operatoren lesen', '''<p>Bei <code>int prio = 2;</code> bedeutet int ganze Zahl, prio Variablenname und = 2 Anfangswert. Das Semikolon beendet die Anweisung. <code>string</code> steht für Text, <code>bool</code> für true oder false, <code>double</code> für eine Gleitkommazahl.</p><p><code>()</code> stehen bei Methoden um Parameter oder Argumente und bei Kontrollstrukturen um Bedingungen. <code>{}</code> begrenzen Blöcke. <code>[]</code> kennzeichnen Arrays und Indexzugriffe. Runde Klammern allein beweisen deshalb noch keine Methode.</p><table><tr><th>Zeichen</th><th>Lesart</th><th>Beispiel</th></tr><tr><td>=</td><td>zuweisen</td><td><code>x = 3;</code></td></tr><tr><td>== / !=</td><td>gleich / ungleich</td><td><code>x == 3</code></td></tr><tr><td>&lt; / &lt;=</td><td>kleiner / kleiner oder gleich</td><td><code>x &lt;= 3</code></td></tr><tr><td>&amp;&amp; / || / !</td><td>und / oder / nicht</td><td><code>x &gt;= 1 &amp;&amp; x &lt;= 3</code></td></tr><tr><td>++ / --</td><td>um 1 erhöhen / verringern</td><td><code>x++;</code></td></tr><tr><td>+=</td><td>addieren und speichern</td><td><code>x += 2;</code> entspricht <code>x = x + 2;</code></td></tr><tr><td>%</td><td>Rest einer Division</td><td><code>7 % 2</code> ergibt 1</td></tr></table><p><strong>Beispiel:</strong> <code>2 + 3 * 4</code> ergibt 14: Multiplikation kommt vor Addition. Bei <code>(2 + 3) * 4</code> wird zuerst die Klammer berechnet: 20.</p><p><strong>Falle:</strong> <code>7 / 2</code> ergibt mit zwei int-Werten 3. <code>7 / 2.0</code> ergibt 3,5 als double-Wert. Im C#-Code steht als Dezimaltrennzeichen ein Punkt.</p><p><strong>Arrays:</strong> <code>int[] zahlen = { 7, 9, 12 };</code> speichert drei Werte. <code>zahlen[0]</code> ist 7, <code>zahlen[1]</code> ist 9. Length ist 3, der letzte gültige Index ist 2.</p>'''),
('Methoden','Eine Aufgabe definieren und gezielt aufrufen', '''<p>Du willst einen Ticketpreis mehrfach berechnen. Dafür schreibst du die Berechnung einmal als Methode und rufst sie mit verschiedenen Werten auf.</p><pre><code>static int Preis(int stueck, int menge)
{
    return stueck * menge;
}
int gesamt = Preis(5, 3);
Console.WriteLine(gesamt);</code></pre><table><tr><th>Bestandteil</th><th>Bedeutung</th></tr><tr><td><code>static</code></td><td>Gehört zum Typ; hier ist kein eigenes Objekt nötig.</td></tr><tr><td><code>int</code> vor Preis</td><td>Rückgabetyp: Das Ergebnis ist eine ganze Zahl.</td></tr><tr><td><code>Preis</code></td><td>Name der Methode</td></tr><tr><td><code>int stueck, int menge</code></td><td>Parameter: benannte Eingaben in der Definition</td></tr><tr><td><code>5, 3</code></td><td>Argumente: konkrete Werte beim Aufruf</td></tr><tr><td><code>return</code></td><td>Liefert den Wert zurück und beendet diesen Aufruf.</td></tr></table><p>So liest du den Aufruf: stueck bekommt 5, menge bekommt 3. Die Methode berechnet 15 und gibt 15 zurück. Dieser Wert wird gesamt zugewiesen. Erst Console.WriteLine gibt ihn auf dem Bildschirm aus.</p><p><code>void</code> bedeutet: kein Ergebniswert. Eine void-Methode kann dennoch Text ausgeben oder ein Objekt verändern. Ein bloßes <code>return;</code> kann sie vorzeitig beenden.</p><pre><code>static void Melden(string text)
{
    Console.WriteLine(text);
}
Melden("Ticket erfasst");</code></pre><p><strong>Falle:</strong> Die Definition führt den Rumpf nicht schon aus. Du benötigst einen Aufruf. Console.WriteLine und return erledigen verschiedene Aufgaben.</p><p><strong>Kontext der Codeausschnitte:</strong> Bei Beispielen mit Klassen steht „In Main“ vor den auszuführenden Anweisungen. Kurze Methodenbeispiele zeigen lokale Funktionen und Aufrufe als Top-Level-Ausschnitt. In einer klassischen Programmdatei steht der Aufruf in Main und die statische Methode daneben in Program. Klassendefinitionen stehen bei Top-Level-Code nach den Top-Level-Anweisungen.</p>'''),
('Wertübergabe','Parameter, Rückgabe und lokale Variablen', '''<p>Eine Methode soll einen neuen Prioritätswert berechnen. Bei einem normalen int-Parameter arbeitet sie mit einer Kopie des Zahlenwerts.</p><pre><code>static int Erhoehen(int zahl)
{
    zahl += 2;
    return zahl;
}
int wert = 1;
int neu = Erhoehen(wert);</code></pre><table><tr><th>Schritt</th><th>wert im Aufrufer</th><th>zahl in Methode</th><th>neu</th></tr><tr><td>Vor Aufruf</td><td>1</td><td>existiert noch nicht</td><td>noch nicht zugewiesen</td></tr><tr><td>Parameterübergabe</td><td>1</td><td>1</td><td>—</td></tr><tr><td>zahl += 2</td><td>1</td><td>3</td><td>—</td></tr><tr><td>Rückkehr / Zuweisung</td><td>1</td><td>Aufruf beendet</td><td>3</td></tr></table><p>Erst <code>wert = Erhoehen(wert);</code> würde das Ergebnis wieder in wert speichern. <code>Erhoehen(wert);</code> allein verwirft den Ergebniswert.</p><p>Eine lokale Variable gehört zu ihrem Block. Ein Parameter gehört zum jeweiligen Methodenaufruf. Gleiche Namen an verschiedenen Stellen bedeuten nicht automatisch dieselbe Variable. Eine explizite ref-Übergabe erlaubt andere Wirkungen; sie wird hier nicht stillschweigend vorausgesetzt.</p><p><strong>Frühe Rückgabe:</strong> Bei <code>if (zahl &lt; 0) return 0;</code> endet der Aufruf für negative Eingaben sofort. Methoden mit Ergebniswert benötigen auf allen erreichbaren Endpfaden eine passende Rückgabe.</p><p><strong>Überladung:</strong> Methoden dürfen denselben Namen mit unterschiedlichen Parameterlisten tragen. Bei <code>Typ(8)</code> und <code>Typ("8")</code> unterscheiden sich die Argumenttypen int und string. Der Rückgabetyp allein unterscheidet keine Überladung.</p>'''),
('Klassen','Bauplan, Objekt und Zustand unterscheiden', '''<p>Du brauchst mehrere Tickets mit jeweils eigenem Titel. Die Klasse beschreibt ihre gemeinsamen Daten und Methoden. Mit new erzeugst du konkrete Objekte.</p><pre><code>class Ticket
{
    public string Titel = "";
    public void Anzeigen()
    {
        Console.WriteLine(Titel);
    }
}
// Diese Anweisungen stehen in Main:
Ticket a = new Ticket();
Ticket b = new Ticket();
a.Titel = "WLAN";
b.Titel = "Drucker";
a.Anzeigen();</code></pre><p>Ausgabe: <strong>WLAN</strong>. Die Klasse heißt Ticket. a und b sind Variablen, die auf zwei getrennte Objekte verweisen. Titel ist ein Feld. Anzeigen ist eine Instanzmethode: Sie arbeitet mit dem Titel des jeweils verwendeten Objekts.</p><table><tr><th>Ausdruck</th><th>So liest du ihn</th></tr><tr><td><code>Ticket a</code></td><td>Variable a vom Typ Ticket deklarieren</td></tr><tr><td><code>new Ticket()</code></td><td>Neues Objekt erzeugen und Konstruktor aufrufen</td></tr><tr><td><code>a.Titel = "WLAN";</code></td><td>Feld dieses Objekts setzen</td></tr><tr><td><code>a.Anzeigen();</code></td><td>Methode dieses Objekts aufrufen</td></tr></table><p><strong>public</strong> erlaubt Zugriff von außen. <strong>private</strong> beschränkt den direkten Zugriff auf die enthaltende Klasse. Eine Property wie <code>public string Titel { get; set; } = "";</code> bietet Lese- und Schreibzugriff und wird ohne Aufrufklammern verwendet.</p><p><strong>Konstruktor:</strong> Er heißt wie die Klasse, hat keinen Rückgabetyp und initialisiert das Objekt.</p><pre><code>class Konto
{
    public int Stand;
    public Konto(int start)
    {
        Stand = start;
    }
}
// In Main: Konto k = new Konto(20);</code></pre><p>Der Konstruktor erhält 20 und setzt das Feld auf 20. Wenn du selbst einen Konstruktor mit Parametern definierst, steht nicht automatisch zusätzlich ein parameterloser Konstruktor bereit.</p>'''),
('Referenzen','Gemeinsame Objekte und statische Daten', '''<p>Bei Klassen enthalten Variablen Referenzen auf Objekte. <code>Ticket b = a;</code> erzeugt kein zweites Ticket. Es kopiert die Referenz auf das bereits existierende Objekt.</p><pre><code>Ticket a = new Ticket();
Ticket b = a;
b.Titel = "NAS";
a.Anzeigen(); // Ausgabe: NAS</code></pre><p>Für deinen Schreibtischtest nennst du das Objekt O1: a → O1, b → O1, O1.Titel = "NAS". Bei zwei new-Aufrufen gäbe es zwei Objekte O1 und O2.</p><p>Auch bei einem normalen Klassenparameter wird die Referenz als Wert kopiert. Die Methode kann über diese Kopie Felder desselben Objekts verändern. Das ist etwas anderes als eine int-Wertkopie. Eine bloße neue Zuweisung an den Parameter würde die Variable des Aufrufers dagegen nicht neu setzen.</p><p><strong>static</strong> bedeutet: Ein Member gehört zum Typ. Ein statischer Zähler wird von den Instanzen gemeinsam verwendet:</p><pre><code>class Geraet
{
    public static int Anzahl = 0;
    public Geraet() { Anzahl++; }
}
// In Main:
Geraet a = new Geraet();
Geraet b = new Geraet();
Console.WriteLine(Geraet.Anzahl); // 2</code></pre><p>Instanzfelder werden für jedes Objekt getrennt gespeichert. Statische Felder gehören zur Klasse. Greife auf statische Member über den Typnamen zu.</p>'''),
('Schleifen','Start, Prüfung, Rumpf und Veränderung', '''<p>Du willst drei Tickets nummerieren. Statt denselben Code dreimal zu schreiben, wiederholst du die Ausgabe mit einer Schleife.</p><pre><code>for (int i = 1; i &lt;= 3; i++)
{
    Console.WriteLine(i);
}</code></pre><p><strong>for (Start; Bedingung; Veränderung)</strong>: Start einmal ausführen → Bedingung prüfen → bei wahr Rumpf ausführen → Veränderung ausführen → wieder prüfen. Ausgabe: 1, 2, 3. Danach wird i auf 4 erhöht und die Bedingung ist falsch.</p><pre><code>int i = 1;
while (i &lt;= 3)
{
    Console.WriteLine(i);
    i++;
}</code></pre><p><strong>while</strong> prüft vor jedem Durchlauf. Ist die Bedingung am Anfang falsch, läuft der Rumpf kein einziges Mal. Die Veränderung steht hier ausdrücklich im Rumpf.</p><pre><code>int i = 5;
do
{
    Console.WriteLine(i);
    i++;
} while (i &lt; 3);</code></pre><p><strong>do-while</strong> prüft nach dem Rumpf. Deshalb wird genau einmal 5 ausgegeben. Beachte das Semikolon nach der Bedingung.</p><pre><code>string[] geraete = { "PC", "NAS", "AP" };
foreach (string name in geraete)
{
    Console.WriteLine(name);
}</code></pre><p><strong>foreach</strong> stellt nacheinander jedes Element bereit. Bei einem leeren Array gibt es keinen Durchlauf. Für Lesezugriffe ohne eigenen Index ist das oft passend.</p><table><tr><th>Falle</th><th>Folge / Korrektur</th></tr><tr><td><code>i &lt;= zahlen.Length</code></td><td>Index Length ist ungültig. Bei Start 0 verwende <code>i &lt; zahlen.Length</code>.</td></tr><tr><td>Keine passende Veränderung</td><td>Die Schleife kann endlos laufen. Der Zustand muss den Abbruch ermöglichen.</td></tr><tr><td><code>while (x &lt; 3);</code></td><td>Das Semikolon bildet einen leeren Rumpf.</td></tr><tr><td>Zähler im Rumpf neu auf 0 setzen</td><td>Zwischenergebnisse gehen bei jedem Durchlauf verloren.</td></tr></table><p><code>break</code> beendet die nächste umgebende Schleife. <code>continue</code> überspringt deren restlichen aktuellen Rumpf. Bei for folgt dann der Veränderungsteil. Verschachtelte Schleifen: Die innere beginnt bei jedem äußeren Durchlauf neu.</p>'''),
('Schreibtischtests','Eine Tabelle statt Raten', '''<p>Ein Schreibtischtest ist das manuelle Ausführen des Codes mit konkreten Werten. Notiere jede relevante Änderung und führe keine Anweisung früher aus, als sie tatsächlich erreicht wird.</p><ol><li>Startpunkt finden: Main oder erste Top-Level-Anweisung.</li><li>Anfangswerte notieren. Noch nicht zugewiesene Variablen nicht als 0 erfinden.</li><li>Bedingungen mit den aktuellen Werten als wahr oder falsch prüfen.</li><li>Bei Aufrufen Argumente den Parametern zuordnen und in die Methode wechseln.</li><li>Bei return zur Aufrufstelle zurückkehren und das Ergebnis dort einsetzen.</li><li>Ausgaben separat sammeln. Auch die letzte falsche Schleifenprüfung notieren.</li></ol><pre><code>int wert = 1;
while (wert &lt; 6)
{
    wert = Erhoehen(wert);
    Console.WriteLine(wert);
}
static int Erhoehen(int zahl) { return zahl + 2; }</code></pre><table><tr><th>Schritt</th><th>wert vor Prüfung</th><th>Bedingung</th><th>Rückgabe</th><th>Ausgabe</th></tr><tr><td>1</td><td>1</td><td>1 &lt; 6 → wahr</td><td>3</td><td>3</td></tr><tr><td>2</td><td>3</td><td>3 &lt; 6 → wahr</td><td>5</td><td>5</td></tr><tr><td>3</td><td>5</td><td>5 &lt; 6 → wahr</td><td>7</td><td>7</td></tr><tr><td>4</td><td>7</td><td>7 &lt; 6 → falsch</td><td>kein Aufruf</td><td>keine Ausgabe</td></tr></table><p>Ausgabe: <strong>3, 5, 7</strong>, jeweils in einer neuen Zeile. Endwert: <strong>7</strong>. Der ausgegebene Wert darf größer als die Grenze sein, weil die Bedingung vor dem Methodenaufruf geprüft wird.</p><p>Bei verschachtelten Schleifen brauchst du Spalten für beide Zähler. Bei Objekten unterscheidest du Variablenreferenzen und die Felder der Objekte. In den Aufgaben ist die Schreibtischtest-Tabelle eine freiwillige Denkstütze. Bewertet wird nur das ausdrücklich beschriftete Antwortfeld.</p>'''),
('Quellen & Prüfung','Übungsformen, Lösungen und Grenzen', '''<p>Schwerpunkt ist deine C#-Syntaxklausur: lesen, erkennen, verfolgen und selbst schreiben. Die 180 Aufgaben sind eigene Übungen, keine kopierten Originalprüfungen. Drei Blöcke A, B und C mit je zehn Aufgaben verbinden die Themen; eine Zeitvorgabe kannst du auf 25 Minuten stellen. Die Aufgabenfolge ist frei, damit du gezielt Schwächen trainieren kannst.</p><p>Automatisch geprüft werden eindeutige Ergebnisse, kurze Begriffe und eng begrenzte Codeergänzungen. Offene Programmieraufgaben haben mehrere mögliche korrekte Lösungen. Sie werden ausdrücklich per Selbstvergleich bearbeitet. Es wird kein C#-Code im Browser ausgeführt.</p><ul><li><a href="https://learn.microsoft.com/de-de/dotnet/csharp/programming-guide/classes-and-structs/methods" target="_blank" rel="noopener">Microsoft Learn: Methoden</a></li><li><a href="https://learn.microsoft.com/de-de/dotnet/csharp/fundamentals/types/classes" target="_blank" rel="noopener">Microsoft Learn: Klassen</a></li><li><a href="https://learn.microsoft.com/de-de/dotnet/csharp/language-reference/statements/iteration-statements" target="_blank" rel="noopener">Microsoft Learn: Iterationsanweisungen</a></li><li><a href="https://moodle.eick-at.de/course/view.php?id=4" target="_blank" rel="noopener">C#-Lehrmaterial: Kontrollstrukturen, OOP, Parameter und Konstruktoren</a></li><li><a href="https://www.ihk.de/blueprint/servlet/resource/blob/5198566/e0026b93ddbb0014d451f8ce47b3b2a4/fachinf-umsetzhilfe-data.pdf" target="_blank" rel="noopener">BIBB-Umsetzungshilfe Fachinformatiker</a> (2020; ergänzende Orientierung, insbesondere Anwendungsentwicklung; kein Nachweis deiner konkreten Klausurinhalte)</li></ul><p>Version 1.0 · Stand 13.12.2026</p>'''),
]
