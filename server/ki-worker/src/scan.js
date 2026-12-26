/* WerkSuite – Server, Teil 5: Handy als Scanner.
   Der Computer eröffnet eine Sitzung und zeigt einen QR-Code. Das Handy schickt Seiten, der Computer holt sie ab.
   Die Seiten sind verschlüsselt; der Schlüssel steht nur im QR-Code hinter # und kommt nie auf den Server.
   Eine Seite wird gelöscht, sobald der Computer sie hat, alles andere 30 Minuten nach der letzten Seite (Aufräumen per Cron alle 15 Minuten). */
export const FRIST = 30 * 60 * 1000;
const SEITE_MAX = 1900000, SEITEN = 40, WARTEND = 200, SITZUNGEN = 1000;   // D1: höchstens 2 MB pro Zeile, 500 MB insgesamt

export async function aufraeumen(DB) {
  const alt = Date.now() - FRIST;
  await DB.batch([DB.prepare("DELETE FROM scanseiten WHERE id IN (SELECT id FROM scans WHERE t<?)").bind(alt), DB.prepare("DELETE FROM scans WHERE t<?").bind(alt)]);
}
/* h = {ok, bad, m, seg, body, zuViel, sha, rid, okId, token} aus extra.js */
export async function scan(env, h) {
  const { ok, bad, m, seg, sha } = h, DB = env.DB, id = seg[1], was = seg[2];
  if (!DB) return bad("Der Handy-Scanner ist noch nicht eingerichtet.", 503);
  const jetzt = Date.now();
  if (seg.length === 1 && m === "POST") {
    if (await h.zuViel("scan")) return bad("Gerade starten hier sehr viele Scans. Bitte kurz warten.", 429);
    await aufraeumen(DB);
    if ((await DB.prepare("SELECT COUNT(*) AS n FROM scans").first()).n >= SITZUNGEN) return bad("Der Scanner ist gerade überlastet. Bitte später nochmal.", 503);
    const neu = h.rid(16), tok = h.rid(24);
    await DB.prepare("INSERT INTO scans (id,tok,t) VALUES (?,?,?)").bind(neu, await sha("t|" + tok), jetzt).run();
    return ok({ id: neu, tok });
  }
  if (!h.okId(id)) return bad("Dieser Code ist ungültig.", 404);
  const s = await DB.prepare("SELECT tok,t,da,fertig,letzte FROM scans WHERE id=?").bind(id).first();
  if (!s || s.t < jetzt - FRIST) return bad("Dieser Code ist abgelaufen. Zeig am Computer einen neuen an.", 410);

  /* ---------- Handy ---------- */
  if (!was && m === "GET") { if (!s.da) await DB.prepare("UPDATE scans SET da=1 WHERE id=?").bind(id).run(); return ok({ ok: true }); }
  if (!was && m === "POST") {
    if (s.letzte >= SEITEN) return bad(`Höchstens ${SEITEN} Seiten pro Scan. Zeig am Computer einen neuen Code an.`, 429);
    const b = await h.body(SEITE_MAX + 100); if (!b || typeof b.daten !== "string" || b.daten.length < 40 || !/^[A-Za-z0-9+/=]+$/.test(b.daten)) return bad(b === null ? "Diese Seite ist zu gross." : "Ungültige Seite.", b === null ? 413 : 400);
    if ((await DB.prepare("SELECT COUNT(*) AS n FROM scanseiten").first()).n >= WARTEND) return bad("Der Scanner ist gerade überlastet. Bitte gleich nochmal.", 503);
    const r = await DB.prepare("UPDATE scans SET letzte=letzte+1,t=?,da=1,fertig=0 WHERE id=? RETURNING letzte").bind(jetzt, id).first();
    await DB.prepare("INSERT INTO scanseiten (id,nr,daten) VALUES (?,?,?)").bind(id, r.letzte, b.daten).run();
    return ok({ nr: r.letzte });
  }
  if (was === "fertig" && m === "POST") { await DB.prepare("UPDATE scans SET fertig=1 WHERE id=?").bind(id).run(); return ok({ ok: true }); }

  /* ---------- Computer: nur mit dem Schlüssel der Sitzung ---------- */
  if (!h.token || s.tok !== (await sha("t|" + h.token))) return bad("Nicht erlaubt.", 403);
  if (was === "stand" && m === "POST") {
    const b = await h.body(500), L = Array.isArray(b?.habe) ? b.habe.filter((x) => Number.isInteger(x) && x > 0 && x <= SEITEN).slice(0, SEITEN) : [];
    if (L.length) await DB.batch(L.map((n) => DB.prepare("DELETE FROM scanseiten WHERE id=? AND nr=?").bind(id, n)));
    const r = await DB.prepare("SELECT nr FROM scanseiten WHERE id=? ORDER BY nr").bind(id).all();
    return ok({ da: !!s.da, fertig: !!s.fertig, neu: r.results.map((x) => x.nr) });
  }
  if (was === "seite" && m === "GET") {
    const r = await DB.prepare("SELECT daten FROM scanseiten WHERE id=? AND nr=?").bind(id, Number(seg[3]) || 0).first();
    return r ? ok({ daten: r.daten }) : bad("Diese Seite ist nicht mehr da.", 404);
  }
  if (!was && m === "DELETE") { await DB.batch([DB.prepare("DELETE FROM scanseiten WHERE id=?").bind(id), DB.prepare("DELETE FROM scans WHERE id=?").bind(id)]); return ok({ ok: true }); }
  return bad("Unbekannte Anfrage.", 404);
}
