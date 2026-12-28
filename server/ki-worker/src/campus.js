/* WerkSuite – Server, Teil 8: Campus (TeamWerk und PostWerk).
   Eine Schule hat Leitung, Lehrpersonen und Lernende. Jede Aktion prüft hier auf dem Server, wer etwas darf.
   Das Kennwort verlässt den Browser nie: Dort wird es mit PBKDF2 gestreckt, hier liegt nur ein gesalzener Hash davon.
   Die Schulleitung liest nicht heimlich mit: Sie sieht Räume nur als Mitglied und gemeldete Nachrichten. */
const TAG = 86400000, MB = 1048576, STUECK = 900000, DATEI_MAX = 15 * MB, TEST_TAGE = 60, TEST_LEUTE = 40, LEUTE_MAX = 1500, SCHULEN_MAX = 200;
class Fehler extends Error { constructor(t, s = 400) { super(t); this.s = s; } }
const nein = (t = "Das darfst du nicht.", s = 403) => { throw new Fehler(t, s); };
const J = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const text = (v, max) => String(v ?? "").replace(/\u0000/g, "").slice(0, max);
const EINST = { chatLern: true, anrufLern: false, verzeichnis: "team", loeschenLern: true };
const ROLLEN = ["leitung", "lehr", "lern"], ORDNER = ["ein", "gesendet", "entwurf", "geplant", "archiv", "papier", "spam"];
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
const code = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
const ohneTags = (h) => h.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>?/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const draht = (env, schule) => env.KLINGEL.get(env.KLINGEL.idFromName(schule));
async function rufDraht(env, schule, pfad, d) { if (!env.KLINGEL) return {}; try { const r = await draht(env, schule).fetch("https://k/" + pfad, d ? { method: "POST", body: JSON.stringify(d) } : {}); return await r.json(); } catch (e) { console.error("Klingel", e.message); return {}; } }

/* ---------- Aufräumen (alle 15 Minuten) ---------- */
export async function campusAufraeumen(env) {
  const D = env.DB, jetzt = Date.now(), uhr = new Date(jetzt);
  const M = (await D.prepare("SELECT * FROM c_mail WHERE ab>0 AND ab<=? AND EXISTS (SELECT 1 FROM c_post p WHERE p.mail=c_mail.id AND p.person=c_mail.von AND p.ordner='geplant') LIMIT 5").bind(jetzt).all()).results;
  for (const m of M) { try { const P = await D.prepare("SELECT * FROM c_leute WHERE id=? AND zu=0").bind(m.von).first(); if (P) await zustellen(env, P, m); } catch (e) { console.error("geplant", e.message); } }
  if (!env.CAMPUS_TEST && (uhr.getUTCHours() !== 2 || uhr.getUTCMinutes() >= 15)) return;   // der Rest liest ganze Tabellen: nur einmal pro Nacht
  await D.prepare("DELETE FROM c_sitz WHERE bis<?").bind(jetzt).run();
  await D.prepare("DELETE FROM c_dateien WHERE ort LIKE 'p:%' AND t<?").bind(jetzt - 2 * TAG).run();
  await D.prepare("DELETE FROM c_aktiv WHERE t<?").bind(jetzt - 60 * TAG).run();
  await D.prepare("DELETE FROM c_post WHERE ordner='papier' AND t<?").bind(jetzt - 30 * TAG).run();
  await inhaltAufraeumen(env);
  const alt = (await D.prepare("SELECT id FROM c_schulen WHERE aktiv<? LIMIT 1").bind(jetzt - 180 * TAG).all()).results; for (const s of alt) await schuleWeg(env, s.id);
}
/* Inhalte ohne Verweis löschen und den Speicher der Schule neu zählen */
async function inhaltAufraeumen(env) {
  const D = env.DB, L = (await D.prepare("SELECT DISTINCT s.inhalt FROM c_stuecke s WHERE s.nr=0 AND NOT EXISTS (SELECT 1 FROM c_dateien d WHERE d.inhalt=s.inhalt) LIMIT 200").all()).results.map((x) => x.inhalt);
  if (L.length) await D.prepare("DELETE FROM c_stuecke WHERE inhalt IN (SELECT value FROM json_each(?))").bind(JSON.stringify(L)).run();
  await D.prepare("UPDATE c_schulen SET bytes=(SELECT COALESCE(SUM(b),0) FROM (SELECT MAX(bytes) b FROM c_dateien d WHERE d.schule=c_schulen.id GROUP BY inhalt))").run();
}
async function schuleWeg(env, id) {
  const D = env.DB, q = (s) => D.prepare(s).bind(id), L = "(SELECT id FROM c_leute WHERE schule=?1)", T = "(SELECT id FROM c_teams WHERE schule=?1)";
  await rufDraht(env, id, "klingel", { an: null, d: { art: "ende" } });
  await D.batch([
    q(`DELETE FROM c_sitz WHERE person IN ${L}`), q(`DELETE FROM c_nachr WHERE ort IN (SELECT 'k:'||id FROM c_kanaele WHERE team IN ${T}) OR ort IN (SELECT 'c:'||id FROM c_chats WHERE schule=?1)`), q(`DELETE FROM c_gelesen WHERE person IN ${L}`), q(`DELETE FROM c_aktiv WHERE person IN ${L}`),
    q(`DELETE FROM c_abg WHERE aufg IN (SELECT id FROM c_aufg WHERE team IN ${T})`), q(`DELETE FROM c_aufg WHERE team IN ${T}`), q(`DELETE FROM c_notiz WHERE team IN ${T}`), q(`DELETE FROM c_kanaele WHERE team IN ${T}`), q(`DELETE FROM c_mitgl WHERE team IN ${T}`),
    q("DELETE FROM c_chatl WHERE chat IN (SELECT id FROM c_chats WHERE schule=?1)"), q("DELETE FROM c_chats WHERE schule=?1"), q(`DELETE FROM c_post WHERE person IN ${L}`), q("DELETE FROM c_mail WHERE schule=?1"),
    q("DELETE FROM c_terminl WHERE termin IN (SELECT id FROM c_termine WHERE schule=?1)"), q("DELETE FROM c_termine WHERE schule=?1"), q("DELETE FROM c_meldungen WHERE schule=?1"),
    q("DELETE FROM c_stuecke WHERE inhalt IN (SELECT inhalt FROM c_dateien WHERE schule=?1)"), q("DELETE FROM c_dateien WHERE schule=?1"), q("DELETE FROM c_teams WHERE schule=?1"), q("DELETE FROM c_leute WHERE schule=?1"), q("DELETE FROM c_schulen WHERE id=?1"),
  ]);
}

/* ---------- Mail zustellen (sofort oder geplant) ---------- */
const inRegel = (r, m, absender) => { const w = String(r.enth || "").toLowerCase(); if (!w) return false; const f = r.feld === "von" ? absender : r.feld === "betreff" ? m.betreff : m.betreff + " " + absender + " " + ohneTags(m.html); return f.toLowerCase().includes(w); };
async function empfaenger(env, schule, L) {
  const D = env.DB, U = new Set(L.filter((x) => !x.includes(":"))), T = L.filter((x) => x.startsWith("t:")).map((x) => x.slice(2));
  if (T.length) for (const r of (await D.prepare("SELECT DISTINCT person FROM c_mitgl WHERE team IN (SELECT value FROM json_each(?))").bind(JSON.stringify(T)).all()).results) U.add(r.person);
  const S = L.filter((x) => x.startsWith("s:")).map((x) => x.slice(2));
  if (S.length) for (const r of (await D.prepare("SELECT id FROM c_leute WHERE schule=? AND zu=0 AND (? OR rolle IN (SELECT value FROM json_each(?)))").bind(schule, S.includes("alle") ? 1 : 0, JSON.stringify(S.includes("lehr") ? [...S, "leitung"] : S)).all()).results) U.add(r.id);
  return (await D.prepare("SELECT id, einst FROM c_leute WHERE schule=? AND zu=0 AND id IN (SELECT value FROM json_each(?))").bind(schule, JSON.stringify([...U])).all()).results;
}
async function zustellen(env, P, m, auto) {
  const D = env.DB, jetzt = Date.now(), L = await empfaenger(env, P.schule, [...J(m.an, []), ...J(m.cc, []), ...J(m.bcc, [])]), Z = [], abw = [];
  for (const x of L) {
    if (x.id === P.id && L.length > 1) continue; // Gruppenmail: Absender hat sie schon unter „Gesendet“
    const e = J(x.einst, {}), z = { p: x.id, o: "ein", g: 0, s: 0 };
    for (const r of (Array.isArray(e.regeln) ? e.regeln : []).slice(0, 30)) if (inRegel(r, m, P.name)) { if (r.tun === "ordner" && r.ziel) z.o = String(r.ziel).slice(0, 40); else if (r.tun === "loeschen") z.o = "papier"; else if (r.tun === "gelesen") z.g = 1; else if (r.tun === "stern") z.s = 1; }
    if (e.gesperrt?.includes?.(P.id)) z.o = "spam";
    Z.push(z); if (!auto && x.id !== P.id && e.abw?.an && e.abw.text && L.length <= 20 && (!e.abw.von || jetzt >= e.abw.von) && (!e.abw.bis || jetzt <= e.abw.bis) && z.o !== "spam") abw.push([x.id, e.abw]);
  }
  await D.batch([
    D.prepare("INSERT OR IGNORE INTO c_post (mail,person,ordner,gelesen,stern,t) SELECT ?1, json_extract(value,'$.p'), json_extract(value,'$.o'), json_extract(value,'$.g'), json_extract(value,'$.s'), ?2 FROM json_each(?3)").bind(m.id, jetzt, JSON.stringify(Z)),
    D.prepare("UPDATE c_mail SET t=?, ab=0 WHERE id=?").bind(jetzt, m.id),
    D.prepare("DELETE FROM c_post WHERE mail=? AND person=? AND ordner IN ('entwurf','geplant')").bind(m.id, P.id),
    D.prepare("INSERT OR IGNORE INTO c_post (mail,person,ordner,gelesen,t) VALUES (?,?,'gesendet',1,?)").bind(m.id, P.id, jetzt),
  ]);
  await rufDraht(env, P.schule, "klingel", { an: Z.filter((z) => z.o !== "papier" && z.o !== "spam").map((z) => z.p), d: { art: "mail", id: m.id, von: P.id, betreff: m.betreff, wichtig: m.wichtig } });
  for (const [id, a] of abw.slice(0, 5)) {   // Abwesenheit: höchstens eine Antwort pro Absender und Tag
    const r = await D.prepare("INSERT INTO zaehler (k,n,bis) VALUES (?,1,?) ON CONFLICT(k) DO NOTHING RETURNING n").bind(`abw:${id}:${P.id}`, jetzt + TAG).first(); if (!r) continue;
    const Q = await D.prepare("SELECT * FROM c_leute WHERE id=?").bind(id).first(), n = { id: hex(10), an: JSON.stringify([P.id]), cc: "[]", bcc: "[]", betreff: "Abwesend: " + m.betreff.slice(0, 180), html: "<p>" + String(a.text).slice(0, 2000).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]).replace(/\n/g, "<br>") + "</p>", wichtig: 0 };
    await D.prepare("INSERT INTO c_mail (id,schule,faden,von,an,betreff,html,ab,t) VALUES (?,?,?,?,?,?,?,0,?)").bind(n.id, P.schule, m.faden, id, n.an, n.betreff, n.html, jetzt).run(); await zustellen(env, Q, n, true);
  }
  return Z.length;
}

/* Nachricht für den Browser: gelöschte leer, anonyme Umfragen ohne Namen */
function nAus(n, ich) {
  const x = { id: n.id, ort: n.ort, von: n.von, text: n.text, titel: n.titel, antwort: n.antwort, dateien: J(n.dateien, []), reakt: J(n.reakt, {}), extra: J(n.extra, null), erw: J(n.erw, []), pin: n.pin, t: n.t, bearb: n.bearb, weg: n.weg };
  if (n.anz !== undefined) x.anz = n.anz;
  if (n.weg) return { ...x, text: "", titel: "", dateien: [], reakt: {}, extra: null, erw: [] };
  if (x.extra?.typ === "umfrage" && x.extra.anonym) { const st = x.extra.st || {}; x.extra.zahl = (x.extra.opt || []).map((_, i) => Object.values(st).filter((v) => v.includes(i)).length); x.extra.n = Object.keys(st).length; x.extra.st = ich && st[ich] ? { [ich]: st[ich] } : {}; }
  return x;
}

export async function campus(request, env, h) {
  const { ok, bad, seg, m } = h;
  if (!env.DB) return bad("Der Schulserver ist noch nicht eingerichtet.", 503);
  try { return await los(request, env, h, seg[1] || "", m, (o) => ok(o ?? { ok: 1 })); } catch (e) { if (e instanceof Fehler) return bad(e.message, e.s); throw e; }
}

async function los(request, env, h, was, m, ok) {
  const D = env.DB, jetzt = Date.now(), url = new URL(request.url), id = () => hex(10);
  const eine = (q, ...a) => D.prepare(q).bind(...a).first(), alle = async (q, ...a) => (await D.prepare(q).bind(...a).all()).results, tu = (q, ...a) => D.prepare(q).bind(...a).run(), st = (q, ...a) => D.prepare(q).bind(...a);

  if (was === "draht") {   // Verbindung für Sofortmeldungen: nur mit frischer, einmaliger Karte
    if (request.headers.get("Upgrade") !== "websocket" || !/^[0-9a-f]{20}$/.test(url.searchParams.get("s") || "")) nein("Ungültig.", 400);
    return draht(env, url.searchParams.get("s")).fetch("https://k/draht?k=" + encodeURIComponent(url.searchParams.get("k") || ""), request);
  }
  const roh = was === "hoch";
  if (m !== "POST" && !(was === "datei" && m === "GET")) nein("Unbekannte Anfrage.", 404);
  const b = roh || m === "GET" ? {} : await h.body(700000); if (b === null) nein("Das ist zu gross.", 413); if (!b) nein("Ungültige Anfrage.", 400);

  const kennwort = (v) => (/^[0-9a-f]{64}$/.test(v || "") ? v : nein("Ungültiges Kennwort.", 400));
  const hashe = (salz, k) => h.sha("campus|" + salz + "|" + k);
  const name = (v) => { const s = text(v, 80).replace(/\s+/g, " ").trim(); return s.length >= 2 ? s : nein("Bitte einen Namen mit mindestens zwei Zeichen angeben.", 400); };
  const loginOk = (v) => { const s = text(v, 60).trim().toLowerCase(); return /^[a-z0-9][a-z0-9._-]{1,58}$/.test(s) ? s : nein(`Der Anmeldename „${s}“ geht nicht. Erlaubt sind Buchstaben ohne Umlaute, Zahlen, Punkt und Bindestrich.`, 400); };
  const sitzung = async (p, kurz) => { const tok = hex(32), bis = jetzt + (kurz ? 8 * 3600000 : 30 * TAG); await tu("INSERT INTO c_sitz (tok,person,bis) VALUES (?,?,?)", await h.sha("s|" + tok), p, bis); return { tok, bis }; };

  /* ---------- ohne Anmeldung ---------- */
  if (was === "gruenden") {
    if (await h.zuViel("campusneu")) nein("Bitte kurz warten.", 429);
    if (!b.darf) nein("Bitte bestätige, dass du für die Schule handeln darfst.", 400);
    const kurz = text(b.kurz, 20).trim().toLowerCase(); if (!/^[a-z0-9][a-z0-9-]{2,19}$/.test(kurz)) nein("Das Kürzel braucht 3 bis 20 Zeichen: Kleinbuchstaben, Zahlen, Bindestrich.", 400);
    let lic = null, aktiv = jetzt + TEST_TAGE * TAG;
    if (b.lizenz) { const L = await h.verifyLicense(b.lizenz); if (!L || L.abgelaufen || L.t !== "schule") nein("Das ist keine gültige Schullizenz.", 400); lic = await h.licId(L); aktiv = L.x ? new Date(L.x + "T23:59:59Z").getTime() : jetzt + 3650 * TAG; if (await eine("SELECT 1 FROM c_schulen WHERE lic=?", lic)) nein("Mit dieser Lizenz gibt es schon eine Schule.", 409); }
    if ((await eine("SELECT COUNT(*) n FROM c_schulen")).n >= SCHULEN_MAX) nein("Gerade können keine neuen Schulen eröffnet werden. Bitte melde dich beim Betreiber.", 503);
    if (await eine("SELECT 1 FROM c_schulen WHERE kurz=?", kurz)) nein("Dieses Kürzel ist schon vergeben.", 409);
    const s = id(), p = id(), salz = hex(8), nm = name(b.name), lo = loginOk(b.login), pw = await hashe(salz, kennwort(b.kennwort));
    await D.batch([st("INSERT INTO c_schulen (id,name,kurz,lic,t,aktiv) VALUES (?,?,?,?,?,?)", s, name(b.schule), kurz, lic, jetzt, aktiv), st("INSERT INTO c_leute (id,schule,login,name,rolle,salz,hash,neu,t) VALUES (?,?,?,?,'leitung',?,?,0,?)", p, s, lo, nm, salz, pw, jetzt)]);
    return ok(await sitzung(p));
  }
  if (was === "anmelden") {
    const kurz = text(b.schule, 20).trim().toLowerCase(), lo = text(b.login, 60).trim().toLowerCase(), k = `cpw:${kurz}:${lo}`.slice(0, 100);
    const z = await eine("SELECT n FROM zaehler WHERE k=? AND bis>?", k, jetzt); if (z && z.n >= 20) nein("Zu viele falsche Versuche. Bitte in 15 Minuten nochmal, oder lass das Kennwort in der Schule zurücksetzen.", 429);
    const p = await eine("SELECT l.* FROM c_leute l JOIN c_schulen s ON s.id=l.schule WHERE s.kurz=? AND l.login=?", kurz, lo), pw = await hashe(p?.salz || "x", kennwort(b.kennwort));
    if (!p || p.hash !== pw || p.zu) { if (await h.zuViel("campusfehl")) nein("Zu viele falsche Versuche. Bitte kurz warten.", 429); if (p) await tu("INSERT INTO zaehler (k,n,bis) VALUES (?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN bis<?3 THEN 1 ELSE n+1 END, bis=CASE WHEN bis<?3 THEN ?2 ELSE bis END", k, jetzt + 900000, jetzt); nein("Schule, Anmeldename oder Kennwort stimmt nicht.", 401); }
    await tu("DELETE FROM zaehler WHERE k=?", k); return ok({ ...(await sitzung(p.id, b.kurz)), neu: !!p.neu });
  }

  /* ---------- Anmeldung prüfen ---------- */
  const tokRoh = request.headers.get("X-Token") || "", tok = tokRoh && (await h.sha("s|" + tokRoh));
  const P = tok && (await eine("SELECT l.* FROM c_sitz s JOIN c_leute l ON l.id=s.person WHERE s.tok=? AND s.bis>? AND l.zu=0", tok, jetzt)); if (!P) nein("Bitte melde dich neu an.", 401);
  const S = await eine("SELECT * FROM c_schulen WHERE id=?", P.schule), E = { ...EINST, ...J(S.einst, {}) }, ich = P.id, leitung = P.rolle === "leitung", lern = P.rolle === "lern", lehr = !lern;
  const FREI = ["start", "raus", "kennwort", "datei", "lizenz", "meinedaten", "schuleweg", "karte", "nachrichten", "mails", "mail", "aufgaben", "aufgabe", "dateien", "kalender", "faden", "notizen", "merken", "suchen", "noten", "gelesen", "aktiv"];
  if (P.neu && !["start", "raus", "kennwort"].includes(was)) nein("Bitte zuerst ein eigenes Kennwort setzen.", 403);
  if (S.aktiv < jetzt && !FREI.includes(was)) nein("Die Testzeit oder Lizenz der Schule ist abgelaufen. Lesen und Sichern geht weiterhin.", 402);

  const klingeln = (an, d) => rufDraht(env, S.id, "klingel", { an: an && [...new Set(an)], d });
  const teamRecht = async (t, leiten) => { const r = await eine("SELECT m.leitet, t.archiv, t.name, t.einst FROM c_mitgl m JOIN c_teams t ON t.id=m.team WHERE m.team=? AND m.person=?", text(t, 40), ich); if (!r) nein("Du bist nicht in diesem Team.", 403); if (leiten && !r.leitet) nein("Das darf nur, wer das Team leitet."); return r; };
  /* Darf ich diesen Ort lesen oder dort schreiben? Liefert { leitet, team } */
  const ortRecht = async (ort, schreiben) => {
    ort = text(ort, 90); const [a, x, y] = ort.split(":"); if (!x) nein("Unbekannter Ort.", 404);
    if (a === "p") return x === ich ? { leitet: 1 } : nein();
    if (a === "t") { const r = await teamRecht(x); if (schreiben && r.archiv) nein("Dieses Team ist archiviert."); return { ...r, team: x }; }
    if (a === "k") { const k = await eine("SELECT * FROM c_kanaele WHERE id=?", x); if (!k) nein("Diesen Kanal gibt es nicht mehr.", 404); const r = await teamRecht(k.team); if (k.leute && !r.leitet && !J(k.leute, []).includes(ich)) nein("Dieser Kanal ist privat."); if (schreiben && r.archiv) nein("Dieses Team ist archiviert."); if (schreiben === 1 && k.nurlehr && !r.leitet) nein("In diesem Kanal schreiben nur die Leitenden."); return { ...r, team: k.team, kanal: k }; }
    if (a === "c") { const r = await eine("SELECT 1 FROM c_chatl WHERE chat=? AND person=?", x, ich); if (!r) nein("Du bist nicht in diesem Chat."); if (schreiben === 1 && lern && !E.chatLern && !(await eine("SELECT 1 FROM c_chatl c JOIN c_leute l ON l.id=c.person WHERE c.chat=? AND l.rolle<>'lern'", x))) nein("Chats unter Lernenden sind an deiner Schule ausgeschaltet."); return { leitet: 1, chat: x }; }
    if (a === "a" || a === "b") { const g = await eine("SELECT * FROM c_aufg WHERE id=?", x); if (!g) nein("Diese Aufgabe gibt es nicht mehr.", 404); const r = await teamRecht(g.team, schreiben && a === "a"); if (a === "a" && g.entwurf && !r.leitet) nein("Diese Aufgabe gibt es nicht mehr.", 404); if (a === "b" && !r.leitet && y !== ich) nein(); return { ...r, team: g.team, aufg: g }; }
    if (a === "n") { if (x === "neu") return y === ich ? { leitet: 1 } : nein(); const n = await eine("SELECT ort FROM c_nachr WHERE id=? AND weg=0", Number(x) || 0); if (!n) nein("Diese Datei gibt es nicht mehr.", 404); return ortRecht(n.ort); }
    if (a === "m") { if (await eine("SELECT 1 FROM c_post WHERE mail=? AND person=?", x, ich)) return { leitet: 0 }; nein("Diese Mail gibt es nicht."); }
    nein("Unbekannter Ort.", 404);
  };
  const leuteVon = async (ort) => { const [a, x] = ort.split(":"); if (a === "c") return (await alle("SELECT person FROM c_chatl WHERE chat=?", x)).map((r) => r.person); const k = a === "k" ? await eine("SELECT team, leute FROM c_kanaele WHERE id=?", x) : { team: x }; const M = await alle("SELECT person, leitet FROM c_mitgl WHERE team=?", k.team), L = k.leute && J(k.leute, []); return M.filter((r) => !L || r.leitet || L.includes(r.person)).map((r) => r.person); };
  /* Lernende sehen je nach Einstellung nur Lehrpersonen und Leute aus ihren Teams und Chats */
  const sichtbar = async () => lern && E.verzeichnis !== "alle"
    ? alle("SELECT id,name,login,rolle,status,zu FROM c_leute WHERE schule=?1 AND (rolle<>'lern' OR id=?2 OR id IN (SELECT person FROM c_mitgl WHERE team IN (SELECT team FROM c_mitgl WHERE person=?2)) OR id IN (SELECT person FROM c_chatl WHERE chat IN (SELECT chat FROM c_chatl WHERE person=?2)))", S.id, ich)
    : alle("SELECT id,name,login,rolle,status,zu FROM c_leute WHERE schule=?", S.id);
  const kenne = async (L) => { L = [...new Set((Array.isArray(L) ? L : []).map((x) => text(x, 40)))]; const D_ = new Map((await sichtbar()).filter((x) => !x.zu).map((x) => [x.id, x])); for (const x of L) if (!D_.has(x)) nein("Diese Person ist für dich nicht erreichbar."); return L; };
  const inSchule = async (L) => { L = [...new Set((Array.isArray(L) ? L : []).map((x) => text(x, 40)))]; const r = await eine("SELECT COUNT(*) n FROM c_leute WHERE schule=? AND id IN (SELECT value FROM json_each(?))", S.id, JSON.stringify(L)); if (r.n !== L.length) nein("Unbekannte Person.", 400); return L; };
  /* Anhänge: jede Datei muss für mich lesbar sein, danach gehört eine Kopie des Verweises zum Zielort */
  const anhaengen = async (ids, ort) => {
    ids = [...new Set((Array.isArray(ids) ? ids : []).map((x) => text(x, 40)))].slice(0, 10); if (!ids.length) return [];
    const F = await alle("SELECT * FROM c_dateien WHERE schule=? AND fertig=1 AND id IN (SELECT value FROM json_each(?))", S.id, JSON.stringify(ids)); if (F.length !== ids.length) nein("Ein Anhang ist nicht mehr da. Bitte neu anhängen.", 400);
    for (const o of new Set(F.map((f) => f.ort))) await ortRecht(o);
    const N = ids.map((i) => F.find((f) => f.id === i)).map((f) => (f.ort === ort ? { ...f, alt: 1 } : { ...f, id: id() })), neu = N.filter((f) => !f.alt);
    if (neu.length) await tu("INSERT INTO c_dateien (id,schule,ort,name,typ,bytes,inhalt,fertig,von,t) SELECT json_extract(value,'$.id'),?1,?2,json_extract(value,'$.name'),json_extract(value,'$.typ'),json_extract(value,'$.bytes'),json_extract(value,'$.inhalt'),1,?3,?4 FROM json_each(?5)", S.id, ort, ich, jetzt, JSON.stringify(neu));
    return N.map((f) => ({ id: f.id, name: f.name, typ: f.typ, bytes: f.bytes }));
  };
  const melde = async (an, art, ort, ref, t) => { an = [...new Set(an)].filter((x) => x !== ich); if (!an.length) return; await tu("INSERT INTO c_aktiv (person,art,von,ort,ref,text,t) SELECT value,?1,?2,?3,?4,?5,?6 FROM json_each(?7)", art, ich, ort, String(ref), text(t, 160), jetzt, JSON.stringify(an)); await klingeln(an, { art: "aktiv", was: art, von: ich, ort, ref: String(ref), text: text(t, 160) }); };
  const bremse = async (was, max, dauer) => { const r = await eine("INSERT INTO zaehler (k,n,bis) VALUES (?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN bis<?3 THEN 1 ELSE n+1 END, bis=CASE WHEN bis<?3 THEN ?2 ELSE bis END RETURNING n", `c${was}:${ich}`, jetzt + dauer, jetzt); if (r.n > max) nein("Das ging etwas schnell. Bitte kurz warten.", 429); };
  const holN = async (i) => { const n = await eine("SELECT * FROM c_nachr WHERE id=?", Number(i) || 0); if (!n) nein("Diese Nachricht gibt es nicht mehr.", 404); return n; };
  const schreibN = async ({ ort, text: t = "", titel = "", antwort = null, dateien = [], extra = null, erw = [] }) => { const n = await eine("INSERT INTO c_nachr (ort,von,text,titel,antwort,dateien,extra,erw,t) VALUES (?,?,?,?,?,?,?,?,?) RETURNING *", ort, ich, t, titel, antwort, JSON.stringify(dateien), extra && JSON.stringify(extra), JSON.stringify(erw), jetzt); await tu("INSERT INTO c_gelesen (person,ort,nr) VALUES (?,?,?) ON CONFLICT(person,ort) DO UPDATE SET nr=excluded.nr", ich, ort, n.id); return n; };
  const datum = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : null);
  const punkte = (v) => (v === null || v === "" || v === undefined ? null : Number.isFinite(Number(v)) ? Math.min(100000, Math.max(0, Number(v))) : nein("Ungültige Punktzahl.", 400));

  const A = {
    /* ===== Konto ===== */
    async start() {
      const kurzP = { id: ich, name: P.name, login: P.login, rolle: P.rolle, status: P.status, einst: J(P.einst, {}), neu: !!P.neu }, schule = { id: S.id, name: S.name, kurz: S.kurz, aktiv: S.aktiv, einst: E, bytes: S.bytes, max: platzMax(), test: !S.lic };
      if (P.neu) return { ich: kurzP, schule };
      const teams = await alle("SELECT t.*, m.leitet FROM c_mitgl m JOIN c_teams t ON t.id=m.team WHERE m.person=? ORDER BY t.archiv, t.name COLLATE NOCASE", ich), tj = JSON.stringify(teams.map((t) => t.id));
      const [leute, mitgl, kan, chats, chatl, draussen] = await Promise.all([sichtbar(), alle("SELECT team,person,leitet FROM c_mitgl WHERE team IN (SELECT value FROM json_each(?))", tj), alle("SELECT * FROM c_kanaele WHERE team IN (SELECT value FROM json_each(?)) ORDER BY t", tj), alle("SELECT c.* FROM c_chatl l JOIN c_chats c ON c.id=l.chat WHERE l.person=?", ich), alle("SELECT chat,person FROM c_chatl WHERE chat IN (SELECT chat FROM c_chatl WHERE person=?)", ich), rufDraht(env, S.id, "raeume")]);
      const T = teams.map((t) => ({ id: t.id, name: t.name, text: t.text, farbe: t.farbe, archiv: t.archiv, leitet: t.leitet, einst: J(t.einst, {}), code: t.leitet ? t.code : undefined, leute: mitgl.filter((x) => x.team === t.id).map((x) => [x.person, x.leitet]), kanaele: kan.filter((k) => k.team === t.id).map((k) => ({ ...k, leute: J(k.leute, null) })).filter((k) => !k.leute || t.leitet || k.leute.includes(ich)) }));
      const orte = [...T.flatMap((t) => t.kanaele.map((k) => "k:" + k.id)), ...chats.map((c) => "c:" + c.id)];
      const stand = await alle("SELECT j.value ort, (SELECT MAX(id) FROM c_nachr WHERE ort=j.value) letzte, (SELECT COUNT(*) FROM (SELECT 1 FROM c_nachr n WHERE n.ort=j.value AND n.von<>?1 AND n.weg=0 AND n.id>COALESCE((SELECT nr FROM c_gelesen g WHERE g.person=?1 AND g.ort=j.value),0) LIMIT 99)) neu FROM json_each(?2) j", ich, JSON.stringify(orte));
      const letzte = await alle("SELECT * FROM c_nachr WHERE id IN (SELECT value FROM json_each(?))", JSON.stringify(stand.filter((x) => x.ort[0] === "c" && x.letzte).map((x) => x.letzte)));
      const mail = await alle("SELECT ordner, COUNT(*) n FROM c_post WHERE person=? AND gelesen=0 GROUP BY ordner", ich), akt = await eine("SELECT COUNT(*) n FROM c_aktiv WHERE person=? AND neu=1", ich);
      return { ich: kurzP, schule, leute, teams: T, chats: chats.map((c) => ({ id: c.id, name: c.name, leute: chatl.filter((x) => x.chat === c.id).map((x) => x.person), t: c.t, letzte: letzte.filter((n) => n.ort === "c:" + c.id).map((n) => nAus(n, ich))[0] })), neu: Object.fromEntries(stand.map((x) => [x.ort, x.neu])), mail: Object.fromEntries(mail.map((x) => [x.ordner, x.n])), aktiv: akt.n, online: draussen.online || [], raeume: Object.fromEntries(Object.entries(draussen.raeume || {}).filter(([o]) => orte.includes(o))), meldungen: leitung ? (await eine("SELECT COUNT(*) n FROM c_meldungen WHERE schule=? AND fertig=0", S.id)).n : 0, jetzt };
    },
    async karte() { const r = await rufDraht(env, S.id, "karte", { uid: ich }); if (!r.k) nein("Sofortmeldungen sind gerade nicht erreichbar.", 503); return { k: r.k, s: S.id }; },
    async raus() { await tu("DELETE FROM c_sitz WHERE tok=?", tok); if (b.ueberall) { await tu("DELETE FROM c_sitz WHERE person=?", ich); await rufDraht(env, S.id, "raus", { uid: ich }); } },
    async kennwort() { if (!P.neu && P.hash !== (await hashe(P.salz, kennwort(b.alt)))) { await bremse("pwalt", 10, 900000); nein("Das bisherige Kennwort stimmt nicht.", 403); } const salz = hex(8), neu = await hashe(P.salz, kennwort(b.neu)); if (neu === P.hash) nein("Bitte wähle ein anderes Kennwort als bisher.", 400); await D.batch([st("UPDATE c_leute SET salz=?, hash=?, neu=0 WHERE id=?", salz, await hashe(salz, b.neu), ich), st("DELETE FROM c_sitz WHERE person=? AND tok<>?", ich, tok)]); },
    async einst() { const s = JSON.stringify(b.einst && typeof b.einst === "object" ? b.einst : {}); if (s.length > 30000) nein("Zu viele Einstellungen.", 413); await tu("UPDATE c_leute SET einst=? WHERE id=?", s, ich); },
    async status() { const s = text(b.status, 80); await tu("UPDATE c_leute SET status=? WHERE id=?", s, ich); await klingeln(null, { art: "status", uid: ich, status: s }); },
    async meinedaten() { const [n, ma, ab, te, mi] = await Promise.all([alle("SELECT id,ort,titel,text,t FROM c_nachr WHERE von=? AND weg=0 ORDER BY id DESC LIMIT 5000", ich), alle("SELECT betreff,html,an,cc,t FROM c_mail WHERE von=? ORDER BY t DESC LIMIT 2000", ich), alle("SELECT g.titel, a.text, a.ab, a.punkte, a.rueck, a.zurueck FROM c_abg a JOIN c_aufg g ON g.id=a.aufg WHERE a.person=?", ich), alle("SELECT titel,ort,text,start,ende FROM c_termine WHERE von=?", ich), alle("SELECT t.name FROM c_mitgl m JOIN c_teams t ON t.id=m.team WHERE m.person=?", ich)]); return { konto: { name: P.name, login: P.login, rolle: P.rolle, seit: P.t, einst: J(P.einst, {}) }, teams: mi.map((x) => x.name), nachrichten: n, mails: ma, abgaben: ab.map((x) => (x.zurueck ? x : { ...x, punkte: undefined, rueck: undefined })), termine: te }; },

    /* ===== Verwaltung (Leitung) ===== */
    async leute() { if (!leitung) nein(); return { leute: await alle("SELECT id,login,name,rolle,zu,neu,t FROM c_leute WHERE schule=? ORDER BY name COLLATE NOCASE", S.id) }; },
    async leuteneu() {
      if (!leitung) nein(); const L = Array.isArray(b.leute) ? b.leute : []; if (!L.length || L.length > 200) nein("Bitte 1 bis 200 Personen auf einmal.", 400);
      const n = (await eine("SELECT COUNT(*) n FROM c_leute WHERE schule=?", S.id)).n, max = S.lic ? LEUTE_MAX : TEST_LEUTE; if (n + L.length > max) nein(S.lic ? `Höchstens ${max} Personen pro Schule.` : `In der Testzeit sind höchstens ${max} Personen möglich.`, 402);
      const N = []; for (const x of L) { const salz = hex(8); N.push({ id: id(), login: loginOk(x.login), name: name(x.name), rolle: ROLLEN.includes(x.rolle) ? x.rolle : "lern", salz, hash: await hashe(salz, kennwort(x.kennwort)) }); }
      if (new Set(N.map((x) => x.login)).size !== N.length) nein("Ein Anmeldename kommt doppelt vor.", 400);
      const da = await alle("SELECT login FROM c_leute WHERE schule=? AND login IN (SELECT value FROM json_each(?))", S.id, JSON.stringify(N.map((x) => x.login))); if (da.length) nein("Schon vergeben: " + da.map((x) => x.login).join(", "), 409);
      await tu("INSERT INTO c_leute (id,schule,login,name,rolle,salz,hash,neu,t) SELECT json_extract(value,'$.id'),?1,json_extract(value,'$.login'),json_extract(value,'$.name'),json_extract(value,'$.rolle'),json_extract(value,'$.salz'),json_extract(value,'$.hash'),1,?2 FROM json_each(?3)", S.id, jetzt, JSON.stringify(N));
      return { leute: N.map((x) => ({ id: x.id, login: x.login })) };
    },
    async person() {
      if (!leitung) nein(); const q = await eine("SELECT * FROM c_leute WHERE id=? AND schule=?", text(b.id, 40), S.id); if (!q) nein("Unbekannte Person.", 404);
      const letzte = async () => { if (q.rolle === "leitung" && (await eine("SELECT COUNT(*) n FROM c_leute WHERE schule=? AND rolle='leitung' AND zu=0 AND id<>?", S.id, q.id)).n < 1) nein("Es braucht mindestens eine aktive Person in der Leitung.", 409); };
      const trenne = async () => { await tu("DELETE FROM c_sitz WHERE person=?", q.id); await rufDraht(env, S.id, "raus", { uid: q.id }); };
      if (b.tun === "aendern") { const r = ROLLEN.includes(b.rolle) ? b.rolle : q.rolle; if (r !== "leitung") await letzte(); await tu("UPDATE c_leute SET name=?, rolle=? WHERE id=?", name(b.name), r, q.id); }
      else if (b.tun === "sperren") { if (b.zu) await letzte(); await tu("UPDATE c_leute SET zu=? WHERE id=?", b.zu ? 1 : 0, q.id); if (b.zu) await trenne(); }
      else if (b.tun === "kennwort") { const salz = hex(8); await tu("UPDATE c_leute SET salz=?, hash=?, neu=1 WHERE id=?", salz, await hashe(salz, kennwort(b.kennwort)), q.id); await tu("DELETE FROM zaehler WHERE k=?", `cpw:${S.kurz}:${q.login}`.slice(0, 100)); await trenne(); }
      else if (b.tun === "loeschen") { await letzte(); await trenne(); await D.batch(["c_mitgl", "c_chatl", "c_gelesen", "c_aktiv", "c_post", "c_abg", "c_terminl"].map((t) => st(`DELETE FROM ${t} WHERE person=?`, q.id)).concat([st("DELETE FROM c_notiz WHERE bereich='privat' AND person=?", q.id), st("DELETE FROM c_dateien WHERE ort=? OR (ort LIKE 'b:%' AND von=?)", "p:" + q.id, q.id), st("DELETE FROM c_termine WHERE von=? AND team=''", q.id), st("DELETE FROM c_mail WHERE von=? AND NOT EXISTS (SELECT 1 FROM c_post p WHERE p.mail=c_mail.id)", q.id), st("DELETE FROM c_leute WHERE id=?", q.id)])); }
      else nein("Unbekannt.", 400);
    },
    async schule() { if (!leitung) nein(); const e = { chatLern: !!b.einst?.chatLern, anrufLern: !!b.einst?.anrufLern, verzeichnis: b.einst?.verzeichnis === "alle" ? "alle" : "team", loeschenLern: !!b.einst?.loeschenLern }; await tu("UPDATE c_schulen SET name=?, einst=? WHERE id=?", name(b.name), JSON.stringify(e), S.id); await klingeln(null, { art: "neu" }); },
    async lizenz() { if (!leitung) nein(); const L = await h.verifyLicense(b.lizenz); if (!L || L.abgelaufen || L.t !== "schule") nein("Das ist keine gültige Schullizenz.", 400); const l = await h.licId(L), x = await eine("SELECT id FROM c_schulen WHERE lic=?", l); if (x && x.id !== S.id) nein("Diese Lizenz gehört schon zu einer anderen Schule.", 409); await tu("UPDATE c_schulen SET lic=?, aktiv=? WHERE id=?", l, L.x ? new Date(L.x + "T23:59:59Z").getTime() : jetzt + 3650 * TAG, S.id); },
    async schuleweg() { if (!leitung) nein(); if (b.name !== S.name) nein("Der Name stimmt nicht.", 400); if (P.hash !== (await hashe(P.salz, kennwort(b.kennwort)))) { await bremse("pwalt", 10, 900000); nein("Das Kennwort stimmt nicht.", 403); } await schuleWeg(env, S.id); },
    async meldungen() { if (!leitung) nein(); if (b.fertig) await tu("UPDATE c_meldungen SET fertig=1 WHERE id=? AND schule=?", Number(b.fertig), S.id); if (b.entfernen) { const r = await eine("SELECT nachr FROM c_meldungen WHERE id=? AND schule=?", Number(b.entfernen), S.id); if (r) { const n = await eine("UPDATE c_nachr SET weg=1, text='', titel='', extra=NULL, dateien='[]' WHERE id=? RETURNING *", r.nachr); await tu("UPDATE c_meldungen SET fertig=1 WHERE nachr=? AND schule=?", r.nachr, S.id); if (n) { await tu("DELETE FROM c_dateien WHERE ort=?", "n:" + n.id); await klingeln(await leuteVon(n.ort), { art: "nu", n: nAus(n) }); } } } return { meldungen: await alle("SELECT * FROM c_meldungen WHERE schule=? ORDER BY fertig, id DESC LIMIT 100", S.id) }; },
    async teamsalle() { if (!leitung) nein(); return { teams: await alle("SELECT t.id,t.name,t.farbe,t.archiv,(SELECT COUNT(*) FROM c_mitgl m WHERE m.team=t.id) n,(SELECT COUNT(*) FROM c_mitgl m WHERE m.team=t.id AND m.leitet=1) l FROM c_teams t WHERE t.schule=? ORDER BY t.name COLLATE NOCASE", S.id) }; },

    /* ===== Teams und Kanäle ===== */
    async teamneu() {
      if (lern) nein("Teams eröffnen Lehrpersonen und die Leitung."); await bremse("team", 30, 3600000); const L = await inSchule((b.leute || []).slice(0, 300)), t = id(), k = id(), f = /^#[0-9a-f]{6}$/i.test(b.farbe) ? b.farbe : "#6d5ae6";
      await D.batch([st("INSERT INTO c_teams (id,schule,name,text,farbe,code,t) VALUES (?,?,?,?,?,?,?)", t, S.id, name(b.name), text(b.text, 300), f, code(8), jetzt), st("INSERT INTO c_kanaele (id,team,name,t) VALUES (?,?,'Allgemein',?)", k, t, jetzt), st("INSERT INTO c_mitgl (team,person,leitet) VALUES (?,?,1)", t, ich), st("INSERT OR IGNORE INTO c_mitgl (team,person,leitet) SELECT ?1,l.id,l.rolle<>'lern' FROM c_leute l WHERE l.id IN (SELECT value FROM json_each(?2))", t, JSON.stringify(L))]);
      await melde(L, "team", "t:" + t, t, name(b.name)); await klingeln(L, { art: "neu" }); return { id: t, kanal: k };
    },
    async teambei() { await bremse("code", 15, 600000); const t = await eine("SELECT * FROM c_teams WHERE code=? AND schule=? AND archiv=0", text(b.code, 20).trim().toLowerCase(), S.id); if (!t) nein("Diesen Code gibt es nicht.", 404); await tu("INSERT OR IGNORE INTO c_mitgl (team,person,leitet) VALUES (?,?,0)", t.id, ich); await tu("INSERT OR IGNORE INTO c_gelesen (person,ort,nr) SELECT ?1,'k:'||k.id,COALESCE((SELECT MAX(id) FROM c_nachr WHERE ort='k:'||k.id),0) FROM c_kanaele k WHERE k.team=?2", ich, t.id); await klingeln(await leuteVon("t:" + t.id), { art: "neu" }); return { id: t.id }; },
    async team() {
      const t = text(b.id, 40), da = await eine("SELECT * FROM c_teams WHERE id=? AND schule=?", t, S.id); if (!da) nein("Dieses Team gibt es nicht.", 404);
      if (b.tun === "verlassen") { const r = await teamRecht(t); if (r.leitet && (await eine("SELECT COUNT(*) n FROM c_mitgl WHERE team=? AND leitet=1", t)).n < 2) nein("Gib zuerst jemand anderem die Leitung.", 409); await tu("DELETE FROM c_mitgl WHERE team=? AND person=?", t, ich); await klingeln(await leuteVon("t:" + t), { art: "neu" }); return; }
      if (!leitung) await teamRecht(t, true); const vorher = await leuteVon("t:" + t);
      if (b.tun === "aendern") await tu("UPDATE c_teams SET name=?, text=?, farbe=?, einst=? WHERE id=?", name(b.name), text(b.text, 300), /^#[0-9a-f]{6}$/i.test(b.farbe) ? b.farbe : da.farbe, JSON.stringify({ bild: text(b.einst?.bild, 8), kanalLern: !!b.einst?.kanalLern }), t);
      else if (b.tun === "code") await tu("UPDATE c_teams SET code=? WHERE id=?", code(8), t);
      else if (b.tun === "archiv") await tu("UPDATE c_teams SET archiv=? WHERE id=?", b.an ? 1 : 0, t);
      else if (b.tun === "dazu") { const L = await inSchule((b.leute || []).slice(0, 300)); if (!leitung) await kenne(L); await D.batch([st("INSERT OR IGNORE INTO c_mitgl (team,person,leitet) SELECT ?1,l.id,l.rolle<>'lern' FROM c_leute l WHERE l.id IN (SELECT value FROM json_each(?2))", t, JSON.stringify(L)), st("INSERT OR IGNORE INTO c_gelesen (person,ort,nr) SELECT j.value,'k:'||k.id,COALESCE((SELECT MAX(id) FROM c_nachr WHERE ort='k:'||k.id),0) FROM c_kanaele k, json_each(?2) j WHERE k.team=?1", t, JSON.stringify(L))]); await melde(L.filter((x) => !vorher.includes(x)), "team", "t:" + t, t, da.name); vorher.push(...L); }
      else if (b.tun === "leitet" || b.tun === "weg") { const p = text(b.person, 40); if (!(b.tun === "leitet" && b.an) && (await eine("SELECT COUNT(*) n FROM c_mitgl WHERE team=? AND leitet=1 AND person<>?", t, p)).n < 1) nein("Es braucht mindestens eine leitende Person.", 409); if (b.tun === "weg") await tu("DELETE FROM c_mitgl WHERE team=? AND person=?", t, p); else await tu("UPDATE c_mitgl SET leitet=? WHERE team=? AND person=?", b.an ? 1 : 0, t, p); }
      else if (b.tun === "loeschen") { if (b.name !== da.name) nein("Der Name stimmt nicht.", 400); const K = "(SELECT 'k:'||id FROM c_kanaele WHERE team=?1)", G = "(SELECT id FROM c_aufg WHERE team=?1)"; await D.batch([st(`DELETE FROM c_dateien WHERE ort='t:'||?1 OR ort IN (SELECT 'n:'||id FROM c_nachr WHERE ort IN ${K}) OR ort IN (SELECT 'a:'||id FROM c_aufg WHERE team=?1) OR (ort LIKE 'b:%' AND substr(ort,3,20) IN ${G})`, t), st(`DELETE FROM c_nachr WHERE ort IN ${K}`, t), st(`DELETE FROM c_gelesen WHERE ort IN ${K}`, t), st(`DELETE FROM c_abg WHERE aufg IN ${G}`, t), ...["c_aufg", "c_notiz", "c_termine", "c_kanaele", "c_mitgl"].map((x) => st(`DELETE FROM ${x} WHERE team=?`, t)), st("DELETE FROM c_teams WHERE id=?", t)]); }
      else nein("Unbekannt.", 400);
      await klingeln(vorher, { art: "neu" });
    },
    async kanal() {
      const t = text(b.team, 40), r = await teamRecht(t); if (!r.leitet && !(b.tun === "neu" && J(r.einst, {}).kanalLern)) nein("Kanäle verwalten die Leitenden."); const M = await leuteVon("t:" + t);
      const priv = Array.isArray(b.leute) ? JSON.stringify([...new Set([...b.leute.map(String).filter((x) => M.includes(x)), ich])]) : null, nm = () => { const s = text(b.name, 50).trim(); return s || nein("Bitte einen Namen angeben.", 400); }; let neu;
      if (b.tun === "neu") { if ((await eine("SELECT COUNT(*) n FROM c_kanaele WHERE team=?", t)).n >= 40) nein("Höchstens 40 Kanäle pro Team.", 409); neu = id(); await tu("INSERT INTO c_kanaele (id,team,name,nurlehr,leute,t) VALUES (?,?,?,?,?,?)", neu, t, nm(), b.nurlehr && r.leitet ? 1 : 0, priv, jetzt); }
      else { const k = await eine("SELECT * FROM c_kanaele WHERE id=? AND team=?", text(b.id, 40), t); if (!k) nein("Diesen Kanal gibt es nicht mehr.", 404); if (b.tun === "aendern") await tu("UPDATE c_kanaele SET name=?, nurlehr=?, leute=? WHERE id=?", nm(), b.nurlehr ? 1 : 0, priv, k.id); else if (b.tun === "loeschen") { if ((await eine("SELECT COUNT(*) n FROM c_kanaele WHERE team=?", t)).n < 2) nein("Der letzte Kanal bleibt.", 409); await D.batch([st("DELETE FROM c_dateien WHERE ort IN (SELECT 'n:'||id FROM c_nachr WHERE ort=?)", "k:" + k.id), st("DELETE FROM c_nachr WHERE ort=?", "k:" + k.id), st("DELETE FROM c_gelesen WHERE ort=?", "k:" + k.id), st("DELETE FROM c_kanaele WHERE id=?", k.id)]); } else nein("Unbekannt.", 400); }
      await klingeln(M, { art: "neu" }); return { id: neu };
    },
    async chatneu() {
      const L = (await kenne((b.leute || []).slice(0, 50))).filter((x) => x !== ich); if (!L.length) nein("Bitte wähle jemanden aus.", 400);
      if (lern && !E.chatLern && !(await eine("SELECT 1 FROM c_leute WHERE rolle<>'lern' AND id IN (SELECT value FROM json_each(?)) LIMIT 1", JSON.stringify(L)))) nein("Chats unter Lernenden sind an deiner Schule ausgeschaltet.");
      const paar = L.length === 1 && !b.name ? [ich, L[0]].sort().join("|") : null; if (paar) { const c = await eine("SELECT id FROM c_chats WHERE paar=?", paar); if (c) return { id: c.id }; }
      await bremse("chat", 40, 3600000); const c = id(); await D.batch([st("INSERT INTO c_chats (id,schule,name,paar,t) VALUES (?,?,?,?,?)", c, S.id, text(b.name, 60), paar, jetzt), st("INSERT INTO c_chatl (chat,person) SELECT ?1,value FROM json_each(?2)", c, JSON.stringify([ich, ...L]))]); await klingeln(L, { art: "neu" }); return { id: c };
    },
    async chat() { const c = await eine("SELECT * FROM c_chats WHERE id=?", text(b.id, 40)); if (!c) nein("Diesen Chat gibt es nicht.", 404); await ortRecht("c:" + c.id); if (c.paar) nein("Das geht nur bei Gruppen.", 400); const vor = await leuteVon("c:" + c.id); if (b.tun === "name") await tu("UPDATE c_chats SET name=? WHERE id=?", text(b.name, 60), c.id); else if (b.tun === "dazu") { const L = await kenne((b.leute || []).slice(0, 50)); if (new Set([...vor, ...L]).size > 50) nein("Höchstens 50 Personen pro Gruppe.", 400); await tu("INSERT OR IGNORE INTO c_chatl (chat,person) SELECT ?1,value FROM json_each(?2)", c.id, JSON.stringify(L)); vor.push(...L); } else if (b.tun === "verlassen") { await tu("DELETE FROM c_chatl WHERE chat=? AND person=?", c.id, ich); } else nein("Unbekannt.", 400); await klingeln(vor, { art: "neu" }); },

    /* ===== Nachrichten ===== */
    async nachrichten() {
      const ort = text(b.ort, 60); if (!/^[kc]:/.test(ort)) nein("Unbekannter Ort.", 404); await ortRecht(ort); const vor = Number(b.vor) || 9e15;
      if (b.pin) return { L: (await alle("SELECT * FROM c_nachr WHERE ort=? AND pin=1 AND weg=0 ORDER BY id DESC LIMIT 50", ort)).map((n) => nAus(n, ich)) };
      if (ort[0] === "c") return { L: (await alle("SELECT * FROM c_nachr WHERE ort=? AND id<? ORDER BY id DESC LIMIT 50", ort, vor)).reverse().map((n) => nAus(n, ich)) };
      const H = (await alle("SELECT n.*, (SELECT COUNT(*) FROM c_nachr a WHERE a.ort=n.ort AND a.antwort=n.id AND a.weg=0) anz FROM c_nachr n WHERE n.ort=? AND n.antwort IS NULL AND n.id<? ORDER BY n.id DESC LIMIT 25", ort, vor)).reverse();
      const R = await alle("SELECT * FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY antwort ORDER BY id DESC) rn FROM c_nachr WHERE ort=?1 AND antwort IN (SELECT value FROM json_each(?2)) AND weg=0) WHERE rn<=3 ORDER BY id", ort, JSON.stringify(H.map((n) => n.id)));
      return { L: H.map((n) => ({ ...nAus(n, ich), antw: R.filter((r) => r.antwort === n.id).map((r) => nAus(r, ich)) })) };
    },
    async faden() { const n = await holN(b.id); await ortRecht(n.ort); return { n: nAus(n, ich), L: (await alle("SELECT * FROM c_nachr WHERE ort=? AND antwort=? ORDER BY id LIMIT 500", n.ort, n.id)).map((x) => nAus(x, ich)) }; },
    async schreiben() {
      const ort = text(b.ort, 60); if (!/^[kc]:/.test(ort)) nein("Unbekannter Ort.", 404); const R = await ortRecht(ort, b.antwort ? 2 : 1); await bremse("nachr", 40, 60000);
      const t = text(b.text, 8000).trim(); let ex = null, wurzel = null;
      if (b.antwort) { const w = await holN(b.antwort); if (w.ort !== ort) nein("Unbekannte Nachricht.", 400); wurzel = ort[0] === "k" ? w.antwort || w.id : w.id; }
      if (b.umfrage) { const o = (b.umfrage.opt || []).map((x) => text(x, 120).trim()).filter(Boolean).slice(0, 12); if (o.length < 2 || !text(b.umfrage.frage, 300).trim()) nein("Eine Umfrage braucht eine Frage und zwei Antworten.", 400); ex = { typ: "umfrage", frage: text(b.umfrage.frage, 300).trim(), opt: o, mehr: !!b.umfrage.mehr, anonym: !!b.umfrage.anonym, st: {} }; }
      else if (b.wichtig && R.leitet && ort[0] === "k") ex = { typ: "wichtig" };
      if (!t && !ex && !b.dateien?.length) nein("Die Nachricht ist leer.", 400);
      const L = await leuteVon(ort), an = (Array.isArray(b.erw) ? b.erw.map(String) : []), all = an.includes("alle") && R.leitet; const erw = all ? ["alle"] : an.filter((x) => L.includes(x)).slice(0, 50);
      const vorlaeufig = await anhaengen(b.dateien, "n:neu:" + ich), n = await schreibN({ ort, text: t, titel: text(b.titel, 150).trim(), antwort: wurzel, dateien: vorlaeufig, extra: ex, erw });
      if (vorlaeufig.length) await tu("UPDATE c_dateien SET ort=? WHERE id IN (SELECT value FROM json_each(?))", "n:" + n.id, JSON.stringify(vorlaeufig.map((f) => f.id)));
      await klingeln(L, { art: "n", n: nAus(n) }); if (erw.length) await melde(all ? L : erw, "erw", ort, wurzel || n.id, t || n.titel);
      if (wurzel && ort[0] === "k") { const w = await eine("SELECT von FROM c_nachr WHERE id=?", wurzel); if (!all && !erw.includes(w.von) && L.includes(w.von)) await melde([w.von], "antwort", ort, wurzel, t); }
      return { n: nAus(n, ich) };
    },
    async nachricht() {
      const n = await holN(b.id), R = await ortRecht(n.ort); if (n.weg) nein("Diese Nachricht wurde gelöscht.", 404);
      if (b.tun === "gefuehl") { const e = [...new Set((b.e || []).map((x) => text(x, 12)))].slice(0, 5), war = J(n.reakt, {})[ich] || []; const x = await eine("UPDATE c_nachr SET reakt=" + (e.length ? "json_set(reakt,?1,json(?2))" : "json_remove(reakt,?1)") + " WHERE id=" + (e.length ? "?3" : "?2") + " RETURNING *", ...(e.length ? [`$."${ich}"`, JSON.stringify(e), n.id] : [`$."${ich}"`, n.id])); if (e.length > war.length && n.von !== ich) await melde([n.von], "gefuehl", n.ort, n.antwort || n.id, e[e.length - 1] + " " + n.text.slice(0, 100)); return nZeigen(x); }
      if (b.tun === "stimme") { const x0 = J(n.extra, null); if (x0?.typ !== "umfrage" || x0.zu) nein("Diese Umfrage ist geschlossen.", 400); const v = [...new Set((b.wahl || []).map(Number))].filter((i) => Number.isInteger(i) && i >= 0 && i < x0.opt.length).slice(0, x0.mehr ? 12 : 1); return nZeigen(await eine("UPDATE c_nachr SET extra=json_set(extra,?,json(?)) WHERE id=? RETURNING *", `$.st."${ich}"`, JSON.stringify(v), n.id)); }
      if (b.tun === "umfragezu") { if (n.von !== ich && !(R.leitet && n.ort[0] === "k")) nein(); if (J(n.extra, null)?.typ !== "umfrage") nein("Das ist keine Umfrage.", 400); return nZeigen(await eine("UPDATE c_nachr SET extra=json_set(extra,'$.zu',1) WHERE id=? RETURNING *", n.id)); }
      if (b.tun === "aendern") { if (n.von !== ich) nein("Du kannst nur eigene Nachrichten ändern."); await ortRecht(n.ort, 2); const t = text(b.text, 8000).trim(); if (!t) nein("Die Nachricht ist leer.", 400); return nZeigen(await eine("UPDATE c_nachr SET text=?, titel=?, bearb=? WHERE id=? RETURNING *", t, text(b.titel ?? n.titel, 150), jetzt, n.id)); }
      if (b.tun === "loeschen") { if (!(n.von === ich && (lehr || E.loeschenLern)) && !(R.leitet && n.ort[0] === "k")) nein("Du kannst diese Nachricht nicht löschen."); await tu("DELETE FROM c_dateien WHERE ort=?", "n:" + n.id); return nZeigen(await eine("UPDATE c_nachr SET weg=1, text='', titel='', dateien='[]', extra=NULL, pin=0 WHERE id=? RETURNING *", n.id)); }
      if (b.tun === "pin") { if (!R.leitet) nein(); return nZeigen(await eine("UPDATE c_nachr SET pin=? WHERE id=? RETURNING *", b.an ? 1 : 0, n.id)); }
      if (b.tun === "melden") { await bremse("meld", 10, 3600000); await tu("INSERT INTO c_meldungen (schule,von,nachr,text,wer,grund,t) VALUES (?,?,?,?,?,?,?)", S.id, ich, n.id, text((n.titel ? n.titel + ": " : "") + n.text || J(n.dateien, []).map((f) => f.name).join(", "), 1000), n.von, text(b.grund, 500), jetzt); const L = (await alle("SELECT id FROM c_leute WHERE schule=? AND rolle='leitung' AND zu=0", S.id)).map((x) => x.id); await klingeln(L, { art: "meldung" }); return {}; }
      nein("Unbekannt.", 400);
    },
    async gelesen() { const ort = text(b.ort, 60); await ortRecht(ort); await tu("INSERT INTO c_gelesen (person,ort,nr) VALUES (?1,?2,?3) ON CONFLICT(person,ort) DO UPDATE SET nr=MAX(nr,?3)", ich, ort, Number(b.nr) || 0); if (ort[0] === "c") { const L = await leuteVon(ort); if (L.length <= 10) await klingeln(L.filter((x) => x !== ich), { art: "gelesen", ort, uid: ich, nr: Number(b.nr) || 0 }); } },
    async stand() { const ort = text(b.ort, 60); if (ort[0] !== "c") nein(); await ortRecht(ort); return { L: Object.fromEntries((await alle("SELECT person,nr FROM c_gelesen WHERE ort=?", ort)).map((x) => [x.person, x.nr])) }; },
    async merken() { const L = (b.ids || []).map(Number).filter(Boolean).slice(0, 200), N = await alle("SELECT * FROM c_nachr WHERE weg=0 AND id IN (SELECT value FROM json_each(?))", JSON.stringify(L)), O = await meineOrte(); return { L: N.filter((n) => O.has(n.ort)).map((n) => nAus(n, ich)) }; },
    async suchen() { const w = text(b.w, 80).trim(); if (w.length < 2) return { n: [], d: [] }; const O = [...(await meineOrte())], l = w.toLowerCase(); await bremse("suche", 60, 60000); return { n: (await alle("SELECT * FROM c_nachr WHERE ort IN (SELECT value FROM json_each(?1)) AND weg=0 AND (instr(lower(text),?2) OR instr(lower(titel),?2)) ORDER BY id DESC LIMIT 60", JSON.stringify(O), l)).map((n) => nAus(n, ich)), d: await alle("SELECT id,ort,name,typ,bytes,von,t FROM c_dateien WHERE fertig=1 AND ort IN (SELECT 't:'||team FROM c_mitgl WHERE person=?) AND instr(lower(name),?) ORDER BY t DESC LIMIT 30", ich, l) }; },
    async aktiv() { const L = await alle("SELECT * FROM c_aktiv WHERE person=? ORDER BY id DESC LIMIT 60", ich); if (b.gelesen) await tu("UPDATE c_aktiv SET neu=0 WHERE person=? AND neu=1", ich); return { L }; },
    async anruf() {
      const ort = text(b.ort, 60), T = ort.startsWith("e:") ? await terminRecht(ort.slice(2)) : null; const R = T || (/^[kc]:/.test(ort) ? await ortRecht(ort, 2) : nein("Unbekannter Ort.", 404)), da = (await rufDraht(env, S.id, "raeume")).raeume?.[ort] || 0;
      if (!da && lern && !E.anrufLern) nein("Anrufe starten an deiner Schule nur Lehrpersonen. Du kannst beitreten, sobald einer läuft."); const leitet = ort[0] === "k" ? !!R.leitet : lehr;
      const r = await rufDraht(env, S.id, "rein", { uid: ich, c: text(b.c, 20), raum: ort, leitet }); if (r.fehler) nein(r.fehler, 409); if (!r.da) nein("Anrufe sind gerade nicht erreichbar.", 503);
      if (!da) { const L = T ? T.L : await leuteVon(ort); await klingeln(L.filter((x) => x !== ich), { art: "anruf", ort, von: ich, still: ort[0] !== "c" }); if (!T) await klingeln(L, { art: "n", n: nAus(await schreibN({ ort, extra: { typ: "anruf" } })) }); }
      let ice = [{ urls: "stun:stun.cloudflare.com:3478" }]; if (env.TURN_ID && env.TURN_TOKEN) { try { const q = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_ID}/credentials/generate-ice-servers`, { method: "POST", headers: { Authorization: "Bearer " + env.TURN_TOKEN, "Content-Type": "application/json" }, body: '{"ttl":14400}' }); if (q.ok) { const j = await q.json(); ice = [].concat(j.iceServers); } } catch {} }
      return { da: r.da, ice, leitet };
    },

    /* ===== Dateien ===== */
    async dateien() { const t = text(b.team, 40); await teamRecht(t); return { L: [...await alle("SELECT id,ordner,name,typ,bytes,von,t FROM c_dateien WHERE ort=? AND fertig=1 ORDER BY name COLLATE NOCASE LIMIT 2000", "t:" + t), ...(b.kanal && (await ortRecht("k:" + text(b.kanal, 40))).team === t ? await alle("SELECT f.id,'' ordner,f.name,f.typ,f.bytes,f.von,f.t,1 n FROM c_dateien f WHERE f.fertig=1 AND f.ort IN (SELECT 'n:'||id FROM c_nachr WHERE ort=? AND weg=0) ORDER BY f.t DESC LIMIT 500", "k:" + text(b.kanal, 40)) : [])] }; },
    async dateibewegen() {
      const f = await eine("SELECT * FROM c_dateien WHERE id=? AND schule=?", text(b.id, 40), S.id); if (!f) nein("Diese Datei gibt es nicht mehr.", 404); const R = await ortRecht(f.ort, 2); if (f.ort[0] !== "t" && f.ort[0] !== "p") nein();
      if (b.tun === "loeschen") { if (f.von !== ich && !R.leitet) nein("Löschen darf nur, wer die Datei hochgeladen hat oder das Team leitet."); await tu("DELETE FROM c_dateien WHERE id=?", f.id); await inhaltAufraeumen(env); }
      else if (b.tun === "aendern") { if (f.von !== ich && !R.leitet) nein(); await tu("UPDATE c_dateien SET name=?, ordner=? WHERE id=?", text(b.name || f.name, 150).trim() || f.name, text(b.ordner ?? f.ordner, 100), f.id); } else nein("Unbekannt.", 400);
      if (f.ort[0] === "t") await klingeln(await leuteVon(f.ort), { art: "dateien", team: f.ort.slice(2) });
    },
    async insteam() { const t = text(b.team, 40), o = "t:" + t; await ortRecht(o, 1); const N = await anhaengen(b.dateien, o); if (b.ordner) await tu("UPDATE c_dateien SET ordner=? WHERE id IN (SELECT value FROM json_each(?))", text(b.ordner, 100), JSON.stringify(N.map((x) => x.id))); await klingeln(await leuteVon(o), { art: "dateien", team: t }); return { L: N }; },

    /* ===== Aufgaben ===== */
    async aufgaben() {
      const M = b.team ? [{ team: text(b.team, 40), leitet: (await teamRecht(b.team)).leitet }] : await alle("SELECT m.team, m.leitet FROM c_mitgl m JOIN c_teams t ON t.id=m.team WHERE m.person=? AND t.archiv=0", ich), le = new Set(M.filter((x) => x.leitet).map((x) => x.team));
      const G = (await alle("SELECT g.id,g.team,g.titel,g.faellig,g.spaet,g.punkte,g.entwurf,g.von,g.t,g.quiz IS NOT NULL quiz,(SELECT COUNT(*) FROM c_abg a WHERE a.aufg=g.id AND a.ab IS NOT NULL) ab,(SELECT COUNT(*) FROM c_abg a WHERE a.aufg=g.id AND a.zurueck IS NOT NULL) zu,(SELECT COUNT(*) FROM c_mitgl m WHERE m.team=g.team AND m.leitet=0) soll FROM c_aufg g WHERE g.team IN (SELECT value FROM json_each(?)) ORDER BY g.t DESC LIMIT 400", JSON.stringify(M.map((x) => x.team)))).filter((g) => !g.entwurf || le.has(g.team));
      const I = await alle("SELECT aufg,ab,punkte,zurueck FROM c_abg WHERE person=? AND aufg IN (SELECT value FROM json_each(?))", ich, JSON.stringify(G.map((g) => g.id)));
      return { L: G.map((g) => { const a = I.find((x) => x.aufg === g.id), l = le.has(g.team); return { ...g, leitet: l ? 1 : 0, ab: l ? g.ab : undefined, zu: l ? g.zu : undefined, soll: l ? g.soll : undefined, ich: a ? { ab: a.ab, zurueck: a.zurueck, punkte: a.zurueck ? a.punkte : null } : null }; }) };
    },
    async aufgabe() {
      const R = await ortRecht("a:" + text(b.id, 40)), g = R.aufg, quiz = J(g.quiz, null), aus = { ...g, dateien: J(g.dateien, []), raster: J(g.raster, null), quiz: quiz && (R.leitet ? quiz : quiz.map((f) => ({ ...f, r: undefined }))), leitet: R.leitet, teamname: R.name };
      const abg = (a, alles) => a && { person: a.person, text: a.text, dateien: J(a.dateien, []), antw: J(a.antw, null), ab: a.ab, zurueck: a.zurueck, t: a.t, ...(alles || a.zurueck ? { punkte: a.punkte, rueck: a.rueck, raster: J(a.raster, null) } : {}) };
      if (R.leitet) return { g: aus, L: (await alle("SELECT * FROM c_abg WHERE aufg=?", g.id)).map((a) => abg(a, true)), soll: (await alle("SELECT person FROM c_mitgl WHERE team=? AND leitet=0", g.team)).map((x) => x.person) };
      const a = await eine("SELECT * FROM c_abg WHERE aufg=? AND person=?", g.id, ich); if (a?.zurueck && quiz) aus.quiz = quiz; return { g: aus, ich: abg(a) };
    },
    async aufgabespeichern() {
      const t = text(b.team, 40); await ortRecht("t:" + t, 1); await teamRecht(t, true); const alt = b.id ? await eine("SELECT * FROM c_aufg WHERE id=? AND team=?", text(b.id, 40), t) : null; if (b.id && !alt) nein("Diese Aufgabe gibt es nicht mehr.", 404);
      const g = alt?.id || id(), titel = text(b.titel, 150).trim() || nein("Bitte einen Titel angeben.", 400);
      const raster = Array.isArray(b.raster) && b.raster.length ? b.raster.slice(0, 20).map((k) => ({ name: text(k.name, 100), stufen: (k.stufen || []).slice(0, 8).map((s) => ({ name: text(s.name, 60), punkte: punkte(s.punkte) || 0, text: text(s.text, 300) })) })) : null;
      const quiz = Array.isArray(b.quiz) && b.quiz.length ? b.quiz.slice(0, 60).map((f) => ({ f: text(f.f, 1000), art: ["wahl", "mehr", "text", "zahl"].includes(f.art) ? f.art : "text", opt: (f.opt || []).slice(0, 10).map((x) => text(x, 300)), r: Array.isArray(f.r) ? f.r.slice(0, 10).map(Number) : text(f.r, 300), p: punkte(f.p) ?? 1 })) : null;
      if (quiz && alt?.quiz && alt.quiz !== JSON.stringify(quiz) && (await eine("SELECT 1 FROM c_abg WHERE aufg=? AND ab IS NOT NULL", g))) nein("Es gibt schon Abgaben. Das Quiz kann nicht mehr geändert werden.", 409);
      const max = quiz ? quiz.reduce((s, f) => s + f.p, 0) : raster ? raster.reduce((s, k) => s + Math.max(0, ...k.stufen.map((x) => x.punkte)), 0) : punkte(b.punkte), dat = await anhaengen(b.dateien, "a:" + g), entwurf = b.entwurf ? 1 : 0, W = [titel, text(b.text, 20000), datum(b.faellig), b.spaet === false ? 0 : 1, max, JSON.stringify(dat), raster && JSON.stringify(raster), quiz && JSON.stringify(quiz), entwurf];
      if (alt) await tu("UPDATE c_aufg SET titel=?,text=?,faellig=?,spaet=?,punkte=?,dateien=?,raster=?,quiz=?,entwurf=? WHERE id=?", ...W, g); else await tu("INSERT INTO c_aufg (titel,text,faellig,spaet,punkte,dateien,raster,quiz,entwurf,id,team,von,t) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", ...W, g, t, ich, jetzt);
      const L = await leuteVon("t:" + t); if (!entwurf && (!alt || alt.entwurf)) await melde(L, "aufgabe", "a:" + g, g, titel); await klingeln(L, { art: "aufgaben", team: t }); return { id: g };
    },
    async aufgabeweg() { const R = await ortRecht("a:" + text(b.id, 40), 1); await D.batch([st("DELETE FROM c_dateien WHERE ort=?1 OR ort LIKE ?2", "a:" + R.aufg.id, "b:" + R.aufg.id + ":%"), st("DELETE FROM c_abg WHERE aufg=?", R.aufg.id), st("DELETE FROM c_aufg WHERE id=?", R.aufg.id)]); await klingeln(await leuteVon("t:" + R.team), { art: "aufgaben", team: R.team }); },
    async abgeben() {
      const R = await ortRecht("a:" + text(b.id, 40)), g = R.aufg; if (R.leitet) nein("Leitende geben nichts ab.", 400); if (R.archiv) nein("Dieses Team ist archiviert."); const a = await eine("SELECT * FROM c_abg WHERE aufg=? AND person=?", g.id, ich);
      if (b.tun === "zuruecknehmen") { if (!a?.ab || a.zurueck) nein("Das geht nicht mehr.", 409); if (g.quiz) nein("Ein Quiz kann man nur einmal abgeben.", 409); if (g.faellig && g.faellig < jetzt && !g.spaet) nein("Die Frist ist vorbei.", 409); await tu("UPDATE c_abg SET ab=NULL WHERE aufg=? AND person=?", g.id, ich); }
      else {
        if (a?.ab && (g.quiz || !a.zurueck)) nein("Du hast schon abgegeben.", 409); const ab = b.tun === "abgeben"; if (ab && g.faellig && g.faellig < jetzt && !g.spaet) nein("Die Frist ist vorbei. Verspätete Abgaben sind ausgeschaltet.", 409);
        const o = `b:${g.id}:${ich}`, dat = await anhaengen(b.dateien, o); await tu("DELETE FROM c_dateien WHERE ort=? AND id NOT IN (SELECT value FROM json_each(?))", o, JSON.stringify(dat.map((f) => f.id)));
        let antw = null, pk = null; const Q = J(g.quiz, null); if (Q) { antw = Q.map((f, i) => { const v = b.antw?.[i]; return Array.isArray(v) ? v.slice(0, 10).map(Number) : v == null ? null : text(v, 2000); }); if (ab) pk = Q.reduce((s, f, i) => s + quizPunkte(f, antw[i]), 0); }
        if (ab && !Q && !text(b.text, 50000).trim() && !dat.length) nein("Bitte schreibe etwas oder hänge eine Datei an.", 400);
        await tu("INSERT INTO c_abg (aufg,person,text,dateien,antw,ab,punkte,t) VALUES (?1,?2,?3,?4,?5,?6,?7,?8) ON CONFLICT(aufg,person) DO UPDATE SET text=?3,dateien=?4,antw=?5,ab=?6,punkte=COALESCE(?7,punkte),zurueck=NULL,t=?8", g.id, ich, text(b.text, 50000), JSON.stringify(dat), antw && JSON.stringify(antw), ab ? jetzt : null, pk, jetzt);
      }
      await klingeln((await alle("SELECT person FROM c_mitgl WHERE team=? AND leitet=1", g.team)).map((x) => x.person), { art: "abgabe", id: g.id, team: g.team });
    },
    async bewerten() {
      const R = await ortRecht("a:" + text(b.id, 40), 1), g = R.aufg, L = (Array.isArray(b.L) ? b.L : [b]).slice(0, 100), M = new Set(await leuteVon("t:" + g.team)), Z = [];
      const q = L.map((x) => { const p = text(x.person, 40); if (!M.has(p)) nein("Diese Person ist nicht im Team.", 400); if (x.zurueck) Z.push(p); return { p, k: punkte(x.punkte), r: text(x.rueck, 5000), s: Array.isArray(x.raster) ? JSON.stringify(x.raster.slice(0, 20).map((v) => (v === null ? null : Number(v)))) : null, z: x.zurueck ? jetzt : null }; });
      await tu("INSERT INTO c_abg (aufg,person,punkte,rueck,raster,zurueck,t) SELECT ?1,json_extract(value,'$.p'),json_extract(value,'$.k'),json_extract(value,'$.r'),json_extract(value,'$.s'),json_extract(value,'$.z'),?2 FROM json_each(?3) WHERE true ON CONFLICT(aufg,person) DO UPDATE SET punkte=excluded.punkte,rueck=excluded.rueck,raster=excluded.raster,zurueck=excluded.zurueck", g.id, jetzt, JSON.stringify(q));
      if (Z.length) await melde(Z, "note", "a:" + g.id, g.id, g.titel);
    },
    async noten() { const t = text(b.team, 40), R = await teamRecht(t); return { G: await alle("SELECT id,titel,punkte,faellig FROM c_aufg WHERE team=? AND entwurf=0 ORDER BY t", t), L: await alle("SELECT aufg,person,punkte,ab,zurueck FROM c_abg WHERE aufg IN (SELECT id FROM c_aufg WHERE team=?1) AND (?2 OR (person=?3 AND zurueck IS NOT NULL))", t, R.leitet ? 1 : 0, ich) }; },

    /* ===== Kursnotizbuch ===== */
    async notizen() { const t = text(b.team, 40), R = await teamRecht(t); return { L: await alle("SELECT id,person,bereich,titel,v,t,von FROM c_notiz WHERE team=?1 AND (bereich<>'privat' OR person=?2 OR ?3) ORDER BY t DESC LIMIT 1000", t, ich, R.leitet ? 1 : 0) }; },
    async notiz() {
      const t = text(b.team, 40), R = await teamRecht(t), n = b.id ? await eine("SELECT * FROM c_notiz WHERE id=? AND team=?", text(b.id, 40), t) : null; if (b.id && !n) nein("Diese Seite gibt es nicht mehr.", 404);
      const be = n?.bereich || (["gemeinsam", "inhalt", "privat"].includes(b.bereich) ? b.bereich : "privat"); if (n && be === "privat" && n.person !== ich && !R.leitet) nein(); if (!b.tun) return { n }; if (R.archiv) nein("Dieses Team ist archiviert."); if (be === "inhalt" && !R.leitet) nein("Diesen Bereich schreiben die Leitenden.");
      if (b.tun === "loeschen") { if (n.von !== ich && !R.leitet) nein(); await tu("DELETE FROM c_notiz WHERE id=?", n.id); await klingeln(await leuteVon("t:" + t), { art: "notiz", team: t }); return; }
      const ti = text(b.titel, 120).trim() || "Ohne Titel", ht = text(b.html, 400000); if (!n) { const i = id(); if ((await eine("SELECT COUNT(*) n FROM c_notiz WHERE team=?", t)).n >= 1000) nein("Das Notizbuch ist voll.", 409); await tu("INSERT INTO c_notiz (id,team,person,bereich,titel,html,t,von) VALUES (?,?,?,?,?,?,?,?)", i, t, be === "privat" ? ich : "", be, ti, ht, jetzt, ich); await klingeln(be === "privat" ? [ich] : await leuteVon("t:" + t), { art: "notiz", team: t }); return { id: i, v: 1 }; }
      const r = await eine("UPDATE c_notiz SET titel=?, html=?, v=v+1, t=? WHERE id=? AND v=? RETURNING v", ti, ht, jetzt, n.id, Number(b.v)); if (!r) nein("Jemand hat diese Seite gerade geändert.", 409); await klingeln(be === "privat" ? [n.person] : (await leuteVon("t:" + t)), { art: "notiz", team: t, id: n.id, v: r.v, von: ich }); return { v: r.v };
    },

    /* ===== Mail ===== */
    async mails() {
      const o = text(b.ordner, 40), vor = Number(b.vor) || 9e15, w = text(b.w, 80).trim(), l = w.toLowerCase(), namen = JSON.stringify((b.namen || []).slice(0, 200).map(String)); if (w) await bremse("suche", 60, 60000);
      const wo = o === "stern" ? "p.stern=1 AND p.ordner<>'papier' AND ?2=?2" : o === "alle" ? "p.ordner NOT IN ('papier','spam') AND ?2=?2" : "p.ordner=?2", F = (b.f === "neu" ? " AND p.gelesen=0" : b.f === "anhang" ? " AND m.dateien<>'[]'" : b.f === "stern" ? " AND p.stern=1" : "") + (o === "ein" ? " AND p.bis<=" + jetzt : "");
      const L = await alle(`SELECT m.id,m.faden,m.von,m.an,m.cc,m.betreff,substr(m.html,1,900) h,m.dateien,m.wichtig,m.ab,p.t,p.ordner,p.gelesen,p.stern,p.kat,p.bis FROM c_post p JOIN c_mail m ON m.id=p.mail WHERE p.person=?1 AND ${wo} AND p.t<?3${F}` + (w ? " AND (instr(lower(m.betreff),?4) OR instr(lower(m.html),?4) OR m.von IN (SELECT value FROM json_each(?5)))" : "") + " ORDER BY p.t DESC LIMIT 60", ich, o, vor, ...(w ? [l, namen] : []));
      const Z = await alle("SELECT ordner, SUM(gelesen=0) n, COUNT(*) a FROM c_post WHERE person=? GROUP BY ordner", ich); return { L: L.map((x) => ({ ...x, an: J(x.an, []), cc: J(x.cc, []), dateien: J(x.dateien, []), h: undefined, vorschau: ohneTags(x.h).slice(0, 160) })), zahl: Object.fromEntries(Z.map((x) => [x.ordner, [x.n, x.a]])) };
    },
    async mail() { const m0 = await eine("SELECT faden FROM c_mail WHERE id=? AND schule=?", text(b.id, 40), S.id); if (!m0) nein("Diese Mail gibt es nicht mehr.", 404); const L = await alle("SELECT m.*, p.ordner, p.gelesen, p.stern, p.kat, p.bis, p.t pt FROM c_post p JOIN c_mail m ON m.id=p.mail WHERE p.person=? AND m.faden=? ORDER BY m.t LIMIT 100", ich, m0.faden); if (!L.some((x) => x.id === b.id)) nein("Diese Mail gibt es nicht mehr.", 404); await tu("UPDATE c_post SET gelesen=1 WHERE person=? AND mail IN (SELECT id FROM c_mail WHERE faden=?)", ich, m0.faden); const da = new Set(); return { L: L.filter((x) => !da.has(x.id) && da.add(x.id)).map((x) => ({ ...x, an: J(x.an, []), cc: J(x.cc, []), bcc: x.von === ich ? J(x.bcc, []) : undefined, dateien: J(x.dateien, []) })) }; },
    async mailsenden() {
      const alt = b.id ? await eine("SELECT m.* FROM c_mail m JOIN c_post p ON p.mail=m.id AND p.person=? AND p.ordner IN ('entwurf','geplant') WHERE m.id=? AND m.von=?", ich, text(b.id, 40), ich) : null; if (b.id && !alt) nein("Dieser Entwurf wurde schon gesendet oder gelöscht.", 409);
      const liste = (v) => [...new Set((Array.isArray(v) ? v : []).map((x) => text(x, 50)))].slice(0, 200), an = liste(b.an), cc = liste(b.cc), bcc = liste(b.bcc), U = [...an, ...cc, ...bcc], html = text(b.html, 500000);
      if (b.tun !== "entwurf") {
        if (!U.length) nein("Bitte mindestens eine Person eintragen.", 400); await bremse("mail", lern ? 40 : 150, 3600000); await kenne(U.filter((x) => !x.includes(":")));
        for (const x of U.filter((x) => x.includes(":"))) { if (x.startsWith("t:")) { if (!leitung) await teamRecht(x.slice(2)); else if (!(await eine("SELECT 1 FROM c_teams WHERE id=? AND schule=?", x.slice(2), S.id))) nein("Unbekannte Gruppe.", 400); } else if (!/^s:(alle|lehr|lern)$/.test(x) || lern) nein("An diese Gruppe darfst du nicht schreiben."); }
        if (lern && !E.chatLern) { const Q = await empfaenger(env, S.id, U); if (!(await eine("SELECT 1 FROM c_leute WHERE rolle<>'lern' AND id IN (SELECT value FROM json_each(?)) LIMIT 1", JSON.stringify(Q.map((x) => x.id))))) nein("Nachrichten nur unter Lernenden sind an deiner Schule ausgeschaltet."); }
      }
      const i = alt?.id || id(); let faden = alt?.faden || i; if (!alt && b.zu) { const z = await eine("SELECT m.faden FROM c_mail m JOIN c_post p ON p.mail=m.id AND p.person=? WHERE m.id=? LIMIT 1", ich, text(b.zu, 40)); if (z) faden = z.faden; }
      const dat = await anhaengen(b.dateien, "m:" + i); await tu("DELETE FROM c_dateien WHERE ort=? AND id NOT IN (SELECT value FROM json_each(?))", "m:" + i, JSON.stringify(dat.map((f) => f.id)));
      const ab = b.tun === "planen" ? datum(b.ab) || nein("Bitte einen Zeitpunkt wählen.", 400) : 0; if (ab && (ab < jetzt || ab > jetzt + 366 * TAG)) nein("Der Zeitpunkt muss in der Zukunft liegen.", 400);
      const M = await eine("INSERT INTO c_mail (id,schule,faden,von,an,cc,bcc,betreff,html,dateien,wichtig,ab,t) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13) ON CONFLICT(id) DO UPDATE SET an=?5,cc=?6,bcc=?7,betreff=?8,html=?9,dateien=?10,wichtig=?11,ab=?12,t=?13 RETURNING *", i, S.id, faden, ich, JSON.stringify(an), JSON.stringify(cc), JSON.stringify(bcc), text(b.betreff, 200).trim(), html, JSON.stringify(dat), b.wichtig ? 1 : 0, ab, jetzt);
      if (b.tun === "entwurf" || ab) { await D.batch([st("DELETE FROM c_post WHERE mail=? AND person=? AND ordner IN ('entwurf','geplant')", i, ich), st("INSERT INTO c_post (mail,person,ordner,gelesen,t) VALUES (?,?,?,1,?)", i, ich, ab ? "geplant" : "entwurf", jetzt)]); return { id: i, dateien: dat }; }
      return { id: i, n: await zustellen(env, P, M) };
    },
    async mailtun() {
      const L = JSON.stringify((b.ids || []).slice(0, 200).map((x) => text(x, 40))), aus = text(b.aus, 40), W = `person=?1 AND mail IN (SELECT value FROM json_each(?2)) AND ordner=?3`; const setze = (s, ...v) => tu(`UPDATE c_post SET ${s} WHERE ${W}`, ich, L, aus, ...v);
      if (b.tun === "gelesen") await setze("gelesen=?4", b.an ? 1 : 0); else if (b.tun === "stern") await setze("stern=?4", b.an ? 1 : 0); else if (b.tun === "kat") await setze("kat=?4", text(b.kat, 30)); else if (b.tun === "spaeter") await setze("bis=?4, gelesen=0", datum(b.bis) || 0);
      else if (b.tun === "ordner") { const z = text(b.ziel, 40); if (!(["ein", "archiv", "papier", "spam", "gesendet"].includes(z) || /^o:[a-z0-9]{3,20}$/.test(z))) nein("Unbekannter Ordner.", 400); if (aus === "geplant" || aus === "entwurf") { await D.batch([st(`DELETE FROM c_post WHERE ${W}`, ich, L, aus), st("DELETE FROM c_mail WHERE von=?1 AND id IN (SELECT value FROM json_each(?2)) AND NOT EXISTS (SELECT 1 FROM c_post p WHERE p.mail=c_mail.id)", ich, L)]); } else await D.batch([st(`UPDATE OR REPLACE c_post SET ordner=?4, bis=0${z === "papier" ? ", t=" + jetzt : ""} WHERE ${W}`, ich, L, aus, z)]); }
      else if (b.tun === "endgueltig") { if (aus !== "papier" && aus !== "spam") nein(); await D.batch([st(`DELETE FROM c_post WHERE ${W}`, ich, L, aus), st("DELETE FROM c_dateien WHERE ort IN (SELECT 'm:'||id FROM c_mail m WHERE m.id IN (SELECT value FROM json_each(?1)) AND NOT EXISTS (SELECT 1 FROM c_post p WHERE p.mail=m.id))", L), st("DELETE FROM c_mail WHERE id IN (SELECT value FROM json_each(?1)) AND NOT EXISTS (SELECT 1 FROM c_post p WHERE p.mail=c_mail.id)", L)]); }
      else if (b.tun === "zurueckrufen") { const i = text(b.ids?.[0], 40), q = await eine("SELECT * FROM c_mail WHERE id=? AND von=?", i, ich); if (!q) nein(); const R = await alle("DELETE FROM c_post WHERE mail=? AND person<>? AND gelesen=0 RETURNING person", i, ich), rest = (await eine("SELECT COUNT(DISTINCT person) n FROM c_post WHERE mail=? AND person<>?", i, ich)).n; await klingeln(R.map((x) => x.person), { art: "mail" }); return { weg: R.length, rest }; } else nein("Unbekannt.", 400);
    },

    /* ===== Kalender ===== */
    async kalender() {
      const von = Number(b.von) || 0, bis = Number(b.bis) || 9e15, T = await alle("SELECT DISTINCT t.* FROM c_termine t WHERE (t.von=?1 OR t.id IN (SELECT termin FROM c_terminl WHERE person=?1) OR t.team IN (SELECT team FROM c_mitgl WHERE person=?1)) AND t.start<?3 AND (t.ende>?2 OR (t.wdh<>'' AND (t.bis=0 OR t.bis>?2))) LIMIT 2000", ich, von, bis);
      const L = await alle("SELECT * FROM c_terminl WHERE termin IN (SELECT value FROM json_each(?))", JSON.stringify(T.map((t) => t.id))); return { L: T.map((t) => ({ ...t, leute: L.filter((x) => x.termin === t.id).map((x) => [x.person, x.antw]) })) };
    },
    async termin() {
      const t = b.id ? await eine("SELECT * FROM c_termine WHERE id=? AND schule=?", text(b.id, 40), S.id) : null; if (b.id && !t) nein("Diesen Termin gibt es nicht mehr.", 404); const alt = t ? (await alle("SELECT person FROM c_terminl WHERE termin=?", t.id)).map((x) => x.person) : [];
      if (b.tun === "antwort") { if (!["ja", "nein", "vllt"].includes(b.antw)) nein("Unbekannt.", 400); const R = await terminRecht(t.id); if (!R.L.includes(ich)) nein(); await tu("INSERT INTO c_terminl (termin,person,antw) VALUES (?1,?2,?3) ON CONFLICT(termin,person) DO UPDATE SET antw=?3", t.id, ich, b.antw); if (t.von !== ich) await melde([t.von], "zusage", "e:" + t.id, b.antw, t.titel); await klingeln([t.von], { art: "kalender" }); return; }
      if (t && t.von !== ich && !(t.team && (await eine("SELECT leitet FROM c_mitgl WHERE team=? AND person=?", t.team, ich))?.leitet)) nein("Diesen Termin ändert nur, wer ihn erstellt hat.");
      if (b.tun === "loeschen") { const L = [...alt, ...(t.team ? await leuteVon("t:" + t.team) : [])]; await D.batch([st("DELETE FROM c_terminl WHERE termin=?", t.id), st("DELETE FROM c_termine WHERE id=?", t.id)]); if (t.start > jetzt || t.wdh) await melde(L, "abgesagt", "e:" + t.id, "", t.titel); await klingeln([...L, ich], { art: "kalender" }); return; }
      const start = datum(b.start) || nein("Bitte Datum und Zeit angeben.", 400), ende = Math.max(start + 60000, datum(b.ende) || 0); if (ende - start > 366 * TAG) nein("Der Termin ist zu lang.", 400); const team = text(b.team, 40); if (team && team !== t?.team) await teamRecht(team, true); const L = (await kenne((b.leute || []).slice(0, 200))).filter((x) => x !== ich), i = t?.id || id();
      const W = [text(b.titel, 150).trim() || nein("Bitte einen Titel angeben.", 400), text(b.ort, 150), text(b.text, 5000), start, ende, b.ganz ? 1 : 0, ["tag", "werktag", "woche", "zwei", "monat", "jahr"].includes(b.wdh) ? b.wdh : "", datum(b.bis) || 0, /^#[0-9a-f]{6}$/i.test(b.farbe) ? b.farbe : "", b.anruf ? 1 : 0, team];
      await D.batch([t ? st("UPDATE c_termine SET titel=?,ort=?,text=?,start=?,ende=?,ganz=?,wdh=?,bis=?,farbe=?,anruf=?,team=? WHERE id=?", ...W, i) : st("INSERT INTO c_termine (titel,ort,text,start,ende,ganz,wdh,bis,farbe,anruf,team,id,schule,von,t) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", ...W, i, S.id, ich, jetzt), st("DELETE FROM c_terminl WHERE termin=? AND person NOT IN (SELECT value FROM json_each(?)) AND ?=''", i, JSON.stringify(L), team), st("INSERT OR IGNORE INTO c_terminl (termin,person) SELECT ?1,value FROM json_each(?2)", i, JSON.stringify(L))]);
      const M = [...L, ...(team ? await leuteVon("t:" + team) : [])]; await melde(M.filter((x) => !alt.includes(x) || !t), "termin", "e:" + i, i, W[0]); await klingeln([...M, ...alt, ich], { art: "kalender" }); return { id: i };
    },
  };
  function platzMax() { return S.lic ? Number(env.CAMPUS_MB || 200) * MB : 30 * MB; }
  const nZeigen = async (n) => { await klingeln(await leuteVon(n.ort), { art: "nu", n: nAus(n) }); return { n: nAus(n, ich) }; };
  const meineOrte = async () => { const K = await alle("SELECT k.id,k.leute,m.leitet FROM c_mitgl m JOIN c_kanaele k ON k.team=m.team WHERE m.person=?", ich), C = await alle("SELECT chat FROM c_chatl WHERE person=?", ich); return new Set([...K.filter((k) => !k.leute || k.leitet || J(k.leute, []).includes(ich)).map((k) => "k:" + k.id), ...C.map((c) => "c:" + c.chat)]); };
  const terminRecht = async (i) => { const t = await eine("SELECT * FROM c_termine WHERE id=? AND schule=?", text(i, 40), S.id); if (!t) nein("Diesen Termin gibt es nicht mehr.", 404); const L = [t.von, ...(await alle("SELECT person FROM c_terminl WHERE termin=?", t.id)).map((x) => x.person), ...(t.team ? await leuteVon("t:" + t.team) : [])]; if (!L.includes(ich)) nein("Diesen Termin gibt es nicht mehr.", 404); return { t, L, leitet: t.von === ich }; };

  /* ---------- Hochladen in Stücken: ?name=…&typ=…&bytes=… , danach ?id=…&nr=… ---------- */
  if (was === "hoch") {
    const q = url.searchParams, i = q.get("id");
    if (!i) {
      const n = Number(q.get("bytes")), na = text(q.get("name"), 150).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim() || "Datei"; if (!Number.isInteger(n) || n < 0) nein("Ungültige Datei.", 400); if (n > DATEI_MAX) nein(`Die Datei ist zu gross (höchstens ${DATEI_MAX / MB} MB).`, 413); await bremse("hoch", 120, 3600000);
      const alles = (await eine("SELECT COALESCE(SUM(bytes),0) n FROM c_schulen")).n; if (S.bytes + n > platzMax()) nein("Der Speicher der Schule ist voll. Bitte alte Dateien löschen.", 507); if (alles + n > Number(env.CAMPUS_ALLE_MB || 350) * MB) nein("Der Speicher des Servers ist voll. Bitte melde dich beim Betreiber.", 507);
      const f = id(); await D.batch([st("INSERT INTO c_dateien (id,schule,ort,name,typ,bytes,inhalt,fertig,von,t) VALUES (?,?,?,?,?,?,?,0,?,?)", f, S.id, "p:" + ich, na, text(q.get("typ"), 100).replace(/[^\w./+-]/g, "") || "application/octet-stream", n, id(), ich, jetzt), st("UPDATE c_schulen SET bytes=bytes+? WHERE id=?", n, S.id)]); return ok({ id: f, stueck: STUECK });
    }
    const f = await eine("SELECT * FROM c_dateien WHERE id=? AND von=? AND fertig=0", text(i, 40), ich); if (!f) nein("Unbekannte Datei.", 404); const nr = Number(q.get("nr")), N = Math.max(1, Math.ceil(f.bytes / STUECK)); if (!Number.isInteger(nr) || nr < 0 || nr >= N) nein("Ungültiges Stück.", 400);
    if (Number(request.headers.get("Content-Length") || 0) > STUECK) nein("Das Stück ist zu gross.", 413); const d = await request.arrayBuffer(); if (d.byteLength !== (nr === N - 1 ? f.bytes - nr * STUECK : STUECK)) nein("Das Stück ist unvollständig angekommen.", 400);
    await tu("INSERT OR REPLACE INTO c_stuecke (inhalt,nr,daten) VALUES (?,?,?)", f.inhalt, nr, d); if ((await eine("SELECT COUNT(*) n FROM c_stuecke WHERE inhalt=?", f.inhalt)).n === N) { await tu("UPDATE c_dateien SET fertig=1 WHERE id=?", f.id); return ok({ id: f.id, name: f.name, typ: f.typ, bytes: f.bytes, fertig: 1 }); } return ok({});
  }
  if (was === "datei") {
    const f = await eine("SELECT * FROM c_dateien WHERE id=? AND schule=? AND fertig=1", text(url.searchParams.get("id"), 40), S.id); if (!f) nein("Diese Datei gibt es nicht mehr.", 404);
    await ortRecht(f.ort);
    const N = Math.max(1, Math.ceil(f.bytes / STUECK)); let nr = 0; const strom = new ReadableStream({ async pull(c) { if (nr >= N) return c.close(); const s = await eine("SELECT daten FROM c_stuecke WHERE inhalt=? AND nr=?", f.inhalt, nr++); if (!s) return c.error(new Error("fehlt")); c.enqueue(s.daten instanceof ArrayBuffer ? new Uint8Array(s.daten) : Uint8Array.from(s.daten)); } });
    return new Response(strom, { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": "attachment", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store", ...h.cors } });
  }
  if (!Object.hasOwn(A, was)) nein("Unbekannte Anfrage.", 404);
  return ok(await A[was]());
}
export function quizPunkte(f, a) {
  if (a == null || a === "") return 0;
  if (f.art === "wahl" || f.art === "mehr") { const x = [...new Set([].concat(a).map(Number))].sort().join(), y = [...new Set([].concat(f.r).map(Number))].sort().join(); return x === y ? f.p : 0; }
  if (f.art === "zahl") { const z = (s) => Number(String(s).replace(/['’\s]/g, "").replace(",", ".")); return Math.abs(z(a) - z(f.r)) < 1e-9 ? f.p : 0; }
  const w = String(a).trim().toLowerCase().replace(/\s+/g, " "); return String(f.r).split("|").some((r) => r.trim().toLowerCase().replace(/\s+/g, " ") === w && w) ? f.p : 0;
}
