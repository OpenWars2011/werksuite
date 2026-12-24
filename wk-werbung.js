/* WerkSuite – eigene Werbung (nur Gratis-Nutzung; mit Pro komplett weg). Keine Cookies, kein Tracking, keine fremden Anzeigennetzwerke.
   1) Schmaler Streifen in der Statusleiste, wechselt alle 40 s, mit ✕ für die Sitzung ausblendbar.
   2) Nach dem Exportieren/Speichern höchstens einmal pro Tag ein kleiner Hinweis unten in der Mitte. */
(()=>{
const APP=(location.pathname.split('/').pop()||'').replace(/\.html$/,'')||'WerkSuite';
const HINT={PixelWerk:'KI-Hintergrund entfernen mit einem Klick',PDFWerk:'Aktionen und Stapelverarbeitung für viele PDFs',VideoWerk:'Automatische Untertitel mit KI',FotoWerk:'Lokale Masken und Stapel-Export',VektorWerk:'Bildnachzeichner: Fotos zu Vektoren',MotionWerk:'Videobereiche (Waveform, Vektorskop)',TextWerk:'KI-Schreiben und Dokumentvorlagen',TabellenWerk:'Datenüberprüfung und KI-Schreiben',FolienWerk:'Ganze Präsentation aus einem Thema mit KI',KlangWerk:'Rauschminderung für Aufnahmen',LayoutWerk:'KI-Schreiben für deine Texte',ProtoWerk:'Entwurf als echte Webseite exportieren',CADWerk:'Reihen (Array) und Aktionen',TrickWerk:'WerkSuite-Ablage zwischen allen Apps',MaterialWerk:'WerkSuite-Ablage zwischen allen Apps',TexturWerk:'WerkSuite-Ablage zwischen allen Apps',MailWerk:'Alle 16 Programme ohne Werbung'}[APP]||'Mehr Funktionen in allen Apps';
const OTHER=[['PixelWerk','Bildbearbeitung mit Ebenen'],['VideoWerk','Videoschnitt im Browser'],['TextWerk','Texte wie in Word'],['TabellenWerk','Tabellen mit Formeln und Diagrammen'],['FolienWerk','Präsentationen'],['CADWerk','Technisches Zeichnen'],['KlangWerk','Audio aufnehmen und schneiden'],['VektorWerk','Logos und Illustrationen'],['PDFWerk','PDFs bearbeiten']].filter(o=>o[0]!==APP);
const AK='https://www.aktienkompass.app/?utm_source=werksuite&utm_medium=app&utm_campaign='+encodeURIComponent(APP);
function ads(){const o=OTHER[Math.floor(Math.random()*OTHER.length)];return[
 {t:`★ ${HINT} – mit WerkSuite Pro, ohne Werbung, CHF 2.–/Monat`,go:()=>window.WKPRO&&WKPRO.open(),tag:'Pro'},
 {t:'📈 Aktienkompass – Aktien finden, bewerten und verstehen. Gratis.',href:AK,tag:'Anzeige'},
 {t:`🧩 Schon ${o[0]} probiert? ${o[1]} – gratis`,href:o[0]+'.html',tag:'Tipp'},
 {t:'🧩 Über 20 fertige Vorlagen: Referat, Flyer, Lebenslauf, Visitenkarte …',href:'vorlagen.html',tag:'Tipp'},
 {t:'★ Mit Pro: KI-Schreiben, KI-Untertitel, Hintergrund entfernen – CHF 2.–/Monat',go:()=>window.WKPRO&&WKPRO.open(),tag:'Pro'}]}
const css=`#wkAd{display:inline-flex;align-items:center;gap:6px;margin-left:auto;max-width:min(560px,45vw);font:11.5px system-ui,"Segoe UI",sans-serif;white-space:nowrap;overflow:hidden}#wkAd a{color:inherit;text-decoration:none;overflow:hidden;text-overflow:ellipsis;cursor:pointer;opacity:.92}#wkAd a:hover{text-decoration:underline;opacity:1}
#wkAd .tg{font-size:9.5px;padding:0 5px;border-radius:6px;background:#7c5cff33;color:#c4b5fd;flex:none}#wkAd .x{background:none;border:0;color:inherit;opacity:.55;cursor:pointer;font-size:11px;padding:0 3px;flex:none}#wkAd .x:hover{opacity:1}
#wkAd.fl{position:fixed;left:10px;bottom:8px;z-index:900;background:#24242aee;border:1px solid #45454f;border-radius:14px;padding:3px 8px;color:#ddd;max-width:70vw}
#wkAdP{position:fixed;left:50%;bottom:44px;transform:translateX(-50%);z-index:9600;background:#24242a;border:1px solid #55505f;border-radius:12px;box-shadow:0 14px 40px #000a;padding:14px 16px;width:min(420px,92vw);font:13px system-ui,"Segoe UI",sans-serif;color:#e8e8ee;animation:wkAdIn .25s ease-out}
#wkAdP b{font-size:14px}#wkAdP p{margin:6px 0 10px;color:#b9b9c4}#wkAdP .r{display:flex;gap:8px;justify-content:flex-end}#wkAdP button{border:1px solid #4a4a55;background:#34343c;color:#eee;border-radius:7px;padding:6px 12px;cursor:pointer;font:12.5px system-ui}#wkAdP button.p{background:linear-gradient(135deg,#7c5cff,#ec4899);border:0;color:#fff;font-weight:600}
@keyframes wkAdIn{from{opacity:0;transform:translate(-50%,10px)}}`;
let el=null,timer=null,i=Math.floor(Math.random()*5),off=false;
const isPro=()=>!!(window.WKPRO&&WKPRO.pro);
function show(){if(off||isPro()||sessionStorage.getItem('wk-ad-aus'))return;if(!document.getElementById('wkAd-css'))document.head.insertAdjacentHTML('beforeend',`<style id="wkAd-css">${css}</style>`);
  const bar=document.querySelector('#status,.status');el=document.createElement('span');el.id='wkAd';if(!bar)el.classList.add('fl');(bar||document.body).append(el);rotate();timer=setInterval(rotate,40000)}
function rotate(){if(!el)return;if(isPro())return hide();const L=ads(),a=L[i++%L.length];el.innerHTML=`<span class="tg">${a.tag}</span><a ${a.href?`href="${a.href}" target="${/^https?:/.test(a.href)?'_blank" rel="noopener':'_self'}"`:''} title="${a.t}">${a.t}</a><button class="x" title="Für diese Sitzung ausblenden (mit Pro: nie)">✕</button>`;
  const ln=el.querySelector('a');if(a.go)ln.onclick=e=>{e.preventDefault();a.go()};el.querySelector('.x').onclick=()=>{sessionStorage.setItem('wk-ad-aus','1');hide()}}
function hide(){clearInterval(timer);el?.remove();el=null;document.getElementById('wkAdP')?.remove()}
/* Hinweis nach dem Exportieren (höchstens 1× pro Tag) */
function afterExport(){if(off||isPro())return;const d=new Date().toDateString();if(localStorage.getItem('wk-ad-tag')===d)return;localStorage.setItem('wk-ad-tag',d);
  setTimeout(()=>{if(isPro()||document.getElementById('wkAdP'))return;if(!document.getElementById('wkAd-css'))document.head.insertAdjacentHTML('beforeend',`<style id="wkAd-css">${css}</style>`);const ak=Math.random()<.3,p=document.createElement('div');p.id='wkAdP';
   p.innerHTML=ak?`<b>✓ Gespeichert</b><p>Aus der Tessera-Familie: <b>Aktienkompass</b> – Aktien finden, bewerten und verstehen. Gratis. <span style="font-size:10px;opacity:.7">Anzeige</span></p><div class="r"><button data-n>Später</button><button class="p" data-ak>Aktienkompass ansehen</button></div>`
    :`<b>✓ Gespeichert – gefällt dir ${APP}?</b><p>Mit <b>WerkSuite Pro</b> für CHF 2.– im Monat: ${HINT}, KI-Funktionen in allen Apps und keine Werbung mehr.</p><div class="r"><button data-n>Später</button><button class="p" data-pro>Pro ansehen</button></div>`;
   document.body.append(p);const close=()=>p.remove();p.querySelector('[data-n]').onclick=close;p.querySelector('[data-pro]')?.addEventListener('click',()=>{close();WKPRO.open()});p.querySelector('[data-ak]')?.addEventListener('click',()=>{close();window.open(AK,'_blank','noopener')});setTimeout(close,15000)},1200)}
const _click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){try{if(this.download)afterExport()}catch(e){}return _click.apply(this,arguments)};
/* Start: erst wenn klar ist, ob Pro aktiv ist */
const start=()=>Promise.resolve(window.WKPRO&&WKPRO.ready).catch(()=>{}).then(()=>setTimeout(show,1500));
document.readyState==='complete'?start():addEventListener('load',start);
try{new BroadcastChannel('werksuite').addEventListener('message',e=>{if(e.data?.t==='pro')setTimeout(()=>{if(isPro())hide()},300)})}catch(e){}
addEventListener('storage',e=>{if(e.key==='werksuite-lizenz')setTimeout(()=>{if(isPro())hide()},300)});
window.WerkWerbung={hide,show,afterExport,ads};
})();
