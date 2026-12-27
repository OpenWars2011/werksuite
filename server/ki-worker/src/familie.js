/* WerkSuite – Server, Teil 4: Familien-Abo. Eine Person zahlt, bis zu vier weitere treten über einen Einladungslink bei.
   Jede Person bekommt eine eigene Lizenz (eigener Cloud-Sync, eigenes Kontingent). Verlängert wird nur, solange das Abo bei Stripe läuft.
   Gespeichert werden Abo-Nummer, Einladungscode und die selbst gewählten Namen (D1). Die zahlende Person weist sich mit ihrer Stripe-Sitzung aus. */
const TAG = 86400000, PLAETZE = 4, BEITRITTE = 8, CODE_TAGE = 14;

/* h = {ok, bad, m, seg, body, zuViel, sha, rid, okId, clip, signieren, abo, stripe, laufzeit, erstattet} aus extra.js */
export async function familie(env, h) {
  const { ok, bad, sha, rid, okId, clip } = h, DB = env.DB, was = h.seg[1];
  if (!DB || !env.STRIPE_SCHLUESSEL || !env.LIZENZ_PRIVAT) return bad("Das Familien-Abo ist noch nicht eingerichtet.", 503);
  const leute = async (fid) => (await DB.prepare("SELECT id,name,t FROM mitglieder WHERE fid=? AND weg=0 ORDER BY t").bind(fid).all()).results;
  const perCode = async (c) => okId(c) ? await DB.prepare("SELECT * FROM familien WHERE code=? AND codeBis>?").bind(c, Date.now()).first() : null;
  const lizenz = (m, x) => h.signieren({ e: m.name, x, n: m.id, k: m.k, t: "familie" });
  /* Läuft das Abo noch? Gibt {x} oder {err} */
  const laeuft = async (aboId) => { const r = await h.stripe("subscriptions/" + aboId); if (r.status === 404) return { err: bad("Dieses Familien-Abo gibt es nicht mehr.", 402) }; if (!r.ok) return { err: bad("Stripe ist gerade nicht erreichbar. Bitte gleich nochmal versuchen.", 502) }; const s = await r.json(), l = h.laufzeit(s); return !l.err && (await h.erstattet(s)) ? { err: bad("Dieses Familien-Abo wurde zurückerstattet und ist beendet.", 402) } : l; };

  if (h.m === "GET" && h.seg.length === 2) {
    if (await h.zuViel("familie")) return bad("Bitte kurz warten.", 429);
    const f = await perCode(was); if (!f) return bad("Dieser Einladungslink ist abgelaufen. Bitte die Person, die das Abo bezahlt, um einen neuen.", 404);
    return ok({ frei: PLAETZE - (await leute(f.fid)).length });
  }
  if (h.m !== "POST" || h.seg.length !== 2) return null;
  if (await h.zuViel("familie")) return bad("Bitte kurz warten.", 429);
  const b = await h.body(2000); if (!b) return bad("Ungültige Anfrage.");

  if (was === "verwalten") {
    const a = await h.abo(b.session); if (a.err) return a.err; if (a.typ !== "familie") return bad("Zu dieser Zahlung gehört kein Familien-Abo.", 403);
    const fid = (await sha("fam|" + a.sub.id)).slice(0, 20), neu = () => DB.prepare("INSERT INTO familien (fid,abo,code,codeBis) VALUES (?,?,?,?) ON CONFLICT(fid) DO UPDATE SET code=excluded.code, codeBis=excluded.codeBis").bind(fid, a.sub.id, rid(12), Date.now() + CODE_TAGE * TAG).run();
    let f = await DB.prepare("SELECT * FROM familien WHERE fid=?").bind(fid).first();
    if (b.aktion === "entfernen" && okId(b.id)) { await DB.prepare("UPDATE mitglieder SET weg=1 WHERE id=? AND fid=?").bind(b.id, fid).run(); await neu(); f = null; }
    else if (!f || b.aktion === "neuer-link" || f.codeBis < Date.now() + TAG) { await neu(); f = null; }
    if (!f) f = await DB.prepare("SELECT * FROM familien WHERE fid=?").bind(fid).first();
    await DB.prepare("DELETE FROM mitglieder WHERE fid=? AND weg=1 AND t<?").bind(fid, Date.now() - 60 * TAG).run();
    return ok({ code: f.code, codeBis: f.codeBis, mitglieder: await leute(fid), plaetze: PLAETZE, bis: a.x });
  }
  if (was === "beitreten") {
    const f = await perCode(b.code), name = clip(b.name, 40); if (!f) return bad("Dieser Einladungslink ist abgelaufen. Bitte die Person, die das Abo bezahlt, um einen neuen.", 404); if (!name) return bad("Bitte gib deinen Vornamen oder einen Spitznamen ein.");
    const a = await laeuft(f.abo); if (a.err) return a.err;
    const n = await DB.prepare("SELECT COUNT(*) AS n FROM mitglieder WHERE fid=? AND t>?").bind(f.fid, Date.now() - 30 * TAG).first(); if (n.n >= BEITRITTE) return bad("In den letzten 30 Tagen sind schon sehr viele Personen beigetreten. Bitte später nochmal.", 429);
    const id = rid(12), tok = rid(24);
    /* Prüfen und Eintragen in einem Schritt, damit nie mehr als vier dazukommen */
    await DB.prepare("INSERT INTO mitglieder (id,fid,name,tok,t) SELECT ?1,?2,?3,?4,?5 WHERE (SELECT COUNT(*) FROM mitglieder WHERE fid=?2 AND weg=0)<?6").bind(id, f.fid, name, await sha("t|" + tok), Date.now(), PLAETZE).run();
    if (!(await DB.prepare("SELECT id FROM mitglieder WHERE id=?").bind(id).first())) return bad("Alle Plätze in dieser Familie sind schon vergeben.", 409);
    return ok({ mitglied: id + "." + tok, lizenz: await lizenz({ id, name, k: await sha("sync|" + tok) }, a.x), bis: a.x });
  }
  if (was === "erneuern" || was === "austreten") {
    const [id, tok] = String(b.mitglied || "").split("."), m = okId(id) && tok ? await DB.prepare("SELECT m.id,m.name,m.tok,m.weg,f.abo FROM mitglieder m JOIN familien f ON f.fid=m.fid WHERE m.id=?").bind(id).first() : null;
    if (!m || m.weg || m.tok !== (await sha("t|" + tok))) return bad("Du bist nicht mehr Teil dieses Familien-Abos.", 403);
    if (was === "austreten") { await DB.prepare("UPDATE mitglieder SET weg=1 WHERE id=?").bind(id).run(); return ok({ ok: true }); }
    const a = await laeuft(m.abo); if (a.err) return a.err;
    return ok({ lizenz: await lizenz({ id, name: m.name, k: await sha("sync|" + tok) }, a.x), bis: a.x });
  }
  return null;
}
