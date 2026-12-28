/* WerkSuite – Server (Cloudflare Worker).
   /schreiben   Online-KI: prüft die Pro-Lizenz, zählt ein Monatskontingent pro Lizenz und fragt Claude.
   /sync        Cloud-Sync (Pro): speichert eine verschlüsselte Sicherung pro Lizenz (der Server kann sie nicht lesen,
                ohne den Lizenzschlüssel zu kennen; gespeichert wird nur ein Hash der Lizenz-ID).
   /zaehlen     Anonyme Nutzungsstatistik: höchstens eine Meldung pro Gerät und Tag, ohne Cookies und ohne IDs.
   /status      Was eingerichtet ist, plus ein Hinweis der Betreiber (z. B. Wartung).
   /statistik   Auswertung, nur mit dem geheimen STATISTIK_SCHLUESSEL.
   Alles Weitere (Links, Formulare, Websites, Galerie, Lizenzen): siehe extra.js.
   Der API-Schlüssel liegt nur hier als Secret (ANTHROPIC_API_KEY). Einrichten: siehe README.md. */
import Anthropic from "@anthropic-ai/sdk";
import { extra, seiteZeigen, hinweisLesen } from "./extra.js";
import { spielbild } from "./spiele.js";
import { aufraeumen } from "./scan.js";
import { tauschAufraeumen } from "./tausch.js";
import { gruppenAufraeumen } from "./gruppe.js";
import { vorschauSeite } from "./vorschau.js";
import { campusAufraeumen } from "./campus.js";
export { Klingel } from "./klingel.js";

const PUBLIC_KEY = { kty: "EC", x: "R80J1ykASOTMU4eMFWWTSh8Skkx6ldfZtPU-yt1F7ck", y: "P8B6TMG_F-04ZRv5zKRkzH1jVoCdI2ZUisJS0_OvSvw", crv: "P-256" };
const MAX_INPUT = 12000;          // Zeichen pro KI-Auftrag
const MAX_OUTPUT = 2000;          // Tokens pro Antwort
const PER_MINUTE = 10;            // KI-Aufträge pro Minute und Lizenz
const PRO_TAG = 60, PRO_TAG_SCHULE = 600;   // KI-Aufträge pro Tag und Lizenz (QUOTA_TAG, QUOTA_TAG_SCHULE)
const ALLE_TAG = 3000;            // KI-Aufträge pro Tag für alle zusammen (QUOTA_ALLE): Obergrenze für die Kosten, auch bei Fehlern oder Missbrauch
const SYNC_MAX = 20 * 1024 * 1024; // grösste Sicherung (KV erlaubt 25 MiB pro Wert)
const SYNC_PAUSE = 60 * 1000;     // höchstens ein Hochladen pro Minute
const APPS = ["index", "PixelWerk", "PDFWerk", "VideoWerk", "FotoWerk", "VektorWerk", "MotionWerk", "TextWerk", "TabellenWerk", "FolienWerk", "KlangWerk", "LayoutWerk", "ProtoWerk", "TrickWerk", "CADWerk", "MaterialWerk", "TexturWerk", "MailWerk", "FormularWerk", "AufnahmeWerk", "KartenWerk", "CodeWerk", "SpielWerk", "TeamWerk", "PostWerk", "spiele", "familie", "scan", "schnell", "erweiterung", "senden", "gruppe", "meine", "schrift", "dateien", "vorlagen", "umwandler", "lehrer", "schule", "ansehen", "formular"];

const MINI = "tool-chain pdf-merge split-pdf compress-pdf sign-pdf organize-pdf rotate-pdf page-numbers watermark-pdf pdf-to-jpg jpg-to-pdf pdf-to-text compress-image crop-image blur-image heic-to-jpg webp-to-jpg png-to-jpg qr-code cut-mp3 video-to-mp3 video-to-gif voice-recorder word-counter csv-to-excel".split(" ").map((x) => "mini-" + x).concat("mini");   // Mini-Werkzeuge (werkzeuge/)

const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
let pk = null;
export async function verifyLicense(key) {
  try {
    key = String(key || "").trim().replace(/\s+/g, "");
    const [p, s] = key.split(".");
    if (!p || !s) return null;
    pk ??= await crypto.subtle.importKey("jwk", PUBLIC_KEY, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pk, b64u(s), new TextEncoder().encode(p));
    if (!ok) return null;
    const info = JSON.parse(new TextDecoder().decode(b64u(p)));
    if (info.p !== "pro") return null;
    // x ist ein Datum "JJJJ-MM-TT" (gültig bis Ende dieses Tages)
    if (info.x && Date.now() > new Date(String(info.x) + "T23:59:59Z").getTime()) return { ...info, abgelaufen: true };
    return info;
  } catch {
    return null;
  }
}
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
const licId = (info) => sha(`werksuite|${info.e || "?"}|${info.n || "?"}`);

const cors = (origin) => ({
  "Access-Control-Allow-Origin": origin || "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Lizenz, X-Schluessel, X-Token",
  "Access-Control-Expose-Headers": "X-Stand",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
});
const json = (data, status, origin) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) } });

async function proOnly(key, origin, what) {
  const info = await verifyLicense(key);
  if (!info) return { err: json({ fehler: `${what} gibt es mit WerkSuite Pro. Bitte eine gültige Lizenz eingeben.` }, 401, origin) };
  if (info.abgelaufen) return { err: json({ fehler: "Deine Pro-Lizenz ist abgelaufen. Bitte verlängern." }, 401, origin) };
  return { info };
}

export async function handle(request, env, client) {
  const u0 = new URL(request.url);
  if (u0.pathname.startsWith("/s/") && request.method === "GET") return seiteZeigen(request, env, u0.pathname.slice(3).replace(/\/+$/, "").toLowerCase());
  if (u0.pathname.startsWith("/v/") && request.method === "GET") return vorschauSeite(env, u0);
  if (u0.pathname.startsWith("/spielbild/") && request.method === "GET") return spielbild(env, u0.pathname.slice(11));
  const origin = request.headers.get("Origin");
  const allowed = (env.ALLOWED_ORIGINS || "https://openwars2011.github.io,null").split(",").map((s) => s.trim());
  const okOrigin = !origin || allowed.includes(origin);
  if (request.method === "OPTIONS") return new Response(null, { status: okOrigin ? 204 : 403, headers: okOrigin ? cors(origin) : {} });
  if (!okOrigin) return json({ fehler: "Nicht erlaubt." }, 403);
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, "") || "/", m = request.method;
  if (path === "/schreiben" && m === "POST") return schreiben(request, env, client, origin);
  if (path === "/sync" || path === "/sync/info") return sync(request, env, origin, path, m);
  if (path === "/zaehlen" && m === "POST") return zaehlen(request, env, origin);
  if (path === "/status" && m === "GET") return json({ ki: !!env.ANTHROPIC_API_KEY, abo: !!(env.STRIPE_SCHLUESSEL && env.LIZENZ_PRIVAT), einladen: !!env.LIZENZ_PRIVAT, spiele: !!env.DB, hinweis: await hinweisLesen(env) }, 200, origin);
  if (path === "/statistik" && m === "GET") return statistik(request, env, origin, url);
  try {
    const r = await extra(request, env, origin, url, path, m, { json, cors, sha, licId, verifyLicense, proOnly });
    if (r) return r;
  } catch (e) {
    console.error(e);
    return json({ fehler: "Der Server ist gerade überlastet. Bitte später nochmal versuchen." }, 503, origin);
  }
  return json({ fehler: "Unbekannte Anfrage." }, 404, origin);
}

/* ---------------- Zähler ----------------
   Zählt in der Datenbank in einem einzigen Schritt, damit auch hundert gleichzeitige Anfragen keine Grenze überspringen.
   L = [[Schlüssel, Grenze, Ablauf in ms]]. Ergebnis: -1 = alles frei und gezählt, sonst die Nummer der ersten erreichten Grenze (dann ist nichts gezählt). */
async function zaehleHoch(env, L) {
  const fertig = [];
  for (let i = 0; i < L.length; i++) {
    const [k, max, dauer] = L[i];
    const r = max > 0 ? await env.DB.prepare("INSERT INTO zaehler (k,n,bis) VALUES (?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=n+1 WHERE n<?3 RETURNING n").bind(k, Date.now() + dauer, max).first() : null;
    if (!r) { await zaehleZurueck(env, fertig); return { voll: i }; }
    fertig.push(k); L[i].n = r.n;
  }
  return { voll: -1 };
}
const zaehleZurueck = (env, K) => Promise.all(K.map((k) => env.DB.prepare("UPDATE zaehler SET n=n-1 WHERE k=? AND n>0").bind(k).run()));

/* ---------------- Online-KI ---------------- */
async function schreiben(request, env, client, origin) {
  let body;
  try { body = await request.json(); } catch { return json({ fehler: "Ungültige Anfrage." }, 400, origin); }
  const { info, err } = await proOnly(body.lizenz, origin, "Online-KI");
  if (err) return err;
  if (info.t === "test" || info.t === "bonus") return json({ fehler: "Online-KI gibt es nur mit einem bezahlten Pro-Abo. Die lokale KI funktioniert weiterhin." }, 403, origin);

  const system = String(body.system || "").slice(0, 2000);
  const prompt = String(body.prompt || "");
  if (!prompt.trim()) return json({ fehler: "Leerer Auftrag." }, 400, origin);
  if (prompt.length > MAX_INPUT) return json({ fehler: `Der Text ist zu lang (höchstens ${MAX_INPUT} Zeichen).` }, 413, origin);

  const id = await licId(info);
  const month = new Date().toISOString().slice(0, 7);
  const quota = Number(info.t === "schule" ? env.QUOTA_SCHULE || 3000 : env.QUOTA || 300);
  if (!env.DB) return json({ fehler: "Die Online-KI ist noch nicht eingerichtet (Datenbank fehlt)." }, 503, origin);
  const tag = day(0), jeTag = Number(info.t === "schule" ? env.QUOTA_TAG_SCHULE || PRO_TAG_SCHULE : env.QUOTA_TAG || PRO_TAG);
  /* Vor dem Aufruf zählen: So kostet auch eine Endlosschleife oder ein Angriff höchstens die Tagesgrenze */
  const Z = [[`r:${Math.floor(Date.now() / 60000)}:${id}`, PER_MINUTE, 120000], [`t:${tag}:${id}`, jeTag, 2 * 86400000], [`m:${month}:${id}`, quota, 40 * 86400000], [`a:${tag}`, Number(env.QUOTA_ALLE || ALLE_TAG), 2 * 86400000]];
  const z = await zaehleHoch(env, Z);
  if (z.voll >= 0) return json({ fehler: ["Zu viele Aufträge in kurzer Zeit – bitte kurz warten.", `Für heute sind ${jeTag} Online-Aufträge aufgebraucht. Morgen geht es weiter, die lokale KI funktioniert auch jetzt.`, `Monatskontingent von ${quota} Online-Aufträgen aufgebraucht. Die lokale KI funktioniert weiterhin.`, "Die Online-KI ist für heute ausgelastet. Die lokale KI funktioniert weiterhin."][z.voll] }, 429, origin);
  const zurueck = () => zaehleZurueck(env, Z.slice(1).map((x) => x[0]));   // misslungene Aufträge zählen nicht (die Minutengrenze schon)

  try {
    const response = await client.messages.create({
      model: env.MODEL || "claude-haiku-5-5",
      max_tokens: MAX_OUTPUT,
      output_config: { effort: env.EFFORT || "low" },
      system: system || "Du bist ein hilfreicher Schreibassistent. Antworte ausschließlich mit dem fertigen Text.",
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal") return json({ fehler: "Die KI hat diesen Auftrag abgelehnt." }, 422, origin);
    const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    return json({ text, rest: Math.min(quota - Z[2].n, jeTag - Z[1].n), gekuerzt: response.stop_reason === "max_tokens" }, 200, origin);
  } catch (error) {
    await zurueck().catch(() => {});
    if (error instanceof Anthropic.RateLimitError) return json({ fehler: "Die Online-KI ist gerade ausgelastet – bitte gleich nochmal." }, 503, origin);
    if (error instanceof Anthropic.AuthenticationError) return json({ fehler: "Der Server ist falsch eingerichtet (API-Schlüssel)." }, 500, origin);
    if (error instanceof Anthropic.APIError) return json({ fehler: `KI-Fehler (${error.status}).` }, 502, origin);
    return json({ fehler: "Verbindung zur KI fehlgeschlagen." }, 502, origin);
  }
}

/* ---------------- Cloud-Sync ---------------- */
async function sync(request, env, origin, path, m) {
  const { info, err } = await proOnly(request.headers.get("X-Lizenz"), origin, "Cloud-Sync");
  if (err) return err;
  const id = await licId(info), kData = `sync:${id}`, kMeta = `syncmeta:${id}`;
  const meta = JSON.parse((await env.KV.get(kMeta)) || "null");
  if (path === "/sync/info" && m === "GET") return json(meta || { t: 0, size: 0 }, 200, origin);
  if (path !== "/sync") return json({ fehler: "Unbekannte Anfrage." }, 404, origin);
  if (m === "GET") {
    if (!meta) return json({ fehler: "Noch keine Sicherung in der Cloud." }, 404, origin);
    const data = await env.KV.get(kData, { type: "arrayBuffer" });
    if (!data) return json({ fehler: "Noch keine Sicherung in der Cloud." }, 404, origin);
    return new Response(data, { status: 200, headers: { "Content-Type": "application/octet-stream", "X-Stand": String(meta.t), ...cors(origin) } });
  }
  if (m === "PUT") {
    if (meta && Date.now() - meta.t < SYNC_PAUSE) return json({ fehler: "Bitte eine Minute warten bis zum nächsten Hochladen." }, 429, origin);
    const len = Number(request.headers.get("Content-Length") || 0);
    if (len > SYNC_MAX) return json({ fehler: `Die Sicherung ist zu gross (höchstens ${SYNC_MAX / 1048576} MB).` }, 413, origin);
    const data = await request.arrayBuffer();
    if (!data.byteLength) return json({ fehler: "Leere Sicherung." }, 400, origin);
    if (data.byteLength > SYNC_MAX) return json({ fehler: `Die Sicherung ist zu gross (höchstens ${SYNC_MAX / 1048576} MB).` }, 413, origin);
    const t = Date.now();
    await env.KV.put(kData, data);
    await env.KV.put(kMeta, JSON.stringify({ t, size: data.byteLength }));
    return json({ t, size: data.byteLength }, 200, origin);
  }
  if (m === "DELETE") {
    await Promise.all([env.KV.delete(kData), env.KV.delete(kMeta)]);
    return json({ ok: true }, 200, origin);
  }
  return json({ fehler: "Unbekannte Anfrage." }, 405, origin);
}

/* ---------------- Anonyme Statistik ---------------- */
const day = (d = 0) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
async function zaehlen(request, env, origin) {
  if (env.LIMIT && !(await env.LIMIT.limit({ key: "zaehlen|" + (request.headers.get("CF-Connecting-IP") || "?") })).success) return json({ ok: false }, 200, origin);   // niemand soll die Statistik fluten
  let b;
  try { b = await request.json(); } catch { return json({ fehler: "Ungültige Anfrage." }, 400, origin); }
  const tag = String(b.tag || "");
  if (tag !== day(0) && tag !== day(1)) return json({ ok: false }, 200, origin);
  const key = `stat:${tag}`;
  const s = JSON.parse((await env.KV.get(key)) || "null") || { geraete: 0, neu: 0, en: 0, pro: 0, desktop: 0, apps: {} };
  if (!b.nach) {
    // erste Meldung des Tages von diesem Gerät; "nach" = später nachgereichte App-Starts desselben Tages
    s.geraete++;
    if (b.neu) s.neu++;
    if (b.en) s.en++;
    if (b.pro) s.pro++;
    if (b.desktop) s.desktop++;
  }
  for (const [a, n] of Object.entries(b.apps || {})) {
    if (!APPS.includes(a) && !MINI.includes(a)) continue;
    const v = Math.max(0, Math.min(200, Math.floor(Number(n) || 0)));
    if (v) s.apps[a] = (s.apps[a] || 0) + v;
  }
  await env.KV.put(key, JSON.stringify(s), { expirationTtl: 400 * 86400 });
  return json({ ok: true }, 200, origin);
}
async function statistik(request, env, origin, url) {
  if (!env.STATISTIK_SCHLUESSEL) return json({ fehler: "Statistik ist noch nicht eingerichtet (STATISTIK_SCHLUESSEL fehlt)." }, 403, origin);
  const k = request.headers.get("X-Schluessel") || "";
  const [a, b] = await Promise.all([sha("s|" + k), sha("s|" + env.STATISTIK_SCHLUESSEL)]);
  if (a !== b) return json({ fehler: "Falscher Statistik-Schlüssel." }, 403, origin);
  const n = Math.max(1, Math.min(90, Number(url.searchParams.get("tage")) || 30));
  const tage = [...Array(n)].map((_, i) => day(i));
  const vals = await Promise.all(tage.map((t) => env.KV.get(`stat:${t}`)));
  return json({ tage: tage.map((t, i) => ({ tag: t, ...(JSON.parse(vals[i] || "null") || { geraete: 0, neu: 0, en: 0, pro: 0, desktop: 0, apps: {} }) })) }, 200, origin);
}

export default {
  async fetch(request, env) {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    return handle(request, env, client);
  },
  async scheduled(_, env) { if (env.DB) { await aufraeumen(env.DB); await tauschAufraeumen(env.DB); await gruppenAufraeumen(env); await campusAufraeumen(env); await env.DB.prepare("DELETE FROM zaehler WHERE bis<?").bind(Date.now()).run(); } },   // Liegengebliebenes löschen
};
