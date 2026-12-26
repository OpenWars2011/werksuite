/* WerkSuite – Server, Teil 8: Link-Vorschau für WhatsApp, Teams und Co.
   /v/<id>        kleine Seite mit Titel und Bild, die sofort zum Dokument weiterleitet. Was hinter # steht (der Schlüssel), schickt der Browser nie mit.
   /v/<id>/bild   das Bild dazu.   /v/s-<spiel>  dasselbe für Spiele aus der Galerie (dort ist ohnehin alles öffentlich).
   Titel und Bild liegen hier unverschlüsselt. Darum gibt es sie nur, wenn man sie beim Teilen ausdrücklich einschaltet. */
const SEITE = "https://openwars2011.github.io/werksuite/";
const H = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const VORSCHAU_APPS = ["PixelWerk", "PDFWerk", "VideoWerk", "FotoWerk", "VektorWerk", "MotionWerk", "TextWerk", "TabellenWerk", "FolienWerk", "KlangWerk", "LayoutWerk", "ProtoWerk", "TrickWerk", "CADWerk", "MaterialWerk", "TexturWerk", "KartenWerk", "CodeWerk", "SpielWerk"];
export const bildOk = (b) => typeof b === "string" && b.length < 420000 && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(b);

export async function vorschauZeigen(env, teil) {
  const [id, was] = teil.split("/"), spiel = /^s-([a-z0-9]{6,24})$/.exec(id || "")?.[1];
  const kopf = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };
  let titel = "WerkSuite", text = "Ansehen im Browser, ohne Konto und ohne Installation.", bild = SEITE + "vorschau.jpg", ziel = SEITE + "ansehen.html", eigen = false;
  if (spiel) {
    ziel = SEITE + "spiele.html"; const s = env.DB && (await env.DB.prepare("SELECT name,beschr,v FROM spiele WHERE id=?").bind(spiel).first());
    if (s) { titel = s.name; text = s.beschr || "Ein Spiel aus SpielWerk, direkt im Browser spielbar."; bild = `/spielbild/${spiel}?v=${s.v}`; eigen = true; }
  } else if (/^[a-z0-9]{6,24}$/.test(id || "")) {
    const v = JSON.parse((await env.KV.get("vors:" + id)) || "null");
    if (was === "bild") {
      if (!v?.bild) return new Response("", { status: 404, headers: kopf });
      const [, typ, b] = /^data:(image\/(?:png|jpeg));base64,(.+)$/.exec(v.bild) || []; if (!b) return new Response("", { status: 404, headers: kopf });
      return new Response(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), { status: 200, headers: { ...kopf, "Content-Type": typ, "Cache-Control": "public, max-age=3600", "Content-Security-Policy": "default-src 'none'" } });
    }
    if (v) { titel = v.titel; text = `Geteilt aus ${v.app}. ${text}`; if (v.bild) { bild = `/v/${id}/bild`; eigen = true; } }
  }
  return { titel, text, bild, ziel, spiel, kopf, eigen };
}
export async function vorschauSeite(env, url) {
  const r = await vorschauZeigen(env, url.pathname.slice(3).replace(/\/+$/, "")); if (r instanceof Response) return r;
  const bild = r.bild.startsWith("/") ? url.origin + r.bild : r.bild, nonce = crypto.randomUUID().replace(/-/g, "");
  return new Response(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${H(r.titel)} – WerkSuite</title><meta name="description" content="${H(r.text)}"><meta property="og:site_name" content="WerkSuite"><meta property="og:type" content="website"><meta property="og:title" content="${H(r.titel)}"><meta property="og:description" content="${H(r.text)}"><meta property="og:image" content="${H(bild)}"><meta name="twitter:card" content="summary_large_image"></head><body style="font:16px system-ui;text-align:center;padding:20vh 20px"><p>Wird geöffnet …</p><p><a id="a" href="${H(r.ziel)}">Weiter zur WerkSuite</a></p><script nonce="${nonce}">var z=${JSON.stringify(r.ziel)}+${r.spiel ? JSON.stringify("#" + r.spiel) : "location.hash"};document.getElementById("a").href=z;location.replace(z)</script></body></html>`,
    { status: 200, headers: { ...r.kopf, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'` } });
}
