const $ = (s) => document.querySelector(s), M = (k) => chrome.i18n.getMessage(k); document.documentElement.lang = chrome.i18n.getUILanguage();
document.querySelectorAll('[data-m]').forEach((e) => { e.textContent = M(e.dataset.m); });
chrome.action.setBadgeText({ text: '' });
chrome.storage.local.get('ziel').then(({ ziel }) => { ($(`[value="${ziel}"]`) || $('[value=pixel]')).checked = true; });
$('.z').onchange = (e) => chrome.storage.local.set({ ziel: e.target.value });
chrome.commands.getAll().then((L) => { $('#k').textContent = L.find((x) => x.name === 'bereich')?.shortcut.replace(/umschalttaste/i, 'Shift').replace(/strg/i, 'Strg').replace(/\balt\b/i, 'Alt') || ''; });
document.querySelectorAll('[data-a]').forEach((b) => { b.onclick = async () => {
  const p = chrome.runtime.sendMessage({ t: 'mach', art: b.dataset.a, ziel: $('[name=z]:checked').value });
  if (b.dataset.a === 'bereich') return setTimeout(() => window.close(), 120);   // Platz machen für die Auswahl
  document.querySelectorAll('button').forEach((x) => { x.disabled = true; }); if (b.dataset.a === 'ganz') b.querySelector('b').textContent = M('laeuft');
  const r = await p; if (r?.fehler) { $('#e').textContent = r.fehler; document.querySelectorAll('button').forEach((x) => { x.disabled = false; }); b.querySelector('b').textContent = M(b.dataset.a); } else window.close();
}; });
