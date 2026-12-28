/* Klingel: ein Durable Object je Schule. Hält die offenen Verbindungen, meldet Neues sofort und vermittelt Videoanrufe.
   Hier wird nichts gespeichert. Gesprächsdaten (Bild, Ton) laufen direkt zwischen den Browsern, nie über den Server. */
export class Klingel {
  constructor(state) { this.state = state; this.karten = new Map(); state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("p", "p")); }
  alle() { return this.state.getWebSockets().map((ws) => ({ ws, a: ws.deserializeAttachment() })).filter((x) => x.a); }
  senden(ws, d) { try { ws.send(JSON.stringify(d)); } catch {} }
  online() { return [...new Set(this.alle().map((x) => x.a.uid))]; }
  raumListe(raum) { return this.alle().filter((x) => x.a.raum === raum).map((x) => ({ c: x.a.c, uid: x.a.uid, z: x.a.z || {} })); }
  raeume() { const R = {}; for (const { a } of this.alle()) if (a.raum) R[a.raum] = (R[a.raum] || 0) + 1; return R; }
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/karte") { const { uid } = await req.json(), k = crypto.randomUUID(); for (const [x, y] of this.karten) if (y.bis < Date.now()) this.karten.delete(x); this.karten.set(k, { uid, bis: Date.now() + 60000 }); return Response.json({ k }); }
    if (u.pathname === "/klingel") { const { an, d } = await req.json(), S = an && new Set(an); for (const { ws, a } of this.alle()) if (!S || S.has(a.uid)) this.senden(ws, d); return Response.json({ ok: 1 }); }
    if (u.pathname === "/raeume") return Response.json({ online: this.online(), raeume: this.raeume() });
    if (u.pathname === "/raus") { const { uid } = await req.json(); for (const { ws, a } of this.alle()) if (a.uid === uid) { this.raumRaus(ws, a); try { ws.close(4001, "abgemeldet"); } catch {} } return Response.json({ ok: 1 }); }
    if (u.pathname === "/rein") {   // Zutritt zu einem Anruf, vom Server geprüft
      const { uid, c, raum, leitet } = await req.json(), x = this.alle().find((x) => x.a.c === c && x.a.uid === uid); if (!x) return Response.json({ fehler: "Keine Verbindung." });
      if (x.a.raum) this.raumRaus(x.ws, x.a);
      const da = this.raumListe(raum); if (da.length >= 8) return Response.json({ fehler: "Der Anruf ist voll (höchstens 8 Personen)." });
      x.a.raum = raum; x.a.z = { leitet: !!leitet }; x.ws.serializeAttachment(x.a); for (const { ws, a } of this.alle()) if (a.raum === raum && a.c !== c) this.senden(ws, { art: "rein", c, uid, z: x.a.z }); return Response.json({ da });
    }
    if (u.pathname === "/draht") {
      const k = this.karten.get(u.searchParams.get("k")); if (!k || k.bis < Date.now()) return new Response("Ungültig", { status: 403 }); this.karten.delete(u.searchParams.get("k"));
      if (this.alle().filter((x) => x.a.uid === k.uid).length >= 8) return new Response("Zu viele Fenster", { status: 429 });
      const P = new WebSocketPair(), c = crypto.randomUUID().slice(0, 8), war = this.online().includes(k.uid); this.state.acceptWebSocket(P[1]); P[1].serializeAttachment({ uid: k.uid, c });
      this.senden(P[1], { art: "hallo", c, online: [...new Set([...this.online(), k.uid])] }); if (!war) for (const { ws, a } of this.alle()) if (a.c !== c) this.senden(ws, { art: "da", uid: k.uid });
      return new Response(null, { status: 101, webSocket: P[0] });
    }
    return new Response("?", { status: 404 });
  }
  raumRaus(ws, a) { const raum = a.raum; if (!raum) return; delete a.raum; delete a.z; try { ws.serializeAttachment(a); } catch {} for (const x of this.alle()) if (x.a.raum === raum) this.senden(x.ws, { art: "raus", c: a.c }); }
  async webSocketMessage(ws, m) {
    if (m === "p") { ws.send("p"); return; } if (typeof m !== "string" || m.length > 60000) return; let d; try { d = JSON.parse(m); } catch { return; } const a = ws.deserializeAttachment(); if (!a) return;
    if (d.art === "raus") return this.raumRaus(ws, a);
    if (d.art === "tippt") { const S = new Set((Array.isArray(d.an) ? d.an : []).slice(0, 20)); for (const x of this.alle()) if (S.has(x.a.uid) && x.a.uid !== a.uid) this.senden(x.ws, { art: "tippt", uid: a.uid, ort: String(d.ort || "").slice(0, 60) }); return; }
    if (!a.raum) return;
    if (d.art === "rtc") { const z = this.alle().find((x) => x.a.c === d.an && x.a.raum === a.raum); if (z) this.senden(z.ws, { art: "rtc", c: a.c, uid: a.uid, d: d.d }); return; }
    if (d.art === "zustand") { const z = {}; for (const k of ["ton", "bild", "hand", "schirm"]) z[k] = !!d.z?.[k]; a.z = { ...z, leitet: a.z?.leitet }; ws.serializeAttachment(a); for (const x of this.alle()) if (x.a.raum === a.raum && x.a.c !== a.c) this.senden(x.ws, { art: "zustand", c: a.c, z: a.z }); return; }
    if (d.art === "ruhe" && a.z?.leitet) { for (const x of this.alle()) if (x.a.raum === a.raum && x.a.c !== a.c) this.senden(x.ws, { art: "ruhe" }); return; }
    if (d.art === "smile") { for (const x of this.alle()) if (x.a.raum === a.raum && x.a.c !== a.c) this.senden(x.ws, { art: "smile", c: a.c, e: String(d.e || "").slice(0, 8) }); }
  }
  async webSocketClose(ws) { this.ende(ws); }
  async webSocketError(ws) { this.ende(ws); }
  ende(ws) { const a = ws.deserializeAttachment(); if (!a) return; this.raumRaus(ws, a); ws.serializeAttachment(null); try { ws.close(); } catch {} if (!this.alle().some((x) => x.a.uid === a.uid && x.a.c !== a.c)) for (const x of this.alle()) if (x.a.uid !== a.uid) this.senden(x.ws, { art: "weg", uid: a.uid }); }
}
