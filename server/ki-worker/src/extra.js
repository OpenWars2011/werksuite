/* WerkSuite – Server, Teil 2: alles, was über Links öffentlich wird, plus Lizenzen.
   /teilen        verschlüsselte Dokumente (Schlüssel steckt nur im Link hinter #, der Server sieht ihn nie)
   /formular      Umfragen; Antworten sind mit dem öffentlichen Schlüssel der Erstellerin/des Erstellers verschlüsselt
   /seite, /s/…   veröffentlichte Websites (streng abgeschottet: keine Formulare, keine Netzwerkzugriffe)
   /galerie       Vorlagen-Galerie, erscheint erst nach Freigabe
   /spiele        Spiele-Galerie, siehe spiele.js
   /melden, /verwaltung   Inhalte melden, prüfen, löschen
   /rueckmeldung  Fehler, Idee oder Lob, ohne Konto und ohne Kennung; nach 180 Tagen gelöscht
   /lizenz/stripe Lizenz nach Stripe-Zahlung automatisch ausstellen und verlängern
   /familie       Familien-Abo, siehe familie.js
   /scan          Handy als Scanner, siehe scan.js
   /tausch        Dateien zwischen Handy und Computer, siehe tausch.js
   /gruppe        Gruppenarbeit, siehe gruppe.js
   /campus        Schule: Konten, TeamWerk und PostWerk, siehe campus.js und klingel.js
   /empfehlen     Weiterempfehlen: 14 Tage Pro für Eingeladene, 30 Tage Pro für jede Person, die mitmacht (höchstens viermal) */
import { familie } from "./familie.js";
import { scan } from "./scan.js";
import { tausch } from "./tausch.js";
import { gruppe } from "./gruppe.js";
import { campus } from "./campus.js";
import { VORSCHAU_APPS, bildOk } from "./vorschau.js";
import { spiele, spieleListe, spieleAktion } from "./spiele.js";
const DAY = 86400, MB = 1048576;
const TEILEN_MAX = 10 * MB, SEITE_MAX = 3 * MB, FORM_MAX = 60000, ANTWORT_MAX = 40000, ANTWORTEN_MAX = 500, VORLAGE_MAX = 2 * MB;
const RUECK_MAX = 500;                                 // so viele Rückmeldungen warten höchstens
const QUOTA = { stueck: 60, bytes: 60 * MB };          // pro Lizenz, alles zusammen
const TAGE = [1, 7, 30, 90, 365];
const LOHN_JE = 1, LOHN_MAX = 4;                       // eine geworbene Person = 30 Tage Pro, höchstens viermal
const GALERIE_APPS = ["TextWerk", "TabellenWerk", "FolienWerk", "LayoutWerk", "ProtoWerk", "CADWerk"];
const GESPERRT = /^(api|admin|login|konto|account|bank|paypal|twint|post|swisspass|microsoft|apple|google|stripe|verwaltung|sync|teilen|seite|formular)$|(login|passwor|paypal|twint|kreditkarte|e-?banking)/;

const rid = (n = 12) => { const A = "abcdefghijkmnpqrstuvwxyz23456789"; return [...crypto.getRandomValues(new Uint8Array(n))].map((b) => A[b % 32]).join(""); };
const okId = (s) => /^[a-z0-9]{6,24}$/.test(s || "");
const clip = (s, n) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);
const b64url = (b) => { let s = ""; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const inTagen = (d) => new Date(Date.now() + d * DAY * 1000).toISOString().slice(0, 10);

/* Hinweis für alle (Störung, Wartung): {id, art, de, en, bis} oder null */
export async function hinweisLesen(env) {
  try { const h = JSON.parse((await env.KV.get("hinweis", { cacheTtl: 60 })) || "null"); return h && h.bis > Date.now() ? h : null; } catch { return null; }
}

/* c = {json, cors, sha, licId, verifyLicense, proOnly} aus index.js */
export async function extra(request, env, origin, url, path, m, c) {
  const { json, sha } = c, KV = env.KV, bad = (t, s = 400) => json({ fehler: t }, s, origin), ok = (o) => json(o, 200, origin);
  const seg = path.split("/").filter(Boolean), ip = request.headers.get("CF-Connecting-IP") || "?";
  const zuViel = async (was) => { if (!env.LIMIT) return false; const r = await env.LIMIT.limit({ key: was + "|" + ip }); return !r.success; };   // IP wird nur kurz zum Zählen benutzt, nie gespeichert
  const body = async (max) => { if (Number(request.headers.get("Content-Length") || 0) > max) return null; const t = await request.text(); if (t.length > max) return null; try { const o = JSON.parse(t); return o && typeof o === "object" ? o : undefined; } catch { return undefined; } };
  const token = request.headers.get("X-Token") || "";
  const besitzt = async (meta) => !!(meta && token && meta.tok === (await sha("t|" + token)));
  const pro = async (was, ohneTest) => {
    const r = await c.proOnly(request.headers.get("X-Lizenz"), origin, was); if (r.err) return r;
    if (ohneTest && (r.info.t === "test" || r.info.t === "bonus")) return { err: bad(`${was} gibt es nur mit einem bezahlten Pro-Abo, nicht mit einer Test-Lizenz.`, 403) };
    return { info: r.info, id: await c.licId(r.info) };
  };
  /* Verbrauch je Lizenz: Liste der eigenen Einträge, Abgelaufenes fällt heraus */
  const nutzung = async (lic) => (JSON.parse((await KV.get("nutz:" + lic)) || "[]")).filter((x) => x.exp > Date.now());
  const platz = (L, size) => L.length >= QUOTA.stueck ? `Du hast schon ${QUOTA.stueck} aktive Links. Lösche zuerst einen alten.` : L.reduce((a, x) => a + x.size, 0) + size > QUOTA.bytes ? `Dein Speicher für Links (${QUOTA.bytes / MB} MB) ist voll. Lösche zuerst einen alten.` : "";
  const merken = (lic, L) => KV.put("nutz:" + lic, JSON.stringify(L), { expirationTtl: 400 * DAY });
  const vergessen = async (meta, id) => { if (!meta?.lic) return; const L = await nutzung(meta.lic); await merken(meta.lic, L.filter((x) => x.id !== id)); };
  const tage = (v) => TAGE.includes(Number(v)) ? Number(v) : 30;

  /* ---------- Link teilen ---------- */
  if (seg[0] === "teilen") {
    if (m === "POST" && seg.length === 1) {
      const p = await pro("Link teilen"); if (p.err) return p.err;
      if (Number(request.headers.get("Content-Length") || 0) > TEILEN_MAX) return bad("Das Dokument ist zu gross (höchstens 10 MB).", 413);
      const data = await request.arrayBuffer(); if (!data.byteLength) return bad("Leeres Dokument."); if (data.byteLength > TEILEN_MAX) return bad("Das Dokument ist zu gross (höchstens 10 MB).", 413);
      const L = await nutzung(p.id), voll = platz(L, data.byteLength); if (voll) return bad(voll, 429);
      const d = tage(url.searchParams.get("tage")), id = rid(), tok = rid(24), exp = Date.now() + d * DAY * 1000;
      await KV.put("teil:" + id, data, { expirationTtl: d * DAY, metadata: { tok: await sha("t|" + tok), lic: p.id, exp } });
      L.push({ id, size: data.byteLength, exp }); await merken(p.id, L);
      return ok({ id, token: tok, exp });
    }
    if (!okId(seg[1])) return bad("Unbekannter Link.", 404);
    const key = "teil:" + seg[1], r = await KV.getWithMetadata(key, { type: "arrayBuffer" });
    if (!r.value) return bad("Dieser Link ist abgelaufen oder wurde gelöscht.", 404);
    if (m === "GET") return new Response(r.value, { status: 200, headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Stand": String(r.metadata.exp), ...c.cors(origin) } });
    if (m === "PUT" && seg[2] === "vorschau") {        // Titel und Bild für die Link-Vorschau: freiwillig und unverschlüsselt
      if (!(await besitzt(r.metadata))) return bad("Keine Berechtigung.", 403);
      const b = await body(450000); if (!b || !clip(b.titel, 80) || !VORSCHAU_APPS.includes(b.app) || (b.bild && !bildOk(b.bild))) return bad("Ungültige Vorschau.");
      await KV.put("vors:" + seg[1], JSON.stringify({ titel: clip(b.titel, 80), app: b.app, bild: b.bild || "" }), { expiration: Math.max(Math.floor(r.metadata.exp / 1000), Math.floor(Date.now() / 1000) + 61) });
      return ok({ url: `${url.origin}/v/${seg[1]}` });
    }
    if (m === "DELETE") { if (!(await besitzt(r.metadata))) return bad("Keine Berechtigung.", 403); await KV.delete(key); await KV.delete("vors:" + seg[1]); await vergessen(r.metadata, seg[1]); return ok({ ok: true }); }
  }

  /* ---------- Formulare ---------- */
  if (seg[0] === "formular") {
    const pruef = (b) => { if (!b) return "Ungültiges Formular."; if (!b.def || !Array.isArray(b.def.felder) || !b.def.felder.length || b.def.felder.length > 60) return "Ein Formular braucht 1 bis 60 Fragen."; if (!b.pub || b.pub.kty !== "EC" || b.pub.d) return "Schlüssel fehlt."; return ""; };
    if (m === "POST" && seg.length === 1) {
      const p = await pro("FormularWerk"); if (p.err) return p.err;
      const b = await body(FORM_MAX), f = pruef(b); if (f) return bad(b === null ? "Das Formular ist zu gross." : f);
      const L = await nutzung(p.id), size = JSON.stringify(b.def).length, voll = platz(L, size); if (voll) return bad(voll, 429);
      const d = tage(b.tage), id = rid(), tok = rid(24), exp = Date.now() + d * DAY * 1000;
      await KV.put("form:" + id, JSON.stringify({ def: b.def, pub: b.pub, offen: true }), { expiration: Math.floor(exp / 1000), metadata: { tok: await sha("t|" + tok), lic: p.id, exp } });
      L.push({ id, size, exp }); await merken(p.id, L);
      return ok({ id, token: tok, exp });
    }
    if (!okId(seg[1])) return bad("Unbekanntes Formular.", 404);
    const key = "form:" + seg[1], r = await KV.getWithMetadata(key), F = r.value && JSON.parse(r.value), meta = r.metadata;
    if (!F) return bad("Dieses Formular ist abgelaufen oder wurde gelöscht.", 404);
    const bis = { expiration: Math.max(Math.floor(meta.exp / 1000), Math.floor(Date.now() / 1000) + 61) };
    if (m === "GET" && seg.length === 2) return ok({ def: F.def, pub: F.pub, offen: F.offen, exp: meta.exp });
    if (m === "POST" && seg[2] === "antwort") {
      if (!F.offen) return bad("Dieses Formular nimmt keine Antworten mehr an.", 403);
      if (await zuViel("antwort")) return bad("Zu viele Antworten in kurzer Zeit – bitte kurz warten.", 429);
      const b = await body(ANTWORT_MAX); if (!b || typeof b.d !== "string" || !b.e) return bad(b === null ? "Die Antwort ist zu lang." : "Ungültige Antwort.");
      const l = await KV.list({ prefix: `ant:${seg[1]}:`, limit: ANTWORTEN_MAX }); if (l.keys.length >= ANTWORTEN_MAX) return bad(`Dieses Formular hat schon ${ANTWORTEN_MAX} Antworten und ist voll.`, 403);
      await KV.put(`ant:${seg[1]}:${Date.now()}:${rid(6)}`, JSON.stringify({ e: b.e, d: b.d }), bis);
      return ok({ ok: true });
    }
    if (!(await besitzt(meta))) return bad("Keine Berechtigung.", 403);
    if (m === "GET" && seg[2] === "antworten") {
      const l = await KV.list({ prefix: `ant:${seg[1]}:`, limit: ANTWORTEN_MAX });
      const v = await Promise.all(l.keys.map((k) => KV.get(k.name)));
      return ok({ antworten: l.keys.map((k, i) => ({ k: k.name.split(":").slice(2).join(":"), t: Number(k.name.split(":")[2]), ...JSON.parse(v[i] || "{}") })), offen: F.offen });
    }
    if (m === "PUT") { const b = await body(FORM_MAX); if (!b) return bad("Ungültiges Formular."); if (b.def) { const f = pruef({ def: b.def, pub: F.pub }); if (f) return bad(f); F.def = b.def; } if (typeof b.offen === "boolean") F.offen = b.offen; await KV.put(key, JSON.stringify(F), { ...bis, metadata: meta }); return ok({ ok: true }); }
    if (m === "DELETE") { const l = await KV.list({ prefix: `ant:${seg[1]}:`, limit: ANTWORTEN_MAX + 50 }); await Promise.all([KV.delete(key), ...l.keys.map((k) => KV.delete(k.name))]); await vergessen(meta, seg[1]); return ok({ ok: true }); }
  }

  /* ---------- Website veröffentlichen ---------- */
  if (seg[0] === "seite") {
    const slug = String(seg[1] || "").toLowerCase();
    if (!/^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(slug)) return bad("Die Adresse braucht 3 bis 40 Zeichen: Kleinbuchstaben, Zahlen und Bindestriche.");
    if (GESPERRT.test(slug)) return bad("Diese Adresse ist nicht erlaubt. Bitte eine andere wählen.", 403);
    const key = "seite:" + slug, r = await KV.getWithMetadata(key), meta = r.metadata;
    if (m === "GET") return ok({ frei: !r.value });
    if (m === "PUT") {
      const p = await pro("Website veröffentlichen", true); if (p.err) return p.err;
      if (r.value && !(await besitzt(meta))) return bad("Diese Adresse ist schon vergeben.", 409);
      const b = await body(SEITE_MAX); if (!b || typeof b.html !== "string" || !b.html.trim()) return bad(b === null ? "Die Website ist zu gross (höchstens 3 MB). Verkleinere die Bilder." : "Leere Website.", b === null ? 413 : 400);
      const L = (await nutzung(p.id)).filter((x) => x.id !== slug), size = b.html.length, voll = platz(L, size); if (voll) return bad(voll, 429);
      const tok = r.value ? token : rid(24), exp = Date.now() + 365 * DAY * 1000;
      await KV.put(key, b.html, { expirationTtl: 365 * DAY, metadata: { tok: await sha("t|" + tok), lic: p.id, exp, titel: clip(b.titel, 80) } });
      L.push({ id: slug, size, exp }); await merken(p.id, L);
      return ok({ url: `${url.origin}/s/${slug}`, slug, token: tok, exp });
    }
    if (m === "DELETE") { if (!(await besitzt(meta))) return bad("Keine Berechtigung.", 403); await KV.delete(key); await vergessen(meta, slug); return ok({ ok: true }); }
  }

  /* ---------- Vorlagen-Galerie ---------- */
  if (seg[0] === "galerie") {
    if (m === "GET" && seg.length === 1) return ok({ vorlagen: JSON.parse((await KV.get("galerie")) || "[]") });
    if (m === "GET" && okId(seg[1])) { const v = await KV.get("vorl:" + seg[1]); return v ? ok(JSON.parse(v)) : bad("Diese Vorlage gibt es nicht mehr.", 404); }
    if (m === "POST" && seg.length === 1) {
      if (await zuViel("galerie")) return bad("Bitte kurz warten.", 429);
      const b = await body(VORLAGE_MAX); if (b?.app !== "Werkzeug") { const p = await pro("Vorlagen einreichen"); if (p.err) return p.err; }
      if (!b) return bad(b === null ? "Die Vorlage ist zu gross (höchstens 2 MB)." : "Ungültige Vorlage.", b === null ? 413 : 400);
      if (b.app === "Werkzeug" && (typeof b.daten !== "object" || JSON.stringify(b.daten || 0).length > 40000 || String(b.bild || "").length > 60000)) return bad("Dieses Werkzeug ist zu gross.", 413);
      if (![...GALERIE_APPS, "Werkzeug"].includes(b.app) || !clip(b.name, 60) || b.daten == null) return bad("Name oder Inhalt fehlt.");
      if (b.bild && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(b.bild)) return bad("Ungültiges Vorschaubild.");
      const off = await KV.list({ prefix: "vneu:", limit: 100 }); if (off.keys.length >= 100) return bad("Gerade warten sehr viele Vorlagen auf Prüfung. Bitte später nochmal.", 429);
      const id = rid(); await KV.put("vneu:" + id, JSON.stringify({ id, app: b.app, name: clip(b.name, 60), beschr: clip(b.beschr, 160), autor: clip(b.autor, 40), bild: b.bild || "", daten: b.daten, t: Date.now() }), { expirationTtl: 60 * DAY });
      return ok({ id });
    }
  }

  /* ---------- Spiele-Galerie ---------- */
  if (seg[0] === "spiele") return spiele(env, { ok, bad, m, seg, body, zuViel, sha, token, rid, okId, clip });

  /* ---------- Melden und Verwaltung ---------- */
  if (path === "/melden" && m === "POST") {
    if (await zuViel("melden")) return bad("Bitte kurz warten.", 429);
    const b = await body(6000); if (!b || !["teilen", "seite", "formular", "galerie", "spiel"].includes(b.art) || !/^[a-z0-9-]{3,40}$/.test(b.id || "") || !clip(b.grund, 1000)) return bad("Bitte angeben, was nicht in Ordnung ist.");
    await KV.put(`meld:${Date.now()}:${rid(6)}`, JSON.stringify({ art: b.art, id: b.id, grund: clip(b.grund, 1000), link: clip(b.link, 400) }), { expirationTtl: 90 * DAY });
    return ok({ ok: true });
  }
  if (path === "/rueckmeldung" && m === "POST") {
    if (await zuViel("rueckmeldung")) return bad("Bitte kurz warten.", 429);
    const b = await body(12000); if (!b || !["fehler", "idee", "lob"].includes(b.art) || clip(b.text, 2000).length < 3) return bad("Bitte schreib ein paar Worte dazu.");
    if ((await KV.list({ prefix: "rueck:", limit: RUECK_MAX })).keys.length >= RUECK_MAX) return bad("Gerade sind sehr viele Rückmeldungen eingegangen. Bitte versuch es morgen nochmal.", 429);
    await KV.put(`rueck:${Date.now()}:${rid(6)}`, JSON.stringify({ art: b.art, text: clip(b.text, 2000), technik: clip(b.technik, 600) }), { expirationTtl: 180 * DAY });
    return ok({ ok: true });
  }
  if (path === "/verwaltung") {
    if (!env.STATISTIK_SCHLUESSEL) return bad("Die Verwaltung ist noch nicht eingerichtet (STATISTIK_SCHLUESSEL fehlt).", 403);
    if (await zuViel("verwaltung")) return bad("Zu viele Versuche – bitte kurz warten.", 429);
    if ((await sha("s|" + (request.headers.get("X-Schluessel") || ""))) !== (await sha("s|" + env.STATISTIK_SCHLUESSEL))) return bad("Falscher Schlüssel.", 403);
    const alle = async (pre, limit = 100) => { const l = await KV.list({ prefix: pre, limit }); const v = await Promise.all(l.keys.map((k) => KV.get(k.name))); return l.keys.map((k, i) => ({ key: k.name, ...JSON.parse(v[i] || "{}") })); };
    if (m === "GET") return ok({ neu: await alle("vneu:"), meldungen: await alle("meld:"), rueck: await alle("rueck:", 200), hinweis: await hinweisLesen(env), spneu: await alle("spneu:"), spiele: await spieleListe(env), galerie: JSON.parse((await KV.get("galerie")) || "[]") });
    if (m === "POST") {
      const b = await body(2000), id = String(b?.id || ""); if (!b) return bad("Ungültige Anfrage.");
      const G = async () => JSON.parse((await KV.get("galerie")) || "[]");
      if (/^spiel-(freigeben|ablehnen|loeschen)$/.test(b.aktion) && okId(id)) { const f = await spieleAktion(env, b.aktion, id); return f ? bad(f, 404) : ok({ ok: true }); }
      if (b.aktion === "freigeben" && okId(id)) { const v = JSON.parse((await KV.get("vneu:" + id)) || "null"); if (!v) return bad("Nicht gefunden.", 404); const { daten, bild, ...info } = v, L = await G(); const klein = (bild || "").length < 60000 ? bild : ""; await KV.put("vorl:" + id, JSON.stringify({ ...info, daten })); await KV.put("galerie", JSON.stringify([{ ...info, bild: klein }, ...L].slice(0, 200))); await KV.delete("vneu:" + id); return ok({ ok: true }); }
      if (b.aktion === "ablehnen" && okId(id)) { await KV.delete("vneu:" + id); return ok({ ok: true }); }
      if (b.aktion === "erledigt" && /^(meld|rueck):[\d]+:[a-z0-9]+$/.test(id)) { await KV.delete(id); return ok({ ok: true }); }
      if (b.aktion === "hinweis") {
        const de = clip(b.de, 300), std = Math.max(1, Math.min(336, Number(b.stunden) || 24)); if (!de) { await KV.delete("hinweis"); return ok({ ok: true }); }
        await KV.put("hinweis", JSON.stringify({ id: rid(6), art: b.art === "stoerung" ? "stoerung" : "info", de, en: clip(b.en, 300), bis: Date.now() + std * 3600000 }), { expirationTtl: std * 3600 }); return ok({ ok: true });
      }
      if (b.aktion === "loeschen" && /^[a-z0-9-]{3,40}$/.test(id)) {
        if (b.art === "galerie") { await KV.put("galerie", JSON.stringify((await G()).filter((x) => x.id !== id))); await KV.delete("vorl:" + id); return ok({ ok: true }); }
        const pre = { teilen: "teil:", seite: "seite:", formular: "form:" }[b.art]; if (!pre) return bad("Unbekannte Art.");
        const r = await KV.getWithMetadata(pre + id, { type: "arrayBuffer" }); await KV.delete(pre + id); if (b.art === "teilen") await KV.delete("vors:" + id); await vergessen(r.metadata, id);
        if (b.art === "formular") { const l = await KV.list({ prefix: `ant:${id}:`, limit: 600 }); await Promise.all(l.keys.map((k) => KV.delete(k.name))); }
        return ok({ ok: true });
      }
      return bad("Unbekannte Aktion.");
    }
  }

  /* ---------- Lizenzen ausstellen ---------- */
  const signieren = async (info) => {
    const j = JSON.parse(env.LIZENZ_PRIVAT), jwk = j.privateKey || j;
    const k = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    const p = b64url(new TextEncoder().encode(JSON.stringify({ p: "pro", i: inTagen(0), ...info })));
    return p + "." + b64url(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, new TextEncoder().encode(p)));
  };
  const stripe = (p) => (env.STRIPE_FETCH || fetch)("https://api.stripe.com/v1/" + p, { headers: { Authorization: "Bearer " + env.STRIPE_SCHLUESSEL } });
  /* Läuft ein Abo noch und bis wann? {x: "JJJJ-MM-TT"} oder {err} */
  const laufzeit = (sub) => {
    if (!["active", "trialing", "past_due"].includes(sub.status)) return { err: bad("Dieses Abo ist beendet.", 402) };
    const ende = sub.current_period_end || Math.max(0, ...(sub.items?.data || []).map((x) => x.current_period_end || 0)); if (!ende) return { err: bad("Laufzeit unbekannt.", 502) };
    return { x: new Date(ende * 1000 + 3 * DAY * 1000).toISOString().slice(0, 10) };          // 3 Tage Puffer, damit die Verlängerung nahtlos ist
  };
  /* Wurde die letzte Zahlung ganz zurückerstattet? Dann gibt es kein Pro mehr, auch wenn das Abo bei Stripe noch offen steht.
     Darf der Schlüssel keine Zahlungen lesen oder klappt die Abfrage nicht, gilt die Zahlung als in Ordnung. */
  const erstattet = async (sub) => {
    const kunde = typeof sub.customer === "string" ? sub.customer : sub.customer?.id; if (!/^cus_\w+$/.test(kunde || "")) return false;
    try { const r = await stripe(`charges?customer=${kunde}&limit=10`); if (!r.ok) return false; const c = (await r.json()).data?.find((x) => x.status === "succeeded" && x.paid); return c?.refunded === true; } catch { return false; }
  };
  /* Stripe-Sitzung prüfen: {s, sub, x, typ} oder {err} */
  const abo = async (session) => {
    const sid = String(session || ""); if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sid)) return { err: bad("Ungültiger Zahlungslink.") };
    const r = await stripe(`checkout/sessions/${sid}?expand[]=subscription`);
    if (r.status === 404) return { err: bad("Diese Zahlung wurde nicht gefunden.", 404) }; if (!r.ok) return { err: bad("Stripe ist gerade nicht erreichbar. Bitte gleich nochmal versuchen.", 502) };
    const s = await r.json(), sub = s.subscription;
    if (!sub || typeof sub !== "object") return { err: bad("Zu dieser Zahlung gibt es kein Abo.", 404) };
    if (!["paid", "no_payment_required"].includes(s.payment_status)) return { err: bad("Die Zahlung ist noch nicht abgeschlossen.", 402) };
    const l = laufzeit(sub); if (l.err) return l;
    if (await erstattet(sub)) return { err: bad("Diese Zahlung wurde zurückerstattet. Pro ist deshalb beendet.", 402) };
    const pr = sub.items?.data?.[0]?.price, fam5 = pr?.currency === "chf" && pr.unit_amount === 500 && pr.recurring?.interval === "month";   // Familien-Abo auch ohne Metadaten am Preis erkennen (CHF 5.– im Monat)
    const link = (v) => v && s.payment_link === v, typ = link(env.STRIPE_LINK_SCHULE) || s.metadata?.typ === "schule" ? "schule" : link(env.STRIPE_LINK_FAMILIE) || s.metadata?.typ === "familie" || fam5 ? "familie" : "pro";
    return { s, sub, x: l.x, typ };
  };
  if (path === "/lizenz/stripe" && m === "POST") {
    if (!env.STRIPE_SCHLUESSEL || !env.LIZENZ_PRIVAT) return bad("Die automatische Lizenz ist noch nicht eingerichtet. Bitte melde dich beim Support.", 503);
    if (await zuViel("lizenz")) return bad("Bitte kurz warten.", 429);
    const b = await body(2000), a = await abo(b?.session); if (a.err) return a.err;
    const { s, sub, x, typ } = a, schule = typ === "schule";
    const feld = (s.custom_fields || []).map((f) => f.text?.value).find(Boolean), wer = clip(feld || s.customer_details?.business_name || s.customer_details?.name || (schule ? "Schule" : "Pro"), 80);
    const n = await sha("abo|" + sub.id), k = await sha("sync|" + env.STRIPE_SCHLUESSEL.length + sub.id + s.id);   // n und k bleiben bei jeder Verlängerung gleich
    const basis = { e: wer, x, k };
    return ok({ lizenz: await signieren({ ...basis, n: n.slice(0, 12), ...(typ !== "pro" ? { t: typ } : {}) }), art: typ, name: wer, bis: x });
  }

  /* ---------- Familien-Abo ---------- */
  if (seg[0] === "scan") return scan(env, { ok, bad, m, seg, body, zuViel, sha, rid, okId, token });
  if (seg[0] === "tausch") return tausch(env, { ok, bad, m, seg, body, zuViel, rid, okId });
  if (seg[0] === "gruppe") return gruppe(request, env, { ok, bad, m, seg, body, zuViel, rid, okId, cors: c.cors(origin) });
  if (seg[0] === "campus") return campus(request, env, { ok, bad, m, seg, body, zuViel, sha, verifyLicense: c.verifyLicense, licId: c.licId, cors: c.cors(origin) });
  if (seg[0] === "familie") return familie(env, { ok, bad, m, seg, body, zuViel, sha, rid, okId, clip, signieren, abo, stripe, laufzeit, erstattet });

  /* ---------- Weiterempfehlen ---------- */
  if (seg[0] === "empfehlen") {
    if (!env.LIZENZ_PRIVAT) return bad("Weiterempfehlen ist noch nicht eingerichtet.", 503);
    if (m === "POST" && seg[1] === "neu") { if (await zuViel("empfehlen")) return bad("Bitte kurz warten.", 429); const code = rid(7), tok = rid(24); await KV.put("emp:" + code, JSON.stringify({ n: 0, lohn: 0, tok: await sha("t|" + tok) }), { expirationTtl: 400 * DAY }); return ok({ code, token: tok }); }
    if (!okId(seg[1])) return bad("Unbekannter Code.", 404);
    const key = "emp:" + seg[1], E = JSON.parse((await KV.get(key)) || "null"); if (!E) return bad("Dieser Einladungslink ist nicht gültig.", 404);
    const speichern = () => KV.put(key, JSON.stringify(E), { expirationTtl: 400 * DAY }), stand = () => ({ n: E.n, lohn: E.lohn, offen: Math.max(0, Math.min(LOHN_MAX, Math.floor(E.n / LOHN_JE)) - E.lohn) });
    if (m === "GET") return (await besitzt(E)) ? ok(stand()) : bad("Keine Berechtigung.", 403);
    if (m === "POST" && seg[2] === "einloesen") { if (await zuViel("einloesen")) return bad("Bitte kurz warten.", 429); if (E.n >= 200) return bad("Dieser Einladungslink ist aufgebraucht.", 403); E.n++; await speichern(); return ok({ lizenz: await signieren({ e: "Einladung", x: inTagen(14), t: "test", n: rid(8) }), tage: 14 }); }
    if (m === "POST" && seg[2] === "lohn") { if (!(await besitzt(E))) return bad("Keine Berechtigung.", 403); if (stand().offen < 1) return bad("Noch keine Belohnung frei.", 403); E.lohn++; await speichern(); return ok({ lizenz: await signieren({ e: "Weiterempfehlen", x: inTagen(30), t: "bonus", n: rid(8) }), ...stand() }); }
  }
  return null;
}

/* Öffentliche Auslieferung veröffentlichter Seiten (ohne CORS-Prüfung, weil direkt im Browser geöffnet) */
export async function seiteZeigen(request, env, slug) {
  const kopf = { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };
  const s = /^[a-z0-9-]{3,40}$/.test(slug) ? await env.KV.getWithMetadata("seite:" + slug, { cacheTtl: 60 }) : {}, html = s.value, titel = s.metadata?.titel || slug;
  const ogText = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  if (!html) return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Nicht gefunden</title><body style="font:16px system-ui;text-align:center;padding:20vh 20px"><h1>Diese Seite gibt es nicht (mehr).</h1><p><a href="https://openwars2011.github.io/werksuite/">Zur WerkSuite</a></p>', { status: 404, headers: kopf });
  const fuss = `<div style="all:initial;position:fixed;right:8px;bottom:8px;z-index:2147483647;font:12px system-ui;background:#111c;color:#fff;padding:5px 10px;border-radius:14px">Von Nutzer:innen erstellt mit <a style="color:#fff" target="_blank" rel="noopener" href="https://openwars2011.github.io/werksuite/">WerkSuite</a> · <a style="color:#fff" target="_blank" rel="noopener" href="https://openwars2011.github.io/werksuite/ansehen.html#melden=seite:${slug}">Melden</a></div>`;
  const vt = html.includes("og:title") ? "" : `<meta property="og:title" content="${ogText(titel)}"><meta property="og:site_name" content="WerkSuite"><meta property="og:image" content="https://openwars2011.github.io/werksuite/vorschau.jpg">`;
  return new Response((/<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (k) => k + vt) : html) + fuss, { status: 200, headers: { ...kopf, "Content-Security-Policy": "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src 'none'; img-src data:; media-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'" } });
}
