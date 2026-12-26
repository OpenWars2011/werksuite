/* WerkSuite â€“ Offline-UnterstÃ¼tzung */
const CACHE='werksuite-v28';
const APP=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png',
 'PixelWerk.html','pw-filters.js','pw-layers.js','pw-ui.js','pw-extra.js',
 'PDFWerk.html','pdf-core.js','pdf-edit.js','pdf-tools.js','pdf-tools2.js','pdf-erase.js','pdf-menu.js','pdf-extra.js',
 'VideoWerk.html','vw-core.js','vw-render.js','vw-timeline.js','vw-panels.js','vw-menu.js','vw-extra.js',
 'FotoWerk.html','fw-core.js','fw-develop.js','VektorWerk.html','vk-core.js','vk-ui.js','MotionWerk.html','mw-core.js','mw-core2.js','mw-ui.js','mw-menu.js','wk-base.css','wk-base.js','wk-plus.js','wk-idbfix.js','wk-pro.js','wk-tessera.js','rechtliches.html','wk-scopes.js','pw-adobe.js','vk-adobe.js','fw-adobe.js','te-plus.js','te-xfeat.js','te-xfeat2.js','te-ribbon.js','tw-plus.js','fo-plus.js','kw-plus.js','cad-plus.js','pr-plus.js','TextWerk.html','TabellenWerk.html','tw-calc.js','tw-ui.js','tw-xfunc.js','tw-xfeat.js','tw-xfeat2.js','tw-ribbon.js','FolienWerk.html','fo-app.js','fo-ui.js','KlangWerk.html','kw-app.js','kw-ui.js','LayoutWerk.html','lw-app.js','lw-ui.js','ProtoWerk.html','pr-app.js','pr-ui.js','TrickWerk.html','tr-app.js','tr-ui.js','CADWerk.html','cad-app.js','cad-ui.js','cad-io.js','MaterialWerk.html','mt-nodes.js','mt-ui.js','TexturWerk.html','tx-app.js','tx-ui.js','MailWerk.html','lw-adobe.js','kw-adobe.js','pr-adobe.js','tr-adobe.js','tx-adobe.js','mt-adobe.js','tw-vorlagen.js',
 'dateien.html','fw-gpu.js','pw-ki.js','vorlagen.html','vw-ki.js','wk-ki.js','wk-ribbon.js','wk-versionen.js','wk-vorlagen.js','wk-schreiben.js','te-ki.js','wk-werbung.js','pw-psd.js','vk-ai.js','fo-pptx.js','lw-idml.js','wk-team.js',
 'lehrer.html','schule.html','wk-abgabe.js','wk-i18n-en.js','wk-i18n.js','wk-oeffnen.js','wk-update.js','wk-version.js','wk-zugang.js','wk-bibliothek.js','wk-statistik.js','wk-sync.js','umwandler.html','wk-teilen.js','wk-mobil.js','wk-formular.js','ansehen.html','formular.html','einladen.html','FormularWerk.html','AufnahmeWerk.html','pdf-scan.js','te-schule.js','vw-capstil.js',
 'KartenWerk.html','ka-app.js','ka-io.js','ka-ui.js','CodeWerk.html','cw-run.js','cw-vorlagen.js','cw-app.js','SpielWerk.html','sp-engine.js','sp-vorlagen.js','sp-app.js','wk-worte.js','wk-tour.js','anleitungen/index.html'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(APP)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  const cdn=/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/.test(u.host);if(u.origin!==location.origin&&!cdn)return;if(u.pathname.includes('/downloads/')||u.searchParams.has('session_id')||/(danke|verwaltung|statistik)\.html$/.test(u.pathname))return;
  // eigene Dateien: zuerst Netz (fÃ¼r Updates), sonst Cache; Bibliotheken: zuerst Cache
  if(cdn){e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp))}return res})));return}
  e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true})))});
