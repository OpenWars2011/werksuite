"""Bereitet das Paket für den Microsoft Store vor (nach bauen.py und „npx electron-builder --win --dir“ starten).
Ergebnis: dist/paket, daraus macht GitHub (Actions › Store-Paket bauen) die fertige .msix-Datei.
Name und Herausgeber stehen in store.json. Die Werte zeigt das Partner Center unter Produktverwaltung › Produktidentität."""
import json, os, shutil
from xml.sax.saxutils import escape
from PIL import Image
HIER = os.path.dirname(os.path.abspath(__file__)); IC = os.path.join(HIER, 'app', 'icons'); PAKET = os.path.join(HIER, 'dist', 'paket'); ZIEL = os.path.join(PAKET, 'assets')
K = json.load(open(os.path.join(HIER, 'store.json'), encoding='utf-8')); APPS = json.load(open(os.path.join(HIER, 'app', 'apps.json'), encoding='utf-8'))
GESPERRT = {'js'}   # von Windows reservierte Dateitypen, die ein Store-Paket nicht anmelden darf
shutil.rmtree(PAKET, ignore_errors=True); os.makedirs(ZIEL)

def bild(n, name, b, h, anteil):
    im = Image.open(os.path.join(IC, n + '.png')).convert('RGBA'); g = round(min(b, h) * anteil); im = im.resize((g, g), Image.LANCZOS)
    f = Image.new('RGBA', (b, h), (0, 0, 0, 0)); f.alpha_composite(im, ((b - g) // 2, (h - g) // 2)); f.save(os.path.join(ZIEL, name))
def bilder(n, k): bild(n, k + 'Square150x150Logo.png', 150, 150, .62); bild(n, k + 'Square44x44Logo.png', 44, 44, 1); bild(n, k + 'Square44x44Logo.targetsize-48_altform-unplated.png', 48, 48, 1)
bilder('WerkSuite', ''); bild('WerkSuite', 'StoreLogo.png', 50, 50, 1); bild('WerkSuite', 'Wide310x150Logo.png', 310, 150, .62)

def eintrag(kennung, n, text, arg, ext, k):
    par = ' uap10:RuntimeBehavior="packagedClassicApp" uap10:TrustLevel="mediumIL"' + (' uap10:Parameters="%s"' % arg if arg else '')
    E = [e for e in ext if e not in GESPERRT]
    x = '' if not E else '\n      <Extensions>\n        <uap:Extension Category="windows.fileTypeAssociation"><uap:FileTypeAssociation Name="%s"><uap:DisplayName>%s-Datei</uap:DisplayName><uap:Logo>assets\\%sSquare44x44Logo.png</uap:Logo><uap:SupportedFileTypes>%s</uap:SupportedFileTypes></uap:FileTypeAssociation></uap:Extension>\n      </Extensions>' % (n.lower(), n, k, ''.join('<uap:FileType>.%s</uap:FileType>' % e for e in E))
    return '''    <Application Id="%s" Executable="app\\WerkSuite.exe"%s>
      <uap:VisualElements BackgroundColor="transparent" DisplayName="%s" Description="%s" Square150x150Logo="assets\\%sSquare150x150Logo.png" Square44x44Logo="assets\\%sSquare44x44Logo.png" />%s
    </Application>''' % (kennung, par, escape(n), escape(text), k, k, x)
L = [eintrag('WerkSuite', 'WerkSuite', 'Alle Programme der WerkSuite', '', [], '')]
for a in APPS: bilder(a['n'], a['n']); L.append(eintrag(a['n'], a['n'], a['de'], '--app=' + a['n'], a['ext'], a['n']))
M = '''<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:uap10="http://schemas.microsoft.com/appx/manifest/uap/windows10/10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap uap10 rescap">
  <Identity Name="${identityName}" ProcessorArchitecture="${arch}" Publisher="${publisher}" Version="${version}" />
  <Properties><DisplayName>${displayName}</DisplayName><PublisherDisplayName>${publisherDisplayName}</PublisherDisplayName><Description>${description}</Description><Logo>assets\\StoreLogo.png</Logo></Properties>
  <Resources><Resource Language="de-CH" /><Resource Language="de-DE" /><Resource Language="en-US" /></Resources>
  <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" /></Dependencies>
  <Capabilities><Capability Name="internetClient" /><rescap:Capability Name="runFullTrust" /><DeviceCapability Name="microphone" /><DeviceCapability Name="webcam" /></Capabilities>
  <Applications>
%s
  </Applications>
</Package>
''' % '\n'.join(L)
V = json.load(open(os.path.join(HIER, 'package.json'), encoding='utf-8'))['version'] + '.0'
for a, b in {'identityName': K['name'], 'arch': 'x64', 'publisher': K['herausgeber'], 'version': V, 'displayName': K['titel'], 'publisherDisplayName': K['anzeigename'], 'description': '24 Programme für Bild, Text, Tabellen, Folien, PDF, Video, Ton und Programmieren.'}.items(): M = M.replace('${%s}' % a, escape(b, {'"': '&quot;'}))
if '${' in M: raise SystemExit('Platzhalter offen')
open(os.path.join(PAKET, 'AppxManifest.xml'), 'w', encoding='utf-8').write(M)
Q = os.path.join(HIER, 'dist', 'win-unpacked')
if os.path.isdir(Q): shutil.copytree(Q, os.path.join(PAKET, 'app'))
print(len(L), 'Einträge,', len(os.listdir(ZIEL)), 'Bilder, Version', V, '' if os.path.isdir(Q) else '(ohne Programmdateien)')
