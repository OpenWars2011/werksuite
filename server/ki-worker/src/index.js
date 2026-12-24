/* WerkSuite – Online-KI-Server (Cloudflare Worker).
   Nimmt Schreibaufträge von den WerkSuite-Apps an, prüft die Pro-Lizenz (gleiche Signatur wie in wk-pro.js),
   zählt ein Monatskontingent pro Lizenz und fragt Claude. Der API-Schlüssel liegt nur hier als Secret (ANTHROPIC_API_KEY).
   Einrichten: siehe README.md in diesem Ordner. */
import Anthropic from "@anthropic-ai/sdk";

const PUBLIC_KEY = { kty: "EC", x: "R80J1ykASOTMU4eMFWWTSh8Skkx6ldfZtPU-yt1F7ck", y: "P8B6TMG_F-04ZRv5zKRkzH1jVoCdI2ZUisJS0_OvSvw", crv: "P-256" };
const MAX_INPUT = 12000;      // Zeichen pro Auftrag
const MAX_OUTPUT = 2000;      // Tokens pro Antwort
const PER_MINUTE = 10;        // Aufträge pro Minute und Lizenz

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
    if (info.x && Date.now() > info.x) return { ...info, abgelaufen: true };
    return info;
  } catch {
    return null;
  }
}

const cors = (origin) => ({
  "Access-Control-Allow-Origin": origin || "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
});
const json = (data, status, origin) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) } });

export async function handle(request, env, client) {
  const origin = request.headers.get("Origin");
  const allowed = (env.ALLOWED_ORIGINS || "https://openwars2011.github.io,null").split(",").map((s) => s.trim());
  const okOrigin = !origin || allowed.includes(origin);
  if (request.method === "OPTIONS") return new Response(null, { status: okOrigin ? 204 : 403, headers: okOrigin ? cors(origin) : {} });
  if (!okOrigin) return json({ fehler: "Nicht erlaubt." }, 403);
  const url = new URL(request.url);
  if (request.method !== "POST" || url.pathname !== "/schreiben") return json({ fehler: "Unbekannte Anfrage." }, 404, origin);

  let body;
  try { body = await request.json(); } catch { return json({ fehler: "Ungültige Anfrage." }, 400, origin); }
  const info = await verifyLicense(body.lizenz);
  if (!info) return json({ fehler: "Online-KI gibt es mit WerkSuite Pro. Bitte eine gültige Lizenz eingeben." }, 401, origin);
  if (info.abgelaufen) return json({ fehler: "Deine Pro-Lizenz ist abgelaufen. Bitte verlängern." }, 401, origin);

  const system = String(body.system || "").slice(0, 2000);
  const prompt = String(body.prompt || "");
  if (!prompt.trim()) return json({ fehler: "Leerer Auftrag." }, 400, origin);
  if (prompt.length > MAX_INPUT) return json({ fehler: `Der Text ist zu lang (höchstens ${MAX_INPUT} Zeichen).` }, 413, origin);

  /* Kontingent: pro Lizenz und Monat, dazu ein Minutenlimit */
  const id = `${info.e || "?"}|${info.n || "?"}`;
  const month = new Date().toISOString().slice(0, 7);
  const quota = Number(info.t === "schule" ? env.QUOTA_SCHULE || 3000 : env.QUOTA || 300);
  const kMonth = `m:${month}:${id}`, kMin = `r:${Math.floor(Date.now() / 60000)}:${id}`;
  const [used, perMin] = await Promise.all([env.KV.get(kMonth), env.KV.get(kMin)]);
  if (Number(perMin || 0) >= PER_MINUTE) return json({ fehler: "Zu viele Aufträge in kurzer Zeit – bitte kurz warten." }, 429, origin);
  if (Number(used || 0) >= quota) return json({ fehler: `Monatskontingent von ${quota} Online-Aufträgen aufgebraucht. Die lokale KI funktioniert weiterhin.` }, 429, origin);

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
    await Promise.all([
      env.KV.put(kMonth, String(Number(used || 0) + 1), { expirationTtl: 40 * 86400 }),
      env.KV.put(kMin, String(Number(perMin || 0) + 1), { expirationTtl: 120 }),
    ]);
    return json({ text, rest: quota - Number(used || 0) - 1, gekuerzt: response.stop_reason === "max_tokens" }, 200, origin);
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ fehler: "Die Online-KI ist gerade ausgelastet – bitte gleich nochmal." }, 503, origin);
    if (error instanceof Anthropic.AuthenticationError) return json({ fehler: "Der Server ist falsch eingerichtet (API-Schlüssel)." }, 500, origin);
    if (error instanceof Anthropic.APIError) return json({ fehler: `KI-Fehler (${error.status}).` }, 502, origin);
    return json({ fehler: "Verbindung zur KI fehlgeschlagen." }, 502, origin);
  }
}

export default {
  async fetch(request, env) {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    return handle(request, env, client);
  },
};
