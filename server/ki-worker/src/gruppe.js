/* WerkSuite – Server, Teil 7: Gruppenarbeit.
   Eine Gruppe ist ein verschlüsseltes Dokument mit Versionsnummer (Aufgaben, Namen, Links) plus verschlüsselte Dateien.
   Der Schlüssel steckt nur im Einladungslink hinter #. Wer mit einer alten Version speichern will, bekommt 409 und führt im Browser zusammen.
   Nach 120 Tagen ohne Änderung wird alles gelöscht. */
const TAG = 86400000, FRIST = 120 * TAG, DOK_MAX = 400000, DATEI_MAX = 8 * 1048576, GRUPPE_MAX = 25 * 1048576, ALLE_MAX = 700 * 1048576, DATEIEN = 40, GRUPPEN = 1000;
const B64 = /^[A-Za-z0-9+/=_-]+$/;

export async function gruppenAufraeumen(env) {
  const alt = await env.DB.prepare("SELECT id FROM gruppen WHERE t<? LIMIT 20").bind(Date.now() - FRIST).all();
  for (const g of alt.results) await weg(env, g.id);
}
async function weg(env, id) {
  const F = await env.DB.prepare("SELECT fid FROM gruppendateien WHERE id=?").bind(id).all();
  await Promise.all(F.results.map((f) => env.KV.delete(`grd:${id}:${f.fid}`)));
  await env.DB.batch([env.DB.prepare("DELETE FROM gruppendateien WHERE id=?").bind(id), env.DB.prepare("DELETE FROM gruppen WHERE id=?").bind(id)]);
}
export async function gruppe(request, env, h) {
  const { ok, bad, m, seg } = h, DB = env.DB, KV = env.KV, id = seg[1], jetzt = Date.now();
  if (!DB) return bad("Die Gruppenarbeit ist noch nicht eingerichtet.", 503);
  if (seg.length === 1 && m === "POST") {
    if (await h.zuViel("gruppe")) return bad("Bitte kurz warten.", 429);
    const b = await h.body(DOK_MAX); if (!b || typeof b.daten !== "string" || !B64.test(b.daten)) return bad("Ungültige Gruppe.");
    if ((await DB.prepare("SELECT COUNT(*) AS n FROM gruppen").first()).n >= GRUPPEN) return bad("Gerade gibt es zu viele Gruppen. Bitte später nochmal.", 503);
    const neu = h.rid(20); await DB.prepare("INSERT INTO gruppen (id,v,daten,t) VALUES (?,1,?,?)").bind(neu, b.daten, jetzt).run(); return ok({ id: neu, v: 1 });
  }
  if (!h.okId(id)) return bad("Diese Gruppe gibt es nicht.", 404);
  const G = await DB.prepare("SELECT v,t FROM gruppen WHERE id=?").bind(id).first();
  if (!G) return bad("Diese Gruppe gibt es nicht mehr.", 404);

  if (seg.length === 2) {
    if (m === "GET") { const v = Number(new URL(request.url).searchParams.get("v")); if (v === G.v) return ok({ v }); const g = await DB.prepare("SELECT v,daten FROM gruppen WHERE id=?").bind(id).first(); return ok({ v: g.v, daten: g.daten }); }
    if (m === "PUT") {
      const b = await h.body(DOK_MAX); if (!b || typeof b.daten !== "string" || !B64.test(b.daten) || !Number.isInteger(b.v)) return bad(b === null ? "Die Gruppe ist voll. Lösche alte Aufgaben." : "Ungültige Gruppe.", b === null ? 413 : 400);
      const r = await DB.prepare("UPDATE gruppen SET v=v+1, daten=?, t=? WHERE id=? AND v=? RETURNING v").bind(b.daten, jetzt, id, b.v).first();
      return r ? ok({ v: r.v }) : bad("Jemand war schneller.", 409);
    }
    if (m === "DELETE") { if (await h.zuViel("gruppe")) return bad("Bitte kurz warten.", 429); await weg(env, id); return ok({ ok: true }); }
  }
  if (seg[2] === "datei") {
    if (seg.length === 3 && m === "POST") {
      if (await h.zuViel("gruppendatei")) return bad("Bitte kurz warten.", 429);
      if (Number(request.headers.get("Content-Length") || 0) > DATEI_MAX) return bad("Die Datei ist zu gross (höchstens 8 MB).", 413);
      const d = await request.arrayBuffer(); if (d.byteLength < 28) return bad("Leere Datei."); if (d.byteLength > DATEI_MAX) return bad("Die Datei ist zu gross (höchstens 8 MB).", 413);
      const s = await DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(bytes),0) AS b, (SELECT COALESCE(SUM(bytes),0) FROM gruppendateien) AS alle FROM gruppendateien WHERE id=?").bind(id).first();
      if (s.n >= DATEIEN || s.b + d.byteLength > GRUPPE_MAX) return bad("Der Ordner ist voll (höchstens 40 Dateien und 25 MB). Lösche zuerst etwas.", 413);
      if (s.alle + d.byteLength > ALLE_MAX) return bad("Der Speicher ist gerade voll. Bitte später nochmal.", 503);
      const fid = h.rid(12); await KV.put(`grd:${id}:${fid}`, d, { expirationTtl: 400 * 86400 });
      await DB.batch([DB.prepare("INSERT INTO gruppendateien (id,fid,bytes) VALUES (?,?,?)").bind(id, fid, d.byteLength), DB.prepare("UPDATE gruppen SET t=? WHERE id=?").bind(jetzt, id)]);
      return ok({ fid });
    }
    if (!h.okId(seg[3])) return bad("Unbekannte Datei.", 404);
    const key = `grd:${id}:${seg[3]}`;
    if (m === "GET") { const v = await KV.get(key, { type: "arrayBuffer" }); return v ? new Response(v, { status: 200, headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", ...h.cors } }) : bad("Diese Datei gibt es nicht mehr.", 404); }
    if (m === "DELETE") { await KV.delete(key); await DB.prepare("DELETE FROM gruppendateien WHERE id=? AND fid=?").bind(id, seg[3]).run(); return ok({ ok: true }); }
  }
  return bad("Unbekannte Anfrage.", 404);
}
