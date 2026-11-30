/* WerkSuite – gemeinsame Grundlage: Helfer, Dialoge, Menüs + Tastatur, Speichern */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),uid=()=>Math.random().toString(36).slice(2,9);
document.body.insertAdjacentHTML('beforeend',`<div id="wkModal" class="modal hidden"><div class="box"><h2 id="wkMT"></h2><div id="wkMB"></div><div class="row end" style="margin-top:12px"><button class="btn" id="wkMC">Abbrechen</button><button class="btn primary" id="wkMO">OK</button></div></div></div><div id="toast" class="hidden"></div><div id="busy" class="hidden"><div id="busyT">Bitte warten…</div></div><input type="file" id="wkFile" class="hidden">`);
let _tt;function toast(m,ms=2200){const t=$('#toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(_tt);_tt=setTimeout(()=>t.classList.add('hidden'),ms)}
function busy(on,txt){$('#busy').classList.toggle('hidden',!on);if(txt)$('#busyT').textContent=txt}
function dialog(title,html,{onOk,onCancel,okText='OK',noCancel,wide}={}){const M=$('#wkModal');$('#wkMT').textContent=title;$('#wkMB').innerHTML=html;$('.box',M).style.minWidth=wide?'min(700px,94vw)':'';$('#wkMO').textContent=okText;$('#wkMC').classList.toggle('hidden',!!noCancel);M.classList.remove('hidden');
  const close=()=>M.classList.add('hidden');$('#wkMO').onclick=()=>{if(onOk&&onOk()===false)return;close()};$('#wkMC').onclick=()=>{close();onCancel&&onCancel()};setTimeout(()=>$('#wkMB input,#wkMB textarea')?.focus(),0)}
const dialogOpen=()=>!$('#wkModal').classList.contains('hidden');
function ask(title,label,val=''){return new Promise(r=>{dialog(title,`<div class="f">${esc(label)}<input id="wkAsk" value="${esc(val)}" style="width:240px"></div>`,{onOk:()=>r($('#wkAsk').value),onCancel:()=>r(null)});$('#wkAsk').onkeydown=e=>{if(e.key==='Enter')$('#wkMO').click()}})}
function download(data,name,type){const b=data instanceof Blob?data:new Blob([data],{type:type||'application/octet-stream'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
function pickFile(accept,multiple){return new Promise(r=>{const i=$('#wkFile');i.accept=accept||'';i.multiple=!!multiple;i.value='';i.onchange=()=>r([...i.files]);i.click()})}
const _libs={};function loadLib(src){return _libs[src]=_libs[src]||new Promise((r,j)=>{const s=document.createElement('script');s.src=src;s.onload=r;s.onerror=()=>j(new Error('Bibliothek konnte nicht geladen werden (Internet?)'));document.head.append(s)})}
const readAs=(f,how='DataURL')=>new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x['readAs'+how](f)});
function ctxMenu(e,items){e.preventDefault();$('#ctx')?.remove();const m=document.createElement('div');m.id='ctx';items.forEach(it=>{if(it==='-'){m.append(document.createElement('hr'));return}const b=document.createElement('button');b.innerHTML=`<span>${it[0]}</span>`;b.onclick=()=>{m.remove();it[1]()};m.append(b)});document.body.append(m);
  m.style.left=Math.min(e.clientX,innerWidth-m.offsetWidth-6)+'px';m.style.top=Math.min(e.clientY,innerHeight-m.offsetHeight-6)+'px';setTimeout(()=>document.addEventListener('pointerdown',ev=>{if(!m.contains(ev.target))m.remove()},{once:true}),0)}
/* Speicher (IndexedDB, je App ein Schlüssel) */
function _db(){return new Promise((res,rej)=>{const r=indexedDB.open('werksuite-apps',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function kvSet(k,v){try{const d=await _db();await new Promise(r=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=r;t.onerror=r})}catch(e){}}
async function kvGet(k){try{const d=await _db();return await new Promise(r=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)})}catch(e){return null}}
let _st;function autosave(k,fn,ms=800){clearTimeout(_st);_st=setTimeout(()=>kvSet(k,fn()),ms)}
/* Verlauf */
function History(get,set,max=100){const H={u:[],r:[],push(n){H.u.push({n,s:get()});if(H.u.length>max)H.u.shift();H.r=[]},undo(){if(!H.u.length)return toast('Nichts zum Rückgängigmachen');const h=H.u.pop();H.r.push({n:h.n,s:get()});set(h.s);toast('Rückgängig: '+h.n,900)},redo(){if(!H.r.length)return;const h=H.r.pop();H.u.push({n:h.n,s:get()});set(h.s)}};return H}
/* Menüs + Tastaturbefehle. MENUS = Funktion → [[Name,[[Text,fn,Taste]|'-'|'#Überschrift']]] */
let _KEYS={},_menusFn=null;
function menus(fn,appName,color){_menusFn=fn;const mb=$('#menubar');if(!mb.querySelector('.logo'))mb.insertAdjacentHTML('afterbegin',`<span class="logo"><i style="background:${color}"></i>${appName}</span>`);_buildMenus()}
function _buildMenus(openName){const mb=$('#menubar');mb.querySelectorAll('.menu').forEach(m=>m.remove());_KEYS={};_menusFn().forEach(([name,items])=>{const m=document.createElement('div');m.className='menu';m.innerHTML=`<button>${name}</button><div class="dropdown"></div>`;const dd=m.querySelector('.dropdown');
  items.forEach(it=>{if(!it)return;if(it==='-'){dd.append(document.createElement('hr'));return}if(typeof it==='string'&&it[0]==='#'){dd.insertAdjacentHTML('beforeend',`<div class="hd">${esc(it.slice(1))}</div>`);return}const [lab,f,kb]=it,b=document.createElement('button');b.innerHTML=`<span>${lab}</span>${kb?`<kbd>${kb}</kbd>`:''}`;b.onclick=()=>{_closeMenus();f()};dd.append(b);if(kb)_KEYS[kb]=f});
  m.firstChild.onclick=e=>{e.stopPropagation();const o=m.classList.contains('open');_closeMenus();if(!o)_buildMenus(name)};m.firstChild.onmouseenter=()=>{if($('#menubar .menu.open')&&!m.classList.contains('open'))_buildMenus(name)};mb.append(m);if(name===openName)m.classList.add('open')})}
function _closeMenus(){$$('#menubar .menu.open').forEach(m=>m.classList.remove('open'))}
document.addEventListener('pointerdown',e=>{if(!e.target.closest?.('#menubar'))_closeMenus()});
function keyCombo(e){let k=e.key,c=e.ctrlKey||e.metaKey,a=e.altKey;if(e.getModifierState?.('AltGraph')){c=false;a=false}if(/^Key[A-Z]$/.test(e.code))k=e.code.slice(3);else if(/^Digit\d$/.test(e.code))k=e.code.slice(5);else k={' ':'Leertaste',Delete:'Entf',Backspace:'Rück',ArrowLeft:'Links',ArrowRight:'Rechts',ArrowUp:'Oben',ArrowDown:'Unten',Escape:'Esc',Enter:'Eingabe',Home:'Pos1',End:'Ende',PageUp:'BildAuf',PageDown:'BildAb'}[k]||k;
  return(c?'Strg+':'')+(a?'Alt+':'')+(e.shiftKey&&(k.length>1||/[A-Z0-9]/.test(k))?'Umschalt+':'')+k}
let EXTRA_KEYS={},keyFilter=null;
document.addEventListener('keydown',e=>{if(dialogOpen()){if(e.key==='Escape')$('#wkMC').click();if(e.key==='Enter'&&e.target.tagName!=='TEXTAREA')$('#wkMO').click();return}const c=keyCombo(e);const typing=e.target.closest?.('input,textarea,select,[contenteditable="true"],[contenteditable=""]');
  if(keyFilter&&keyFilter(e,c,typing)===false)return;const f=_KEYS[c]||EXTRA_KEYS[c];if(!f)return;if(typing&&!/^(Strg|Alt|F\d)/.test(c))return;if(typing&&['Strg+A','Strg+C','Strg+V','Strg+X','Strg+Z','Strg+Umschalt+Z','Strg+Y'].includes(c)&&!keyFilter)return;e.preventDefault();f()});
window.addEventListener('beforeunload',()=>{});
