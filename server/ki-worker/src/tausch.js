/* WerkSuite – Server, Teil 6: Dateien zwischen Handy und Computer.
   Beide Seiten kennen die Sitzung aus dem QR-Code. a = Computer, b = Handy. Jede Datei kommt in verschlüsselten Paketen;
   der Schlüssel steht nur im QR-Code hinter # und kommt nie auf den Server. Ein Paket wird gelöscht, sobald die andere Seite es hat. */
const FRIST = 30 * 60 * 1000, PAKET_MAX = 1900000, WARTEND = 8, GESAMT = 160, PAKETE = 400, SITZUNGEN = 1000;

export async function tauschAufraeumen(DB) {
  const alt = Date.now() - FRIST;
  await DB.batch([DB.prepare("DELETE FROM pakete WHERE id IN (SELECT id FROM tausch WHERE t<?)").bind(alt), DB.prepare("DELETE FROM tausch WHERE t<?").bind(alt)]);
}
export async function tausch(env, h) {
  const { ok, bad, m, seg } = h, DB = env.DB, id = seg[1], r = seg[2], jetzt = Date.now();
  if (!DB) return bad("Das Verschicken ist noch nicht eingerichtet.", 503);
  if (seg.length === 1 && m === "POST") {
    if (await h.zuViel("tausch")) return bad("Gerade starten hier sehr viele Verbindungen. Bitte kurz warten.", 429);
    await tauschAufraeumen(DB);
    if ((await DB.prepare("SELECT COUNT(*) AS n FROM tausch").first()).n >= SITZUNGEN) return bad("Der Server ist gerade überlastet. Bitte später nochmal.", 503);
    const neu = h.rid(20); await DB.prepare("INSERT INTO tausch (id,t) VALUES (?,?)").bind(neu, jetzt).run(); return ok({ id: neu });
  }
  if (!h.okId(id)) return bad("Dieser Code ist ungültig.", 404);
  const s = await DB.prepare("SELECT t,b,na,nb FROM tausch WHERE id=?").bind(id).first();
  if (!s || s.t < jetzt - FRIST) return bad("Diese Verbindung ist abgelaufen. Zeig am Computer einen neuen Code an.", 410);
  if (seg.length === 2 && m === "DELETE") { await DB.batch([DB.prepare("DELETE FROM pakete WHERE id=?").bind(id), DB.prepare("DELETE FROM tausch WHERE id=?").bind(id)]); return ok({ ok: true }); }
  if ((r !== "a" && r !== "b") || m !== "POST") return bad("Unbekannte Anfrage.", 404);

  /* Paket abschicken: r ist die eigene Seite. nr zählt lückenlos hoch, ein wiederholtes Paket wird nur einmal gespeichert. */
  if (seg[3] === "senden") {
    const b = await h.body(PAKET_MAX + 200); if (!b || typeof b.daten !== "string" || b.daten.length < 40 || !/^[A-Za-z0-9+/=]+$/.test(b.daten) || !Number.isInteger(b.nr)) return bad(b === null ? "Dieses Paket ist zu gross." : "Ungültiges Paket.", b === null ? 413 : 400);
    const n = r === "a" ? s.na : s.nb; if (b.nr === n) return ok({ ok: true }); if (b.nr !== n + 1) return bad("Pakete in falscher Reihenfolge.", 409);
    if (n >= PAKETE) return bad("Über diese Verbindung wurde schon sehr viel geschickt. Zeig am Computer einen neuen Code an.", 403);
    const w = await DB.prepare("SELECT (SELECT COUNT(*) FROM pakete WHERE id=?1 AND r=?2) AS ich, (SELECT COUNT(*) FROM pakete) AS alle").bind(id, r).first();
    if (w.ich >= WARTEND || w.alle >= GESAMT) return ok({ warte: true });
    await DB.batch([DB.prepare("INSERT OR IGNORE INTO pakete (id,r,nr,daten) VALUES (?,?,?,?)").bind(id, r, b.nr, b.daten), DB.prepare(`UPDATE tausch SET t=?, n${r}=MAX(n${r},?) WHERE id=?`).bind(jetzt, b.nr, id)]);
    return ok({ ok: true });
  }
  /* Abholen, was die andere Seite geschickt hat. bis = letztes Paket, das schon angekommen ist. */
  if (seg[3] === "holen") {
    const b = await h.body(200), von = r === "a" ? "b" : "a", bis = Number.isInteger(b?.bis) ? b.bis : 0;
    if (r === "b" && !s.b) await DB.prepare("UPDATE tausch SET b=1 WHERE id=?").bind(id).run();
    if (bis > 0) await DB.prepare("DELETE FROM pakete WHERE id=? AND r=? AND nr<=?").bind(id, von, bis).run();
    const p = await DB.prepare("SELECT nr,daten FROM pakete WHERE id=? AND r=? AND nr>? ORDER BY nr LIMIT 1").bind(id, von, bis).first();
    return ok({ da: !!s.b, ich: r === "a" ? s.na : s.nb, ...(p ? { nr: p.nr, daten: p.daten } : {}) });
  }
  return bad("Unbekannte Anfrage.", 404);
}
