"""Original C# exercises. Short answers are exact; open code uses explicit self-review."""
tasks=[]
def task(cat,title,question,code,answer,explanation,kind='exact',hint=None):
 tasks.append(dict(id=f'syntax-{len(tasks)+1:03}',cat=cat,title=title,question=question,code=code,answer=answer,explanation=explanation,kind=kind,hint=hint or 'Notiere die Anfangswerte. Lies dann jede erreichte Anweisung in ihrer tatsächlichen Reihenfolge.'))
def group(cat,items):
 for args in items:task(cat,*args)
group('Syntax',[
('Klasse erkennen','Welches Schlüsselwort beginnt die Klassendefinition?','class Ticket\n{\n    public int Prio = 2;\n}','class','class leitet die Definition ein; Ticket ist der Name des neuen Typs.'),
('Methodenname','Wie heißt die Methode?','static int Addieren(int a, int b)\n{\n    return a + b;\n}','Addieren','Der Methodenname steht unmittelbar vor der Parameterliste.'),
('Rückgabetyp','Welchen Rückgabetyp besitzt die Methode?','static bool IstOffen(int status)\n{\n    return status == 0;\n}','bool','bool steht vor dem Namen und bezeichnet hier den Ergebnistyp.'),
('Ohne Ergebniswert','Welches Schlüsselwort zeigt: Diese Methode gibt keinen Ergebniswert zurück?','static void Melden()\n{\n    Console.WriteLine("Fertig");\n}','void','Eine Bildschirmausgabe ist kein Rückgabewert. void bedeutet ohne Ergebniswert.'),
('Parameter zählen','Wie viele Parameter sind definiert?','static int Preis(int stueck, int menge, int rabatt)\n{\n    return stueck * menge - rabatt;\n}','3','Die drei Parameter sind stueck, menge und rabatt.'),
('Argument erkennen','Welcher Textwert wird als Argument übergeben? Ohne Anführungszeichen antworten.','Drucken("Ticket offen");','Ticket offen','Ein Argument ist ein konkreter Wert beim Aufruf; hier der Text Ticket offen.'),
('Vergleich ergänzen','Ergänze nur den Operator für „ist gleich“.','if (prio ___ 1)\n{\n    Console.WriteLine("Hoch");\n}','==','== vergleicht Werte. = weist einen Wert zu.'),
('Zuweisung ergänzen','Welcher Operator weist den Wert 4 zu?','int anzahl ___ 4;','=','Mit = wird der rechte Wert in der linken Variablen gespeichert.'),
('Anweisung beenden','Welches Zeichen fehlt am Ende?','Console.WriteLine("Start")',';','Dieser Methodenaufruf als Anweisung endet mit einem Semikolon.'),
('Codeblock','Welche beiden Zeichen begrenzen einen Codeblock?','// Nenne beide Zeichen ohne weiteren Text.','{}','Geschweifte Klammern fassen die Anweisungen eines Blocks zusammen.'),
('If erkennen','Ist if eine Methode oder eine Verzweigung? Nenne den Fachbegriff.','if (temperatur > 80)\n{\n    Console.WriteLine("Warm");\n}','Verzweigung','if wählt abhängig von der Bedingung einen Ausführungspfad. Klammern allein beweisen keine Methode.'),
('Datentyp lesen','Welchen Datentyp hat anzahl?','int anzahl = 12;','int','int bezeichnet eine ganze Zahl.'),
('Text speichern','Welcher Datentyp fehlt?','___ titel = "WLAN ausgefallen";','string','string speichert eine Zeichenkette. Textliterale stehen in doppelten Anführungszeichen.'),
('Vergleich auswerten','Welchen Wert hat offen? Antworte true oder false.','bool offen = 3 < 2;','false','3 ist nicht kleiner als 2.'),
('Rest berechnen','Welche Zahl wird ausgegeben?','Console.WriteLine(17 % 5);','2','17 = 3 * 5 + 2. Der Rest ist 2.'),
('Ganzzahldivision','Welche Zahl wird ausgegeben?','Console.WriteLine(7 / 2);','3','Beide Operanden sind int. Der Nachkommaanteil wird abgeschnitten.'),
('Rechenreihenfolge','Welche Zahl erscheint?','Console.WriteLine(2 + 3 * 4);','14','Zuerst 3 * 4 = 12, dann 2 + 12 = 14.'),
('Klammern wirken','Welche Zahl erscheint?','Console.WriteLine((2 + 3) * 4);','20','Zuerst die Klammer: 5. Danach 5 * 4 = 20.'),
('Logisches UND','Welchen Wert hat gueltig?','int prio = 2;\nbool gueltig = prio >= 1 && prio <= 3;','true','Beide Teilbedingungen sind wahr. && verlangt beide.'),
('Logisches ODER','Welchen Wert hat frei?','bool admin = false;\nbool besitzer = true;\nbool frei = admin || besitzer;','true','Bei || genügt mindestens eine wahre Teilbedingung.'),
('Nicht-Operator','Welchen Wert hat geschlossen?','bool offen = true;\nbool geschlossen = !offen;','false','! kehrt den Wahrheitswert um.'),
('Arrayindex','Welche Zahl erscheint?','int[] zahlen = { 7, 9, 12 };\nConsole.WriteLine(zahlen[1]);','9','Indizes beginnen bei 0. Index 1 gehört zum zweiten Element.'),
('Arraylänge','Welche Zahl erscheint?','string[] geraete = { "PC", "NAS", "AP" };\nConsole.WriteLine(geraete.Length);','3','Length ist die Anzahl der Elemente. Der letzte gültige Index ist hier 2.'),
('Interpolation','Welcher Text erscheint?','int n = 4;\nConsole.WriteLine($"Tickets: {n}");','Tickets: 4','Das $ ermöglicht, Ausdrücke in geschweiften Klammern in den Text einzusetzen.'),
('Aufruf schreiben','Schreibe den Aufruf von Anzeigen ohne Argumente, mit Semikolon.','// Anzeigen ist bereits definiert.','Anzeigen();','Methodenname, runde Klammern, Semikolon. Ohne Argumente bleiben die Klammern leer.','code'),
])
group('Methoden',[
('Definition und Aufruf','Welche Zeile ruft Hallo auf? Nur die Nummer angeben.','1  static void Hallo()\n2  {\n3      Console.WriteLine("Hi");\n4  }\n5  Hallo();','5','Die Zeilen 1–4 definieren die Methode. Erst Zeile 5 ruft sie auf.'),
('Parametername','Wie heißt der Parameter?','static int Quadrat(int zahl)\n{\n    return zahl * zahl;\n}','zahl','int ist der Parametertyp, zahl der Parametername.'),
('Verdoppeln','Welche Zahl erscheint?','static int Doppelt(int n) { return n * 2; }\nConsole.WriteLine(Doppelt(6));','12','Der Parameter n erhält 6. 6 * 2 = 12 wird zurückgegeben und ausgegeben.'),
('Argumentreihenfolge','Welche Zahl erscheint?','static int Differenz(int a, int b) { return a - b; }\nConsole.WriteLine(Differenz(9, 4));','5','a = 9, b = 4. Ergebnis: 5.'),
('Vertauschte Argumente','Welche Zahl erscheint?','static int Differenz(int a, int b) { return a - b; }\nConsole.WriteLine(Differenz(4, 9));','-5','a = 4, b = 9. Die Reihenfolge verändert das Ergebnis.'),
('Rückgabe speichern','Welchen Wert hat summe danach?','static int Addieren(int a, int b) { return a + b; }\nint summe = Addieren(3, 8);','11','Der Aufruf liefert 11. Die Zuweisung speichert den Rückgabewert in summe.'),
('Rückgabe ignorieren','Welche Zahl erscheint?','static int Erhoehen(int n) { return n + 1; }\nint n = 4;\nErhoehen(n);\nConsole.WriteLine(n);','4','Der Rückgabewert 5 wird verworfen. Die Variable im aufrufenden Code bleibt unverändert.'),
('Wertübergabe','Welche Zahl erscheint?','static void Aendern(int n) { n = 99; }\nint wert = 3;\nAendern(wert);\nConsole.WriteLine(wert);','3','Der normale int-Parameter enthält eine Kopie. Nur diese lokale Kopie wird verändert.'),
('Lokale Variable','Welche Zahl erscheint?','static int Rechnen(int x)\n{\n    int ergebnis = x + 3;\n    return ergebnis;\n}\nConsole.WriteLine(Rechnen(2));','5','x = 2; ergebnis = 5; Rückgabewert 5 wird ausgegeben.'),
('Frühe Rückgabe','Welche Zahl erscheint?','static int Pruefen(int x)\n{\n    if (x < 0) return 0;\n    return x * 2;\n}\nConsole.WriteLine(Pruefen(-3));','0','Die erste Bedingung ist wahr. return 0 beendet den Aufruf sofort.'),
('Zweiter Rückgabepfad','Welche Zahl erscheint?','static int Pruefen(int x)\n{\n    if (x < 0) return 0;\n    return x * 2;\n}\nConsole.WriteLine(Pruefen(3));','6','Die Bedingung ist falsch. Die zweite Rückgabe berechnet 3 * 2.'),
('Bool zurückgeben','Welchen Wert liefert IstGerade(8)?','static bool IstGerade(int n)\n{\n    return n % 2 == 0;\n}','true','8 % 2 = 0. Der Vergleich liefert true.'),
('Text zurückgeben','Welcher Text erscheint?','static string Status(bool offen)\n{\n    if (offen) return "Offen";\n    return "Erledigt";\n}\nConsole.WriteLine(Status(false));','Erledigt','Der Parameter ist false; die erste Rückgabe wird übersprungen.'),
('Verschachtelter Aufruf','Welche Zahl erscheint?','static int Doppelt(int x) { return x * 2; }\nConsole.WriteLine(Doppelt(Doppelt(3)));','12','Erst der innere Aufruf ergibt 6; der äußere verdoppelt 6 auf 12.'),
('Getrennte Aufrufe','Welche Zahlen erscheinen? Je eine pro Zeile.','static int PlusZwei(int x) { return x + 2; }\nConsole.WriteLine(PlusZwei(1));\nConsole.WriteLine(PlusZwei(5));','3\n7','Die Aufrufe haben getrennte Parameterwerte: 1 und 5.'),
('Ausgabe und Ergebnis','Welche Zahlen erscheinen? Je eine pro Zeile.','static int Test(int x)\n{\n    Console.WriteLine(x);\n    return x + 1;\n}\nConsole.WriteLine(Test(4));','4\n5','Die Methode gibt zuerst 4 aus. Dann liefert sie 5 zurück, das der äußere Aufruf ausgibt.'),
('Typ ergänzen','Ergänze nur den Rückgabetyp.','static ___ Halbieren(int n)\n{\n    return n / 2.0;\n}','double','2.0 ist ein double-Literal. Die Division liefert double.'),
('Return ergänzen','Welches Schlüsselwort fehlt?','static int Quadrat(int x)\n{\n    ___ x * x;\n}','return','return übergibt das Ergebnis an die Aufrufstelle.'),
('Parameter deklarieren','Ergänze einen int-Parameter namens anzahl. Nur die Deklaration schreiben.','static int Preis(___)\n{\n    return anzahl * 5;\n}','int anzahl','Die Parameterdeklaration besteht aus Datentyp und Namen.','code'),
('Aufruf einsetzen','Ergänze nur den Aufruf für das Argument 7.','static int Doppelt(int x) { return x * 2; }\nint ergebnis = ___;','Doppelt(7)','Der Aufruf liefert 14; das vorhandene Semikolon steht bereits hinter der Lücke.','code'),
('Fehlender Pfad','Korrigiere die Methode: Für negative x soll sie 0 liefern. Schreibe die ganze Methode.','static int Positiv(int x)\n{\n    if (x >= 0) return x;\n}','static int Positiv(int x)\n{\n    if (x >= 0) return x;\n    return 0;\n}','Prüfe -1 → 0, 0 → 0, 5 → 5. Auch der negative Fall braucht eine Rückgabe.','self'),
('Void reparieren','Ersetze nur den falschen Rückgabetyp.','static void Drei() { return 3; }','int','Eine void-Methode darf keinen Ergebniswert zurückgeben. 3 ist int.'),
('Argumentzahl','Schreibe den korrekten Aufruf für 4 und 5 einschließlich Semikolon.','static int Addieren(int a, int b) { return a + b; }\nAddieren(4);','Addieren(4, 5);','Die Methode benötigt zwei int-Argumente.','code'),
('Textzahl reparieren','Ersetze nur das Argument durch den passenden int-Wert.','static int Quadrat(int x) { return x * x; }\nint n = Quadrat("6");','6','"6" ist string, 6 ist int. Der Parameter verlangt int.'),
('Einstiegsmethode','Wie heißt die explizite Einstiegsmethode?','class Program\n{\n    static void Main()\n    {\n        Console.WriteLine("Start");\n    }\n}','Main','In der klassischen Programmform ist Main die Einstiegsmethode. Bei Top-Level-Code erzeugt sie der Compiler.'),
('Maximum schreiben','Schreibe Max mit zwei int-Parametern a und b. Gib den größeren Wert zurück.','// Gleiche Werte sind erlaubt.','static int Max(int a, int b)\n{\n    if (a > b) return a;\n    return b;\n}','Prüfkriterien: (3,8) → 8; (9,2) → 9; (4,4) → 4. Andere korrekte Implementierungen sind gültig.','self'),
('Priorität prüfen','Schreibe IstGueltig(int prio): true für 1 bis einschließlich 3, sonst false.','// Rückgabetyp bool','static bool IstGueltig(int prio)\n{\n    return prio >= 1 && prio <= 3;\n}','Testfälle: 0 → false, 1 → true, 3 → true, 4 → false. Beide Grenzen einschließen.','self'),
('Preis berechnen','Schreibe Rabattpreis(int preis, int rabatt). Gib preis minus rabatt zurück.','// Beide Parameter sind gültige ganze Eurobeträge.','static int Rabattpreis(int preis, int rabatt)\n{\n    return preis - rabatt;\n}','Tests: (20,5) → 15 und (20,0) → 20. Ergebnis zurückgeben, nicht nur ausgeben.','self'),
('Ausgabe schreiben','Schreibe eine void-Methode Melden(string text), die text einmal ausgibt.','// Kein Rückgabewert.','static void Melden(string text)\n{\n    Console.WriteLine(text);\n}','Prüfkriterien: string-Parameter, void, genau eine Ausgabe des übergebenen Texts.','self'),
('Drei Werte','Schreibe Summe mit drei int-Parametern und int-Rückgabe.','// Summe(2, 3, 4) ergibt 9.','static int Summe(int a, int b, int c)\n{\n    return a + b + c;\n}','Prüfe auch (-2,3,4) → 5 und (0,0,0) → 0.','self'),
('Überladung lesen','Welcher Text erscheint?','static string Typ(int x) { return "Zahl"; }\nstatic string Typ(string x) { return "Text"; }\nConsole.WriteLine(Typ("8"));','Text','Das Argument "8" ist string. Deshalb wird die Überladung mit string-Parameter verwendet.'),
('Wert weiterreichen','Welche Zahl erscheint?','static int A(int x) { return B(x + 1); }\nstatic int B(int x) { return x * 3; }\nConsole.WriteLine(A(2));','9','A(2) ruft B(3) auf. B liefert 9, A reicht 9 zurück.'),
('Aufruf im Ausdruck','Welche Zahl erscheint?','static int Plus(int a, int b) { return a + b; }\nint x = 2 * Plus(3, 4);\nConsole.WriteLine(x);','14','Plus(3,4) liefert 7; danach 2 * 7 = 14.'),
('Gleiche Namen','Welche Zahl erscheint?','static int Rechnen(int wert)\n{\n    wert += 3;\n    return wert;\n}\nint wert = 10;\nint neu = Rechnen(2);\nConsole.WriteLine(wert + neu);','15','Die äußere Variable bleibt 10; der Parameter wird von 2 auf 5 erhöht. 10 + 5 = 15.'),
('Return beendet Aufruf','Welche Zahlen erscheinen?','static int Test(bool kurz)\n{\n    if (kurz) return 1;\n    Console.WriteLine(2);\n    return 3;\n}\nConsole.WriteLine(Test(true));','1','Die frühe Rückgabe überspringt die spätere Ausgabe. Nur der äußere Aufruf gibt 1 aus.'),
])
group('Klassen',[
('Klassenname','Wie heißt die Klasse?','class Drucker\n{\n    public string Name = "";\n}','Drucker','Der Bezeichner nach class ist der Klassenname.'),
('Objekt erzeugen','Ergänze nur das Schlüsselwort zur Objekterzeugung.','Ticket t = ___ Ticket();','new','new erzeugt hier eine neue Instanz von Ticket.'),
('Feld lesen','Welche Zahl erscheint?','class Ticket { public int Prio = 2; }\n// In Main:\nTicket t = new Ticket();\nConsole.WriteLine(t.Prio);','2','Das Feld wird beim neuen Objekt mit 2 initialisiert.'),
('Feld ändern','Welche Zahl erscheint?','class Ticket { public int Prio = 2; }\n// In Main:\nTicket t = new Ticket();\nt.Prio = 1;\nConsole.WriteLine(t.Prio);','1','Die Zuweisung überschreibt für dieses Ticket den bisherigen Feldwert.'),
('Zwei Instanzen','Welche Zahlen erscheinen? Je eine pro Zeile.','class Ticket { public int Prio = 2; }\n// In Main:\nTicket a = new Ticket();\nTicket b = new Ticket();\na.Prio = 1;\nConsole.WriteLine(a.Prio);\nConsole.WriteLine(b.Prio);','1\n2','Zwei new-Aufrufe erzeugen zwei Objekte mit getrennten Instanzfeldern.'),
('Gleiche Referenz','Welche Zahl erscheint?','class Ticket { public int Prio = 2; }\n// In Main:\nTicket a = new Ticket();\nTicket b = a;\nb.Prio = 3;\nConsole.WriteLine(a.Prio);','3','Die Referenz wird kopiert. a und b verweisen auf dasselbe Objekt.'),
('Instanzmethode','Welcher Text erscheint?','class Ticket\n{\n    public string Titel = "WLAN";\n    public void Anzeigen() { Console.WriteLine(Titel); }\n}\n// In Main:\nTicket t = new Ticket();\nt.Anzeigen();','WLAN','Anzeigen arbeitet mit dem Titel des Objekts t.'),
('Konstruktor erkennen','Wie heißt der Konstruktor?','class Konto\n{\n    public int Stand;\n    public Konto(int start) { Stand = start; }\n}','Konto','Der Konstruktor trägt den Klassennamen und hat keinen Rückgabetyp, auch nicht void.'),
('Konstruktor verfolgen','Welche Zahl erscheint?','class Konto\n{\n    public int Stand;\n    public Konto(int start) { Stand = start; }\n}\n// In Main:\nKonto k = new Konto(25);\nConsole.WriteLine(k.Stand);','25','start erhält 25. Der Konstruktor speichert den Wert in Stand.'),
('Zustand ändern','Welche Zahl erscheint?','class Zaehler\n{\n    public int Wert = 0;\n    public void Hoch() { Wert++; }\n}\n// In Main:\nZaehler z = new Zaehler();\nz.Hoch();\nz.Hoch();\nConsole.WriteLine(z.Wert);','2','Beide Aufrufe erhöhen das Feld desselben Objekts: 0 → 1 → 2.'),
('Öffentlicher Zugriff','Welches Schlüsselwort erlaubt hier Zugriff von außen?','class Ticket { public int Prio = 2; }','public','public macht das Member für aufrufenden Code zugänglich.'),
('Privates Feld','Kann Main außerhalb der Klasse direkt k.stand lesen? Ja oder nein.','class Konto { private int stand = 0; }','nein','private beschränkt den direkten Zugriff auf die enthaltende Klasse.'),
('Feld oder Methode','Ist Name ein Feld oder eine Methode?','class Geraet\n{\n    public string Name = "NAS";\n    public void Starten() { }\n}','Feld','Name ist ein Datenfeld. Starten ist eine Methode mit Parameterklammern und Rumpf.'),
('Eigener Datentyp','Welchen Typ hat meinKonto?','Konto meinKonto = new Konto();','Konto','Konto ist ein selbst definierter Typ. meinKonto ist der Variablenname.'),
('Objektmethode aufrufen','Schreibe den Aufruf von Starten am Objekt pc, ohne Argumente, mit Semikolon.','// pc existiert bereits.','pc.Starten();','Der Punkt wählt das Member des Objekts, die Klammern rufen die Methode auf.','code'),
('Konstruktor ergänzen','Ergänze den Namen für einen gültigen Konstruktor.','class Ticket\n{\n    public ___() { }\n}','Ticket','Der Konstruktor heißt wie die Klasse.'),
('Instanz verwenden','Ergänze nur die passende Variable.','class Geraet { public void Starten() { } }\n// In Main:\nGeraet pc = new Geraet();\n___.Starten();','pc','Die Methode arbeitet mit der erzeugten Instanz pc.'),
('Privaten Wert zurückgeben','Welche Zahl erscheint?','class Konto\n{\n    private int stand = 15;\n    public int Lesen() { return stand; }\n}\n// In Main:\nKonto k = new Konto();\nConsole.WriteLine(k.Lesen());','15','Die öffentliche Methode darf intern das private Feld lesen.'),
('Parameter und Feld','Welche Zahl erscheint?','class Konto\n{\n    public int Stand = 10;\n    public void Einzahlen(int betrag) { Stand += betrag; }\n}\n// In Main:\nKonto k = new Konto();\nk.Einzahlen(7);\nConsole.WriteLine(k.Stand);','17','10 + 7 = 17. Die Methode verändert das Instanzfeld.'),
('Property','Wie heißt die hier definierte Property?','class Ticket\n{\n    public string Titel { get; set; } = "";\n}','Titel','Eine Property bietet get- und/oder set-Zugriff. Sie wird ohne Aufrufklammern verwendet.'),
('Klasse schreiben','Schreibe Ticket mit öffentlichem string-Feld Titel (anfangs leer) und öffentlicher void-Methode Anzeigen, die den Titel ausgibt.','// Instanzmethode verwenden.','class Ticket\n{\n    public string Titel = "";\n    public void Anzeigen() { Console.WriteLine(Titel); }\n}','Prüfe zwei Objekte mit unterschiedlichen Titeln. Jede Ausgabe muss den Titel ihres Objekts verwenden.','self'),
('Konstruktor schreiben','Schreibe Geraet mit öffentlichem Feld Name. Ein Konstruktor erhält string name und setzt das Feld.','// Beispiel: new Geraet("NAS")','class Geraet\n{\n    public string Name;\n    public Geraet(string name) { Name = name; }\n}','Konstruktorname Geraet, kein Rückgabetyp, Eingabe im Feld speichern. new Geraet("NAS").Name muss NAS sein.','self'),
('Zustand abfragen','Schreibe die Methode IstOffen(), die das bool-Feld Offen zurückgibt.','class Ticket\n{\n    public bool Offen = true;\n    // Hier Methode ergänzen.\n}','public bool IstOffen()\n{\n    return Offen;\n}','public bool, keine Parameter, den tatsächlichen Feldwert zurückgeben. Auch nach Offen = false muss die Methode false liefern.','self'),
('Objekt übergeben','Welche Zahl erscheint?','class Ticket { public int Prio = 1; }\n// Methoden der Klasse Program:\nstatic void Aendern(Ticket t) { t.Prio = 3; }\nstatic void Main()\n{\n    Ticket x = new Ticket();\n    Aendern(x);\n    Console.WriteLine(x.Prio);\n}','3','Die Referenz wird als Wert kopiert. Beide Referenzen zeigen auf dasselbe Objekt, dessen Feld geändert wird.'),
('Statisches Feld','Welche Zahl erscheint zu Beginn eines neuen Programmlaufs?','class Geraet\n{\n    public static int Anzahl = 0;\n    public Geraet() { Anzahl++; }\n}\n// In Main:\nGeraet a = new Geraet();\nGeraet b = new Geraet();\nConsole.WriteLine(Geraet.Anzahl);','2','Das Feld gehört zur Klasse und wird gemeinsam verwendet. Zwei Konstruktoraufrufe erhöhen es von 0 auf 2.'),
])
group('Schleifen',[
('While erkennen','Welches Schlüsselwort kennzeichnet diese Schleife?','while (offen)\n{\n    Pruefen();\n}','while','while prüft die Bedingung vor jedem Durchlauf.'),
('For-Start','Mit welchem Wert beginnt i?','for (int i = 3; i < 7; i++)\n{\n    Console.WriteLine(i);\n}','3','Die Initialisierung wird einmal vor der ersten Bedingungsprüfung ausgeführt.'),
('For-Veränderung','Ergänze i++ in der Lücke. Gib nur die Ergänzung an.','for (int i = 0; i < 5; ___) { }','i++','Der dritte for-Teil wird nach jedem abgeschlossenen Schleifenrumpf ausgeführt.','code'),
('Null Durchläufe','Wie oft läuft der Rumpf?','int x = 5;\nwhile (x < 3) { x++; }','0','Die Bedingung ist schon bei der ersten Prüfung falsch.'),
('Mindestens einmal','Wie oft läuft der Rumpf?','int x = 5;\ndo { x++; } while (x < 3);','1','Die Prüfung steht nach dem ersten Durchlauf. x wird 6, danach endet die Schleife.'),
('Exklusive Grenze','Welche Zahlen erscheinen? Je eine pro Zeile.','for (int i = 1; i < 4; i++) Console.WriteLine(i);','1\n2\n3','4 erfüllt i < 4 nicht mehr.'),
('Inklusive Grenze','Welche Zahlen erscheinen?','for (int i = 1; i <= 4; i++) Console.WriteLine(i);','1\n2\n3\n4','<= schließt den Grenzwert 4 ein. Erst 5 beendet die Schleife.'),
('Rückwärts zählen','Welche Zahlen erscheinen?','for (int i = 3; i >= 1; i--) Console.WriteLine(i);','3\n2\n1','Der Zähler sinkt nach der Ausgabe. Bei 0 ist die Bedingung falsch.'),
('Zweierschritte','Welche Zahlen erscheinen?','for (int i = 0; i < 7; i += 2) Console.WriteLine(i);','0\n2\n4\n6','Nach der Ausgabe von 6 wird i auf 8 erhöht. 8 < 7 ist falsch.'),
('Vor der Ausgabe','Welche Zahlen erscheinen?','int i = 0;\nwhile (i < 3)\n{\n    i++;\n    Console.WriteLine(i);\n}','1\n2\n3','Die Erhöhung erfolgt vor der Ausgabe. Deshalb erscheint zuerst 1.'),
('Nach der Ausgabe','Welche Zahlen erscheinen?','int i = 0;\nwhile (i < 3)\n{\n    Console.WriteLine(i);\n    i++;\n}','0\n1\n2','Erst ausgeben, dann erhöhen. Bei i = 3 wird nicht mehr ausgegeben.'),
('Summe sammeln','Welchen Wert hat summe danach?','int summe = 0;\nfor (int i = 1; i <= 4; i++) summe += i;','10','Die Summen nach den Durchläufen sind 1, 3, 6 und 10.'),
('Treffer zählen','Welchen Wert hat treffer danach?','int treffer = 0;\nfor (int i = 1; i <= 6; i++)\n    if (i % 2 == 0) treffer++;','3','2, 4 und 6 erfüllen die Bedingung. Der Zähler wird dreimal erhöht.'),
('Foreach lesen','Welche Texte erscheinen? Je einer pro Zeile.','string[] namen = { "PC", "NAS", "AP" };\nforeach (string name in namen) Console.WriteLine(name);','PC\nNAS\nAP','foreach durchläuft die Arrayelemente in ihrer Reihenfolge.'),
('Array summieren','Welche Zahl erscheint?','int[] werte = { 4, 2, 7 };\nint summe = 0;\nforeach (int wert in werte) summe += wert;\nConsole.WriteLine(summe);','13','0 + 4 = 4; dann + 2 = 6; dann + 7 = 13.'),
('Arraygrenze','Ergänze nur den Vergleichsoperator für gültige Indizes.','for (int i = 0; i ___ werte.Length; i++)\n    Console.WriteLine(werte[i]);','<','Der letzte gültige Index ist Length - 1. Index Length gehört nicht mehr zum Array.'),
('Endlosschleife reparieren','Ergänze genau eine Anweisung: Erhöhe x nach jeder Ausgabe um 1.','int x = 1;\nwhile (x < 4)\n{\n    Console.WriteLine(x);\n    // Ergänzen.\n}','x++;','Ohne Änderung bleibt x immer 1. x++ führt über 2 und 3 zu 4.','code'),
('Falsche Richtung','Ersetze nur x-- so, dass x um 1 steigt.','int x = 1;\nwhile (x < 5) { x--; }','x++','x muss sich hier der oberen Grenze nähern.','code'),
('Break','Welche Zahlen erscheinen?','for (int i = 1; i <= 5; i++)\n{\n    if (i == 3) break;\n    Console.WriteLine(i);\n}','1\n2','break beendet die Schleife vor der Ausgabe von 3.'),
('Continue','Welche Zahlen erscheinen?','for (int i = 1; i <= 4; i++)\n{\n    if (i == 2) continue;\n    Console.WriteLine(i);\n}','1\n3\n4','Bei 2 wird der restliche Rumpf übersprungen; der Veränderungsteil der for-Schleife läuft dennoch.'),
('Verschachtelte Schleifen','Wie oft wird X ausgegeben?','for (int a = 0; a < 2; a++)\n    for (int b = 0; b < 3; b++)\n        Console.WriteLine("X");','6','Für jeden der zwei äußeren Durchläufe gibt es drei innere: 2 * 3 = 6.'),
('While nach for','Schreibe eine for-Schleife mit derselben Ausgabe.','int i = 1;\nwhile (i <= 3)\n{\n    Console.WriteLine(i);\n    i++;\n}','for (int i = 1; i <= 3; i++)\n{\n    Console.WriteLine(i);\n}','Prüfkriterien: Start 1, inklusive Grenze 3, Ausgabe vor Erhöhung. Ausgabe 1, 2, 3.','self'),
('For nach while','Schreibe eine gleichwertige while-Schleife.','for (int i = 5; i > 0; i--) Console.WriteLine(i);','int i = 5;\nwhile (i > 0)\n{\n    Console.WriteLine(i);\n    i--;\n}','Start vor die Schleife, Bedingung in while, Verringerung nach der Ausgabe.','self'),
('Schleife auswählen','Welche Schleife passt besonders gut, um jedes Arrayelement ohne eigenen Index zu lesen?','// Nenne for, while, do-while oder foreach.','foreach','foreach stellt nacheinander jedes Element bereit.'),
('Leeres Array','Wie oft läuft der Rumpf?','int[] zahlen = { };\nforeach (int zahl in zahlen) Console.WriteLine(zahl);','0','Ein leeres Array enthält keine Elemente.'),
('Verdoppeln bis Grenze','Welchen Wert hat x nach dem Ende?','int x = 1;\nwhile (x < 10) x *= 2;','16','Die Werte werden 2, 4, 8, 16. Erst bei 16 ist x < 10 falsch.'),
('Letzte Prüfung','Wie oft wird x < 3 geprüft?','int x = 0;\nwhile (x < 3) x++;','4','Drei wahre Prüfungen bei 0, 1 und 2 sowie eine falsche Prüfung bei 3.'),
('Semikolonfalle','Erkläre die Endlosschleife und korrigiere den Code.','int x = 0;\nwhile (x < 3);\n{\n    x++;\n}','int x = 0;\nwhile (x < 3)\n{\n    x++;\n}','Das Semikolon direkt nach while ist ein leerer Rumpf. x wird darin nie verändert. Entferne das Semikolon.','self'),
('Foreach-Syntax','Welches Schlüsselwort fehlt?','foreach (int wert ___ zahlen) Console.WriteLine(wert);','in','Die Syntax lautet foreach (Elementtyp Variablenname in Sammlung).'),
('Positive Werte','Schreibe eine Schleife, die nur Werte größer als 0 aus zahlen ausgibt.','int[] zahlen = { -2, 0, 4, 7 };','foreach (int zahl in zahlen)\n{\n    if (zahl > 0) Console.WriteLine(zahl);\n}','Alle Elemente durchlaufen, Bedingung > 0. Ausgabe: 4 und 7; 0 wird nicht ausgegeben.','self'),
('Maximum finden','Schreibe Code, der aus diesem nichtleeren Array den größten Wert bestimmt und ausgibt.','int[] zahlen = { -4, -2, -8 };','int maximum = zahlen[0];\nforeach (int zahl in zahlen)\n    if (zahl > maximum) maximum = zahl;\nConsole.WriteLine(maximum);','Beginne mit einem Arrayelement statt 0. Sonst wäre das Ergebnis bei ausschließlich negativen Werten falsch. Erwartet: -2.','self'),
('Eingaben wiederholen','Schreibe mit int.TryParse eine Schleife, die nur ganze Zahlen von 1 bis 3 akzeptiert. Bei Text oder anderen Zahlen erneut einlesen.','// Eingabe mit Console.ReadLine.','int prio;\nwhile (!int.TryParse(Console.ReadLine(), out prio) || prio < 1 || prio > 3)\n{\n    Console.WriteLine("Bitte 1 bis 3 eingeben.");\n}','Text und 0 oder 4 müssen abgewiesen werden; 1, 2 und 3 müssen die Schleife beenden.','self'),
('Produkt sammeln','Welchen Wert hat produkt danach?','int produkt = 1;\nfor (int i = 1; i <= 4; i++) produkt *= i;','24','1 * 1 * 2 * 3 * 4 = 24.'),
('Variable im Rumpf','Welche Zahlen erscheinen?','for (int i = 1; i <= 3; i++)\n{\n    int x = 0;\n    x += i;\n    Console.WriteLine(x);\n}','1\n2\n3','x wird bei jedem Durchlauf neu mit 0 initialisiert. Es entsteht keine fortlaufende Summe.'),
('Zähler danach','Welchen Wert hat i nach dem Ende?','int i;\nfor (i = 2; i <= 6; i += 2) { }','8','Durchläufe bei 2, 4 und 6. Danach wird i auf 8 erhöht; die Prüfung ist falsch.'),
])
# 30 Schreibtischtests: zehn Abläufe, jeweils mit drei Fällen inklusive Grenzen.
for j,(start,limit,step) in enumerate([(0,4,1),(2,9,2),(5,5,1)],1):
 out=list(range(start,limit,step));end=start+len(out)*step
 task('Schreibtischtests',f'For verfolgen · Fall {j}','Welche Zahlen erscheinen? Bei keiner Ausgabe schreibe „keine“.',f'int i;\nfor (i = {start}; i < {limit}; i += {step})\n    Console.WriteLine(i);','\n'.join(map(str,out)) or 'keine',f'Ausgaben: {out or "keine"}. Nach der letzten Veränderung ist i = {end}. Die folgende Prüfung ist falsch.')
for j,(arr,grenze) in enumerate([([2,8,1,7],4),([-3,0,5,5],0),([9,2,9,1],8)],1):
 hits=[x for x in arr if x>grenze]
 task('Schreibtischtests',f'Trefferzähler · Fall {j}','Welchen Wert hat anzahl danach?',f'int[] zahlen = {{ {", ".join(map(str,arr))} }};\nint anzahl = 0;\nforeach (int n in zahlen)\n    if (n > {grenze}) anzahl++;',str(len(hits)),f'Passende Elemente: {hits}. Notiere für jedes Element den Vergleich und den Zähler danach. Endwert: {len(hits)}.')
for j,(a,b) in enumerate([(1,4),(3,3),(5,2)],1):
 vals=[];s=0
 for i in range(a,b+1):s+=i;vals.append(s)
 task('Schreibtischtests',f'Laufende Summe · Fall {j}','Welche Zwischensummen erscheinen? Bei keiner Ausgabe schreibe „keine“.',f'int summe = 0;\nfor (int i = {a}; i <= {b}; i++)\n{{\n    summe += i;\n    Console.WriteLine(summe);\n}}','\n'.join(map(str,vals)) or 'keine',f'Die Summe wird über die Durchläufe behalten. Werte nach den Additionen: {vals or "keine"}. Endwert: {s}.')
for j,(start,limit) in enumerate([(1,7),(4,5),(8,3)],1):
 v=start;out=[]
 while v<limit:v+=2;out.append(v)
 task('Schreibtischtests',f'Methode in while · Fall {j}','Welche Zahlen erscheinen? Bei keiner Ausgabe schreibe „keine“.',f'static int Weiter(int x) {{ return x + 2; }}\nint wert = {start};\nwhile (wert < {limit})\n{{\n    wert = Weiter(wert);\n    Console.WriteLine(wert);\n}}','\n'.join(map(str,out)) or 'keine',f'Vor jedem Aufruf die Bedingung prüfen. Rückgabewert in wert speichern. Ausgaben: {out or "keine"}; Endwert: {v}.')
for j,(a,b) in enumerate([(2,2),(3,2),(1,4)],1):
 out=[f'{i}:{k}' for i in range(1,a+1) for k in range(1,b+1)]
 task('Schreibtischtests',f'Zwei Zähler · Fall {j}','Welche Texte erscheinen? Einer pro Zeile.',f'for (int i = 1; i <= {a}; i++)\n{{\n    for (int j = 1; j <= {b}; j++)\n        Console.WriteLine($"{{i}}:{{j}}");\n}}','\n'.join(out),f'Der innere Zähler beginnt für jeden äußeren Durchlauf erneut bei 1. Insgesamt {a*b} Ausgaben.')
for j,arr in enumerate([[4,1,6],[-2,-5,-1],[7,7,3]],1):
 m=arr[0];out=[]
 for n in arr:m=max(m,n);out.append(m)
 task('Schreibtischtests',f'Maximum nach jedem Element · Fall {j}','Welche Werte von max erscheinen?',f'int[] zahlen = {{ {", ".join(map(str,arr))} }};\nint max = zahlen[0];\nforeach (int n in zahlen)\n{{\n    if (n > max) max = n;\n    Console.WriteLine(max);\n}}','\n'.join(map(str,out)),'max wird nur durch einen größeren Wert ersetzt. Gleich große und kleinere Werte verändern max nicht.')
for j,(n,skip) in enumerate([(5,3),(4,1),(3,3)],1):
 task('Schreibtischtests',f'Continue verfolgen · Fall {j}','Welche Zahlen erscheinen?',f'for (int i = 1; i <= {n}; i++)\n{{\n    if (i == {skip}) continue;\n    Console.WriteLine(i);\n}}','\n'.join(str(i) for i in range(1,n+1) if i!=skip),f'Bei i = {skip} entfällt die Ausgabe. Danach folgt trotzdem die Veränderung des for-Zählers.')
for j,(start,stop) in enumerate([(1,4),(3,5),(4,4)],1):
 out=[];v=start
 while True:
  out.append(v);v+=1
  if not v<stop:break
 task('Schreibtischtests',f'Do-while verfolgen · Fall {j}','Welche Zahlen erscheinen?',f'int x = {start};\ndo\n{{\n    Console.WriteLine(x);\n    x++;\n}} while (x < {stop});','\n'.join(map(str,out)),f'Zuerst ausgeben, danach erhöhen, zuletzt prüfen. Endwert x = {v}. Mindestens eine Ausgabe.')
for j,(x,y) in enumerate([(2,3),(5,1),(0,4)],1):
 task('Schreibtischtests',f'Wertkopie · Fall {j}','Welche beiden Zahlen erscheinen?',f'static int Plus(int x) {{ x += {y}; return x; }}\nint a = {x};\nint b = Plus(a);\nConsole.WriteLine(a);\nConsole.WriteLine(b);',f'{x}\n{x+y}',f'Der Parameter ist eine Kopie. a bleibt {x}; die Rückgabe {x+y} wird in b gespeichert.')
for j,(start,n) in enumerate([(0,3),(5,2),(-2,4)],1):
 task('Schreibtischtests',f'Objektzustand · Fall {j}','Welche Zahl erscheint?',f'class Zaehler\n{{\n    public int Wert = {start};\n    public void Hoch() {{ Wert++; }}\n}}\n// In Main:\nZaehler z = new Zaehler();\nfor (int i = 0; i < {n}; i++) z.Hoch();\nConsole.WriteLine(z.Wert);',str(start+n),f'Das Feld startet mit {start}. Hoch wird {n}-mal aufgerufen. Ergebnis: {start+n}.')
group('Probeklausuren',[
('A1 · Methodenkopf','Nenne nur den Rückgabetyp.','public int AnzahlOffen(bool nurHeute) { return 3; }','int','Der Rückgabetyp steht vor dem Methodennamen.'),
('A2 · Schleifengrenze','Wie oft läuft die Schleife?','for (int i = 0; i <= 4; i++) { }','5','Die Werte 0, 1, 2, 3 und 4 sind fünf Durchläufe.'),
('A3 · Parameter kopieren','Welche Zahl erscheint?','static void Setzen(int x) { x = 8; }\nint x = 2;\nSetzen(x);\nConsole.WriteLine(x);','2','Ein int-Parameter ohne ref verändert die aufrufende Variable nicht.'),
('A4 · Fehler korrigieren','Ersetze nur den Rückgabetyp.','static void Addieren(int a, int b) { return a + b; }','int','a + b hat den Typ int. void erlaubt keinen Ergebniswert.'),
('A5 · Konstruktor','Ergänze den Namen.','class PC\n{\n    public ___(string name) { }\n}','PC','Der Konstruktor heißt wie die Klasse.'),
('A6 · Array lesen','Welche Zahl erscheint?','int[] n = { 8, 3, 6 };\nConsole.WriteLine(n[n.Length - 1]);','6','Length = 3, letzter Index = 2. Dort steht 6.'),
('A7 · Summe','Welchen Wert hat summe danach?','int summe = 0;\nfor (int i = 2; i <= 6; i += 2) summe += i;','12','2 + 4 + 6 = 12.'),
('A8 · Boolesche Methode','Welchen Wert liefert Frei(4)?','static bool Frei(int n) { return n > 0 && n < 4; }','false','4 < 4 ist falsch.'),
('A9 · Code schreiben','Schreibe eine int-Methode Dreifach(int n), die das Dreifache zurückgibt.','// Keine bloße Ausgabe.','static int Dreifach(int n) { return n * 3; }','Prüfkriterien: int-Parameter und Rückgabe. Tests: -2 → -6, 0 → 0, 4 → 12.','self'),
('A10 · Schreibtischtest','Welche Zahlen erscheinen?','int x = 1;\nwhile (x <= 8)\n{\n    Console.WriteLine(x);\n    x *= 2;\n}','1\n2\n4\n8','Danach wird x = 16. Die letzte Bedingungsprüfung ist falsch.'),
('B1 · Parameterzahl','Wie viele Argumente benötigt die Methode ohne optionale Parameter?','static int Preis(int stueck, int menge) { return stueck * menge; }','2','Die Definition verlangt stueck und menge.'),
('B2 · Ausgabe oder Rückgabe','Welches Schlüsselwort liefert einen Ergebniswert an die Aufrufstelle?','// Console.WriteLine oder return?','return','Console.WriteLine erzeugt eine Ausgabe. return liefert einen Ergebniswert und beendet den Methodenaufruf.'),
('B3 · Objekte','Welche Zahl erscheint?','class Konto { public int Stand = 10; }\n// In Main:\nKonto a = new Konto();\nKonto b = new Konto();\nb.Stand += 5;\nConsole.WriteLine(a.Stand);','10','Die getrennten Objekte haben getrennte Instanzfelder.'),
('B4 · Indexfehler','Ergänze nur den passenden Operator.','for (int i = 0; i ___ zahlen.Length; i++)\n    Console.WriteLine(zahlen[i]);','<','Index Length gehört nicht zum Array.'),
('B5 · Frühes return','Welche Zahl erscheint?','static int Test(int n)\n{\n    if (n == 0) return 9;\n    return 3;\n}\nConsole.WriteLine(Test(0));','9','Die erste Rückgabe beendet den Aufruf.'),
('B6 · Teilbarkeit','Welche Zahlen erscheinen?','for (int i = 1; i <= 7; i++)\n    if (i % 3 == 0) Console.WriteLine(i);','3\n6','Nur bei 3 und 6 ist der Rest der Division durch 3 gleich 0.'),
('B7 · Fußgesteuert','Nenne den Schleifentyp, dessen Rumpf mindestens einmal ausgeführt wird.','// do-while, while, for oder foreach?','do-while','Die Bedingung wird erst nach dem Rumpf geprüft.'),
('B8 · Zählen schreiben','Schreibe AnzahlPositiv(int[] zahlen): Gib die Anzahl der Werte > 0 zurück. Auch ein leeres Array ist erlaubt.','// Rückgabetyp int.','static int AnzahlPositiv(int[] zahlen)\n{\n    int anzahl = 0;\n    foreach (int n in zahlen)\n        if (n > 0) anzahl++;\n    return anzahl;\n}','Tests: leer → 0; {-1,0,2,4} → 2. Zähler einmal vor der Schleife initialisieren.','self'),
('B9 · Zwei Aufrufe','Welche Zahl erscheint?','static int Plus(int n) { return n + 3; }\nint x = Plus(2);\nx = Plus(x);\nConsole.WriteLine(x);','8','Plus(2) = 5, anschließend Plus(5) = 8.'),
('B10 · Schleife reparieren','Korrigiere den Code so, dass er 3, 2, 1 ausgibt und endet.','int x = 3;\nwhile (x > 0)\n{\n    Console.WriteLine(x);\n    x++;\n}','int x = 3;\nwhile (x > 0)\n{\n    Console.WriteLine(x);\n    x--;\n}','Die Veränderung muss sich der Abbruchgrenze 0 nähern. Ausgabe vor Verringerung.','self'),
('C1 · Referenzen','Welche Zahl erscheint?','class Geraet { public int Fehler = 0; }\n// In Main:\nGeraet a = new Geraet();\nGeraet b = a;\na.Fehler = 4;\nConsole.WriteLine(b.Fehler);','4','Beide Variablen verweisen auf dasselbe Objekt.'),
('C2 · Verschachtelung','Wie viele Ausgaben entstehen?','for (int a = 0; a < 3; a++)\n    for (int b = 0; b <= 2; b++)\n        Console.WriteLine("Test");','9','Drei äußere Durchläufe, jeweils drei innere: 9.'),
('C3 · Gültigkeitsbereich','Ist x nach dem Block zugänglich? Ja oder nein.','if (true)\n{\n    int x = 3;\n}\n// Zugriff auf x hier?','nein','Die lokale Variable ist auf ihren deklarierenden Block beschränkt.'),
('C4 · Feldzustand','Welche Zahl erscheint?','class Konto\n{\n    public int Stand = 20;\n    public void Abheben(int n) { Stand -= n; }\n}\n// In Main:\nKonto k = new Konto();\nk.Abheben(4);\nk.Abheben(3);\nConsole.WriteLine(k.Stand);','13','20 - 4 = 16; 16 - 3 = 13.'),
('C5 · Logik korrigieren','Ersetze nur den logischen Operator: Ausschließlich 1 bis 3 sollen gültig sein.','bool gueltig = prio >= 1 || prio <= 3;','&&','Mit || wird jede ganze Zahl akzeptiert. && verlangt, dass beide Grenzen gleichzeitig eingehalten werden.'),
('C6 · Methode plus Schleife','Welche Zahl erscheint?','static int Quadrat(int n) { return n * n; }\nint summe = 0;\nfor (int i = 1; i <= 3; i++) summe += Quadrat(i);\nConsole.WriteLine(summe);','14','Die Quadrate sind 1, 4 und 9. Summe: 14.'),
('C7 · Testfall wählen','Welcher Wert deckt den Fehler an der oberen Grenze auf? Nenne die Zahl.','// Gewünscht: 1 bis einschließlich 3 gültig.\nstatic bool Gueltig(int n) { return n >= 1 && n < 3; }','3','Für 3 liefert die Methode fälschlich false. Ein Test nur mit 2 würde den Fehler nicht zeigen.'),
('C8 · Klasse umsetzen','Schreibe Zaehler mit öffentlichem int-Feld Wert = 0 und Methode Addieren(int n), die Wert um n erhöht.','// Instanzmethode verwenden.','class Zaehler\n{\n    public int Wert = 0;\n    public void Addieren(int n) { Wert += n; }\n}','Nach Addieren(3) und Addieren(2) muss Wert = 5 sein. Zwei getrennte Objekte behalten getrennte Werte.','self'),
('C9 · Break und Summe','Welche Zahl erscheint?','int summe = 0;\nforeach (int n in new int[] { 2, 5, -1, 8 })\n{\n    if (n < 0) break;\n    summe += n;\n}\nConsole.WriteLine(summe);','7','2 + 5 = 7. Beim negativen Wert wird vor der Addition abgebrochen.'),
('C10 · Eingabetests','Nenne fünf Testeingaben für 1 bis 3: Text, untere Außengrenze, beide gültigen Grenzen und obere Außengrenze.','// Auch die erwarteten Ergebnisse nennen.','abc → ablehnen\n0 → ablehnen\n1 → akzeptieren\n3 → akzeptieren\n4 → ablehnen','Eine nicht numerische Eingabe sowie 0 und 4 abweisen. 1 und 3 akzeptieren. Andere nicht numerische Texte sind ebenso gültig.','self'),
])
assert len(tasks)==180,len(tasks)
