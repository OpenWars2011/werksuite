/* WerkSuite – Live-Zusammenarbeit: mehrere Personen bearbeiten gleichzeitig dasselbe Dokument, direkt von Browser zu Browser (WebRTC, verschlüsselt).
   Kein Konto, keine Cloud-Speicherung. Nur zum ersten Verbinden wird der öffentliche Vermittlungsdienst von PeerJS (MIT) genutzt.
   Änderungen werden fein zusammengeführt: TextWerk pro Absatz, TabellenWerk pro Zelle, FolienWerk/LayoutWerk/ProtoWerk/CADWerk pro Objekt.
   Ablauf: Datei › Zusammenarbeiten… (Strg+Alt+T) → Sitzung starten → Code/Link teilen → andere treten bei. */
const WerkTeam=(()=>{
const APP=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');
const ONLINE='https://openwars2011.github.io/werksuite/';
const LIB='https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js';
const COLORS=['#ef4444','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ec4899','#14b8a6','#f97316'];
const LS={get:(k,d)=>{try{return localStorage.getItem(k)??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/* ---------- Diff/Patch: Objekte pro Schlüssel, Listen mit id pro Objekt, andere Listen pro Index ---------- */
const isIdArr=a=>Array.isArray(a)&&a.length>0&&a.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&x.id!=null);
const plain=o=>o&&typeof o==='object'&&!Array.isArray(o);
function diff(a,b){if(same(a,b))return null;
  if((isIdArr(a)||Array.isArray(a)&&!a.length)&&isIdArr(b)||isIdArr(a)&&Array.isArray(b)&&!b.length){const A=new Map((a||[]).map(x=>[x.id,x])),B=new Map(b.map(x=>[x.id,x]));const d={k:'ida',rm:[...A.keys()].filter(id=>!B.has(id)),add:{},up:{},order:b.map(x=>x.id)};
   b.forEach((x,i)=>{if(!A.has(x.id))d.add[x.id]={v:clone(x),after:i?b[i-1].id:null};else{const s=diff(A.get(x.id),x);if(s)d.up[x.id]=s}});
   const common=(a||[]).map(x=>x.id).filter(id=>B.has(id)),bc=d.order.filter(id=>A.has(id));d.reorder=!same(common,bc);return d}
  if(Array.isArray(a)&&Array.isArray(b)&&a.length===b.length){const d={k:'arr',i:{}};b.forEach((x,i)=>{const s=diff(a[i],x);if(s)d.i[i]=s});return d}
  if(plain(a)&&plain(b)){const d={k:'obj',set:{},del:Object.keys(a).filter(k=>!(k in b))};for(const k of Object.keys(b)){const s=diff(a[k],b[k]);if(s)d.set[k]=s}return d}
  return{k:'val',v:clone(b)}}
function patch(t,d){if(!d)return t;switch(d.k){case'val':return clone(d.v);
  case'obj':{const o=plain(t)?t:{};for(const k of d.del)delete o[k];for(const [k,s] of Object.entries(d.set))o[k]=patch(o[k],s);return o}
  case'arr':{if(!Array.isArray(t))return t;for(const [i,s] of Object.entries(d.i))if(+i<t.length)t[i]=patch(t[i],s);return t}
  case'ida':{let arr=Array.isArray(t)?t.filter(x=>!d.rm.includes(x?.id)):[];for(const [id,s] of Object.entries(d.up)){const i=arr.findIndex(x=>x.id==id);if(i>=0)arr[i]=patch(arr[i],s)}
   for(const id of d.order){const ad=d.add[id];if(!ad||arr.some(x=>x.id==id))continue;const p=ad.after==null?-1:arr.findIndex(x=>x.id==ad.after);arr.splice(p+1,0,clone(ad.v))}
   if(d.reorder){const pos=new Map(d.order.map((id,i)=>[id,i]));const known=arr.filter(x=>pos.has(x.id)).sort((x,y)=>pos.get(x.id)-pos.get(y.id));let j=0;arr=arr.map(x=>pos.has(x.id)?known[j++]:x)}return arr}}return t}
/* ---------- Anbindung an die Apps ---------- */
const caretBlock=()=>{const s=getSelection();if(!s.rangeCount||typeof P==='undefined'||!P.contains(s.anchorNode))return null;let n=s.anchorNode;while(n&&n.parentNode!==P)n=n.parentNode;return n&&n.nodeType===1?n:null};
const caretOff=el=>{const s=getSelection(),r=document.createRange();r.selectNodeContents(el);r.setEnd(s.anchorNode,s.anchorOffset);return r.toString().length};
function setCaret(el,off){const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n,left=off;while((n=w.nextNode())){if(left<=n.length){const r=document.createRange();r.setStart(n,left);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);return}left-=n.length}}
const ADAPT={
 TextWerk:{get(){[...P.children].forEach(c=>{if(!c.dataset.b)c.dataset.b=Math.random().toString(36).slice(2,9)});const seen=new Set();[...P.children].forEach(c=>{if(seen.has(c.dataset.b))c.dataset.b=Math.random().toString(36).slice(2,9);seen.add(c.dataset.b)});return{blocks:[...P.children].map(c=>({id:c.dataset.b,h:c.outerHTML})),name:docName}},
  set(s){const cb=caretBlock(),id=cb?.dataset.b,off=cb?caretOff(cb):0,keep=cb?.outerHTML;P.innerHTML=s.blocks.map(b=>b.id===id&&keep?keep:b.h).join('');if(s.name)docName=s.name;if(id){const el=P.querySelector(`[data-b="${id}"]`);if(el)setCaret(el,off)}changed()},busy:()=>false},
 TabellenWerk:{get(){const b=clone(book);delete b.act;return{book:b,fileName}},set(s){const act=book.act,n=book.sheets.length;book=s.book;book.act=Math.min(act,book.sheets.length-1);fileName=s.fileName;recalc();n!==book.sheets.length?build():paint()},busy:()=>typeof editing!=='undefined'&&editing},
 FolienWerk:{get:()=>({deck,fileName}),set(s){deck=s.deck;fileName=s.fileName;cur=Math.min(cur,deck.slides.length-1);render()},busy:()=>!!editingId},
 LayoutWerk:{get:()=>({doc,fileName}),set(s){doc=s.doc;fileName=s.fileName;if(typeof curPage!=='undefined')curPage=Math.min(curPage,doc.pages.length-1);render()},busy:()=>!!editing},
 ProtoWerk:{get:()=>({nodes,startFrame,fileName}),set(s){nodes=s.nodes;startFrame=s.startFrame;fileName=s.fileName;render()},busy:()=>!!editingId},
 CADWerk:{get:()=>({D,fileName}),set(s){D=s.D;fileName=s.fileName;ui()},busy:()=>false}};
const A=ADAPT[APP];
/* ---------- Verbindung ---------- */
let peer=null,conns=new Map(),host=false,code='',me={name:LS.get('wk-team-name',''),color:COLORS[Math.floor(Math.random()*COLORS.length)]},people=new Map(),last=null,applying=false,queue=[],sendT=null;
const lib=()=>window.Peer?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src=LIB;s.onload=res;s.onerror=()=>rej(new Error('Verbindungs-Bibliothek nicht erreichbar (Internet nötig).'));document.head.append(s)});
const pid=c=>'werksuite-'+APP.toLowerCase()+'-'+c.toLowerCase();
const mkCode=()=>Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('');
function send(c,m){try{c.open&&c.send(m)}catch(e){}}
function bcast(m,except){for(const c of conns.values())if(c!==except)send(c,m)}
function local(){if(!peer||applying)return;clearTimeout(sendT);sendT=setTimeout(()=>{const s=A.get(),d=diff(last,s);if(!d)return;last=clone(s);host?bcast({t:'patch',d,from:me.name}):bcast({t:'patch',d})},250)}
function flushLocal(){clearTimeout(sendT);const s=A.get(),d=diff(last,s);if(d){last=clone(s);bcast({t:'patch',d})}}
function applyPatch(d){if(A.busy()){queue.push(d);return}flushLocal();applying=true;try{const merged=patch(clone(A.get()),d);A.set(merged);last=clone(A.get())}catch(e){console.error('Team-Patch',e)}finally{applying=false}}
setInterval(()=>{if(queue.length&&!A.busy()){const q=queue;queue=[];q.forEach(applyPatch)}},400);
function applyFull(s){applying=true;try{A.set(clone(s));last=clone(A.get())}finally{applying=false}}
function onData(c,m){if(!m||typeof m!=='object')return;
  if(m.t==='hello'){people.set(c.peer,{name:m.name,color:m.color});if(host){send(c,{t:'full',s:A.get(),people:[...people.values(),me]});bcast({t:'people',list:[...people.values(),me]})}bar();toast2(`👋 ${m.name} ist dabei`)}
  else if(m.t==='full'){saveBefore().then(()=>{applyFull(m.s);people.clear();(m.people||[]).filter(p=>!(p.name===me.name&&p.color===me.color)).forEach((p,i)=>people.set('p'+i,p));bar();toast2('✅ Verbunden – ihr arbeitet jetzt gemeinsam')})}
  else if(m.t==='patch'){applyPatch(m.d);if(host)bcast({t:'patch',d:m.d},c)}
  else if(m.t==='people'){people.clear();m.list.filter(p=>p.name!==me.name||p.color!==me.color).forEach((p,i)=>people.set('p'+i,p));bar()}}
async function saveBefore(){try{if(window.WerkVersionen&&typeof kvGet==='function'&&typeof KEY!=='undefined'){const c=await kvGet(KEY);if(c)await WerkVersionen.addVersion('werksuite-apps','kv',KEY,c,'Vor Zusammenarbeit')}}catch(e){}}
function wire(c){c.on('data',m=>onData(c,m));c.on('close',()=>{const p=people.get(c.peer);conns.delete(c.peer);people.delete(c.peer);if(host){bcast({t:'people',list:[...people.values(),me]});p&&toast2(`${p.name} hat die Sitzung verlassen`)}else{toast2('Die Sitzung wurde beendet');leave()}bar()})}
async function startHost(){await lib();code=mkCode();host=true;peer=new Peer(pid(code),{debug:0});
  await new Promise((res,rej)=>{peer.on('open',res);peer.on('error',e=>{if(e.type==='unavailable-id'){peer.destroy();code=mkCode();peer=new Peer(pid(code));peer.on('open',res);peer.on('error',rej)}else rej(e)})});
  peer.on('connection',c=>{conns.set(c.peer,c);wire(c)});last=clone(A.get());bar()}
async function join(c0){await lib();code=c0.toUpperCase().replace(/[^A-Z0-9]/g,'');host=false;peer=new Peer({debug:0});await new Promise((res,rej)=>{peer.on('open',res);peer.on('error',rej)});
  const c=peer.connect(pid(code),{reliable:true});await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('Keine Sitzung mit diesem Code gefunden (oder das Netzwerk blockiert direkte Verbindungen).')),15000);c.on('open',()=>{clearTimeout(t);res()});c.on('error',e=>{clearTimeout(t);rej(e)});peer.on('error',e=>{clearTimeout(t);rej(e)})});
  conns.set(c.peer,c);wire(c);send(c,{t:'hello',name:me.name,color:me.color});bar()}
function leave(){try{for(const c of conns.values())c.close();peer&&peer.destroy()}catch(e){}peer=null;conns.clear();people.clear();host=false;code='';queue=[];bar();if(location.hash.startsWith('#team='))history.replaceState(null,'',location.pathname)}
/* ---------- Oberfläche ---------- */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toast2(t){const n=document.createElement('div');n.textContent=t;n.style.cssText='position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#0f766e;color:#fff;padding:9px 16px;border-radius:8px;z-index:9900;font:13px system-ui';document.body.append(n);setTimeout(()=>n.remove(),3200)}
const link=()=>ONLINE+APP+'.html#team='+code;
function bar(){let b=document.getElementById('wkTeam');if(!peer){b&&b.remove();return}if(!b){b=document.createElement('div');b.id='wkTeam';b.style.cssText='position:fixed;top:40px;left:50%;transform:translateX(-50%);z-index:9500;background:#123b37;border:1px solid #14b8a6;color:#e6fffa;border-radius:18px;padding:4px 8px 4px 12px;font:12px system-ui;display:flex;gap:8px;align-items:center;box-shadow:0 6px 20px #0006';document.body.append(b)}
  const ppl=[me,...people.values()];b.innerHTML=`👥 ${ppl.map(p=>`<span title="${esc(p.name)}" style="display:inline-flex;align-items:center;gap:4px"><i style="width:9px;height:9px;border-radius:50%;background:${p.color};display:inline-block"></i>${esc(p.name)}${p===me?' (du)':''}</span>`).join(' ')}
   <span style="opacity:.7">· Code <b>${code}</b></span><button data-c style="background:#0f766e;border:0;color:#fff;border-radius:10px;padding:2px 8px;cursor:pointer;font:11px system-ui">Link kopieren</button><button data-l style="background:none;border:1px solid #2dd4bf;color:#ccfbf1;border-radius:10px;padding:2px 8px;cursor:pointer;font:11px system-ui">Verlassen</button>`;
  b.querySelector('[data-c]').onclick=()=>navigator.clipboard?.writeText(link()).then(()=>toast2('Link kopiert – an die anderen schicken'));b.querySelector('[data-l]').onclick=async()=>{if(await WKFrage(host?['Sitzung beenden?','End the session?']:['Sitzung verlassen?','Leave the session?'],host?['Die anderen werden getrennt. Dein Dokument bleibt bei dir.','The others are disconnected. Your document stays with you.']:['Mit dem Link kannst du wieder dazukommen.','You can rejoin with the link.'],host?['Sitzung beenden','End session']:['Sitzung verlassen','Leave session']))leave()}}
function dlg(pre){if(!A)return alert('Zusammenarbeit gibt es in TextWerk, TabellenWerk, FolienWerk, LayoutWerk, ProtoWerk und CADWerk.');document.getElementById('wkTeamD')?.remove();const d=document.createElement('div');d.id='wkTeamD';
  d.style.cssText='position:fixed;inset:0;background:#0008;z-index:9600;display:flex;align-items:center;justify-content:center;font:13px system-ui,"Segoe UI",sans-serif;color:#e8e8ee';
  const inp='background:#18181c;border:1px solid #3a3a44;border-radius:7px;color:#eee;padding:8px;font:14px system-ui;width:100%;box-sizing:border-box';const bt='border:0;border-radius:8px;padding:9px 14px;cursor:pointer;font:600 13px system-ui';
  d.innerHTML=`<div style="background:#24242a;border:1px solid #45454f;border-radius:12px;width:min(440px,92vw);padding:18px 20px;box-shadow:0 20px 50px #000a">
   <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><b style="font-size:16px;flex:1">👥 Zusammenarbeiten</b><button data-x style="background:none;border:0;color:#aaa;font-size:16px;cursor:pointer">✕</button></div>
   ${peer?`<p>Du bist in der Sitzung <b>${code}</b>.</p><input readonly value="${link()}" style="${inp}"><div style="display:flex;gap:8px;margin-top:12px"><button data-copy style="${bt};background:#0f766e;color:#fff">Link kopieren</button><button data-leave style="${bt};background:#34343c;color:#eee">${host?'Sitzung beenden':'Verlassen'}</button></div>`:
   `<label style="display:block;color:#9a9aa5;margin-bottom:4px">Dein Name (sehen die anderen)</label><input id="tN" value="${esc(me.name)}" placeholder="z. B. Kim" style="${inp}">
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px"><div style="border:1px solid #3a3a44;border-radius:10px;padding:12px"><b>Neue Sitzung</b><p style="color:#9a9aa5;margin:6px 0 10px;font-size:12px">Dein aktuelles Dokument wird geteilt.</p><button data-host style="${bt};width:100%;background:linear-gradient(135deg,#14b8a6,#0ea5e9);color:#fff">Starten</button></div>
   <div style="border:1px solid #3a3a44;border-radius:10px;padding:12px"><b>Beitreten</b><input id="tC" value="${esc(pre||'')}" placeholder="Code, z. B. K7QX2M" maxlength="8" style="${inp};margin:8px 0;text-transform:uppercase;letter-spacing:2px"><button data-join style="${bt};width:100%;background:#34343c;color:#eee">Beitreten</button></div></div>`}
   <p id="tMsg" style="color:#fca5a5;min-height:16px;margin:10px 0 0"></p>
   <p style="color:#8a8a95;font-size:11.5px;margin:6px 0 0">🔒 Die Daten gehen direkt und verschlüsselt von Browser zu Browser, nichts wird auf einem Server gespeichert. Zum ersten Verbinden wird der Vermittlungsdienst von PeerJS genutzt. Manche Schul- oder Firmennetze blockieren direkte Verbindungen.</p></div>`;
  document.body.append(d);const q=s=>d.querySelector(s),msg=t=>q('#tMsg').textContent=t;d.querySelectorAll('input').forEach(i=>i.addEventListener('keydown',e=>e.stopPropagation()));
  q('[data-x]').onclick=()=>d.remove();d.onpointerdown=e=>{if(e.target===d)d.remove()};
  const nameOK=()=>{const n=q('#tN').value.trim();if(!n){msg('Bitte zuerst deinen Namen eingeben.');q('#tN').focus();return false}me.name=n.slice(0,24);LS.set('wk-team-name',me.name);return true};
  q('[data-host]')?.addEventListener('click',async()=>{if(!nameOK())return;msg('');q('[data-host]').textContent='Starte …';try{await startHost();d.remove();dlg()}catch(e){msg('Fehler: '+(e.message||e.type));q('[data-host]').textContent='Starten'}});
  q('[data-join]')?.addEventListener('click',async()=>{if(!nameOK())return;const c=q('#tC').value.trim();if(c.length<4)return msg('Bitte den Code eingeben.');msg('');q('[data-join]').textContent='Verbinde …';try{await join(c);d.remove()}catch(e){leave();msg(e.message||('Fehler: '+e.type));q('[data-join]').textContent='Beitreten'}});
  q('[data-copy]')?.addEventListener('click',()=>navigator.clipboard?.writeText(link()).then(()=>msg('Link kopiert ✓')));q('[data-leave]')?.addEventListener('click',()=>{leave();d.remove()})}
/* lokale Änderungen erkennen: jede App speichert über autosave() bzw. changed() */
if(A){if(typeof autosave==='function'){const o=autosave;autosave=function(){const r=o.apply(this,arguments);local();return r}}
  if(APP==='TextWerk'&&typeof P!=='undefined')P.addEventListener('input',local);
  addEventListener('keydown',e=>{if(e.ctrlKey&&e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='t'){e.preventDefault();dlg()}},true);
  const inject=()=>{const m=[...document.querySelectorAll('.menu')].find(x=>/^Datei/.test(x.querySelector(':scope>button')?.textContent.trim()||''));const dd=m?.querySelector('.dropdown,.dd');if(!dd||dd.querySelector('[data-team]'))return;
   const b=document.createElement('button');b.dataset.team=1;b.innerHTML='<span>👥 Zusammenarbeiten…</span><kbd>Strg+Alt+T</kbd>';b.onclick=e=>{e.stopPropagation();m.classList.remove('open');dlg()};dd.prepend(b)};
  if(typeof window._buildMenus==='function'){const o=window._buildMenus;window._buildMenus=function(){const r=o.apply(this,arguments);inject();return r}}
  addEventListener('load',()=>{inject();const bar0=document.querySelector('.menu')?.parentElement;if(bar0)new MutationObserver(inject).observe(bar0,{childList:true,subtree:true});
   const h=/^#team=([A-Za-z0-9]{4,8})/.exec(location.hash);if(h)setTimeout(()=>dlg(h[1].toUpperCase()),1200)})}
return{open:dlg,startHost,join,leave,diff,patch,state:()=>({peer:!!peer,host,code,people:[...people.values()],conns:conns.size}),_me:me};
})();
