/* WerkSuite – eigene Werbung (nur Gratis-Nutzung; mit Pro komplett weg). Keine Cookies, kein Tracking, keine fremden Anzeigennetzwerke.
   1) Farbiger Streifen in der Statusleiste, wechselt alle 25 s, mit ✕ für die Sitzung ausblendbar.
   2) Nach dem Exportieren/Speichern ein Hinweis unten in der Mitte (höchstens 3× pro Tag, mindestens 10 Minuten Abstand).
   3) Einmal pro Sitzung nach 90 s eine kleine Karte unten rechts (schließt sich nach 20 s von selbst). */
(()=>{
const APP=(location.pathname.split('/').pop()||'').replace(/\.html$/,'')||'WerkSuite';
const HINT={PixelWerk:'KI-Hintergrund entfernen mit einem Klick',PDFWerk:'Aktionen und Stapelverarbeitung für viele PDFs',VideoWerk:'Automatische Untertitel mit KI',FotoWerk:'Lokale Masken und Stapel-Export',VektorWerk:'Bildnachzeichner: Fotos zu Vektoren',MotionWerk:'Videobereiche (Waveform, Vektorskop)',TextWerk:'KI-Schreiben und Dokumentvorlagen',TabellenWerk:'Datenüberprüfung und KI-Schreiben',FolienWerk:'Ganze Präsentation aus einem Thema mit KI',KlangWerk:'Rauschminderung für Aufnahmen',LayoutWerk:'KI-Schreiben für deine Texte',ProtoWerk:'Entwurf als echte Webseite exportieren',CADWerk:'Reihen (Array) und Aktionen',TrickWerk:'WerkSuite-Ablage zwischen allen Apps',MaterialWerk:'WerkSuite-Ablage zwischen allen Apps',TexturWerk:'WerkSuite-Ablage zwischen allen Apps',KartenWerk:'Mindmaps als Link teilen',CodeWerk:'Eigene Website mit einem Klick veröffentlichen',SpielWerk:'Dein Spiel als Link an Freunde schicken',MailWerk:'Alle 23 Programme ohne Werbung'}[APP]||'Mehr Funktionen in allen Apps';
const isEN=()=>!!(window.WerkI18n&&WerkI18n.lang()==='en');
const HINT_EN={PixelWerk:'AI background removal in one click',PDFWerk:'Actions and batch processing for many PDFs',VideoWerk:'Automatic captions with AI',FotoWerk:'Local masks and batch export',VektorWerk:'Image trace: photos to vectors',MotionWerk:'Video scopes (waveform, vectorscope)',TextWerk:'AI writing and document templates',TabellenWerk:'Data validation and AI writing',FolienWerk:'A whole presentation from one topic with AI',KlangWerk:'Noise reduction for recordings',LayoutWerk:'AI writing for your texts',ProtoWerk:'Export designs as real websites',CADWerk:'Arrays and actions',KartenWerk:'Share mind maps as a link',CodeWerk:'Publish your own website in one click',SpielWerk:'Send your game to friends as a link',MailWerk:'All 23 apps without ads'}[APP]||'WerkSuite shelf between all apps';
const H=()=>isEN()?HINT_EN:HINT;
const OTHER=[['SpielWerk','Eigene Spiele bauen'],['KartenWerk','Mindmaps und Zeitstrahlen'],['CodeWerk','Programmieren lernen'],['PixelWerk','Bildbearbeitung mit Ebenen'],['VideoWerk','Videoschnitt im Browser'],['TextWerk','Texte wie in Word'],['TabellenWerk','Tabellen mit Formeln und Diagrammen'],['FolienWerk','Präsentationen'],['CADWerk','Technisches Zeichnen'],['KlangWerk','Audio aufnehmen und schneiden'],['VektorWerk','Logos und Illustrationen'],['PDFWerk','PDFs bearbeiten']].filter(o=>o[0]!==APP);
const AK='https://www.aktienkompass.app/?utm_source=werksuite&utm_medium=app&utm_campaign='+encodeURIComponent(APP);
function ads(){const o=OTHER[Math.floor(Math.random()*OTHER.length)];if(isEN())return[
 {t:`★ ${H()} – with WerkSuite Pro, no ads, CHF 2/month`,go:()=>window.WKPRO&&WKPRO.open(),tag:'Pro'},
 {t:'📈 Aktienkompass – find, rate and understand stocks. Free.',href:AK,tag:'Ad'},
 {t:`🧩 Tried ${o[0]} yet? Free`,href:o[0]+'.html',tag:'Tip'},
 {t:'🧩 20+ ready-made templates: presentation, flyer, CV, business card …',href:'vorlagen.html',tag:'Tip'},
 {t:'★ With Pro: AI writing, AI captions, background removal – CHF 2/month',go:()=>window.WKPRO&&WKPRO.open(),tag:'Pro'},
 {t:'🔗 New: share a document as a link, encrypted, with password – File › Share link',go:()=>window.WKTeilen?WKTeilen.linkDlg():window.open('dateien.html'),tag:'New'},
 {t:'📋 New: surveys and sign-ups with FormularWerk',href:'FormularWerk.html',tag:'New'},
 {t:'🎁 Invite one friend: 14 days of Pro for them, one month for you',href:'einladen.html',tag:'New'},
 {t:'🏫 WerkSuite for schools: one license for everyone, free for teachers',href:'schule.html',tag:'Schools'},
 {t:'📂 Opens PSD, AI, PPTX and IDML – no Adobe subscription needed',href:'index.html#faq',tag:'Tip'},
 {t:'💾 Back up all projects with one click – My files',href:'dateien.html',tag:'Tip'},
 {t:'★ Work ad-free: WerkSuite Pro for just CHF 2 a month',go:()=>window.WKPRO&&WKPRO.open(),tag:'Pro'}];return[
 {t:`★ ${HINT} – mit WerkSuite Pro, ohne Werbung, CHF 2.–/Monat`,go:()=>window.WKPRO&&WKPRO.open(),tag:'Pro'},
 {t:'📈 Aktienkompass – Aktien finden, bewerten und verstehen. Gratis.',href:AK,tag:'Anzeige'},
 {t:`🧩 Schon ${o[0]} probiert? ${o[1]} – gratis`,href:o[0]+'.html',tag:'Tipp'},
 {t:'🧩 Über 20 fertige Vorlagen: Referat, Flyer, Lebenslauf, Visitenkarte …',href:'vorlagen.html',tag:'Tipp'},
 {t:'★ Mit Pro: KI-Schreiben, KI-Untertitel, Hintergrund entfernen – CHF 2.–/Monat',go:()=>window.WKPRO&&WKPRO.open(),tag:'Pro'},
 {t:'🔗 Neu: Dokument als Link teilen, verschlüsselt und mit Passwort – Datei › Link teilen',go:()=>window.WKTeilen?WKTeilen.linkDlg():window.open('dateien.html'),tag:'Neu'},
 {t:'📋 Neu: Umfragen und Anmeldungen mit FormularWerk',href:'FormularWerk.html',tag:'Neu'},
 {t:'🎁 Lade jemanden ein: 14 Tage Pro für die Person, ein Monat für dich',href:'einladen.html',tag:'Neu'},
 {t:'🏫 WerkSuite für Schulen: eine Lizenz für alle, Lehrpersonen gratis',href:'schule.html',tag:'Schulen'},
 {t:'📂 Öffnet PSD, AI, PPTX und IDML – ganz ohne Adobe-Abo',href:'index.html#faq',tag:'Tipp'},
 {t:'💾 Alle Projekte mit einem Klick sichern – Meine Dateien',href:'dateien.html',tag:'Tipp'},
 {t:'★ Werbefrei arbeiten: WerkSuite Pro für nur CHF 2.– im Monat',go:()=>window.WKPRO&&WKPRO.open(),tag:'Pro'}]}
const css=`#wkAd{display:inline-flex;align-items:center;gap:6px;margin-left:auto;max-width:min(620px,50vw);font:600 11.5px system-ui,"Segoe UI",sans-serif;white-space:nowrap;overflow:hidden;background:linear-gradient(90deg,#7c5cff33,#ec489933);border:1px solid #7c5cff66;border-radius:10px;padding:1px 4px 1px 2px;color:#f1eaff;animation:wkAdP 2.4s ease-in-out 2}@keyframes wkAdP{50%{box-shadow:0 0 0 3px #ec489955}}#wkAd a{color:inherit;text-decoration:none;overflow:hidden;text-overflow:ellipsis;cursor:pointer;opacity:.92}#wkAd a:hover{text-decoration:underline;opacity:1}
#wkAd .tg{font-size:9.5px;padding:1px 6px;border-radius:7px;background:linear-gradient(135deg,#7c5cff,#ec4899);color:#fff;flex:none}#wkAd .x{background:none;border:0;color:inherit;opacity:.55;cursor:pointer;font-size:11px;padding:0 3px;flex:none}#wkAd .x:hover{opacity:1}
#wkAd.fl{position:fixed;left:10px;bottom:8px;z-index:900;background:#24242aee;border:1px solid #45454f;border-radius:14px;padding:3px 8px;color:#ddd;max-width:70vw}
#wkAdP{position:fixed;left:50%;bottom:44px;transform:translateX(-50%);z-index:9600;background:#24242a;border:1px solid #55505f;border-radius:12px;box-shadow:0 14px 40px #000a;padding:14px 16px;width:min(420px,92vw);font:13px system-ui,"Segoe UI",sans-serif;color:#e8e8ee;animation:wkAdIn .25s ease-out}
#wkAdP b{font-size:14px}#wkAdP p{margin:6px 0 10px;color:#b9b9c4}#wkAdP .r{display:flex;gap:8px;justify-content:flex-end}#wkAdP button{border:1px solid #4a4a55;background:#34343c;color:#eee;border-radius:7px;padding:6px 12px;cursor:pointer;font:12.5px system-ui}#wkAdP button.p{background:linear-gradient(135deg,#7c5cff,#ec4899);border:0;color:#fff;font-weight:600}
@keyframes wkAdIn{from{opacity:0;transform:translate(-50%,10px)}}
#wkAdK{position:fixed;right:16px;bottom:40px;z-index:9550;width:290px;background:linear-gradient(160deg,#2a2140,#24242a);border:1px solid #7c5cff88;border-radius:14px;box-shadow:0 16px 40px #000b;padding:14px 16px;font:13px system-ui,"Segoe UI",sans-serif;color:#eee;animation:wkKIn .35s ease-out}#wkAdK b{font-size:14.5px;display:block;margin-bottom:4px}#wkAdK p{margin:0 0 10px;color:#c9c2da;line-height:1.4}#wkAdK .x{position:absolute;top:6px;right:8px;background:none;border:0;color:#aaa;cursor:pointer;font-size:14px}#wkAdK .go{width:100%;border:0;border-radius:8px;padding:8px;font:600 13px system-ui;color:#fff;background:linear-gradient(135deg,#7c5cff,#ec4899);cursor:pointer}#wkAdK small{display:block;margin-top:6px;color:#8d86a0;font-size:10.5px;text-align:center}
@keyframes wkKIn{from{opacity:0;transform:translateY(16px)}}`;
let el=null,timer=null,i=Math.floor(Math.random()*10),off=false;
const isPro=()=>!!(window.WKPRO&&WKPRO.pro);
function show(){if(off||isPro()||sessionStorage.getItem('wk-ad-aus'))return;if(!document.getElementById('wkAd-css'))document.head.insertAdjacentHTML('beforeend',`<style id="wkAd-css">${css}</style>`);
  const bar=document.querySelector('#status,.status');el=document.createElement('span');el.id='wkAd';if(!bar)el.classList.add('fl');(bar||document.body).append(el);rotate();timer=setInterval(rotate,25000);setTimeout(card,90000)}
function rotate(){if(!el)return;if(isPro())return hide();const L=ads(),a=L[i++%L.length];el.innerHTML=`<span class="tg">${a.tag}</span><a ${a.href?`href="${a.href}" target="${/^https?:/.test(a.href)?'_blank" rel="noopener':'_self'}"`:''} title="${a.t}">${a.t}</a><button class="x" title="Für diese Sitzung ausblenden (mit Pro: nie)">✕</button>`;
  const ln=el.querySelector('a');if(a.go)ln.onclick=e=>{e.preventDefault();a.go()};el.querySelector('.x').onclick=()=>{sessionStorage.setItem('wk-ad-aus','1');hide()}}
function hide(){clearInterval(timer);el?.remove();el=null;document.getElementById('wkAdP')?.remove();document.getElementById('wkAdK')?.remove()}
/* Karte unten rechts, einmal pro Sitzung */
function card(){if(off||isPro()||sessionStorage.getItem('wk-ad-karte')||document.getElementById('wkAdK'))return;sessionStorage.setItem('wk-ad-karte','1');const r=Math.random(),k=document.createElement('div');k.id='wkAdK';
  const C=isEN()?(r<.55?{h:'★ WerkSuite Pro',p:`${H()} – plus AI writing, AI captions, all templates and no ads.`,b:'Pro for CHF 2/month',go:()=>WKPRO.open()}:r<.8?{h:'📈 Aktienkompass',p:'Find, rate and understand stocks – free, from the Tessera family.',b:'Open Aktienkompass',go:()=>window.open(AK,'_blank','noopener'),ad:1}:{h:'🏫 For your school',p:'One license for the whole school, free for teachers, submissions right in the app.',b:'Learn more',go:()=>location.href='schule.html'}):r<.55?{h:'★ WerkSuite Pro',p:`${HINT} – plus KI-Schreiben, KI-Untertitel, alle Vorlagen und keine Werbung.`,b:'Pro für CHF 2.–/Monat',go:()=>WKPRO.open()}:r<.8?{h:'📈 Aktienkompass',p:'Aktien finden, bewerten und verstehen – gratis, aus der Tessera-Familie.',b:'Aktienkompass öffnen',go:()=>window.open(AK,'_blank','noopener'),ad:1}:{h:'🏫 Für deine Schule',p:'Eine Lizenz für die ganze Schule, Lehrpersonen gratis, Abgaben direkt in der App.',b:'Mehr erfahren',go:()=>location.href='schule.html'};
  k.innerHTML=`<button class="x" title="Schließen">✕</button><b>${C.h}</b><p>${C.p}</p><button class="go">${C.b}</button><small>${C.ad?(isEN()?'Ad · ':'Anzeige · '):''}${isEN()?'No ads with Pro':'Mit Pro siehst du keine Werbung'}</small>`;document.body.append(k);const close=()=>k.remove();k.querySelector('.x').onclick=close;k.querySelector('.go').onclick=()=>{close();C.go()};setTimeout(close,20000)}
/* Hinweis nach dem Exportieren (höchstens 3× pro Tag, 10 Minuten Abstand) */
function afterExport(){if(off||isPro())return;const d=new Date().toDateString();let st={};try{st=JSON.parse(localStorage.getItem('wk-ad-exp')||'{}')}catch(e){}if(st.d!==d)st={d,n:0,t:0};if(st.n>=3||Date.now()-st.t<600000)return;st.n++;st.t=Date.now();localStorage.setItem('wk-ad-exp',JSON.stringify(st));
  setTimeout(()=>{if(isPro()||document.getElementById('wkAdP'))return;if(!document.getElementById('wkAd-css'))document.head.insertAdjacentHTML('beforeend',`<style id="wkAd-css">${css}</style>`);const ak=Math.random()<.3,p=document.createElement('div');p.id='wkAdP';
   p.innerHTML=isEN()?(ak?`<b>✓ Saved</b><p>From the Tessera family: <b>Aktienkompass</b> – find, rate and understand stocks. Free. <span style="font-size:10px;opacity:.7">Ad</span></p><div class="r"><button data-n>Later</button><button class="p" data-ak>View Aktienkompass</button></div>`:`<b>✓ Saved – enjoying ${APP}?</b><p>With <b>WerkSuite Pro</b> for CHF 2 a month: ${H()}, AI features in all apps and no more ads.</p><div class="r"><button data-n>Later</button><button class="p" data-pro>See Pro</button></div>`):ak?`<b>✓ Gespeichert</b><p>Aus der Tessera-Familie: <b>Aktienkompass</b> – Aktien finden, bewerten und verstehen. Gratis. <span style="font-size:10px;opacity:.7">Anzeige</span></p><div class="r"><button data-n>Später</button><button class="p" data-ak>Aktienkompass ansehen</button></div>`
    :`<b>✓ Gespeichert – gefällt dir ${APP}?</b><p>Mit <b>WerkSuite Pro</b> für CHF 2.– im Monat: ${HINT}, KI-Funktionen in allen Apps und keine Werbung mehr.</p><div class="r"><button data-n>Später</button><button class="p" data-pro>Pro ansehen</button></div>`;
   document.body.append(p);const close=()=>p.remove();p.querySelector('[data-n]').onclick=close;p.querySelector('[data-pro]')?.addEventListener('click',()=>{close();WKPRO.open()});p.querySelector('[data-ak]')?.addEventListener('click',()=>{close();window.open(AK,'_blank','noopener')});setTimeout(close,15000)},1200)}
const _click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){try{if(this.download)afterExport()}catch(e){}return _click.apply(this,arguments)};
/* Start: erst wenn klar ist, ob Pro aktiv ist */
const start=()=>Promise.resolve(window.WKPRO&&WKPRO.ready).catch(()=>{}).then(()=>setTimeout(show,1500));
document.readyState==='complete'?start():addEventListener('load',start);
try{new BroadcastChannel('werksuite').addEventListener('message',e=>{if(e.data?.t==='pro')setTimeout(()=>{if(isPro())hide()},300)})}catch(e){}
addEventListener('storage',e=>{if(e.key==='werksuite-lizenz')setTimeout(()=>{if(isPro())hide()},300)});
window.WerkWerbung={hide,show,afterExport,ads,card};
})();
