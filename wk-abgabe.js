/* WerkSuite – Abgeben: Schüler:innen schicken ihr aktuelles Projekt direkt an die Lehrperson (lehrer.html), von Browser zu Browser, ohne Cloud.
   Datei › Abgeben… → Name + Abgabe-Code → Senden. Nutzt PeerJS (MIT) nur für den ersten Kontakt. */
const WerkAbgabe=(()=>{
const APP=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');const LIB='https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js';
const lib=()=>window.Peer?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src=LIB;s.onload=res;s.onerror=()=>rej(new Error('Keine Internetverbindung.'));document.head.append(s)});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function capture(fn){let out=null;const od=window.download;window.download=(b,n)=>{out={blob:b instanceof Blob?b:new Blob([b]),name:n}};const oc=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download&&!out){out={url:this.href,name:this.download}}else oc.apply(this,arguments)};
  try{await fn()}finally{window.download=od;HTMLAnchorElement.prototype.click=oc}if(out&&out.url){out.blob=await (await fetch(out.url)).blob()}return out}
/* aktuelles Projekt als Datei holen */
async function projekt(){
  if(typeof kvGet==='function'&&typeof KEY!=='undefined'){const st=await kvGet(KEY);if(st){const nm=(typeof fileName!=='undefined'&&fileName)||(typeof docName!=='undefined'&&docName)||APP;return{blob:new Blob([JSON.stringify({werkabgabe:1,app:APP,key:KEY,state:st})],{type:'application/json'}),name:nm+'.werkabgabe'}}}
  if(APP==='PixelWerk'&&typeof saveProject==='function')return capture(saveProject);
  if(APP==='VektorWerk'&&typeof snapshot==='function')return{blob:new Blob([snapshot()],{type:'application/json'}),name:(docInfo?.name||'Zeichnung')+'.vkw'};
  return null}
async function send(code,name,file){await lib();const peer=new Peer({debug:0});await new Promise((res,rej)=>{peer.on('open',res);peer.on('error',rej)});
  try{const c=peer.connect('werksuite-abgabe-'+code.toLowerCase(),{reliable:true});await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('Keine offene Abgabe mit diesem Code gefunden.')),15000);c.on('open',()=>{clearTimeout(t);res()});c.on('error',e=>{clearTimeout(t);rej(e)});peer.on('error',e=>{clearTimeout(t);rej(e)})});
   const buf=await file.blob.arrayBuffer();const ok=new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('Keine Bestätigung erhalten.')),60000);c.on('data',m=>{if(m?.t==='ok'){clearTimeout(t);res(m)}else if(m?.t==='nein'){clearTimeout(t);rej(new Error(m.grund||'Abgabe abgelehnt.'))}})});
   c.send({t:'abgabe',name,app:APP,datei:file.name,typ:file.blob.type||'',daten:buf,zeit:Date.now()});return await ok}finally{setTimeout(()=>peer.destroy(),1500)}}
function open(){document.getElementById('wkAbg')?.remove();const d=document.createElement('div');d.id='wkAbg';d.style.cssText='position:fixed;inset:0;background:#0008;z-index:9600;display:flex;align-items:center;justify-content:center;font:13px system-ui,"Segoe UI",sans-serif;color:#e8e8ee';
  const inp='background:#18181c;border:1px solid #3a3a44;border-radius:7px;color:#eee;padding:8px;font:14px system-ui;width:100%;box-sizing:border-box;margin:4px 0 10px';
  d.innerHTML=`<div style="background:#24242a;border:1px solid #45454f;border-radius:12px;width:min(420px,92vw);padding:18px 20px;box-shadow:0 20px 50px #000a"><div style="display:flex;align-items:center"><b style="font-size:16px;flex:1">📤 Abgeben</b><button data-x style="background:none;border:0;color:#aaa;font-size:16px;cursor:pointer">✕</button></div>
   <p style="color:#a5a5b0;margin:6px 0 12px">Schickt dein aktuelles Projekt direkt an deine Lehrperson. Den Abgabe-Code bekommst du von ihr.</p>
   <label style="color:#9a9aa5">Dein Name</label><input id="aN" style="${inp}" value="${esc(localStorage.getItem('wk-team-name')||'')}" placeholder="Vorname Nachname">
   <label style="color:#9a9aa5">Abgabe-Code</label><input id="aC" style="${inp};text-transform:uppercase;letter-spacing:2px" maxlength="8" placeholder="z. B. 7KQ2XM">
   <label style="display:flex;gap:6px;align-items:center;color:#c9c9d2;margin-bottom:12px"><input type="checkbox" id="aF"> Stattdessen eine andere Datei abgeben</label>
   <button data-go style="width:100%;border:0;border-radius:8px;padding:10px;font:600 14px system-ui;color:#fff;background:linear-gradient(135deg,#14b8a6,#0ea5e9);cursor:pointer">Abgeben</button><p id="aM" style="min-height:18px;margin:10px 0 0;color:#fca5a5"></p></div>`;
  document.body.append(d);const q=s=>d.querySelector(s),msg=(t,ok)=>{q('#aM').style.color=ok?'#86efac':'#fca5a5';q('#aM').textContent=t};d.querySelectorAll('input').forEach(i=>i.addEventListener('keydown',e=>e.stopPropagation()));q('[data-x]').onclick=()=>d.remove();
  q('[data-go]').onclick=async()=>{const name=q('#aN').value.trim(),code=q('#aC').value.trim().toUpperCase();if(!name)return msg('Bitte deinen Namen eingeben.');if(code.length<4)return msg('Bitte den Abgabe-Code eingeben.');localStorage.setItem('wk-team-name',name);
   let file=null;if(q('#aF').checked||!(file=await projekt())){file=await new Promise(r=>{const i=document.createElement('input');i.type='file';i.onchange=()=>r(i.files[0]?{blob:i.files[0],name:i.files[0].name}:null);i.click()});if(!file)return msg('Keine Datei gewählt.')}
   if(file.blob.size>80e6)return msg('Die Datei ist zu groß (max. 80 MB).');q('[data-go]').disabled=true;msg('Sende „'+file.name+'“ …',true);
   try{await send(code,name,file);msg('✅ Abgegeben! Deine Lehrperson hat „'+file.name+'“ erhalten.',true);q('[data-go]').textContent='Fertig';setTimeout(()=>d.remove(),4000)}catch(e){msg(e.message||('Fehler: '+e.type));q('[data-go]').disabled=false}}}
const inject=()=>{const m=[...document.querySelectorAll('.menu')].find(x=>/^Datei/.test((x.querySelector(':scope>button')||x.firstElementChild)?.textContent.trim()||''));const dd=m?.querySelector('.dropdown,.dd');if(!dd||dd.querySelector('[data-abg]'))return;
  const b=document.createElement('button');b.dataset.abg=1;b.innerHTML='<span>📤 Abgeben (an Lehrperson)…</span><kbd></kbd>';b.onclick=e=>{e.stopPropagation();m.classList.remove('open');open()};dd.append(b)};
if(typeof window._buildMenus==='function'){const o=window._buildMenus;window._buildMenus=function(){const r=o.apply(this,arguments);inject();return r}}
addEventListener('load',()=>{inject();const bar=document.querySelector('.menu')?.parentElement;if(bar)new MutationObserver(inject).observe(bar,{childList:true,subtree:true})});
return{open,projekt,send};
})();
