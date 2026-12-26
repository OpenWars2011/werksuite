/* Läuft nur auf der WerkSuite-Seite: gibt das Bildschirmfoto an die App weiter, sobald sie danach fragt. */
if (location.hash === '#erweiterung') {
  let fragt = false;
  const h = async (e) => { if (e.source !== window || e.data?.wk !== 'bereit' || fragt) return; fragt = true; try { const d = await chrome.runtime.sendMessage({ t: 'hol' }); if (d) window.postMessage({ wk: 'datei', ...d }, location.origin); } catch (x) {} removeEventListener('message', h); };
  addEventListener('message', h);
}
