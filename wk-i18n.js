/* WerkSuite – Sprache Deutsch/Englisch. Übersetzt die Oberfläche (Menüs, Menüband, Knöpfe, Tooltips, Dialoge) live,
   Dokumentinhalte und Eingabefelder bleiben unverändert. Umschalten: Knopf „EN/DE“ oben rechts oder WerkI18n.set('en'|'de'). */
(()=>{
const KEY='wk-lang';let lang=null;try{lang=localStorage.getItem(KEY)}catch(e){}
if(!lang)lang=/^de\b/i.test(navigator.language||'de')?'de':'en';
const D=window.WK_EN||{};
const KB=[[/\bStrg\b/g,'Ctrl'],[/\bUmschalt\b/g,'Shift'],[/\bEntf\b/g,'Del'],[/\bLeertaste\b/g,'Space'],[/\bEingabe\b/g,'Enter'],[/\bRück\b/g,'Backspace'],[/\bBild↑/g,'PgUp'],[/\bBild↓/g,'PgDn'],[/\bEinfg\b/g,'Ins'],[/\bPos1\b/g,'Home'],[/\bEnde\b/g,'End'],[/\bLinks\b/g,'Left'],[/\bRechts\b/g,'Right'],[/\bOben\b/g,'Up'],[/\bUnten\b/g,'Down']];
const RULES=[[/^die (erste|zweite) Figur \((.+)\)$/,(m,a,b)=>`the ${a==='erste'?'first':'second'} character (${tr(b)})`],[/^(\d+) Regeln? mit dieser Figur$/,'$1 rule(s) with this character'],[/^(.*) · (\d+) Szenen? · (\d+) Figur(en)?$/,(m,a,b,c)=>`${a} · ${b} scene${b==='1'?'':'s'} · ${c} character${c==='1'?'':'s'}`],[/^Zeile (\d+), Spalte (\d+)$/,'Line $1, column $2'],[/^(\d+) Punkte?$/,(m,a)=>a+(a==='1'?' point':' points')],[/^(\d+) Elemente?$/,(m,a)=>a+(a==='1'?' element':' elements')],[/^(\d+) Ereignisse?$/,(m,a)=>a+(a==='1'?' event':' events')],[/^Folie (\d+) von (\d+)(.*)$/,(m,a,b,c)=>`Slide ${a} of ${b}${tr(c)}`],[/^Seite (\d+) von (\d+)$/,'Page $1 of $2'],[/^Seite (\d+)$/,'Page $1'],[/^Folie (\d+)$/,'Slide $1'],[/^Ebene (\d+)$/,'Layer $1'],[/^Spur (\d+)$/,'Track $1'],[/^(\d+) Wörter · (\d+) Zeichen$/,'$1 words · $2 characters'],[/^(\d+) Seite\(n\)(.*)$/,(m,a,b)=>`${a} page(s)${b}`],[/^Über (\w+)$/,'About $1'],[/^Speichern \((.+)\)$/,'Save ($1)'],[/^Öffnen… \((.+)\)$/,'Open… ($1)'],[/^Heute, (.+)$/,'Today, $1'],[/^Gestern, (.+)$/,'Yesterday, $1'],[/^Zoom (\d+) ?%$/,'Zoom $1%']];
const kb=s=>{for(const [r,v] of KB)s=s.replace(r,v);return s};
const cache=new Map();
function tr(s){if(!s||lang!=='en')return s;if(cache.has(s))return cache.get(s);const out=tr0(s);cache.set(s,out);return out}
function tr0(s){const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(s),core=m[2];if(!core)return s;
  let r=D[core];if(r)return m[1]+r+m[3];
  for(const [re,rep] of RULES){if(re.test(core))return m[1]+core.replace(re,rep)+m[3]}
  /* Tastenkürzel wie „Strg+Umschalt+S“ */
  if(/^[A-Za-zÄÖÜ0-9+↑↓←→.,\-#ß ]{1,30}$/.test(core)&&/Strg|Umschalt|Entf|Leertaste|Eingabe|Pos1|Einfg/.test(core))return m[1]+kb(core)+m[3];
  /* Symbol vorne / Kürzel hinten / Auslassungspunkte */
  const p=/^([^A-Za-zÄÖÜäöü0-9„"(]*)(.*?)(\s*\((?:Strg|Umschalt|Alt|F\d|Entf|Leertaste|Eingabe|[A-Z]\b)[^)]*\))?([…:]?)$/.exec(core);
  if(p&&(p[1]||p[3]||p[4])){const base=p[2].trim(),t=D[base]||D[base+p[4]]&&D[base+p[4]].replace(/[…:]$/,'');if(t)return m[1]+p[1]+t+(p[3]?kb(p[3]):'')+(D[base+p[4]]?(p[4]&&!/[…:]$/.test(t)?p[4]:''):p[4])+m[3]}
  return s}
const SKIP='script,style,textarea,input,select,canvas,svg,[contenteditable=""],[contenteditable="true"],.ws-noi18n,#page,#doc,.page,#stage,#thumbs,#pages,#gridWrap,#canvas,#viewer>:not(#welcome):not(#dropHint),#list,#view:not(.ws-ui),#wkSout,#wkSin,.cell-edit,#layerList .nm,#bin .nm';
const ATTR=['title','placeholder','aria-label'];
function node(n){if(n.nodeType===3){const p=n.parentElement;if(!p||p.closest(SKIP))return;const t=tr(n.nodeValue);if(t!==n.nodeValue)n.nodeValue=t;return}
  if(n.nodeType!==1||n.matches?.('script,style'))return;if(n.closest(SKIP)&&!n.matches('input,select,textarea'))return;
  for(const a of ATTR){const v=n.getAttribute?.(a);if(v){const t=tr(v);if(t!==v)n.setAttribute(a,t)}}
  if(n.matches('input[type=button],input[type=submit]')&&n.value){n.value=tr(n.value)}
  if(n.matches('select')){[...n.options].forEach(o=>{const t=tr(o.text);if(t!==o.text)o.text=t});return}
  if(n.matches('input,textarea'))return;
  const w=document.createTreeWalker(n,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:x=>x.nodeType===1&&x.matches(SKIP)&&!x.matches('input,select,textarea')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  let x;while((x=w.nextNode())){if(x.nodeType===3){const t=tr(x.nodeValue);if(t!==x.nodeValue)x.nodeValue=t}else{for(const a of ATTR){const v=x.getAttribute(a);if(v){const t=tr(v);if(t!==v)x.setAttribute(a,t)}}if(x.matches('select'))[...x.options].forEach(o=>{const t=tr(o.text);if(t!==o.text)o.text=t});if(x.matches('input[type=button],input[type=submit]')&&x.value)x.value=tr(x.value)}}}
let queue=new Set(),sched=false;
function flush(){sched=false;const q=queue;queue=new Set();q.forEach(n=>{if(n.isConnected)node(n)})}
function start(){if(lang!=='en')return;document.documentElement.lang='en';if(document.title)document.title=tr(document.title);node(document.body);
  new MutationObserver(ms=>{for(const m of ms){if(m.type==='characterData')queue.add(m.target);else if(m.type==='attributes')queue.add(m.target);else m.addedNodes.forEach(n=>queue.add(n))}if(!sched){sched=true;queueMicrotask(flush)}}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR});
  /* Meldungsfenster */const oa=window.alert,oc=window.confirm,op=window.prompt;window.alert=m=>oa.call(window,tr(String(m)));window.confirm=m=>oc.call(window,tr(String(m)));window.prompt=(m,d)=>op.call(window,tr(String(m)),d)}
function toggleBtn(){const b=document.createElement('button');b.id='wkLang';b.textContent=lang==='en'?'DE':'EN';b.title=lang==='en'?'Auf Deutsch umschalten':'Switch to English';b.className='ws-noi18n';
  b.onclick=()=>{try{localStorage.setItem(KEY,lang==='en'?'de':'en')}catch(e){}location.reload()};const pill=document.getElementById('wkp-pill');
  const nr=document.querySelector('nav .navr');if(pill)pill.prepend(b);else if(nr){b.className+=' chip';nr.append(b)}else{b.style.cssText='position:fixed;top:10px;right:12px;z-index:9000;background:#2a2a31;color:#ddd;border:1px solid #45454f;border-radius:6px;padding:4px 9px;cursor:pointer;font:12px system-ui';document.body.append(b)}}
const go=()=>{start();setTimeout(toggleBtn,400)};document.readyState==='loading'?addEventListener('DOMContentLoaded',go):go();
window.WerkI18n={lang:()=>lang,t:tr,set:l=>{try{localStorage.setItem(KEY,l)}catch(e){}location.reload()}};
})();
