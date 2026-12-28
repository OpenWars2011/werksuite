/* WerkSuite als richtiges Programm (Windows, macOS): jedes Werk hat sein eigenes Fenster, Symbol und seine Dateien.
   Die Seiten liegen im Programm und laufen unter app://werksuite, ohne Zugriff auf Node. */
const { app, BrowserWindow, protocol, session, shell, dialog, ipcMain, Menu, desktopCapturer, systemPreferences, screen, net } = require('electron');
const fs = require('node:fs'), fsp = fs.promises, path = require('node:path'), os = require('node:os');
const MAC = process.platform === 'darwin', WIN = process.platform === 'win32';
const APPDIR = path.join(__dirname, 'app'), WEB = path.join(APPDIR, 'web'), CDN = path.join(APPDIR, 'cdn'), BASIS = 'app://werksuite/';
const ICONS = app.isPackaged ? path.join(process.resourcesPath, 'icons') : path.join(APPDIR, 'icons');
const APPS = JSON.parse(fs.readFileSync(path.join(APPDIR, 'apps.json'), 'utf8')), NAMEN = new Set(APPS.map((a) => a.n));
const EXT = {}; for (const a of APPS) for (const e of a.ext) EXT[e] ??= a.n;
const CDN_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com'];
const DE = () => !/^en/i.test(app.getLocale()) || einst.lang === 'de', T = (d, e) => (einst.lang ? einst.lang === 'de' : /^de/i.test(app.getLocale())) ? d : e;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);
/* Aus dem Microsoft Store: Windows vergibt die Kennung selbst (Paketfamilie aus dem Ordnernamen Name_Version_Architektur__Hash) */
const PFN = WIN && process.windowsStore ? ((m) => m && m[1] + '_' + m[2])(/\\WindowsApps\\([^_\\]+)_[^\\]*_([^_\\]+)\\/i.exec(process.execPath)) : null;
const KENN = (n) => PFN ? PFN + '!' + n : 'ch.werksuite.' + (n === 'WerkSuite' ? 'start' : n);
app.setName('WerkSuite'); if (WIN && !process.windowsStore) app.setAppUserModelId('ch.werksuite.start');

/* ---------- Einstellungen: Fenstergrössen, Sprache ---------- */
const EINST = () => path.join(app.getPath('userData'), 'fenster.json'); let einst = { f: {} }, et = 0;
const merke = () => { clearTimeout(et); et = setTimeout(() => fsp.writeFile(EINST(), JSON.stringify(einst)).catch(() => {}), 400); };

/* ---------- app://werksuite/… : Dateien aus dem Programm ---------- */
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', wasm: 'application/wasm', woff2: 'font/woff2', xml: 'application/xml', txt: 'text/plain; charset=utf-8', zip: 'application/zip' };
const typ = (n) => MIME[path.extname(n).slice(1).toLowerCase()] || 'application/octet-stream';
const drin = (basis, p) => { const z = path.normalize(path.join(basis, p)); return z === basis || z.startsWith(basis + path.sep) ? z : null; };
const antwort = (b, status, h) => new Response(b, { status, headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-cache', ...h } });
const fehlt = (s = 404) => antwort('', s, {});
const EIGENE = { 'start.html': 1, 'wk-app.js': 1, 'frage.html': 1, 'waehler.html': 1 };
async function liefere(req) {
  const u = new URL(req.url); if (u.host !== 'werksuite') return fehlt();
  let p; try { p = decodeURIComponent(u.pathname).replace(/^\/+/, ''); } catch { return fehlt(400); }
  if (p.includes('\0')) return fehlt(400);
  if (p === '__frage') { const d = await req.json().catch(() => ({})); return antwort(JSON.stringify(await fragen(String(d.m ?? '').slice(0, 2000), String(d.d ?? '').slice(0, 5000))), 200, { 'Content-Type': 'application/json' }); }
  if (p.startsWith('__cdn/')) return bibliothek(p.slice(6) + u.search);
  if (p === '' || p === 'index.html') p = 'start.html';
  if (p === 'sw.js') return fehlt();
  const datei = p.startsWith('icons/') ? drin(path.join(APPDIR, 'icons'), p.slice(6)) : EIGENE[p] ? path.join(__dirname, p) : drin(WEB, p); if (!datei) return fehlt(403);
  let b; try { b = await fsp.readFile(datei); } catch { return fehlt(); }
  if (/\.html$/.test(p) && !EIGENE[p]) { const t = b.toString('utf8'), i = /<head[^>]*>/i.exec(t); b = i ? t.slice(0, i.index + i[0].length) + '<script src="' + BASIS + 'wk-app.js"></script>' + t.slice(i.index + i[0].length) : '<script src="' + BASIS + 'wk-app.js"></script>' + t; }
  return antwort(b, 200, { 'Content-Type': typ(p) });
}
/* Bibliotheken: zuerst aus dem Programm, dann aus dem Zwischenspeicher, sonst einmal aus dem Netz */
async function bibliothek(rest) {
  const host = rest.split('/')[0]; if (!CDN_HOSTS.includes(host)) return fehlt(403);
  const rein = rest.split('?')[0], h = { 'Content-Type': typ(rein), 'Cache-Control': 'max-age=31536000' };
  const fest = drin(CDN, rein); if (fest) try { return antwort(await fsp.readFile(fest), 200, h); } catch {}
  const L = path.join(app.getPath('userData'), 'bibliotheken'), z = drin(L, rest.replace(/[?*:<>|"]/g, '_') + '.datei');
  if (z) try { const b = await fsp.readFile(z), i = b.indexOf(10); return antwort(b.subarray(i + 1), 200, { ...h, 'Content-Type': b.subarray(0, i).toString() }); } catch {}
  let r; try { r = await session.fromPartition('holen').fetch('https://' + rest); } catch { return fehlt(504); }
  const b = Buffer.from(await r.arrayBuffer()), ct = r.headers.get('content-type') || h['Content-Type'];
  if (r.ok && z && b.length < 80e6) try { await fsp.mkdir(path.dirname(z), { recursive: true }); await fsp.writeFile(z, Buffer.concat([Buffer.from(ct.replace(/\n/g, '') + '\n'), b])); } catch {}
  return antwort(b, r.status, { ...h, 'Content-Type': ct });
}

/* ---------- Fenster ---------- */
const eintrag = new Map(); /* webContents.id → { seite, datei, ordner } */
const seiteVon = (url) => { try { const u = new URL(url); if (u.protocol !== 'app:') return null; const p = u.pathname.replace(/^\/+/, ''); return p === '' || p === 'index.html' ? 'start.html' : p; } catch { return null; } };
const werkVon = (s) => { const n = (s || '').replace(/\.html$/, ''); return NAMEN.has(n) ? n : 'WerkSuite'; };
const icon = (n) => path.join(ICONS, n + (WIN ? '.ico' : '.png'));
const PREFS = () => ({ preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, spellcheck: true, backgroundThrottling: false });
function masse(werk) {
  const start = werk === 'WerkSuite', g = einst.f[werk], A = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const o = { width: Math.min(start ? 1080 : 1440, A.width), height: Math.min(start ? 760 : 900, A.height), minWidth: 480, minHeight: 400 };
  if (g && g.w >= 480 && g.h >= 400) { Object.assign(o, { width: g.w, height: g.h }); const D = screen.getAllDisplays().some((d) => g.x + 80 < d.workArea.x + d.workArea.width && g.x + g.w - 80 > d.workArea.x && g.y >= d.workArea.y - 10 && g.y + 60 < d.workArea.y + d.workArea.height); const belegt = BrowserWindow.getAllWindows().some((w) => { const [x, y] = w.getPosition(); return Math.abs(x - g.x) < 12 && Math.abs(y - g.y) < 12; }); if (D && !belegt) Object.assign(o, { x: g.x, y: g.y }); }
  return o;
}
function kleide(w, werk) {
  if (w.isDestroyed()) return; w.werk = werk; if (!MAC) { try { w.setIcon(icon(werk)); } catch {} }
  if (WIN && process.windowsStore) { if (PFN) w.setAppDetails({ appId: KENN(werk) }); } else if (WIN) w.setAppDetails({ appId: KENN(werk), appIconPath: icon(werk), appIconIndex: 0, relaunchCommand: `"${process.execPath}"${app.isPackaged ? '' : ' "' + __dirname + '"'}${werk === 'WerkSuite' ? '' : ' --app=' + werk}`, relaunchDisplayName: werk });
}
function einrichten(w, werk) {
  const c = w.webContents, id = c.id; if (!eintrag.has(id)) eintrag.set(id, {}); kleide(w, werk);
  const mass = () => { if (w.isDestroyed() || w.isMinimized() || w.isFullScreen()) return; const b = w.getNormalBounds(); einst.f[w.werk] = { x: b.x, y: b.y, w: b.width, h: b.height, max: w.isMaximized() }; merke(); };
  w.on('resize', mass); w.on('move', mass); w.on('closed', () => eintrag.delete(id));
  if (MAC) w.on('focus', () => { try { app.dock.setIcon(path.join(APPDIR, 'icons', w.werk + '.png')); } catch {} });
  c.setWindowOpenHandler(({ url }) => {
    if (/^(https?|mailto|tel):/i.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    const s = seiteVon(url);
    if (s && nurOnline(s)) { shell.openExternal(NETZ + url.slice(BASIS.length)); return { action: 'deny' }; }
    if (s === 'start.html') { oeffne('start.html'); return { action: 'deny' }; }
    if (s || url === '' || url === 'about:blank' || url.startsWith('blob:app://')) { const n = werkVon(s); return { action: 'allow', overrideBrowserWindowOptions: { ...masse(s ? n : 'Neu'), icon: MAC ? undefined : icon(n), backgroundColor: s ? '#1b1b20' : '#ffffff', autoHideMenuBar: true, webPreferences: PREFS() } }; }
    return { action: 'deny' };
  });
  c.on('did-create-window', (n) => { einrichten(n, werkVon(seiteVon(n.webContents.getURL()))); });
  c.on('did-navigate', (e, url) => { const s = seiteVon(url), x = eintrag.get(id); if (x && s) { x.seite = s; kleide(w, werkVon(s)); } });
  c.on('will-navigate', (e) => {
    const url = e.url, s = seiteVon(url), x = eintrag.get(id);
    if (/^(https?|mailto|tel):/i.test(url)) { e.preventDefault(); shell.openExternal(url); return; }
    if (s && nurOnline(s)) { e.preventDefault(); shell.openExternal(NETZ + url.slice(BASIS.length)); return; }
    if (!s) { if (!/^(blob:app:|about:blank)/.test(url)) e.preventDefault(); return; }
    if (x?.seite && s !== x.seite) { e.preventDefault(); oeffne(url.slice(BASIS.length) || 'start.html'); }
  });
  c.on('will-prevent-unload', (e) => { const r = dialog.showMessageBoxSync(w, { type: 'question', buttons: [T('Schliessen', 'Close'), T('Abbrechen', 'Cancel')], defaultId: 1, cancelId: 1, message: T('Fenster wirklich schliessen?', 'Close this window?'), detail: T('Es gibt vielleicht Änderungen, die noch nicht gespeichert sind.', 'There may be unsaved changes.') }); if (r === 0) e.preventDefault(); });
  c.on('render-process-gone', (e, d) => { if (d.reason === 'clean-exit' || w.isDestroyed()) return; if (dialog.showMessageBoxSync(w, { type: 'error', buttons: [T('Neu laden', 'Reload'), T('Schliessen', 'Close')], message: T('Dieses Fenster ist abgestürzt.', 'This window has crashed.'), detail: T('Deine Arbeit wurde laufend gesichert und ist nach dem Neuladen meistens wieder da.', 'Your work was saved continuously and is usually back after reloading.') }) === 0) c.reload(); else w.destroy(); });
  c.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11' && !MAC) { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  c.on('context-menu', (e, p) => { const M = []; if (p.isEditable && p.misspelledWord) for (const v of p.dictionarySuggestions.slice(0, 5)) M.push({ label: v, click: () => c.replaceMisspelling(v) }); if (M.length) M.push({ type: 'separator' }); if (p.isEditable) M.push({ role: 'cut', label: T('Ausschneiden', 'Cut'), enabled: p.editFlags.canCut }, { role: 'copy', label: T('Kopieren', 'Copy'), enabled: p.editFlags.canCopy }, { role: 'paste', label: T('Einfügen', 'Paste'), enabled: p.editFlags.canPaste }, { type: 'separator' }, { role: 'selectAll', label: T('Alles auswählen', 'Select all') }); else if (p.selectionText) M.push({ role: 'copy', label: T('Kopieren', 'Copy') }); if (M.length) Menu.buildFromTemplate(M).popup({ window: w }); });
}
/* Seiten, die nicht im Programm stecken (Anleitungen, Erweiterung …), öffnen sich im Browser */
const NETZ = 'https://openwars2011.github.io/werksuite/', nurOnline = (s) => { const d = drin(WEB, s); return s !== 'start.html' && !EIGENE[s] && !(d && fs.existsSync(d)); };
function oeffne(ziel, datei) {
  const s = seiteVon(BASIS + ziel), werk = werkVon(s);
  if (s === 'start.html') { const da = BrowserWindow.getAllWindows().find((w) => eintrag.get(w.webContents.id)?.seite === 'start.html'); if (da) { if (da.isMinimized()) da.restore(); da.show(); da.focus(); return da; } }
  const w = new BrowserWindow({ ...masse(werk), show: false, title: werk, icon: MAC ? undefined : icon(werk), backgroundColor: '#1b1b20', autoHideMenuBar: true, webPreferences: PREFS() });
  eintrag.set(w.webContents.id, { seite: s, datei }); einrichten(w, werk); if (einst.f[werk]?.max) w.maximize();
  let da = false; const zeig = () => { if (!da && !w.isDestroyed()) { da = true; w.show(); } }; w.once('ready-to-show', zeig); setTimeout(zeig, 4000);
  w.loadURL(BASIS + ziel + (datei ? '#oeffnen' : '')); return w;
}

/* ---------- Dateien, die per Doppelklick kommen ---------- */
function oeffneDatei(p, werk) {
  const e = path.extname(p).slice(1).toLowerCase(), n = werk && werk !== 'WerkSuite' ? werk : EXT[e];
  if (!n) { dialog.showErrorBox('WerkSuite', T('Diese Dateiart kann die WerkSuite nicht öffnen: ', 'WerkSuite cannot open this file type: ') + path.basename(p)); return oeffne('start.html'); }
  let st; try { st = fs.statSync(p); } catch { dialog.showErrorBox('WerkSuite', T('Die Datei gibt es nicht mehr: ', 'The file no longer exists: ') + p); return oeffne(n + '.html'); }
  if (!st.isFile()) return oeffne(n + '.html'); if (st.size > 1.9e9) { dialog.showErrorBox('WerkSuite', T('Diese Datei ist zu gross (höchstens 1,9 GB).', 'This file is too large (1.9 GB at most).')); return oeffne(n + '.html'); }
  app.addRecentDocument(p); return oeffne(n + '.html', p);
}
function ausArgumenten(argv, cwd) {
  const L = argv.slice(app.isPackaged ? 1 : 2), a = L.map((x) => /^--app=(\w+)$/.exec(x)?.[1]).find((x) => NAMEN.has(x));
  const D = L.filter((x) => !x.startsWith('-')).map((x) => path.resolve(cwd || process.cwd(), x)).filter((x) => { try { return fs.statSync(x).isFile(); } catch { return false; } });
  if (D.length) D.slice(0, 10).forEach((d) => oeffneDatei(d, a)); else oeffne(a ? a + '.html' : 'start.html');
}
const vonUns = (e) => e.senderFrame && !e.senderFrame.parent && e.senderFrame.url.startsWith(BASIS);
ipcMain.handle('datei', async (e) => { if (!vonUns(e)) return null; const x = eintrag.get(e.sender.id); if (!x?.datei) return null; const p = x.datei; x.quelle = p; x.datei = null; return { name: path.basename(p), daten: await fsp.readFile(p) }; });
ipcMain.handle('start', (e, n) => { if (vonUns(e) && (NAMEN.has(n) || /^(werkzeuge\/)?(en\/)?[\w-]+$/.test(n))) oeffne(n + '.html'); });
ipcMain.handle('waehlen', async (e) => { if (!vonUns(e)) return; const w = BrowserWindow.fromWebContents(e.sender), r = await dialog.showOpenDialog(w, { properties: ['openFile', 'multiSelections'], filters: [{ name: T('Alle passenden Dateien', 'All supported files'), extensions: Object.keys(EXT) }, { name: T('Alle Dateien', 'All files'), extensions: ['*'] }] }); r.filePaths.slice(0, 10).forEach((p) => oeffneDatei(p)); });
ipcMain.handle('ablegen', (e, L) => { if (vonUns(e) && Array.isArray(L)) L.slice(0, 10).forEach((p) => typeof p === 'string' && path.isAbsolute(p) && oeffneDatei(p)); });
ipcMain.handle('sprache', (e, l) => { if (vonUns(e) && (l === 'de' || l === 'en') && einst.lang !== l) { einst.lang = l; merke(); menue(); } });
ipcMain.handle('infos', (e) => (vonUns(e) ? { apps: APPS, version: app.getVersion(), mac: MAC, win: WIN } : null));
ipcMain.handle('schreibtisch', (e, n) => {
  if (!vonUns(e) || !NAMEN.has(n)) return false;
  if (PFN) return shell.writeShortcutLink(path.join(app.getPath('desktop'), n + '.lnk'), 'create', { target: path.join(process.env.SystemRoot || 'C:\\Windows', 'explorer.exe'), args: 'shell:AppsFolder\\' + KENN(n), icon: icon(n), iconIndex: 0, description: n });
  if (WIN) return shell.writeShortcutLink(path.join(app.getPath('desktop'), n + '.lnk'), 'create', { target: process.execPath, args: (app.isPackaged ? '' : `"${__dirname}" `) + '--app=' + n, icon: icon(n), iconIndex: 0, appUserModelId: 'ch.werksuite.' + n, description: n });
  if (MAC) return macStarter([n], app.getPath('desktop')); return false;
});
/* macOS: kleine Starter mit eigenem Symbol, damit jedes Programm im Launchpad und im Dock steht */
function macStarter(L, ziel) {
  const xml = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]), bundle = path.resolve(process.execPath, '../../..');
  try { for (const n of L) { const C = path.join(ziel, n + '.app', 'Contents'); fs.mkdirSync(path.join(C, 'MacOS'), { recursive: true }); fs.mkdirSync(path.join(C, 'Resources'), { recursive: true }); fs.writeFileSync(path.join(C, 'Resources', 'icon.icns'), fs.readFileSync(path.join(APPDIR, 'icons', n + '.icns'))); fs.writeFileSync(path.join(C, 'MacOS', 'start'), `#!/bin/sh\nexec open -n -a '${bundle.replace(/'/g, "'\\''")}' --args --app=${n}\n`, { mode: 0o755 }); fs.writeFileSync(path.join(C, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>CFBundleName</key><string>${xml(n)}</string><key>CFBundleExecutable</key><string>start</string><key>CFBundleIdentifier</key><string>ch.werksuite.starter.${n}</string><key>CFBundleIconFile</key><string>icon</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>${app.getVersion()}</string></dict></plist>\n`); } return true; } catch { return false; }
}

/* ---------- Kleine Fragefenster: prompt() und Auswahl beim Bildschirm-Aufnehmen ---------- */
const klein = new Map();
function kleinesFenster(seite, daten, breite, hoehe) {
  return new Promise((r) => {
    const eltern = BrowserWindow.getFocusedWindow() || undefined;
    const w = new BrowserWindow({ parent: eltern, modal: !!eltern && !MAC, width: breite, height: hoehe, useContentSize: true, resizable: false, minimizable: false, maximizable: false, show: false, autoHideMenuBar: true, title: 'WerkSuite', icon: MAC ? undefined : icon('WerkSuite'), backgroundColor: '#24242a', webPreferences: { ...PREFS(), preload: path.join(__dirname, 'klein-preload.js') } });
    const id = w.webContents.id; let fertig = false; const ende = (v) => { if (fertig) return; fertig = true; klein.delete(id); r(v); if (!w.isDestroyed()) w.destroy(); eltern && !eltern.isDestroyed() && eltern.focus(); };
    klein.set(id, { daten, ende }); w.on('closed', () => ende(null)); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.once('ready-to-show', () => w.show()); w.loadURL(BASIS + seite);
  });
}
ipcMain.handle('klein-daten', (e) => klein.get(e.sender.id)?.daten ?? null); ipcMain.on('klein-ende', (e, v) => klein.get(e.sender.id)?.ende(v));
const fragen = (m, d) => kleinesFenster('frage.html', { m, d, ok: 'OK', ab: T('Abbrechen', 'Cancel') }, 440, Math.min(420, 150 + 20 * Math.ceil(m.length / 52 + (m.match(/\n/g) || []).length)));

/* ---------- Rechte, Downloads, Bibliotheken ---------- */
function sitzung() {
  const S = session.defaultSession, ERL = new Set(['media', 'display-capture', 'mediaKeySystem', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'pointerLock', 'fileSystem', 'midi', 'notifications', 'persistent-storage', 'speaker-selection', 'window-management', 'screen-wake-lock', 'local-fonts', 'keyboardLock', 'storage-access', 'top-level-storage-access']);
  protocol.handle('app', liefere);
  S.webRequest.onBeforeRequest({ urls: CDN_HOSTS.map((h) => `https://${h}/*`) }, (d, cb) => cb(d.method === 'GET' ? { redirectURL: BASIS + '__cdn/' + d.url.slice(8) } : {}));
  const eigen = (u) => String(u || '').startsWith('app://werksuite');
  S.setPermissionRequestHandler(async (c, p, cb, d) => { const ok = ERL.has(p) && eigen(d.requestingUrl || c?.getURL()); if (ok && MAC && p === 'media') { for (const t of d.mediaTypes || []) await systemPreferences.askForMediaAccess(t === 'video' ? 'camera' : 'microphone').catch(() => {}); } cb(ok); });
  S.setPermissionCheckHandler((c, p, o) => ERL.has(p) && (eigen(o) || eigen(c?.getURL())));
  S.setDisplayMediaRequestHandler(async (req, cb) => {
    try { const Q = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 300, height: 180 }, fetchWindowIcons: false }); const L = Q.filter((q) => !q.thumbnail.isEmpty()).map((q) => ({ id: q.id, n: q.name, b: q.thumbnail.toDataURL(), s: q.id.startsWith('screen') })); const w = await kleinesFenster('waehler.html', { L, ton: WIN && req.audioRequested, t: { titel: T('Was möchtest du aufnehmen?', 'What do you want to record?'), s: T('Ganzer Bildschirm', 'Entire screen'), f: T('Fenster', 'Windows'), ton: T('Ton vom Computer mit aufnehmen', 'Include computer sound'), ok: T('Aufnehmen', 'Record'), ab: T('Abbrechen', 'Cancel') } }, 720, 560); const q = w && Q.find((x) => x.id === w.id); q ? cb({ video: q, ...(w.ton && WIN && req.audioRequested ? { audio: 'loopback' } : {}) }) : cb({}); } catch { try { cb({}); } catch {} }
  }, { useSystemPicker: true });
  let letzter = { t: 0, ordner: null };
  S.on('will-download', (e, it, c) => {
    const n = it.getFilename(), x = c && eintrag.get(c.id), q = x?.quelle, gleich = q && path.extname(q).toLowerCase() === path.extname(n).toLowerCase(); const jetzt = Date.now();
    if (letzter.ordner && jetzt - letzter.t < 2500) { let z = path.join(letzter.ordner, n), i = 1; while (fs.existsSync(z)) z = path.join(letzter.ordner, n.replace(/(\.\w+)?$/, ` (${i++})$1`)); it.setSavePath(z); letzter.t = jetzt; return; }
    const b = path.join((q && path.dirname(q)) || einst.ordner || app.getPath('downloads'), n), e1 = path.extname(n).slice(1);
    it.setSaveDialogOptions({ defaultPath: gleich && path.basename(q, path.extname(q)) === path.basename(n, path.extname(n)) ? q : b, filters: e1 ? [{ name: e1.toUpperCase(), extensions: [e1] }, { name: T('Alle Dateien', 'All files'), extensions: ['*'] }] : [] });
    it.once('done', (_, s) => { if (s !== 'completed') return; const p = it.getSavePath(); letzter = { t: Date.now(), ordner: path.dirname(p) }; einst.ordner = path.dirname(p); merke(); if (EXT[path.extname(p).slice(1).toLowerCase()]) app.addRecentDocument(p); c && !c.isDestroyed() && c.send('gespeichert', path.basename(p)); });
  });
}
function menue() {
  const neu = [{ label: T('Startfenster', 'Start window'), accelerator: 'Shift+CmdOrCtrl+N', click: () => oeffne('start.html') }, { type: 'separator' }, ...APPS.map((a) => ({ label: a.n, click: () => oeffne(a.n + '.html') }))];
  if (WIN && !process.windowsStore) app.setUserTasks([{ program: process.execPath, arguments: app.isPackaged ? '' : `"${__dirname}"`, iconPath: icon('WerkSuite'), iconIndex: 0, title: T('Alle Programme', 'All programs'), description: 'WerkSuite' }, ...['TextWerk', 'PDFWerk', 'PixelWerk', 'FolienWerk', 'TabellenWerk'].map((n) => ({ program: process.execPath, arguments: (app.isPackaged ? '' : `"${__dirname}" `) + '--app=' + n, iconPath: icon(n), iconIndex: 0, title: n, description: n }))]);
  if (!MAC) return Menu.setApplicationMenu(null);
  app.dock?.setMenu(Menu.buildFromTemplate(neu));
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { label: T('Programme', 'Programs'), submenu: [...neu, { type: 'separator' }, { label: T('Alle Programme ins Launchpad legen', 'Add all programs to Launchpad'), click: () => { const z = path.join(os.homedir(), 'Applications', 'WerkSuite'); const ok = macStarter(APPS.map((a) => a.n), z); dialog.showMessageBox({ message: ok ? T('Fertig. Du findest jetzt jedes Programm einzeln im Launchpad.', 'Done. Every program is now in Launchpad.') : T('Das hat nicht geklappt.', 'That did not work.') }); } }] }, { role: 'editMenu', label: T('Bearbeiten', 'Edit') }, { label: T('Darstellung', 'View'), submenu: [{ role: 'togglefullscreen' }] }, { role: 'windowMenu', label: T('Fenster', 'Window') }]));
}

/* ---------- Start ---------- */
let wartend = [];
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (e, argv, cwd) => app.whenReady().then(() => ausArgumenten(argv, cwd)));
  app.on('open-file', (e, p) => { e.preventDefault(); app.isReady() ? oeffneDatei(p) : wartend.push(p); });
  app.on('web-contents-created', (e, c) => { c.on('will-attach-webview', (x) => x.preventDefault()); });
  app.on('window-all-closed', () => { if (!MAC) app.quit(); }); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) oeffne('start.html'); });
  app.whenReady().then(() => { try { const d = JSON.parse(fs.readFileSync(EINST(), 'utf8')); if (d && typeof d.f === 'object') einst = d; } catch {} sitzung(); menue(); try { session.defaultSession.setSpellCheckerLanguages?.(['de', 'en-US'].filter((l) => session.defaultSession.availableSpellCheckerLanguages.includes(l))); } catch {} if (wartend.length) { wartend.forEach((p) => oeffneDatei(p)); wartend = []; } else ausArgumenten(process.argv); });
}
