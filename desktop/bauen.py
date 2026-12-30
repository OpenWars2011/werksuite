"""Stellt alles zusammen, was die Desktop-Programme brauchen: App-Dateien, Bibliotheken für offline, Symbole und den Installer-Teil.
Aufruf:  python -X utf8 desktop/bauen.py      danach in desktop/:  npm run win   (oder auf einem Mac: npm run mac)
Der Ordner „privat“ und die Verwaltung kommen nie mit: Es gilt nur die Dateiliste aus _build/build_installer.py."""
import io, json, os, re, shutil, struct, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
HIER = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HIER)
LISTE = os.path.join(HIER, 'liste.json')
from PIL import Image
APP = os.path.join(HIER, 'app'); LAGER = os.path.join(HIER, 'lager')
VERBOTEN = re.compile(r'(^|/)(privat|server|_build|node_modules|\.git|\.claude|desktop|downloads)(/|$)|verwaltung|PRIVAT|Lizenzgenerator|\.env|\.pem$|\.key$', re.I)

ENDUNGEN = {  # eigene Dateien, Büro-Dateien und Medien: welches Programm sie öffnet
 'PixelWerk': 'pxw psd png jpg jpeg webp gif bmp', 'PDFWerk': 'pdf', 'VideoWerk': 'vwp mp4 webm mov mkv', 'FotoWerk': '', 'VektorWerk': 'vkw ai svg',
 'MotionWerk': 'mwproj', 'TextWerk': 'docx txt md', 'TabellenWerk': 'xlsx xlsm xls csv ods tsv', 'FolienWerk': 'fwdeck pptx', 'KlangWerk': 'mp3 wav ogg m4a flac',
 'LayoutWerk': 'lwdoc idml', 'ProtoWerk': 'pwdesign', 'TrickWerk': 'twanim', 'CADWerk': 'cwd dxf', 'MaterialWerk': 'mwgraph', 'TexturWerk': 'txwproj obj',
 'KartenWerk': 'karte', 'CodeWerk': 'code py html js css json ts tsx jsx sql ipynb', 'SpielWerk': 'spiel sb3 sprite3'}
EIGEN = set('pxw vwp vkw mwproj fwdeck lwdoc pwdesign twanim cwd mwgraph txwproj karte code spiel'.split())
TEXT = {'PixelWerk': ('Bilder bearbeiten', 'Edit images'), 'PDFWerk': ('PDF bearbeiten', 'Edit PDF'), 'VideoWerk': ('Videos schneiden', 'Edit videos'), 'FotoWerk': ('Fotos entwickeln', 'Develop photos'),
 'VektorWerk': ('Logos und Illustrationen', 'Logos and illustrations'), 'MotionWerk': ('Animationen und Effekte', 'Motion graphics'), 'TextWerk': ('Texte schreiben', 'Write documents'), 'TabellenWerk': ('Rechnen und Diagramme', 'Spreadsheets'),
 'FolienWerk': ('Präsentationen', 'Presentations'), 'KlangWerk': ('Ton und Podcasts', 'Audio and podcasts'), 'LayoutWerk': ('Hefte und Flyer', 'Booklets and flyers'), 'ProtoWerk': ('Apps entwerfen', 'Design apps'),
 'TrickWerk': ('Trickfilme', 'Cartoons'), 'CADWerk': ('Technisch zeichnen', 'Technical drawing'), 'MaterialWerk': ('3D-Materialien', '3D materials'), 'TexturWerk': ('3D-Modelle bemalen', 'Paint 3D models'),
 'FormularWerk': ('Umfragen und Formulare', 'Forms and surveys'), 'AufnahmeWerk': ('Bildschirm aufnehmen', 'Record the screen'), 'KartenWerk': ('Mindmaps und Diagramme', 'Mind maps and diagrams'), 'CodeWerk': ('Programmieren', 'Coding'),
 'SpielWerk': ('Spiele bauen', 'Build games'), 'TeamWerk': ('Klassen und Chat', 'Classes and chat'), 'PostWerk': ('Schulmail und Kalender', 'School mail and calendar'), 'MailWerk': ('Wegwerf-Adressen', 'Throwaway addresses')}

if os.path.isdir(os.path.join(ROOT, '_build')):   # auf dem eigenen Computer: Liste frisch aus dem Installer-Skript
    sys.path.insert(0, os.path.join(ROOT, '_build')); import build_installer as B
    LI = {'version': B.VERSION, 'apps': list(B.APPS), 'dateien': list(dict.fromkeys(B.SUITE_EXTRA + B.COMMON + [f for fs, *_ in B.APPS.values() for f in fs]))}
    json.dump(LI, open(LISTE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
else: LI = json.load(open(LISTE, encoding='utf-8'))   # beim Bau auf GitHub

def dateien():
    L = list(LI['dateien'])
    for w, _, N in os.walk(os.path.join(ROOT, 'werkzeuge')):
        L += [os.path.relpath(os.path.join(w, n), ROOT).replace('\\', '/') for n in N]
    L = list(dict.fromkeys(L))
    for f in L:
        if VERBOTEN.search(f): sys.exit('Darf nicht mit: ' + f)
        if not os.path.isfile(os.path.join(ROOT, f)): sys.exit('Fehlt: ' + f)
    return L

CDNJS = 'https://cdnjs.cloudflare.com/ajax/libs/'; JSD = 'https://cdn.jsdelivr.net/'
def bibliotheken(L):
    """Alle fest genannten Bibliotheken plus Teile, die der Code aus Stücken zusammensetzt"""
    U = set()
    for f in L:
        if not f.endswith(('.js', '.html')): continue
        t = open(os.path.join(ROOT, f), encoding='utf-8').read()
        U |= {u for u in re.findall(r'https://(?:cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com)/[^"\'`\s)<>\\${}]+', t) if re.search(r'\.(js|css|wasm|mjs|woff2)$', u)}
    t = open(os.path.join(ROOT, 'cw-app.js'), encoding='utf-8').read(); CM = CDNJS + 'codemirror/5.65.18/'
    U |= {CM + m + '.min.js' for m in re.findall(r"'((?:mode|addon|keymap)/[\w/-]+)'", t)} | {CM + 'codemirror.min.js', CM + 'codemirror.min.css'}
    U |= {CDNJS + 'sql.js/1.13.0/sql-wasm.js', CDNJS + 'sql.js/1.13.0/sql-wasm.wasm', CDNJS + 'jshint/2.13.6/jshint.min.js'}
    U |= {JSD + 'npm/prettier@3.4.2/' + p for p in ['standalone.js'] + ['plugins/%s.js' % x for x in 'babel estree html postcss typescript markdown'.split()]} | {JSD + 'npm/sql-formatter@15.4.10/dist/sql-formatter.min.js'}
    P = re.search(r"PYV='([\d.]+)'", open(os.path.join(ROOT, 'cw-run.js'), encoding='utf-8').read()).group(1)
    U |= {JSD + 'pyodide/v%s/full/' % P + n for n in ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']}
    return sorted(U)

def hole(u):
    p = os.path.join(LAGER, u[8:].replace('/', os.sep))
    if not os.path.exists(p):
        try: d = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
        except Exception as e: return u, None, str(e)
        os.makedirs(os.path.dirname(p), exist_ok=True); open(p + '.teil', 'wb').write(d); os.replace(p + '.teil', p)
    return u, p, None

def icns(png, ziel):
    im = Image.open(png).convert('RGBA'); teile = b''
    for art, s in ((b'icp4', 16), (b'icp5', 32), (b'ic07', 128), (b'ic08', 256), (b'ic09', 512), (b'ic10', 1024)):
        b = io.BytesIO(); im.resize((s, s), Image.LANCZOS).save(b, 'PNG'); d = b.getvalue(); teile += art + struct.pack('>I', len(d) + 8) + d
    open(ziel, 'wb').write(b'icns' + struct.pack('>I', len(teile) + 8) + teile)

def nsis(apps):
    I, U = [], []; a, u = I.append, U.append; exe = '$INSTDIR\\WerkSuite.exe'
    a('!macro customInstall'); u('!macro customUnInstall')
    a('  !insertmacro werkUebergang "$LOCALAPPDATA\\WerkSuite" "$SMPROGRAMS\\WerkSuite" "$DESKTOP" "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\WerkSuite"')
    a('  CreateDirectory "$SMPROGRAMS\\WerkSuite"')
    def link(n, arg, ico, aumi):
        a('  CreateShortCut "$SMPROGRAMS\\WerkSuite\\%s.lnk" "%s" "%s" "$INSTDIR\\resources\\icons\\%s.ico" 0' % (n, exe, arg, ico))
        a('  WinShell::SetLnkAUMI "$SMPROGRAMS\\WerkSuite\\%s.lnk" "%s"' % (n, aumi)); u('  Delete "$SMPROGRAMS\\WerkSuite\\%s.lnk"' % n)
    link('WerkSuite', '', 'WerkSuite', 'ch.werksuite.start')
    for x in apps:
        n = x['n']; link(n, '--app=' + n, n, 'ch.werksuite.' + n)
        a('  !insertmacro werkTisch "$DESKTOP" "%s" "%s" "$INSTDIR\\resources\\icons\\%s.ico"' % (n, exe, n)); u('  Delete "$DESKTOP\\%s.lnk"' % n)
        if not x['ext']: continue
        for eig in (True, False):
            E = [e for e in x['ext'] if (e in EIGEN) == eig]
            if not E: continue
            p = 'WerkSuite.%s%s' % (n, '' if eig else '.oeffnen'); k = 'Software\\Classes\\' + p
            a('  WriteRegStr HKCU "%s" "" "%s"' % (k, n + '-Datei' if eig else n)); a('  WriteRegStr HKCU "%s\\DefaultIcon" "" "$INSTDIR\\resources\\icons\\%s.ico"' % (k, n))
            a('  WriteRegStr HKCU "%s\\Application" "ApplicationName" "%s"' % (k, n)); a('  WriteRegStr HKCU "%s\\Application" "ApplicationIcon" "$INSTDIR\\resources\\icons\\%s.ico"' % (k, n))
            a('  WriteRegStr HKCU "%s\\Application" "AppUserModelID" "ch.werksuite.%s"' % (k, n))
            a("""  WriteRegStr HKCU "%s\\shell\\open\\command" "" '"%s" --app=%s "%%1"'""" % (k, exe, n)); u('  DeleteRegKey HKCU "%s"' % k)
            for e in E:
                a('  WriteRegStr HKCU "Software\\Classes\\.%s\\OpenWithProgids" "%s" ""' % (e, p)); u('  DeleteRegValue HKCU "Software\\Classes\\.%s\\OpenWithProgids" "%s"' % (e, p))
                if eig:
                    a('  WriteRegStr HKCU "Software\\Classes\\.%s" "" "%s"' % (e, p)); u('  ReadRegStr $0 HKCU "Software\\Classes\\.%s" ""' % e); u('  ${If} $0 == "%s"' % p); u('    DeleteRegValue HKCU "Software\\Classes\\.%s" ""' % e); u('  ${EndIf}')
                a('  WriteRegStr HKCU "Software\\WerkSuite\\%s\\Capabilities\\FileAssociations" ".%s" "%s"' % (n, e, p))
        a('  WriteRegStr HKCU "Software\\WerkSuite\\%s\\Capabilities" "ApplicationName" "%s"' % (n, n)); a('  WriteRegStr HKCU "Software\\WerkSuite\\%s\\Capabilities" "ApplicationDescription" "%s"' % (n, x['de']))
        a('  WriteRegStr HKCU "Software\\RegisteredApplications" "WerkSuite.%s" "Software\\WerkSuite\\%s\\Capabilities"' % (n, n)); u('  DeleteRegValue HKCU "Software\\RegisteredApplications" "WerkSuite.%s"' % n); u('  DeleteRegKey HKCU "Software\\WerkSuite\\%s"' % n)
    u('  RMDir "$SMPROGRAMS\\WerkSuite"')
    for q in (a, u): q("  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'"); q('!macroend')
    open(os.path.join(HIER, 'installer.nsh'), 'w', encoding='utf-8-sig', newline='\r\n').write('; Automatisch erzeugt von bauen.py\n' + open(os.path.join(HIER, 'uebergang.nsh'), encoding='utf-8').read() + '\n'.join(I + U) + '\n')

def main():
    L = dateien(); shutil.rmtree(APP, ignore_errors=True); os.makedirs(APP)
    for f in L:
        z = os.path.join(APP, 'web', f); os.makedirs(os.path.dirname(z), exist_ok=True); shutil.copy2(os.path.join(ROOT, f), z)
    U = bibliotheken(L); weg = []
    with ThreadPoolExecutor(8) as ex:
        for u, p, e in ex.map(hole, U):
            if not p: weg.append((u, e)); continue
            z = os.path.join(APP, 'cdn', u[8:].replace('/', os.sep)); os.makedirs(os.path.dirname(z), exist_ok=True); shutil.copy2(p, z)
    IC = os.path.join(APP, 'icons'); os.makedirs(IC)
    apps = []
    for n in ['WerkSuite'] + LI['apps']:
        q = os.path.join(ROOT, 'icons', n + '.ico'); shutil.copy2(q, IC); png = os.path.join(IC, n + '.png'); im = Image.open(q); im.size = max(im.ico.sizes()) if hasattr(im, 'ico') else im.size; im.convert('RGBA').save(png)
        if n != 'WerkSuite': apps.append({'n': n, 'de': TEXT[n][0], 'en': TEXT[n][1], 'ext': ENDUNGEN.get(n, '').split()})
        icns(png, os.path.join(IC, n + '.icns'))
    json.dump(apps, open(os.path.join(APP, 'apps.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    os.makedirs(os.path.join(HIER, 'build'), exist_ok=True); shutil.copy2(os.path.join(IC, 'WerkSuite.ico'), os.path.join(HIER, 'build', 'icon.ico')); shutil.copy2(os.path.join(IC, 'WerkSuite.icns'), os.path.join(HIER, 'build', 'icon.icns'))
    nsis(apps)
    pk = os.path.join(HIER, 'package.json'); d = json.load(open(pk, encoding='utf-8')); d['version'] = '.'.join((LI['version'].split('.') + ['0', '0'])[:3])
    d['build']['mac']['fileAssociations'] = [{'ext': [e], 'name': x['n'] + '-Datei', 'role': 'Editor', 'icon': 'app/icons/%s.icns' % x['n'], **({} if e in EIGEN else {'rank': 'Alternate'})} for x in apps for e in x['ext']]
    json.dump(d, open(pk, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    n = sum(len(f) for _, _, f in os.walk(APP)); g = sum(os.path.getsize(os.path.join(w, x)) for w, _, f in os.walk(APP) for x in f)
    print('%d App-Dateien, %d Bibliotheken, zusammen %d Dateien, %.1f MB' % (len(L), len(U) - len(weg), n, g / 1e6))
    for u, e in weg: print('NICHT GELADEN', u, e)
if __name__ == '__main__': main()
