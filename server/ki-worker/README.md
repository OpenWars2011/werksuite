# WerkSuite-Server einrichten (Online-KI, Cloud-Sync, Statistik)

Dieser kleine Server (Cloudflare Worker) verbindet „KI-Schreiben“ in den WerkSuite-Apps mit Claude.
Er prüft die Pro-Lizenz, zählt ein Monatskontingent pro Lizenz (Standard 300 Aufträge, Schullizenz 3000)
und begrenzt auf 10 Aufträge pro Minute. **Der API-Schlüssel liegt nur auf dem Server, nie in den App-Dateien.**

## Was du brauchst

1. **Anthropic-Konto mit Guthaben:** https://platform.claude.com. Dafür muss man volljährig sein, also eventuell ein Elternteil.
   Dort unter „API Keys“ einen Schlüssel erstellen. Den Schlüssel niemandem schicken und nirgends in Dateien speichern.
2. **Cloudflare-Konto (gratis):** https://dash.cloudflare.com
3. **Node.js** (ist bei dir installiert)

## Einrichten (einmalig)

Im Terminal in diesem Ordner (`server\ki-worker`):

```powershell
npm install
npx wrangler login
npx wrangler kv namespace create KV
```

Die angezeigte `id` in `wrangler.toml` bei `HIER_KV_ID_EINTRAGEN` einsetzen. Dann den API-Schlüssel als Geheimnis hinterlegen
(er wird abgefragt und verschlüsselt bei Cloudflare gespeichert, nicht in einer Datei):

```powershell
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler deploy
```

`deploy` zeigt eine Adresse wie `https://werksuite-ki.DEINNAME.workers.dev`.
Diese in `wk-pro.js` ganz oben bei `kiServer:''` eintragen, z. B. `kiServer:'https://werksuite-ki.DEINNAME.workers.dev'`.
Für die Online-KI dort zusätzlich `onlineKi:true` setzen (erst wenn `ANTHROPIC_API_KEY` hinterlegt ist). Danach die Website wie gewohnt hochladen. Pro-Kunden sehen bei KI-Schreiben dann „Online (Pro, beste Qualität)“.

## Statistik-Schlüssel (für `statistik.html`)

Die anonyme Nutzungsstatistik siehst du auf `statistik.html`. Dafür einen eigenen, langen Schlüssel ausdenken und
als Geheimnis hinterlegen (wieder nur im Terminal eingeben):

```powershell
npx wrangler secret put STATISTIK_SCHLUESSEL
```

Denselben Schlüssel gibst du dann auf `statistik.html` ein. Ohne diesen Schlüssel ist die Auswertung gesperrt.

## Automatische Lizenzen, Schul-Abo und Einladungen

Nach einer Zahlung erstellt der Server die Lizenz selbst, und Abos verlängern sich automatisch. Einmal einrichten:

**1. Lizenz-Schlüssel hinterlegen.** Der private Schlüssel liegt danach verschlüsselt bei Cloudflare. In diesem Ordner:

```powershell
Get-Content ..\..\privat\werksuite-lizenz-PRIVAT.json -Raw | npx wrangler secret put LIZENZ_PRIVAT
```

Das allein schaltet „Freunde einladen“ frei.

**2. Stripe-Schlüssel.** In Stripe unter Entwickler › API-Schlüssel einen **eingeschränkten Schlüssel** erstellen: nur
„Checkout Sessions: Lesen“ und „Subscriptions: Lesen“, alles andere „Keine“. Dann im Terminal eingeben (nie in den Chat oder in Dateien):

```powershell
npx wrangler secret put STRIPE_SCHLUESSEL
```

**3. Zahlungslinks.** In Stripe beim Zahlungslink für Pro unter „Nach der Zahlung“ auf „Kunden auf deine Website weiterleiten“ stellen, mit dieser Adresse:

`https://openwars2011.github.io/werksuite/danke.html?session_id={CHECKOUT_SESSION_ID}`

Für das **Jahresabo** in Stripe beim Produkt „WerkSuite Pro“ einen zweiten Preis anlegen: CHF 20.–, wiederkehrend, jährlich. Daraus einen Zahlungslink
machen, mit derselben Weiterleitung wie oben, und ihn in `wk-pro.js` bei `stripeJahr:''` eintragen. Erst dann erscheint das Jahresabo auf der Startseite
und im Pro-Fenster. Am Server ist nichts zu ändern.

Für Schulen einen weiteren Zahlungslink anlegen: CHF 99.– pro Jahr, wiederkehrend, gleiche Weiterleitung, ein eigenes Textfeld „Name der Schule“
und unter Metadaten `typ` = `schule`. Seinen Link in `wk-pro.js` bei `stripeSchule:''` eintragen.

Für das **Familien-Abo** (bis 5 Personen) beim Produkt einen Preis anlegen, zum Beispiel CHF 5.– pro Monat, wiederkehrend. Daraus einen
Zahlungslink mit derselben Weiterleitung und den Metadaten `typ` = `familie` machen und in `wk-pro.js` bei `stripeFamilie:''` eintragen.
Stimmt der Preis nicht mit `preisFamilie` überein, dort anpassen. Solange der Link leer ist, erscheint das Familien-Abo nirgends.
Voraussetzung ist die Datenbank aus dem nächsten Abschnitt.

**Kündigung:** Ist das Abo beendet, gibt der Server keine neue Lizenz mehr aus. Die letzte läuft am Ende der bezahlten Zeit ab.

## Datenbank (Spiele-Galerie und Familien-Abo)

Einmal anlegen und die ausgegebene ID in `wrangler.toml` bei `database_id` eintragen:

```powershell
npx wrangler d1 create werksuite
```

```powershell
npx wrangler d1 execute werksuite --remote --file=schema.sql
```

Ohne Datenbank melden Galerie und Familien-Abo „noch nicht eingerichtet“, alles andere läuft weiter.

### Handy als Scanner, Dateien senden und Gruppenarbeit

Nutzt dieselbe Datenbank. Nach dem Aktualisieren einmal `npx wrangler d1 execute werksuite --remote --file=schema.sql -y` ausführen, dann `npx wrangler deploy`. Die Seiten sind verschlüsselt und werden nach dem Abholen gelöscht. Ein Zeitplan (`crons` in `wrangler.toml`) räumt alle 15 Minuten Liegengebliebenes auf.

## Meldungen, Vorlagen und Spiele prüfen

Auf `verwaltung.html` (gleicher Schlüssel wie die Statistik) siehst du neue Spiele, neue Vorlagen und gemeldete Inhalte. Spiel jedes Spiel kurz durch und lies „Alle Texte im Spiel“, bevor du es freigibst. Schau regelmässig
hinein, solange Links, Websites oder Formulare online sind, und lösche verbotene Inhalte rasch.

## Was der Server macht

| Adresse | Zweck |
|---|---|
| `POST /schreiben` | Online-KI (Pro): Kontingent pro Lizenz (10 pro Minute, 60 pro Tag, 300 pro Monat) und eine Tagesgrenze für alle zusammen (`QUOTA_ALLE`), damit die Kosten nie davonlaufen |
| `POST /rueckmeldung` | Fehler, Idee oder Lob aus den Apps, gelesen wird in `verwaltung.html` |
| `GET /status` | Was eingerichtet ist, plus der Hinweis für alle aus `verwaltung.html` |
| `GET/PUT/DELETE /sync` | Cloud-Sync (Pro): eine verschlüsselte Sicherung pro Lizenz, höchstens 20 MB, höchstens 1× pro Minute |
| `POST /zaehlen` | anonyme Statistik, höchstens eine Meldung pro Gerät und Tag |
| `/teilen` | verschlüsselte Dokumente als Link, höchstens 10 MB, 1 bis 365 Tage |
| `/formular` | Formulare und verschlüsselte Antworten, höchstens 500 pro Formular |
| `/seite`, `/s/NAME` | veröffentlichte Websites, höchstens 3 MB, ohne Skript-Zugriff auf andere Seiten |
| `/galerie`, `/melden`, `/verwaltung` | Vorlagen-Galerie, Meldungen, Prüfung |
| `/spiele`, `/spielbild` | Spiele-Galerie: Einreichungen (höchstens 100 offen), Bewertungen, Zähler |
| `/tausch` | Dateien zwischen zwei Geräten: verschlüsselte Pakete, nach dem Abholen gelöscht, höchstens 30 Minuten offen |
| `/gruppe` | Gruppenarbeit: verschlüsselte Aufgabenliste und Dateien (8 MB pro Datei, 25 MB pro Gruppe), nach 120 Tagen ohne Änderung gelöscht |
| `/v/ID` | Link-Vorschau mit Titel und Bild (unverschlüsselt, nur auf Wunsch) |
| `/familie` | Familien-Abo: beitreten, verwalten, verlängern |
| `/lizenz/stripe`, `/empfehlen` | Lizenz nach Zahlung, Einladungen |
| `GET /statistik` | Auswertung, nur mit `STATISTIK_SCHLUESSEL` |

**Gratis-Grenzen von Cloudflare KV:** 100'000 Lesezugriffe und 1'000 Schreibzugriffe pro Tag, 1 GB Speicher.
Jede Statistik-Meldung, jedes Hochladen (2) und jeder Online-KI-Auftrag (2) ist ein Schreibzugriff.
Bei vielen Nutzern lohnt sich der bezahlte Workers-Plan (5 $/Monat).

## Einstellungen (`wrangler.toml`)

| Wert | Bedeutung |
|---|---|
| `MODEL` | `claude-haiku-5-5` (günstig, ca. $0.10 / $0.50 pro Million Tokens Ein-/Ausgabe) |
| `EFFORT` | `low` – schnell und günstig, reicht für Umformulieren/Korrigieren |
| `QUOTA` / `QUOTA_SCHULE` | Online-Aufträge pro Monat und Lizenz |
| `ALLOWED_ORIGINS` | Woher Anfragen kommen dürfen (Website und installierte Apps = `null`) |

Kosten grob: ein Auftrag ≈ 1'000 Tokens rein, 500 raus ≈ **$0.0004**. 300 Aufträge ≈ $0.12 pro Pro-Kunde und Monat.
Im Anthropic-Konto unbedingt ein **Ausgabenlimit** setzen (Settings › Limits).

## Datenschutz

Mit der Online-KI verlassen Texte das Gerät (Server → Anthropic). Die App weist darauf hin. Bitte auch die
Datenschutzerklärung (`rechtliches.html`) ergänzen: Empfänger Cloudflare (Server) und Anthropic (KI), Zweck „Bearbeitung des
Schreibauftrags“, keine Speicherung der Texte auf dem WerkSuite-Server (nur Zähler pro Lizenz). Die Abschnitte zu Cloud-Sync und Statistik stehen bereits in `rechtliches.html`.
