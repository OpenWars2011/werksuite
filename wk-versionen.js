/* WerkSuite – Versionsverlauf: Beim automatischen Speichern wird höchstens alle 2 Minuten eine Version abgelegt (lokal, IndexedDB „werksuite-versionen“).
   Datei › Versionsverlauf… oder Strg+Alt+H: Liste aller Stände, Wiederherstellen, Löschen. Gratis 10 Versionen pro Projekt, mit Pro 60. */
(()=>{
const APP=(location.pathname.split('/').pop()||'').replace(/\.html$/,'')||'App';
const WATCH={'werksuite-apps':{kv:1},vektorwerk:{d:'auto'},motionwerk:{d:'auto'},videowerk:{proj:'auto'}};
const GAP=120000,VDB='werksuite-versionen',last={},sig={};let dbP=null;
const vdb=()=>dbP||(dbP=new Promise((res,rej)=>{const r=indexedDB.open(VDB,1);r.onupgradeneeded=()=>{const s=r.result.createObjectStore('v',{keyPath:'id',autoIncrement:true});s.createIndex('app','app')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const tx=(mode,fn)=>vdb().then(d=>new Promise((res,rej)=>{const t=d.transaction('v',mode),s=t.objectStore('v');let out;Promise.resolve(fn(s)).then(o=>out=o);t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error)}));
const req=q=>new Promise((res,rej)=>{q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
const limit=()=>window.WKPRO&&WKPRO.pro?60:10;
const hash=v=>{try{const s=JSON.stringify(v);let h=0;for(let i=0;i<s.length;i+=Math.max(1,s.length>>16))h=(h*31+s.charCodeAt(i))|0;return s.length+':'+h}catch(e){return Math.random()+''}};
const size=v=>{try{return JSON.stringify(v).length}catch(e){return 0}};
async function addVersion(db,store,key,val,note){const id=db+'/'+store+'/'+key,h=hash(val);if(sig[id]===h&&!note)return;sig[id]=h;
  await tx('readwrite',s=>s.add({app:APP,db,store,key,t:Date.now(),val,size:size(val),note:note||''}));
  const all=(await list()).filter(x=>x.db===db&&x.store===store&&x.key===key);const over=all.length-limit();if(over>0)await tx('readwrite',s=>{all.slice(-over).forEach(x=>s.delete(x.id))})}
async function list(){const rows=await tx('readonly',s=>req(s.index('app').getAll(APP)));return(rows||[]).sort((a,b)=>b.t-a.t)}
const _put=IDBObjectStore.prototype.put;
IDBObjectStore.prototype.put=function(v,k){try{const db=this.transaction.db.name,w=WATCH[db],want=w&&w[this.name];if(want&&(want===1||want===k)&&typeof k==='string'&&!/^wk-|-meta$/.test(k)){const id=db+'/'+this.name+'/'+k,now=Date.now();
   if(!last[id]||now-last[id]>=GAP){last[id]=now;const val=structuredClone(v),store=this.name;setTimeout(()=>addVersion(db,store,k,val).catch(()=>{}),0)}}}catch(e){}return _put.apply(this,arguments)};
const openRaw=name=>new Promise((res,rej)=>{const r=indexedDB.open(name);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function restore(v){const d=await openRaw(v.db);const cur=await new Promise(r=>{const q=d.transaction(v.store).objectStore(v.store).get(v.key);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});
  if(cur!=null)await addVersion(v.db,v.store,v.key,cur,'Stand vor dem Wiederherstellen');
  await new Promise((res,rej)=>{const t=d.transaction(v.store,'readwrite');_put.call(t.objectStore(v.store),v.val,v.key);t.oncomplete=res;t.onerror=()=>rej(t.error)});d.close();sessionStorage.setItem('wkv-restored',String(v.t));location.reload()}
const fmt=t=>{const d=new Date(t),n=new Date(),y=new Date(n-864e5),hm=d.toLocaleTimeString('de-CH',{hour:'2-digit',minute:'2-digit'});return d.toDateString()===n.toDateString()?'Heute, '+hm:d.toDateString()===y.toDateString()?'Gestern, '+hm:d.toLocaleDateString('de-CH',{weekday:'short',day:'numeric',month:'short'})+', '+hm};
const kb=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const css=`#wkv{position:fixed;inset:0;background:#0008;z-index:9500;display:flex;align-items:center;justify-content:center;font:13px system-ui,"Segoe UI",sans-serif;color:#e8e8ee}#wkv .bx{background:#25252b;border:1px solid #45454f;border-radius:10px;width:min(560px,94vw);max-height:84vh;display:flex;flex-direction:column;box-shadow:0 20px 50px #000a}
#wkv h3{margin:0;padding:14px 18px;font-size:15px;border-bottom:1px solid #3a3a44;display:flex;align-items:center;gap:8px}#wkv h3 span{flex:1}#wkv .ls{overflow:auto;padding:6px 10px}#wkv .it{display:flex;align-items:center;gap:10px;padding:8px;border-radius:6px}#wkv .it:hover{background:#30303a}#wkv .it .t{flex:1}#wkv .it small{color:#9a9aa5;display:block}
#wkv button{background:#34343c;color:#eee;border:1px solid #4a4a55;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit}#wkv button.p{background:#7c5cff;border-color:#7c5cff}#wkv .ft{padding:10px 18px;border-top:1px solid #3a3a44;color:#9a9aa5;font-size:12px;display:flex;gap:8px;align-items:center}#wkv .ft span{flex:1}#wkv .em{padding:30px;text-align:center;color:#9a9aa5}`;
async function open(){document.getElementById('wkv')?.remove();if(!document.getElementById('wkv-css'))document.head.insertAdjacentHTML('beforeend',`<style id="wkv-css">${css}</style>`);
  let rows=[];try{rows=await list()}catch(e){}const el=document.createElement('div');el.id='wkv';
  el.innerHTML=`<div class="bx"><h3>🕘 <span>Versionsverlauf – ${APP}</span><button data-x>✕</button></h3><div class="ls">${rows.length?rows.map(v=>`<div class="it"><div class="t"><b>${fmt(v.t)}</b><small>${v.note?v.note+' · ':''}${v.key} · ${kb(v.size||0)}</small></div><button class="p" data-r="${v.id}">Wiederherstellen</button><button data-d="${v.id}" title="Version löschen">🗑</button></div>`).join(''):'<div class="em">Noch keine Versionen.<br>Sobald du arbeitest, wird beim automatischen Speichern höchstens alle 2 Minuten ein Stand abgelegt.</div>'}</div>
  <div class="ft"><span>Gespeichert nur auf diesem Gerät · ${limit()} Versionen pro Projekt${window.WKPRO&&!WKPRO.pro?' (mit Pro 60)':''}</span>${rows.length?'<button data-all>Alle löschen</button>':''}</div></div>`;
  document.body.append(el);el.onclick=async e=>{const b=e.target.closest('button');if(e.target===el||b?.dataset.x!==undefined&&b){el.remove();return}if(!b)return;
   if(b.dataset.r){const v=rows.find(x=>x.id==b.dataset.r);if(confirm(`Stand von „${fmt(v.t)}“ wiederherstellen?\nDer aktuelle Stand wird vorher als eigene Version gesichert.`))restore(v)}
   if(b.dataset.d){await tx('readwrite',s=>s.delete(+b.dataset.d));open()}
   if(b.dataset.all!==undefined&&confirm('Alle Versionen dieser App löschen?')){await tx('readwrite',s=>rows.forEach(x=>s.delete(x.id)));open()}}}
function inject(){const m=[...document.querySelectorAll('.menu')].find(x=>/^Datei/.test((x.querySelector(':scope>button')?.textContent||'').trim()));if(!m)return;const dd=m.querySelector('.dropdown,.dd');if(!dd||dd.querySelector('[data-wkv]'))return;
  const b=document.createElement('button');b.dataset.wkv=1;b.innerHTML='<span>🕘 Versionsverlauf…</span><kbd>Strg+Alt+H</kbd>';b.onclick=()=>{m.classList.remove('open');open()};const f=document.createElement('button');f.dataset.wkv=2;f.innerHTML='<span>📁 Meine Dateien…</span>';f.onclick=()=>{m.classList.remove('open');window.open('dateien.html','_blank')};const g=document.createElement('button');g.dataset.wkv=3;g.innerHTML='<span>🧩 Vorlagen-Galerie…</span>';g.onclick=()=>{m.classList.remove('open');location.href='vorlagen.html#'+APP};const hr=dd.querySelector('hr');hr?(hr.before(g),hr.before(b),hr.before(f)):dd.append(g,b,f)}
if(typeof window._buildMenus==='function'){const o=window._buildMenus;window._buildMenus=function(){const r=o.apply(this,arguments);inject();return r}}
addEventListener('DOMContentLoaded',()=>{inject();const bar=document.querySelector('.menu')?.parentElement;if(bar)new MutationObserver(()=>inject()).observe(bar,{childList:true,subtree:true})});
addEventListener('keydown',e=>{if(e.ctrlKey&&e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='h'){e.preventDefault();open()}},true);
addEventListener('load',()=>{const r=sessionStorage.getItem('wkv-restored');if(r){sessionStorage.removeItem('wkv-restored');const n=document.createElement('div');n.textContent='🕘 Version von '+fmt(+r)+' wiederhergestellt';n.style.cssText='position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#7c5cff;color:#fff;padding:9px 16px;border-radius:8px;z-index:9600;font:13px system-ui';document.body.append(n);setTimeout(()=>n.remove(),3500)}});
window.WerkVersionen={open,list,addVersion};
})();
