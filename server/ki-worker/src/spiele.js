/* WerkSuite – Server, Teil 3: Spiele-Galerie.
   Spiele aus SpielWerk erscheinen erst nach Freigabe in der Verwaltung. Ein Spiel ist nur eine Beschreibung (Bilder, Figuren, Regeln), nie Programmcode.
   KV: spneu:<id> wartet auf Prüfung, spiel:<id> Spieldaten, spbild:<id> Vorschaubild. D1 (env.DB): Liste, Zähler und Bewertungen.
   Vom Gerät kommt pro Spiel nur ein gehashter Zufallswert, damit jedes Gerät einmal bewerten kann. Kein Konto, keine IP. */
const DAY = 86400, SPIEL_MAX = 1200000, WARTEN = 100;
export const KATEGORIEN = ["springen", "action", "geschick", "raetsel", "zuzweit", "andere"];
const bildRE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;
const echt = (d) => d && typeof d === "object" && ["szenen", "figuren", "bilder", "regeln"].every((k) => Array.isArray(d[k])) && d.szenen.length > 0 && d.szenen.length <= 60;

/* h = {ok, bad, m, seg, body, zuViel, sha, token, rid, okId, clip} aus extra.js */
export async function spiele(env, h) {
  const { ok, bad, m, seg, sha, okId, clip } = h, KV = env.KV, DB = env.DB, id = seg[1];
  if (!DB) return bad("Die Spiele-Galerie ist noch nicht eingerichtet.", 503);
  const tokHash = () => sha("t|" + h.token);
  if (seg.length === 1 && m === "GET") {
    const r = await DB.prepare("SELECT id,name,beschr,autor,kat,kopie,t,v,gespielt,summe,n FROM spiele ORDER BY t DESC LIMIT 1000").all();
    return ok({ spiele: r.results });
  }
  if (seg.length === 1 && m === "POST") {
    if (await h.zuViel("spiele")) return bad("Bitte kurz warten.", 429);
    const b = await h.body(SPIEL_MAX); if (!b) return bad(b === null ? "Das Spiel ist zu gross. Verkleinere eigene Bilder oder entferne unbenutzte." : "Ungültiges Spiel.", b === null ? 413 : 400);
    const name = clip(b.name, 40); if (name.length < 2) return bad("Bitte gib deinem Spiel einen Namen.");
    if (!echt(b.spiel)) return bad("Ungültiges Spiel."); if (!KATEGORIEN.includes(b.kat)) return bad("Bitte eine Kategorie wählen.");
    if (!bildRE.test(b.bild || "") || b.bild.length > 200000) return bad("Das Vorschaubild fehlt oder ist zu gross.");
    if (b.ok !== true) return bad("Bitte bestätige die Regeln der Galerie.");
    let fuer = null, tok = h.rid(24);
    if (b.fuer) { const s = okId(b.fuer) && (await DB.prepare("SELECT tok FROM spiele WHERE id=?").bind(b.fuer).first()); if (!s || !h.token || s.tok !== (await tokHash())) return bad("Dieses Spiel kannst du nicht ändern.", 403); fuer = b.fuer; tok = h.token; }
    const L = await KV.list({ prefix: "spneu:", limit: WARTEN }); if (L.keys.length >= WARTEN) return bad("Gerade warten sehr viele Spiele auf Prüfung. Bitte später nochmal.", 429);
    const neu = h.rid(), hash = await sha("t|" + tok);
    await KV.put("spneu:" + neu, JSON.stringify({ id: neu, fuer, name, beschr: clip(b.beschr, 200), autor: clip(b.autor, 24), kat: b.kat, kopie: b.kopie ? 1 : 0, bild: b.bild, spiel: b.spiel, tok: hash, t: Date.now() }), { expirationTtl: 60 * DAY, metadata: { tok: hash } });
    return ok({ id: neu, token: tok });
  }
  if (!okId(id)) return bad("Dieses Spiel gibt es nicht.", 404);
  if (m === "GET" && seg.length === 2) { const v = await KV.get("spiel:" + id, { cacheTtl: 300 }); return v ? ok(JSON.parse(v)) : bad("Dieses Spiel gibt es nicht mehr.", 404); }
  /* Stand einer Einreichung, nur für die Autorin oder den Autor */
  if (m === "GET" && seg[2] === "stand") {
    if (!h.token) return bad("Keine Berechtigung.", 403);
    const hash = await tokHash(), w = await KV.getWithMetadata("spneu:" + id); if (w.value) return w.metadata?.tok === hash ? ok({ stand: "wartet" }) : bad("Keine Berechtigung.", 403);
    const s = await DB.prepare("SELECT id FROM spiele WHERE tok=? ORDER BY (id=?) DESC LIMIT 1").bind(hash, id).first(); return ok(s ? { stand: "online", id: s.id } : { stand: "weg" });
  }
  if (m === "DELETE" && seg.length === 2) {
    if (!h.token) return bad("Keine Berechtigung.", 403);
    const hash = await tokHash(), w = await KV.getWithMetadata("spneu:" + id);
    if (w.value) { if (w.metadata?.tok !== hash) return bad("Keine Berechtigung.", 403); await KV.delete("spneu:" + id); return ok({ ok: true }); }
    const s = await DB.prepare("SELECT tok FROM spiele WHERE id=?").bind(id).first(); if (!s) return bad("Dieses Spiel gibt es nicht mehr.", 404); if (s.tok !== hash) return bad("Keine Berechtigung.", 403);
    await spielWeg(env, id); return ok({ ok: true });
  }
  if (m === "POST" && seg[2] === "gespielt") {
    if (await h.zuViel("gespielt")) return ok({ ok: false });
    await DB.prepare("UPDATE spiele SET gespielt=gespielt+1 WHERE id=?").bind(id).run(); return ok({ ok: true });
  }
  if (m === "POST" && seg[2] === "sterne") {
    if (await h.zuViel("sterne")) return bad("Bitte kurz warten.", 429);
    const b = await h.body(500), w = Math.round(Number(b?.wert)); if (!(w >= 1 && w <= 5) || !/^[a-z0-9]{16,40}$/.test(b.geraet || "")) return bad("Ungültige Bewertung.");
    if (!(await DB.prepare("SELECT id FROM spiele WHERE id=?").bind(id).first())) return bad("Dieses Spiel gibt es nicht mehr.", 404);
    const g = await sha(`bew|${id}|${b.geraet}`);
    /* Summe immer aus den Einzelwerten rechnen, damit gleichzeitige Bewertungen nichts verfälschen */
    await DB.batch([
      DB.prepare("INSERT INTO bewertungen (spiel,geraet,wert) VALUES (?,?,?) ON CONFLICT(spiel,geraet) DO UPDATE SET wert=excluded.wert").bind(id, g, w),
      DB.prepare("UPDATE spiele SET summe=(SELECT COALESCE(SUM(wert),0) FROM bewertungen WHERE spiel=?1), n=(SELECT COUNT(*) FROM bewertungen WHERE spiel=?1) WHERE id=?1").bind(id),
    ]);
    return ok(await DB.prepare("SELECT summe,n FROM spiele WHERE id=?").bind(id).first());
  }
  return null;
}
async function spielWeg(env, id) {
  await env.DB.batch([env.DB.prepare("DELETE FROM spiele WHERE id=?").bind(id), env.DB.prepare("DELETE FROM bewertungen WHERE spiel=?").bind(id)]);
  await Promise.all([env.KV.delete("spiel:" + id), env.KV.delete("spbild:" + id)]);
}
/* Verwaltung: Liste und Aktionen */
export const spieleListe = async (env) => env.DB ? (await env.DB.prepare("SELECT id,name,autor,kat,t,gespielt,summe,n FROM spiele ORDER BY t DESC LIMIT 1000").all()).results : [];
export async function spieleAktion(env, aktion, id) {
  if (!env.DB) return "Die Spiele-Galerie ist noch nicht eingerichtet.";
  if (aktion === "spiel-loeschen") { await spielWeg(env, id); return ""; }
  if (aktion === "spiel-ablehnen") { await env.KV.delete("spneu:" + id); return ""; }
  const v = JSON.parse((await env.KV.get("spneu:" + id)) || "null"); if (!v) return "Nicht gefunden.";
  const alt = v.fuer && (await env.DB.prepare("SELECT v FROM spiele WHERE id=?").bind(v.fuer).first()), z = alt ? v.fuer : v.id, [, typ, b64] = bildRE.exec(v.bild);
  await env.KV.put("spbild:" + z, Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer, { metadata: { typ: "image/" + typ } });
  await env.KV.put("spiel:" + z, JSON.stringify({ id: z, name: v.name, autor: v.autor, beschr: v.beschr, kat: v.kat, kopie: v.kopie, spiel: v.spiel }));
  await (alt ? env.DB.prepare("UPDATE spiele SET name=?,beschr=?,autor=?,kat=?,kopie=?,v=v+1 WHERE id=?").bind(v.name, v.beschr, v.autor, v.kat, v.kopie, z)
    : env.DB.prepare("INSERT INTO spiele (id,name,beschr,autor,kat,kopie,tok,t) VALUES (?,?,?,?,?,?,?,?)").bind(z, v.name, v.beschr, v.autor, v.kat, v.kopie, v.tok, Date.now())).run();
  await env.KV.delete("spneu:" + id); return "";
}
/* Vorschaubild, direkt als Bild abrufbar */
export async function spielbild(env, id) {
  const r = /^[a-z0-9]{6,24}$/.test(id) ? await env.KV.getWithMetadata("spbild:" + id, { type: "arrayBuffer", cacheTtl: 3600 }) : {};
  return r.value ? new Response(r.value, { headers: { "Content-Type": r.metadata?.typ || "image/png", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff", "Access-Control-Allow-Origin": "*", "Cross-Origin-Resource-Policy": "cross-origin" } }) : new Response("", { status: 404 });
}
