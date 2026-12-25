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

## Was der Server macht

| Adresse | Zweck |
|---|---|
| `POST /schreiben` | Online-KI (Pro): Kontingent pro Lizenz, 10 pro Minute |
| `GET/PUT/DELETE /sync` | Cloud-Sync (Pro): eine verschlüsselte Sicherung pro Lizenz, höchstens 20 MB, höchstens 1× pro Minute |
| `POST /zaehlen` | anonyme Statistik, höchstens eine Meldung pro Gerät und Tag |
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
