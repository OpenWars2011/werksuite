/* Läuft in jeder Seite der installierten WerkSuite vor allem anderen */
(() => {
  if (!window.wkApp) return; document.documentElement.classList.add('wk-desktop');
  /* prompt() gibt es in Programmfenstern nicht: ein eigenes kleines Fenster fragt, die Seite wartet wie gewohnt */
  window.prompt = (m = '', d = '') => { const x = new XMLHttpRequest(); x.open('POST', 'app://werksuite/__frage', false); x.send(JSON.stringify({ m: String(m), d: String(d ?? '') })); try { return JSON.parse(x.responseText); } catch (e) { return null; } };
  let l = null; try { l = localStorage.getItem('wk-lang'); } catch (e) {} if (l) wkApp.sprache(l === 'en' ? 'en' : 'de');
  wkApp.gespeichert((n) => { const f = window.toast; if (typeof f === 'function') try { f((l === 'en' ? 'Saved: ' : 'Gespeichert: ') + n); } catch (e) {} });
})();
