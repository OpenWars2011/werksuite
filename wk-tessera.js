/* WerkSuite – „Mit Tessera ID anmelden“ (freiwillig, WerkSuite funktioniert weiter ohne Konto).
   OAuth 2.0 mit PKCE gegen Tessera ID (Aktienkompass-Server). Gespeichert wird nur E-Mail, Kennung und Plan im Browser;
   Zugangs-Token werden nach der Anmeldung sofort verworfen. */
(() => {
  const TESSERA = (localStorage.getItem('werksuite-tessera-url') || 'https://www.aktienkompass.app').replace(/\/+$/, '');
  const CLIENT = 'werksuite', KEY = 'werksuite-tessera', PEND = 'werksuite-tessera-pending';
  if (/^(file|app):/.test(location.protocol)) return;   // Rückleitung braucht eine Web-Adresse
  const redirectUri = location.origin + location.pathname;
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const rnd = (n) => b64u(crypto.getRandomValues(new Uint8Array(n)));
  const E = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const say = (t) => (typeof window.toast === 'function' ? window.toast(t) : console.log(t));

  async function start() {
    const verifier = rnd(48), state = rnd(24);
    const challenge = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    set(PEND, { verifier, state, exp: Date.now() + 10 * 60000 });
    location.assign(`${TESSERA}/oauth/authorize?` + new URLSearchParams({ response_type: 'code', client_id: CLIENT,
      redirect_uri: redirectUri, state, code_challenge: challenge, code_challenge_method: 'S256', scope: 'profile' }));
  }

  async function finish(q) {
    const p = get(PEND); set(PEND, null);
    history.replaceState(null, '', redirectUri + location.hash);   // Code aus der Adresszeile entfernen
    if (!p || p.state !== q.get('state') || p.exp < Date.now()) return say('Die Anmeldung ist abgelaufen. Bitte noch einmal versuchen.');
    if (q.get('error')) return say('Anmeldung mit Tessera ID abgebrochen.');
    try {
      const r = await fetch(`${TESSERA}/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', code: q.get('code') || '', redirect_uri: redirectUri, client_id: CLIENT, code_verifier: p.verifier }) });
      const t = await r.json();
      if (!r.ok) throw new Error(t.error_description || 'Anmeldung abgelehnt');
      const u = await (await fetch(`${TESSERA}/oauth/userinfo`, { headers: { Authorization: 'Bearer ' + t.access_token } })).json();
      if (!u.sub) throw new Error('Keine Nutzerdaten');
      set(KEY, { email: u.email, sub: u.sub, plan: u.tessera?.aktienkompass?.plan || 'free', plus: !!u.tessera?.plus, at: Date.now() });
      // Tessera Plus enthält WerkSuite Pro: Aktienkompass schickt einen signierten Lizenzschlüssel mit (wird wie jeder andere offline geprüft)
      const lic = u.tessera?.werksuite?.license;
      let proMsg = '';
      if (lic && window.WKPRO) {
        const info = await window.WKPRO.verify(lic);
        if (info && !info.abgelaufen) {
          localStorage.setItem('werksuite-lizenz', lic);
          try { new BroadcastChannel('werksuite').postMessage({ t: 'pro' }); } catch {}
          proMsg = ' · Tessera Plus: WerkSuite Pro ist aktiv' + (info.x ? ' bis ' + new Date(info.x).toLocaleDateString('de-CH') : '') + ' ★';
        }
      }
      fetch(`${TESSERA}/oauth/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: t.refresh_token || '' }) }).catch(() => {});
      say('Angemeldet mit Tessera ID: ' + u.email + proMsg);
    } catch (e) {
      say('Tessera ID ist gerade nicht erreichbar. Bitte später noch einmal versuchen.');
    }
    draw();
  }

  function draw() {
    const bar = document.querySelector('.navr');
    if (!bar) return;
    let b = document.getElementById('tidBtn');
    if (!b) { b = document.createElement('button'); b.id = 'tidBtn'; b.className = 'chip'; bar.prepend(b); }
    const me = get(KEY);
    const mark = '<span aria-hidden="true" style="display:inline-grid;grid-template-columns:repeat(2,6px);gap:1.5px;margin-right:6px;vertical-align:-1px"><i style="width:6px;height:6px;border-radius:1.5px;background:#3fc79f"></i><i style="width:6px;height:6px;border-radius:1.5px;background:#8c8ff7"></i><i style="width:6px;height:6px;border-radius:1.5px;background:#ff8a63"></i><i style="width:6px;height:6px;border-radius:1.5px;border:1px dashed currentColor;box-sizing:border-box"></i></span>';
    if (me) {
      b.innerHTML = mark + E(me.email);
      b.title = 'Angemeldet mit Tessera ID. Klicken zum Abmelden.';
      b.onclick = () => { set(KEY, null); draw(); say('Von Tessera ID abgemeldet.'); };
    } else {
      b.innerHTML = mark + 'Anmelden';
      b.title = 'Mit Tessera ID anmelden';
      b.title = 'Ein Konto für Aktienkompass, WerkSuite und den IPTV Player. Freiwillig: WerkSuite funktioniert auch ohne Konto.';
      b.onclick = () => start().catch(() => say('Die Anmeldung konnte nicht gestartet werden.'));
    }
  }

  window.WKTESSERA = { login: () => start().catch(() => say('Die Anmeldung konnte nicht gestartet werden.')) };
  const q = new URLSearchParams(location.search);
  const go = () => { draw(); if (q.has('code') || q.has('error')) finish(q); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();
