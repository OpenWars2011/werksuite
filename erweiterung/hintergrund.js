/* WerkSuite-Erweiterung: fotografiert die Seite, auf der geklickt wurde, und übergibt das Bild an PixelWerk oder PDFWerk.
   Nichts wird hochgeladen: Das Bild geht direkt vom Browser in den geöffneten Tab. */
const SEITE = 'https://openwars2011.github.io/werksuite/', M = (k) => chrome.i18n.getMessage(k), warte = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- Zwischenspeicher: übersteht auch, wenn der Browser dieses Skript kurz schlafen legt ---------- */
const db = () => new Promise((r, j) => { const q = indexedDB.open('foto', 1); q.onupgradeneeded = () => q.result.createObjectStore('d'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
const tx = async (fn) => { const d = await db(); try { return await new Promise((r, j) => { const t = d.transaction('d', 'readwrite'), q = fn(t.objectStore('d')); t.oncomplete = () => r(q.result); t.onerror = () => j(t.error); }); } finally { d.close(); } };
const b64 = async (blob) => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };

/* ---------- Aufnehmen ---------- */
let zuletzt = 0;   // Browser erlauben höchstens zwei Aufnahmen pro Sekunde
async function schuss(tab) { const w = zuletzt + 560 - Date.now(); if (w > 0) await warte(w); const foto = () => Promise.race([chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' }), warte(4000).then(() => { throw Error('Zeit'); })]); let u; try { u = await foto(); } catch (e) { if (!/Zeit|quota/i.test(e.message)) throw e; await warte(700); u = await foto(); } zuletzt = Date.now(); return createImageBitmap(await (await fetch(u)).blob()); }
const im = async (tab, func, args = [], frameId) => (await chrome.scripting.executeScript({ target: { tabId: tab.id, ...(frameId ? { frameIds: [frameId] } : {}) }, func, args }))[0]?.result;
const flaeche = (w, h) => { const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); return [c, c.getContext('2d')]; };

async function sichtbar(tab) { const b = await schuss(tab), [c, x] = flaeche(b.width, b.height); x.drawImage(b, 0, 0); return c; }
async function ausschnitt(tab, r) { const b = await schuss(tab), k = b.width / r.iw, [c, x] = flaeche(r.w * k, r.h * k); x.drawImage(b, -Math.round(r.x * k), -Math.round(r.y * k)); return c; }
async function bereich(tab) { const r = await im(tab, waehle, [M('hinweis')]); return r ? ausschnitt(tab, r) : null; }
async function ganz(tab) {
  const s = await im(tab, () => { const e = document.scrollingElement || document.documentElement; window.__wkS = { x: scrollX, y: scrollY, b: e.style.scrollBehavior, o: e.style.overflow, V: [] }; e.style.setProperty('scroll-behavior', 'auto', 'important'); window.__wkS.l = e.style.scrollbarWidth; e.style.scrollbarWidth = 'none'; return { h: Math.max(e.scrollHeight, innerHeight), ih: innerHeight, iw: innerWidth }; });
  try {
    const dpr = (await im(tab, () => devicePixelRatio)) || 1, H = Math.min(s.h, Math.floor(30000 / dpr)); let c, x, k;
    for (let y = 0, i = 0; y < H; y += s.ih, i++) {
      const ist = await im(tab, (y, i) => { scrollTo(0, y); if (i === 1) for (const e of document.querySelectorAll('body *')) { const p = getComputedStyle(e).position; const w = p === 'fixed' ? ['visibility', 'hidden'] : p === 'sticky' ? ['position', 'static'] : null; if (w) { window.__wkS.V.push([e, w[0], e.style.getPropertyValue(w[0]), e.style.getPropertyPriority(w[0])]); e.style.setProperty(w[0], w[1], 'important'); } } return new Promise((r) => setTimeout(() => r(scrollY), 160)); }, [y, i]);
      const b = await schuss(tab); if (!c) { k = b.width / s.iw; [c, x] = flaeche(b.width, H * k); } x.drawImage(b, 0, Math.round(ist * k));
    }
    return c;
  } finally { await im(tab, () => { const s = window.__wkS, e = document.scrollingElement || document.documentElement; if (!s) return; s.V.forEach(([e, n, v, w]) => { v ? e.style.setProperty(n, v, w) : e.style.removeProperty(n); }); scrollTo(s.x, s.y); e.style.scrollBehavior = s.b; e.style.scrollbarWidth = s.l; delete window.__wkS; }).catch(() => {}); }
}
/* läuft in der Seite: Rahmen aufziehen */
function waehle(text) {
  return new Promise((fertig) => {
    document.getElementById('wk-auswahl')?.remove();
    const h = document.createElement('div'); h.id = 'wk-auswahl'; h.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647'; const s = h.attachShadow({ mode: 'closed' });
    s.innerHTML = '<style>.f{position:fixed;inset:0;cursor:crosshair;background:#0006;touch-action:none}.r{position:fixed;border:2px solid #b9a8ff;box-shadow:0 0 0 99999px #0006;display:none}.t{position:fixed;top:18px;left:50%;transform:translateX(-50%);background:#1b181e;color:#fff;font:15px system-ui,sans-serif;padding:9px 16px;border-radius:9px;pointer-events:none}.m{position:absolute;right:0;bottom:-26px;background:#1b181e;color:#fff;font:12px system-ui,sans-serif;padding:3px 7px;border-radius:5px;white-space:nowrap}</style><div class="f"></div><div class="r"><span class="m"></span></div><div class="t"></div>';
    const f = s.querySelector('.f'), r = s.querySelector('.r'), t = s.querySelector('.t'); t.textContent = text; document.documentElement.append(h); let a = null, q = null;
    const ende = (v) => { removeEventListener('keydown', k, true); h.remove(); requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => fertig(v), 60))); };
    const k = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); ende(null); } }; addEventListener('keydown', k, true);
    f.onpointerdown = (e) => { if (e.button) return ende(null); e.preventDefault(); f.setPointerCapture(e.pointerId); a = [e.clientX, e.clientY]; f.style.background = 'none'; t.style.display = 'none'; };
    f.onpointermove = (e) => { if (!a) return; const x = Math.max(0, Math.min(a[0], e.clientX)), y = Math.max(0, Math.min(a[1], e.clientY)); q = { x, y, w: Math.min(innerWidth, Math.max(a[0], e.clientX)) - x, h: Math.min(innerHeight, Math.max(a[1], e.clientY)) - y }; Object.assign(r.style, { display: 'block', left: x + 'px', top: y + 'px', width: q.w + 'px', height: q.h + 'px' }); r.firstChild.textContent = Math.round(q.w) + ' × ' + Math.round(q.h); };
    f.onpointerup = () => { if (q && q.w > 5 && q.h > 5) ende({ ...q, iw: innerWidth }); else ende(null); };
    f.oncontextmenu = (e) => e.preventDefault();
  });
}

/* ---------- PDF: lange Seiten werden auf A4-Blätter verteilt ---------- */
async function alsPdf(c, lang) {
  const W = 595.28, hoehe = lang ? Math.floor(c.width * 841.89 / W) : c.height, T = []; let n = 0; const O = [], enc = (s) => { const u = new TextEncoder().encode(s); T.push(u); n += u.length; }, obj = (s) => { O.push(n); enc(`${O.length} 0 obj\n${s}\nendobj\n`); }, S = Math.max(1, Math.ceil((c.height - 4) / hoehe));
  enc('%PDF-1.4\n'); obj('<< /Type /Catalog /Pages 2 0 R >>'); obj(`<< /Type /Pages /Count ${S} /Kids [${Array.from({ length: S }, (_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  for (let i = 0; i < S; i++) {
    const h = Math.min(hoehe, c.height - i * hoehe), [o, x] = flaeche(c.width, h); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, h); x.drawImage(c, 0, -i * hoehe); const j = new Uint8Array(await (await o.convertToBlob({ type: 'image/jpeg', quality: .9 })).arrayBuffer()), ph = h / c.width * W, a = 3 + i * 3, s = `q ${W} 0 0 ${ph.toFixed(2)} 0 ${lang ? (841.89 - ph).toFixed(2) : 0} cm /B Do Q`;
    obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${lang ? 841.89 : ph.toFixed(2)}] /Resources << /XObject << /B ${a + 2} 0 R >> >> /Contents ${a + 1} 0 R >>`); obj(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
    O.push(n); enc(`${O.length} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${o.width} /Height ${o.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.length} >>\nstream\n`); T.push(j); n += j.length; enc('\nendstream\nendobj\n');
  }
  const x = n; enc(`xref\n0 ${O.length + 1}\n0000000000 65535 f \n${O.map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${O.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`); return new Blob(T, { type: 'application/pdf' });
}

/* ---------- Übergeben ---------- */
async function gib(tab, blob, name, ziel) {
  if (ziel === 'speichern') return im(tab, (u, n) => { const a = document.createElement('a'); a.href = u; a.download = n; a.click(); }, [`data:${blob.type};base64,${await b64(blob)}`, name]);
  const t = await chrome.tabs.create({ url: 'about:blank', index: tab.index + 1, openerTabId: tab.id });
  await tx((s) => s.put({ blob, name, tab: t.id, t: Date.now() }, 'x')); await chrome.tabs.update(t.id, { url: SEITE + (ziel === 'pdf' ? 'PDFWerk' : 'PixelWerk') + '.html#erweiterung' });
}
const name = () => { const d = new Date(); return `${M('dateiname')} ${d.toLocaleDateString('sv')} ${d.toTimeString().slice(0, 8).replace(/:/g, '-')}`; };
async function mach(art, ziel, tab) {
  await chrome.action.setBadgeText({ text: '' });
  try {
    const c = await { sichtbar, bereich, ganz }[art](tab); if (!c) return {}; const n = name();
    await gib(tab, ziel === 'pdf' ? await alsPdf(c, art === 'ganz') : await c.convertToBlob({ type: 'image/png' }), n + (ziel === 'pdf' ? '.pdf' : '.png'), ziel); return {};
  } catch (e) {
    console.warn(e); const gesperrt = /cannot be scripted|Cannot access|chrome:|edge:|extensions gallery|permission/i.test(e?.message || ''); await chrome.action.setBadgeBackgroundColor({ color: '#c33' }); await chrome.action.setBadgeText({ text: '!' }); return { fehler: M(gesperrt ? 'nicht' : 'fehler') };
  }
}
/* Bild per Rechtsklick: zuerst die Originaldatei, sonst ein Foto davon */
async function bildAuf(info, tab) {
  const hol = async (u) => { const r = await fetch(u); if (!r.ok) throw Error(r.status); const b = await r.blob(); if (!/^image\/(png|jpeg|webp|gif|svg\+xml|avif|bmp)/.test(b.type) || b.size > 4e7) throw Error('kein Bild'); return new Promise((j, n) => { const f = new FileReader(); f.onload = () => j(f.result); f.onerror = n; f.readAsDataURL(b); }); };
  let u = null; try { u = await im(tab, hol, [info.srcUrl], info.frameId); } catch (e) {} if (!u) try { u = await hol(info.srcUrl); } catch (e) {}
  if (u) { const roh = await (await fetch(u)).blob(), typ = roh.type.split(';')[0], b = new Blob([roh], { type: typ }), e = { 'image/jpeg': 'jpg', 'image/svg+xml': 'svg' }[typ] || typ.split('/')[1]; let n = ''; try { n = decodeURIComponent(new URL(info.srcUrl).pathname.split('/').pop()).replace(/\.[^.]*$/, '').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60); } catch (x) {} return gib(tab, b, (n || M('dateiname')) + '.' + e, 'pixel'); }
  const r = await im(tab, (src) => { const i = [...document.images].find((x) => x.currentSrc === src || x.src === src); if (!i) return null; const q = i.getBoundingClientRect(), x = Math.max(0, q.left), y = Math.max(0, q.top); return { x, y, w: Math.min(innerWidth, q.right) - x, h: Math.min(innerHeight, q.bottom) - y, iw: innerWidth }; }, [info.srcUrl]);
  if (!r || r.w < 2 || r.h < 2) throw Error('kein Bild'); return gib(tab, await (await ausschnitt(tab, r)).convertToBlob({ type: 'image/png' }), name() + '.png', 'pixel');
}

chrome.runtime.onInstalled.addListener(() => chrome.contextMenus.removeAll(() => { chrome.contextMenus.create({ id: 'bild', title: M('bild'), contexts: ['image'] }); chrome.contextMenus.create({ id: 'foto', title: M('foto'), contexts: ['page', 'selection', 'link'] }); }));
chrome.contextMenus.onClicked.addListener(async (info, tab) => { if (info.menuItemId === 'foto') return mach('bereich', 'pixel', tab); try { await bildAuf(info, tab); } catch (e) { console.warn(e); await chrome.action.setBadgeText({ text: '!' }); } });
chrome.commands.onCommand.addListener(async (k, tab) => { if (k === 'bereich') mach('bereich', (await chrome.storage.local.get('ziel')).ziel || 'pixel', tab || (await chrome.tabs.query({ active: true, currentWindow: true }))[0]); });
chrome.runtime.onMessage.addListener((m, von, antwort) => {
  if (m?.t === 'mach' && !von.tab && ['sichtbar', 'bereich', 'ganz'].includes(m.art)) { chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => mach(m.art, m.ziel, tab)).then(antwort); return true; }
  /* nur der Tab, der für dieses Bild geöffnet wurde, bekommt es, und nur einmal */
  if (m?.t === 'hol' && von.tab) { (async () => { const x = await tx((s) => s.get('x')); if (!x || x.tab !== von.tab.id || Date.now() - x.t > 120000) return null; await tx((s) => s.delete('x')); return { name: x.name, b64: await b64(x.blob), t: Date.now() }; })().then(antwort, () => antwort(null)); return true; }
});
