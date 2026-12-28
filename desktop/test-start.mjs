/* Probe des fertigen Programms: startet es, schaut nach dem Startfenster und öffnet drei Werke.  node test-start.mjs <Programmdatei> */
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const exe = process.argv[2], port = 9377, daten = fs.mkdtempSync(path.join(os.tmpdir(), 'werk-')), env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
const k = spawn(exe, [`--remote-debugging-port=${port}`, `--user-data-dir=${daten}`], { env, stdio: 'ignore' }); const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const finde = async (re) => { for (let i = 0; i < 200; i++) { try { const z = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page' && re.test(t.url)); if (z) return z; } catch {} await warte(250); } throw Error('Fenster fehlt: ' + re); };
const sitz = async (z) => { const w = new WebSocket(z.webSocketDebuggerUrl); await new Promise((r, j) => { w.onopen = r; w.onerror = j; }); let n = 0; const W = new Map(); w.onmessage = (e) => { const d = JSON.parse(e.data); W.get(d.id)?.(d.result?.result?.value); }; return (x) => new Promise((r) => { W.set(++n, r); w.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: x, awaitPromise: true, returnByValue: true } })); }); };
let ok = true; const pruef = (n, b) => { console.log(b ? 'ok    ' : 'FEHLER', n); ok &&= !!b; };
try {
  const s = await sitz(await finde(/start\.html|werksuite\/$/)); const soll = JSON.parse(fs.readFileSync(new URL('./app/apps.json', import.meta.url))).length; let da0 = false; for (let i = 0; i < 80 && !da0; i++) { da0 = (await s(`document.querySelectorAll('#g button').length`)) === soll; if (!da0) await warte(250); } pruef('Startfenster mit allen Programmen', da0);
  for (const [n, t] of [['PDFWerk', `typeof openFile==='function'`], ['CodeWerk', `typeof cm!=='undefined'&&!!cm&&!!window.CWMehr`], ['SpielWerk', `typeof SPA!=='undefined'`]]) { await s(`wkApp.start('${n}')`); const c = await sitz(await finde(new RegExp(n))); let da = false; for (let i = 0; i < 60 && !da; i++) { da = (await c(t)) === true; if (!da) await warte(300); } pruef(n, da); }
} catch (e) { pruef(e.message, false); }
k.kill(); process.exit(ok ? 0 : 1);
