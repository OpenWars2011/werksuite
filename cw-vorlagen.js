/* CodeWerk – Vorlagen, Lektionen und verständliche Fehlerhilfe */
const CW_SEITE=(titel,body,js=true)=>`<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${titel}</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
${body}${js?'\n  <script src="script.js"></script>':''}
</body>
</html>
`;
const CW_VORL=[
{n:'Leere Website',i:'🌐',g:'Website',b:'HTML, CSS und JavaScript',f:{'index.html':CW_SEITE('Meine Seite','  <h1>Hallo Welt!</h1>\n  <p>Das ist meine erste Seite.</p>\n'),'style.css':'body {\n  font-family: system-ui, sans-serif;\n  margin: 40px;\n}\n','script.js':'console.log("Hallo aus JavaScript");\n'}},
{n:'Leeres Python-Programm',i:'🐍',g:'Python',b:'Ein Fenster für Ein- und Ausgabe',f:{'main.py':'print("Hallo Welt!")\n'}},
{n:'Steckbrief',i:'🙋',g:'Website',b:'Eine Seite über dich oder dein Thema',f:{'index.html':CW_SEITE('Steckbrief',`  <header>
    <div class="bild">🦊</div>
    <h1>Mein Steckbrief</h1>
    <p>Ich mag Tiere, Musik und Programmieren.</p>
  </header>

  <main>
    <section>
      <h2>Hobbys</h2>
      <ul>
        <li>Zeichnen</li>
        <li>Fussball</li>
        <li>Kochen</li>
      </ul>
    </section>
    <section>
      <h2>Lieblingsfächer</h2>
      <p>Biologie und Informatik</p>
    </section>
    <section>
      <h2>Farbe wählen</h2>
      <button data-farbe="#7c5cff">Lila</button>
      <button data-farbe="#0ea5e9">Blau</button>
      <button data-farbe="#10b981">Grün</button>
    </section>
  </main>
`),'style.css':`:root { --farbe: #7c5cff; }

* { box-sizing: border-box; }

body {
  margin: 0;
  font-family: system-ui, sans-serif;
  background: #f5f4fb;
  color: #222;
}

header {
  background: var(--farbe);
  color: white;
  text-align: center;
  padding: 48px 20px;
  transition: background 0.4s;
}

.bild { font-size: 80px; }

main {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 20px;
  max-width: 900px;
  margin: -24px auto 40px;
  padding: 0 20px;
}

section {
  background: white;
  border-radius: 14px;
  padding: 20px;
  box-shadow: 0 6px 20px #0001;
}

h2 { color: var(--farbe); margin-top: 0; }

button {
  border: 0;
  border-radius: 8px;
  padding: 10px 14px;
  background: #eee;
  cursor: pointer;
}
`,'script.js':`// Jeder Knopf ändert die Hauptfarbe der Seite
const knoepfe = document.querySelectorAll("button");

for (const knopf of knoepfe) {
  knopf.addEventListener("click", () => {
    document.documentElement.style.setProperty("--farbe", knopf.dataset.farbe);
  });
}
`}},
{n:'Quiz',i:'❓',g:'Website',b:'Fragen mit Punkten',f:{'index.html':CW_SEITE('Quiz',`  <main>
    <p id="stand"></p>
    <h1 id="frage"></h1>
    <div id="antworten"></div>
  </main>
`),'style.css':`body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: linear-gradient(135deg, #7c5cff, #0ea5e9);
}

main {
  background: white;
  border-radius: 20px;
  padding: 32px;
  width: min(480px, 90vw);
  text-align: center;
}

#antworten { display: grid; gap: 10px; }

button {
  font-size: 17px;
  padding: 14px;
  border: 2px solid #ddd;
  border-radius: 12px;
  background: white;
  cursor: pointer;
}

button:hover { border-color: #7c5cff; }
.richtig { background: #bbf7d0; border-color: #10b981; }
.falsch { background: #fecaca; border-color: #ef4444; }
`,'script.js':`// Hier kannst du eigene Fragen eintragen
const fragen = [
  { frage: "Welcher Planet ist der grösste?", antworten: ["Mars", "Jupiter", "Erde"], richtig: 1 },
  { frage: "Wie viele Kantone hat die Schweiz?", antworten: ["26", "23", "20"], richtig: 0 },
  { frage: "Was ergibt 7 × 8?", antworten: ["54", "58", "56"], richtig: 2 },
];

let nummer = 0;
let punkte = 0;

function zeigeFrage() {
  const box = document.getElementById("antworten");
  box.innerHTML = "";

  if (nummer === fragen.length) {
    document.getElementById("stand").textContent = "Fertig!";
    document.getElementById("frage").textContent = \`\${punkte} von \${fragen.length} richtig\`;
    const nochmal = document.createElement("button");
    nochmal.textContent = "Nochmal spielen";
    nochmal.onclick = () => { nummer = 0; punkte = 0; zeigeFrage(); };
    box.append(nochmal);
    return;
  }

  const f = fragen[nummer];
  document.getElementById("stand").textContent = \`Frage \${nummer + 1} von \${fragen.length}\`;
  document.getElementById("frage").textContent = f.frage;

  f.antworten.forEach((text, i) => {
    const knopf = document.createElement("button");
    knopf.textContent = text;
    knopf.onclick = () => pruefe(knopf, i === f.richtig);
    box.append(knopf);
  });
}

function pruefe(knopf, istRichtig) {
  knopf.className = istRichtig ? "richtig" : "falsch";
  if (istRichtig) punkte++;
  document.querySelectorAll("#antworten button").forEach(b => b.disabled = true);
  setTimeout(() => { nummer++; zeigeFrage(); }, 900);
}

zeigeFrage();
`}},
{n:'Aufgabenliste',i:'✅',g:'Website',b:'Speichert sich selbst',f:{'index.html':CW_SEITE('Aufgaben',`  <main>
    <h1>Meine Aufgaben</h1>
    <form id="neu">
      <input id="text" placeholder="Was ist zu tun?" autocomplete="off">
      <button>Hinzufügen</button>
    </form>
    <ul id="liste"></ul>
  </main>
`),'style.css':`body { font-family: system-ui, sans-serif; background: #f3f4f6; margin: 0; }
main { max-width: 460px; margin: 40px auto; background: white; padding: 24px; border-radius: 16px; }
form { display: flex; gap: 8px; }
input { flex: 1; min-width: 0; padding: 12px; font-size: 16px; border: 1px solid #ccc; border-radius: 10px; }
button { padding: 12px; border: 0; border-radius: 10px; background: #10b981; color: white; cursor: pointer; }
ul { list-style: none; padding: 0; }
li { padding: 12px; border-bottom: 1px solid #eee; cursor: pointer; }
li.fertig { text-decoration: line-through; color: #999; }
`,'script.js':`let aufgaben = JSON.parse(localStorage.getItem("aufgaben") || "[]");

function zeigen() {
  const liste = document.getElementById("liste");
  liste.innerHTML = "";
  aufgaben.forEach(a => {
    const li = document.createElement("li");
    li.textContent = a.text;
    if (a.fertig) li.className = "fertig";
    li.onclick = () => { a.fertig = !a.fertig; zeigen(); };
    liste.append(li);
  });
  localStorage.setItem("aufgaben", JSON.stringify(aufgaben));
}

document.getElementById("neu").addEventListener("submit", e => {
  e.preventDefault();
  const feld = document.getElementById("text");
  if (feld.value.trim() === "") return;
  aufgaben.push({ text: feld.value, fertig: false });
  feld.value = "";
  zeigen();
});

zeigen();
`}},
{n:'Snake',i:'🐍',g:'Website',b:'Ein Spiel mit Canvas',f:{'index.html':CW_SEITE('Snake',`  <h1>Punkte: <span id="punkte">0</span></h1>
  <canvas id="feld" width="400" height="400"></canvas>
  <p>Pfeiltasten oder wischen</p>
`),'style.css':`body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #14141a; color: white; font-family: system-ui, sans-serif; touch-action: none; }
canvas { background: #20202a; border-radius: 12px; max-width: 94vw; }
`,'script.js':`const feld = document.getElementById("feld");
const stift = feld.getContext("2d");
const GROESSE = 20;               // ein Kästchen in Pixeln
const ANZAHL = feld.width / GROESSE;

let schlange, richtung, naechste, apfel, punkte;

function start() {
  schlange = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  richtung = naechste = { x: 1, y: 0 };
  punkte = 0;
  neuerApfel();
}

function neuerApfel() {
  do {
    apfel = { x: Math.floor(Math.random() * ANZAHL), y: Math.floor(Math.random() * ANZAHL) };
  } while (schlange.some(t => t.x === apfel.x && t.y === apfel.y));
}

function schritt() {
  richtung = naechste;
  const kopf = { x: schlange[0].x + richtung.x, y: schlange[0].y + richtung.y };
  const wand = kopf.x < 0 || kopf.y < 0 || kopf.x >= ANZAHL || kopf.y >= ANZAHL;
  if (wand || schlange.some(t => t.x === kopf.x && t.y === kopf.y)) {
    start();
    return;
  }
  schlange.unshift(kopf);
  if (kopf.x === apfel.x && kopf.y === apfel.y) {
    punkte++;
    neuerApfel();
  } else {
    schlange.pop();
  }
}

function malen() {
  stift.clearRect(0, 0, feld.width, feld.height);
  stift.fillStyle = "#ef4444";
  stift.fillRect(apfel.x * GROESSE + 3, apfel.y * GROESSE + 3, GROESSE - 6, GROESSE - 6);
  schlange.forEach((t, i) => {
    stift.fillStyle = i === 0 ? "#86efac" : "#10b981";
    stift.fillRect(t.x * GROESSE + 1, t.y * GROESSE + 1, GROESSE - 2, GROESSE - 2);
  });
  document.getElementById("punkte").textContent = punkte;
}

function lenke(x, y) {
  if (x !== -richtung.x || y !== -richtung.y) naechste = { x, y };
}

document.addEventListener("keydown", e => {
  if (e.key === "ArrowUp") lenke(0, -1);
  if (e.key === "ArrowDown") lenke(0, 1);
  if (e.key === "ArrowLeft") lenke(-1, 0);
  if (e.key === "ArrowRight") lenke(1, 0);
});

let von = null;
document.addEventListener("pointerdown", e => von = e);
document.addEventListener("pointerup", e => {
  if (!von) return;
  const dx = e.clientX - von.clientX, dy = e.clientY - von.clientY;
  if (Math.abs(dx) > Math.abs(dy)) lenke(Math.sign(dx), 0);
  else if (dy !== 0) lenke(0, Math.sign(dy));
});

start();
setInterval(() => { schritt(); malen(); }, 120);
`}},
{n:'Zahlenraten',i:'🎲',g:'Python',b:'Mit Eingabe und Schleife',f:{'main.py':`import random

zahl = random.randint(1, 100)
versuche = 0

print("Ich denke an eine Zahl von 1 bis 100.")

while True:
    tipp = int(input("Dein Tipp: "))
    versuche += 1

    if tipp < zahl:
        print("Zu klein!")
    elif tipp > zahl:
        print("Zu gross!")
    else:
        print(f"Richtig! Du hast {versuche} Versuche gebraucht.")
        break
`}},
{n:'Turtle-Blume',i:'🐢',g:'Python',b:'Mit der Schildkröte zeichnen',f:{'main.py':`import turtle

t = turtle.Turtle()
t.speed(0)
t.pensize(2)
farben = ["#7c5cff", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#ec4899"]

for i in range(36):
    t.color(farben[i % len(farben)])
    t.circle(90)
    t.right(10)

t.hideturtle()
turtle.done()
`}},
{n:'Turtle-Fangspiel',i:'🎯',g:'Python',b:'Steuern mit den Pfeiltasten',f:{'main.py':`import turtle
import random

fenster = turtle.Screen()
fenster.bgcolor("#14141a")
fenster.tracer(0)

spieler = turtle.Turtle("turtle")
spieler.color("#86efac")
spieler.penup()

ziel = turtle.Turtle("circle")
ziel.color("#f59e0b")
ziel.penup()
ziel.goto(100, 80)

anzeige = turtle.Turtle()
anzeige.hideturtle()
anzeige.color("white")
anzeige.penup()
anzeige.goto(0, 250)

punkte = 0

def links():
    spieler.left(20)

def rechts():
    spieler.right(20)

def runde():
    global punkte
    spieler.forward(3)
    if abs(spieler.xcor()) > 290 or abs(spieler.ycor()) > 290:
        spieler.right(180)
    if spieler.distance(ziel) < 20:
        punkte += 1
        ziel.goto(random.randint(-260, 260), random.randint(-260, 230))
    anzeige.clear()
    anzeige.write(f"Punkte: {punkte}", align="center", font=("Arial", 18, "bold"))
    fenster.update()
    fenster.ontimer(runde, 20)

fenster.listen()
fenster.onkeypress(links, "Left")
fenster.onkeypress(rechts, "Right")
runde()
fenster.mainloop()
`}},
{n:'Diagramm zeichnen',i:'📊',g:'Python',b:'Mit matplotlib',f:{'main.py':`import matplotlib.pyplot as plt

monate = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun"]
temperatur = [0.3, 1.8, 6.1, 9.9, 14.2, 17.8]

plt.figure(figsize=(7, 4))
plt.bar(monate, temperatur, color="#7c5cff")
plt.title("Durchschnittliche Temperatur")
plt.ylabel("Grad Celsius")
plt.grid(axis="y", alpha=0.3)
plt.show()
`}},
{n:'Notenrechner',i:'🧮',g:'Python',b:'Listen und Funktionen',f:{'main.py':`def schnitt(noten):
    return sum(noten) / len(noten)

noten = []

print("Gib deine Noten ein. Leer lassen zum Beenden.")
while True:
    text = input("Note: ")
    if text == "":
        break
    noten.append(float(text.replace(",", ".")))

if noten:
    print(f"Durchschnitt: {schnitt(noten):.2f}")
    print(f"Beste Note: {max(noten)}")
    print("Bestanden!" if schnitt(noten) >= 4 else "Leider ungenügend.")
else:
    print("Keine Noten eingegeben.")
`}},
{n:'Geheimschrift',i:'🔐',g:'Python',b:'Cäsar-Verschlüsselung',f:{'main.py':`ALPHABET = "abcdefghijklmnopqrstuvwxyz"

def verschluesseln(text, schluessel):
    ergebnis = ""
    for zeichen in text.lower():
        if zeichen in ALPHABET:
            stelle = (ALPHABET.index(zeichen) + schluessel) % 26
            ergebnis += ALPHABET[stelle]
        else:
            ergebnis += zeichen
    return ergebnis

geheim = verschluesseln("Treffpunkt um acht", 3)
print("Verschlüsselt: ", geheim)
print("Entschlüsselt: ", verschluesseln(geheim, -3))
`}}];
/* ---------- Lektionen: k = Kurs, t = Titel, e = Erklärung, c = Startcode, p = Prüfung, h = Tipp ---------- */
const CW_KURS={python:{art:'python',n:'Python lernen',i:'🐍',l:[
{t:'Etwas ausgeben',e:'Mit <code>print()</code> schreibt dein Programm etwas in die Konsole. Text steht in Anführungszeichen.<br><br><b>Aufgabe:</b> Gib <code>Hallo Welt!</code> aus und in einer zweiten Zeile deinen Namen.',c:'print("Hallo")\n',o:o=>/Hallo Welt!/.test(o)&&o.trim().split('\n').length>=2,h:'print("Hallo Welt!") und darunter ein zweites print.'},
{t:'Variablen',e:'Eine Variable merkt sich einen Wert: <code>alter = 15</code>. Mit <code>f"..."</code> setzt du sie in einen Text ein: <code>f"Ich bin {alter}"</code>.<br><br><b>Aufgabe:</b> Lege <code>breite = 8</code> und <code>hoehe = 5</code> an und gib <code>Fläche: 40</code> aus. Lass Python rechnen.',c:'breite = 8\n\n',o:(o,c)=>/Fläche:\s*40\b/.test(o)&&/\*/.test(c),h:'print(f"Fläche: {breite * hoehe}")'},
{t:'Eingaben',e:'<code>input()</code> fragt nach einem Text. Für Zahlen brauchst du <code>int(input(...))</code>.<br><br><b>Aufgabe:</b> Frage nach einer Zahl und gib das Doppelte aus.',c:'zahl = input("Zahl: ")\nprint(zahl * 2)\n',o:(o,c)=>/int\(|float\(/.test(c)&&(m=>m&&+m[2]===2*+m[1])(/(-?\d+(?:\.\d+)?)\s*\n[^\d-]*(-?\d+(?:\.\d+)?)/.exec(o)),h:'Ohne int() klebt Python den Text zweimal aneinander: aus 4 wird 44.'},
{t:'Entscheidungen',e:'Mit <code>if</code>, <code>elif</code> und <code>else</code> entscheidet dein Programm. Nach dem Doppelpunkt wird eingerückt.<br><br><b>Aufgabe:</b> Bei <code>note = 5</code> soll <code>genügend</code> erscheinen, bei Noten unter 4 <code>ungenügend</code>.',c:'note = 5\n\nif note < 4:\n    print("ungenügend")\n',o:(o,c)=>/^genügend/m.test(o)&&/else|elif/.test(c),h:'else: gehört auf die gleiche Höhe wie if.'},
{t:'Zählschleife',e:'<code>for i in range(5):</code> wiederholt etwas fünfmal. <code>i</code> zählt von 0 bis 4. <code>range(1, 6)</code> zählt von 1 bis 5.<br><br><b>Aufgabe:</b> Gib die Siebnerreihe von 7 bis 70 aus, jede Zahl auf einer Zeile.',c:'for i in range(10):\n    print(i)\n',o:(o,c)=>o.trim().split(/\s+/).join()==='7,14,21,28,35,42,49,56,63,70'&&/for|while/.test(c),h:'range(1, 11) und dann i * 7 ausgeben.'},
{t:'Solange-Schleife',e:'<code>while</code> wiederholt, solange die Bedingung stimmt.<br><br><b>Aufgabe:</b> Starte bei 100 und halbiere mit <code>//</code>, bis 0 erreicht ist. Gib jede Zahl aus: 100, 50, 25 …',c:'zahl = 100\n\nwhile zahl > 0:\n    print(zahl)\n    zahl = zahl - 50\n',o:o=>o.trim().split(/\s+/).join().startsWith('100,50,25,12,6,3,1'),h:'zahl = zahl // 2'},
{t:'Listen',e:'Eine Liste speichert mehrere Werte: <code>tiere = ["Hund", "Katze"]</code>. Mit <code>append()</code> hängst du an, <code>len()</code> zählt.<br><br><b>Aufgabe:</b> Hänge <code>"Fuchs"</code> an und gib alle Tiere untereinander aus.',c:'tiere = ["Hund", "Katze", "Igel"]\n\n',o:(o,c)=>/Hund\s*\nKatze\s*\nIgel\s*\nFuchs/.test(o)&&/append|\+=|insert/.test(c),h:'for tier in tiere:'},
{t:'Funktionen',e:'Mit <code>def</code> baust du eigene Befehle. <code>return</code> gibt ein Ergebnis zurück.<br><br><b>Aufgabe:</b> Schreibe <code>quadrat(x)</code>. <code>print(quadrat(9))</code> soll 81 ausgeben.',c:'def quadrat(x):\n    pass\n\nprint(quadrat(9))\n',o:(o,c)=>/^81$/m.test(o)&&/return/.test(c),h:'return x * x statt pass'},
{t:'Wörterbücher',e:'Ein Dictionary verbindet Schlüssel mit Werten: <code>{"Bern": 134000}</code>. Zugriff: <code>stadt["Bern"]</code>.<br><br><b>Aufgabe:</b> Gib für jede Stadt eine Zeile wie <code>Bern: 134000</code> aus.',c:'staedte = {"Zürich": 427000, "Genf": 204000, "Bern": 134000}\n\n',o:(o,c)=>/Zürich: 427000\s*\nGenf: 204000\s*\nBern: 134000/.test(o)&&/for/.test(c),h:'for name, zahl in staedte.items():'},
{t:'Zeichnen mit Turtle',e:'Die Schildkröte zeichnet, wohin sie läuft: <code>t.forward(100)</code>, <code>t.right(90)</code>.<br><br><b>Aufgabe:</b> Zeichne mit einer Schleife ein Sechseck.',c:'import turtle\n\nt = turtle.Turtle()\nt.forward(100)\nt.right(90)\n\nturtle.done()\n',o:(o,c)=>/range\(\s*6\s*\)/.test(c)&&/\b60\b|360\s*\/\s*6/.test(c),h:'Sechsmal: forward(100) und right(60).'}]},
web:{n:'Website bauen',i:'🌐',l:[
{t:'Überschrift und Text',e:'HTML besteht aus Tags: <code>&lt;h1&gt;Titel&lt;/h1&gt;</code> ist eine Überschrift, <code>&lt;p&gt;</code> ein Absatz.<br><br><b>Aufgabe:</b> Ändere die Überschrift und füge einen zweiten Absatz ein.',f:{'index.html':'<h1>Titel</h1>\n<p>Mein erster Absatz.</p>\n'},p:'document.querySelectorAll("p").length>1&&document.querySelector("h1")&&document.querySelector("h1").textContent.trim()!=="Titel"',h:'Ein Absatz beginnt mit <p> und endet mit </p>.'},
{t:'Listen und Links',e:'<code>&lt;ul&gt;</code> ist eine Liste, <code>&lt;li&gt;</code> ein Punkt. Ein Link: <code>&lt;a href="https://..."&gt;Text&lt;/a&gt;</code>.<br><br><b>Aufgabe:</b> Erweitere die Liste auf drei Punkte und füge einen Link ein.',f:{'index.html':'<h1>Meine Lieblingsseiten</h1>\n<ul>\n  <li>Nummer eins</li>\n</ul>\n'},p:'document.querySelectorAll("li").length>2&&!!document.querySelector("a[href^=http]")',h:'<li><a href="https://www.srf.ch">SRF</a></li>'},
{t:'Farben mit CSS',e:'CSS bestimmt das Aussehen: <code>h1 { color: red; }</code>. Hier steht es in <code>style.css</code>.<br><br><b>Aufgabe:</b> Gib der Seite eine Hintergrundfarbe und der Überschrift eine andere Schriftfarbe.',f:{'index.html':'<link rel="stylesheet" href="style.css">\n<h1>Bunt!</h1>\n<p>Farben machen Spass.</p>\n','style.css':'body {\n  font-family: sans-serif;\n}\n\nh1 {\n\n}\n'},p:'getComputedStyle(document.body).backgroundColor!=="rgba(0, 0, 0, 0)"&&getComputedStyle(document.querySelector("h1")).color!=="rgb(0, 0, 0)"',h:'background: lightyellow; im body und color: purple; bei h1.'},
{t:'Boxen und Abstände',e:'<code>padding</code> ist der Abstand innen, <code>margin</code> aussen. <code>border-radius</code> rundet Ecken ab.<br><br><b>Aufgabe:</b> Gib <code>.karte</code> mindestens 20px Innenabstand und runde Ecken.',f:{'index.html':'<link rel="stylesheet" href="style.css">\n<div class="karte">\n  <h2>Eine Karte</h2>\n  <p>Mit etwas Text.</p>\n</div>\n','style.css':'.karte {\n  background: lavender;\n  max-width: 300px;\n}\n'},p:'parseFloat(getComputedStyle(document.querySelector(".karte")).paddingLeft)>=20&&parseFloat(getComputedStyle(document.querySelector(".karte")).borderTopLeftRadius)>0',h:'padding: 20px; und border-radius: 12px;'},
{t:'Nebeneinander',e:'<code>display: flex</code> legt Dinge nebeneinander, <code>gap</code> macht Platz dazwischen.<br><br><b>Aufgabe:</b> Ordne die drei Kästchen nebeneinander an.',f:{'index.html':'<link rel="stylesheet" href="style.css">\n<div class="reihe">\n  <div>1</div>\n  <div>2</div>\n  <div>3</div>\n</div>\n','style.css':'.reihe {\n\n}\n\n.reihe div {\n  background: gold;\n  padding: 30px;\n}\n'},p:'(d=>d[0].getBoundingClientRect().top===d[2].getBoundingClientRect().top)(document.querySelectorAll(".reihe div"))',h:'.reihe { display: flex; gap: 10px; }'},
{t:'Auf Klicks reagieren',e:'JavaScript macht die Seite lebendig: <code>knopf.addEventListener("click", () =&gt; { ... })</code>.<br><br><b>Aufgabe:</b> Bei jedem Klick soll die Zahl um 1 steigen.',f:{'index.html':'<h1 id="zahl">0</h1>\n<button id="knopf">Klick mich</button>\n<script src="script.js"><\/script>\n','script.js':'const zahl = document.getElementById("zahl");\nconst knopf = document.getElementById("knopf");\nlet n = 0;\n\nknopf.addEventListener("click", () => {\n  \n});\n'},p:'(()=>{const z=document.getElementById("zahl"),a=+z.textContent;document.getElementById("knopf").click();return +z.textContent===a+1})()',h:'n = n + 1; zahl.textContent = n;'},
{t:'Eingaben lesen',e:'Den Text eines Feldes bekommst du mit <code>feld.value</code>.<br><br><b>Aufgabe:</b> Beim Klick soll <code>Hallo Mia!</code> erscheinen, mit dem Namen aus dem Feld.',f:{'index.html':'<input id="name" placeholder="Dein Name">\n<button id="ok">OK</button>\n<h2 id="gruss"></h2>\n<script src="script.js"><\/script>\n','script.js':'const feld = document.getElementById("name");\nconst gruss = document.getElementById("gruss");\n\ndocument.getElementById("ok").addEventListener("click", () => {\n  gruss.textContent = "Hallo!";\n});\n'},p:'(()=>{const f=document.getElementById("name"),a=f.value;f.value="Testname";document.getElementById("ok").click();const r=/Hallo Testname/.test(document.getElementById("gruss").textContent);f.value=a;document.getElementById("gruss").textContent="";return r})()',h:'"Hallo " + feld.value + "!"'},
{t:'Elemente erzeugen',e:'Mit <code>document.createElement("li")</code> baust du neue Elemente, <code>liste.append(li)</code> hängt sie an.<br><br><b>Aufgabe:</b> Zeige alle Früchte aus der Liste als Punkte an. Benutze eine Schleife.',f:{'index.html':'<h1>Früchte</h1>\n<ul id="liste"></ul>\n<script src="script.js"><\/script>\n','script.js':'const fruechte = ["Apfel", "Birne", "Kirsche", "Mango"];\nconst liste = document.getElementById("liste");\n\n'},p:'[...document.querySelectorAll("#liste li")].map(l=>l.textContent).join()==="Apfel,Birne,Kirsche,Mango"',h:'for (const f of fruechte) { const li = document.createElement("li"); li.textContent = f; liste.append(li); }'}]}};
/* ---------- Fehler verständlich erklären ---------- */
const CW_HILFE=[
[/IndentationError.*expected an indented block/s,'Nach einem Doppelpunkt (if, for, while, def …) muss die nächste Zeile eingerückt sein: 4 Leerzeichen.'],[/IndentationError|TabError/,'Die Einrückung stimmt nicht. Zeilen im gleichen Block müssen genau gleich weit eingerückt sein.'],
[/SyntaxError.*(expected ':')/s,'Am Ende dieser Zeile fehlt ein Doppelpunkt.'],[/SyntaxError.*was never closed/s,'Eine Klammer wurde geöffnet, aber nicht geschlossen.'],[/SyntaxError.*unterminated string/s,'Ein Text beginnt mit einem Anführungszeichen, das schliessende fehlt.'],[/SyntaxError.*Maybe you meant '==/s,'Zum Vergleichen brauchst du zwei Gleichheitszeichen: ==. Ein einzelnes = speichert einen Wert.'],[/SyntaxError.*Missing parentheses in call to 'print'/s,'print braucht Klammern: print("Text").'],
[/NameError: name '(\w+)'/,m=>`Python kennt „${m[1]}“ nicht. Ist der Name richtig geschrieben (auch gross/klein)? Texte brauchen Anführungszeichen, Variablen müssen vorher gesetzt werden.`],
[/TypeError.*can only concatenate str/s,'Text und Zahl lassen sich nicht mit + verbinden. Benutze f"Text {zahl}" oder str(zahl).'],[/TypeError.*unsupported operand.*'str'/s,'Hier wird mit einem Text gerechnet. input() liefert immer Text, wandle ihn mit int(...) oder float(...) um.'],[/TypeError.*(missing \d+ required|takes \d+ positional)/s,'Die Funktion wurde mit der falschen Anzahl Werte aufgerufen.'],[/TypeError.*'NoneType'/s,'Hier ist ein Wert leer (None). Vielleicht fehlt in einer Funktion das return.'],
[/ValueError.*invalid literal for int/s,'Der Text lässt sich nicht in eine ganze Zahl umwandeln. Wurde etwas anderes als eine Zahl eingegeben?'],[/ValueError.*could not convert string to float/s,'Der Text ist keine Zahl. Kommazahlen brauchen einen Punkt: 3.5'],[/IndexError/,'So viele Einträge hat die Liste nicht. Der erste Eintrag hat die Nummer 0, der letzte len(liste) - 1.'],[/KeyError: (.*)/,m=>`Den Schlüssel ${m[1]} gibt es im Dictionary nicht.`],[/ZeroDivisionError/,'Durch 0 kann man nicht teilen.'],[/ModuleNotFoundError: No module named '([\w.]+)'/,m=>`Das Modul „${m[1]}“ gibt es hier nicht. Eigene Dateien müssen im Projekt liegen und auf .py enden.`],[/FileNotFoundError/,'Diese Datei gibt es im Projekt nicht. Prüfe den Namen in der Dateiliste.'],[/RecursionError/,'Eine Funktion ruft sich immer wieder selbst auf und hört nie auf. Es fehlt eine Abbruchbedingung.'],[/AttributeError.*has no attribute '(\w+)'/s,m=>`Diesen Befehl gibt es hier nicht: „${m[1]}“. Tippfehler?`],
[/Endlosschleife/,'Die Schleife hört nie auf. Prüfe, ob sich die Bedingung irgendwann ändert.'],[/(\S+) is not defined/,m=>`„${m[1].replace(/^.*?ReferenceError:/,'')}“ ist nicht bekannt. Ist der Name richtig geschrieben und vorher mit let oder const angelegt?`],[/Cannot (?:read|set) properties of null/,'Das Element wurde nicht gefunden. Stimmt die id? Steht das <script> am Ende des <body>?'],[/Cannot (?:read|set) properties of undefined/,'Hier ist ein Wert leer (undefined). Prüfe Namen und Listen-Nummern.'],[/(\S+) is not a function/,m=>`„${m[1]}“ ist keine Funktion. Tippfehler im Namen?`],[/Assignment to constant/,'Ein const-Wert darf nicht geändert werden. Benutze let.'],[/missing \) after argument|Unexpected (token|identifier|end|string|number)|Unterminated/i,'Hier stimmt die Schreibweise nicht. Oft fehlt kurz davor eine Klammer, ein Komma oder ein Anführungszeichen.'],[/has already been declared/,'Dieser Name wurde schon einmal mit let oder const angelegt.']];
const cwHilfe=s=>{for(const [re,h] of CW_HILFE){const m=re.exec(s);if(m)return typeof h==='function'?h(m):h}return''};
