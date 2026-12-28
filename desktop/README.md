# WerkSuite als Programm (Windows und macOS)

- `python -X utf8 desktop/bauen.py` stellt die Dateien zusammen
- `cd desktop && npm ci && npm start` startet das Programm zum Ausprobieren
- `npm run win` baut `dist/WerkSuite-Setup.exe`, `npm run mac` (nur auf einem Mac) die beiden `.dmg`
- `node test-start.mjs <Programmdatei>` prüft das fertige Programm

Auf GitHub baut „Actions › Programme bauen“ beides. Ein Tag wie `v3.0` hängt die Dateien an die Veröffentlichung.
