/* WerkSuite Cloud-Sync (Pro) – für „Meine Dateien“.
   Packt alle Projekte (wie „Alles sichern“), komprimiert sie, verschlüsselt sie mit einem Schlüssel aus deiner
   Lizenz (AES-GCM) und legt sie auf dem WerkSuite-Server ab. Andere Geräte mit derselben Lizenz holen sie zurück.
   Braucht buildBackup()/applyBackup()/load() aus dateien.html. */
(()=>{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isEN=()=>!!(window.WerkI18n&&WerkI18n.lang&&WerkI18n.lang()==='en'),T=(d,e)=>isEN()?e:d;
const SERVER=()=>(window.WKPRO?.config?.kiServer||'').replace(/\/$/,''),lic=()=>(localStorage.getItem('werksuite-lizenz')||'').trim();
const ST=()=>{try{return JSON.parse(localStorage.getItem('wk-sync'))||{}}catch(e){return{}}},setST=o=>localStorage.setItem('wk-sync',JSON.stringify({...ST(),...o}));
const MAX=20*1024*1024,AUTO_MIN=30;
const mb=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB',when=t=>new Date(t).toLocaleString(isEN()?'en-GB':'de-CH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const say=m=>typeof toast==='function'?toast(m):alert(m);
/* Abo-Lizenzen tragen einen festen Schlüssel k, damit alte Sicherungen nach einer Verlängerung lesbar bleiben */
async function key(){let g=lic();try{const p=JSON.parse(atob(g.split('.')[0].replace(/-/g,'+').replace(/_/g,'/')).replace(/[^\x20-\x7e]/g,'?'));if(p.k)g='k|'+p.k}catch(e){}const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('werksuite-sync|'+g));return crypto.subtle.importKey('raw',h,'AES-GCM',false,['encrypt','decrypt'])}
async function pack(obj){const gz=await new Response(new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();const iv=crypto.getRandomValues(new Uint8Array(12));
  return new Blob([new TextEncoder().encode('WKS1'),iv,await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(),gz)])}
async function unpack(buf){const u=new Uint8Array(buf);if(new TextDecoder().decode(u.slice(0,4))!=='WKS1')throw new Error(T('Unbekanntes Format','Unknown format'));let pt;
  try{pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(4,16)},await key(),u.slice(16))}catch(e){throw new Error(T('Entschlüsseln fehlgeschlagen – wurde die Sicherung mit einer anderen Lizenz erstellt?','Decryption failed – was it made with a different license?'))}
  return JSON.parse(await new Response(new Blob([pt]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}
async function api(path,init={}){let r;try{r=await fetch(SERVER()+path,{...init,headers:{'X-Lizenz':lic(),...(init.headers||{})}})}catch(e){throw new Error(T('Server nicht erreichbar – bist du online?','Server not reachable – are you online?'))}
  if(!r.ok){let m='';try{m=(await r.json()).fehler}catch(e){}throw new Error(m||T('Fehler ','Error ')+r.status)}return r}
const info=async()=>(await api('/sync/info')).json();
async function upload(quiet){const b=await pack(await buildBackup());if(b.size>MAX)throw new Error(T(`Deine Projekte sind zusammen zu gross für die Cloud (${mb(b.size)}, höchstens 20 MB). Benutze „Alles sichern“.`,`Your projects are too large for the cloud (${mb(b.size)}, max 20 MB). Use “Back up everything”.`));
  const r=await(await api('/sync',{method:'PUT',body:b,headers:{'Content-Type':'application/octet-stream'}})).json();setST({lastUp:r.t,lastKnown:r.t});if(!quiet)say(T('☁ In die Cloud gesichert (','☁ Saved to the cloud (')+mb(r.size)+')');return r}
async function download(){const r=await api('/sync'),t=+r.headers.get('X-Stand')||Date.now(),obj=await unpack(await r.arrayBuffer());await applyBackup(obj);setST({lastKnown:t});say(T('☁ Aus der Cloud geladen','☁ Loaded from the cloud'));if(typeof load==='function')load()}
function busy(b,t){if(!b)return;b.disabled=!!t;if(t){b.dataset.l??=b.textContent;b.textContent='⏳ '+t}else if(b.dataset.l){b.textContent=b.dataset.l;delete b.dataset.l}}
async function panel(){$('#wks-d')?.remove();const d=document.createElement('div');d.id='wks-d';d.style.cssText='position:fixed;inset:0;background:#000a;z-index:50;display:flex;align-items:center;justify-content:center';
  d.innerHTML=`<div style="width:min(520px,94vw);background:#17141a;border:1px solid #2c2630;border-radius:14px;padding:20px 22px;box-shadow:0 20px 60px #000c"><div style="display:flex;align-items:center;gap:8px"><b style="font-size:19px;flex:1">☁ Cloud-Sync</b><button class="btn" id="wks-x">✕</button></div><div id="wks-b" style="margin-top:10px">${T('Lade …','Loading …')}</div></div>`;
  document.body.append(d);d.onpointerdown=e=>{if(e.target===d)d.remove()};$('#wks-x').onclick=()=>d.remove();const B=$('#wks-b');
  try{await window.WKPRO?.ready}catch(e){}
  if(!SERVER()){B.innerHTML=`<p style="color:#a59aa3">${T('Cloud-Sync ist auf dieser WerkSuite noch nicht eingerichtet.','Cloud sync is not set up for this WerkSuite yet.')}</p>`;return}
  if(!window.WKPRO?.pro){B.innerHTML=`<p>${T('Mit <b>WerkSuite Pro</b> sind deine Projekte auf allen Geräten: Am Schul-PC sichern, zu Hause weiterarbeiten.','With <b>WerkSuite Pro</b> your projects are on all your devices.')}</p><ul style="color:#a59aa3;font-size:13.5px"><li>${T('verschlüsselt mit deinem Lizenzschlüssel','encrypted with your license key')}</li><li>${T('bis 20 MB (komprimiert)','up to 20 MB (compressed)')}</li><li>${T('automatisch beim Öffnen von „Meine Dateien“','automatically when opening “My files”')}</li></ul><button class="btn pri" id="wks-pro">★ ${T('Pro freischalten','Get Pro')}</button>`;$('#wks-pro').onclick=()=>{d.remove();WKPRO.open('Cloud-Sync')};return}
  const draw=async()=>{let I;try{I=await info()}catch(e){B.innerHTML=`<p style="color:#ff8787">${esc(e.message)}</p>`;return}const st=ST();
    B.innerHTML=`<p style="margin:0 0 12px">${I.t?T(`In der Cloud: Sicherung vom <b>${when(I.t)}</b> (${mb(I.size)})${I.t===st.lastUp?' – von diesem Gerät':''}.`,`In the cloud: backup from <b>${when(I.t)}</b> (${mb(I.size)})${I.t===st.lastUp?' – from this device':''}.`):T('Noch nichts in der Cloud.','Nothing in the cloud yet.')}</p>
     <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="wks-up">⬆ ${T('Jetzt hochladen','Upload now')}</button>${I.t?`<button class="btn" id="wks-down">⬇ ${T('Herunterladen und einspielen','Download and restore')}</button><button class="btn" id="wks-del" title="${T('Aus der Cloud löschen','Delete from cloud')}">🗑</button>`:''}</div>
     <label style="display:flex;gap:8px;align-items:center;margin-top:14px;font-size:14px"><input type="checkbox" id="wks-auto" ${st.auto!==false?'checked':''}> ${T(`Automatisch hochladen, wenn ich „Meine Dateien“ öffne (höchstens alle ${AUTO_MIN} Min.)`,`Upload automatically when I open “My files” (at most every ${AUTO_MIN} min)`)}</label>
     <p style="color:#a59aa3;font-size:12.5px;margin:12px 0 0">${T('Die Daten werden auf deinem Gerät mit einem Schlüssel aus deiner Lizenz verschlüsselt und auf dem WerkSuite-Server (Cloudflare) gespeichert. Alle Geräte mit derselben Lizenz teilen sich eine Sicherung. Beim Einspielen werden gleichnamige Projekte überschrieben, andere bleiben.','Data is encrypted on your device with a key from your license and stored on the WerkSuite server (Cloudflare). All devices with the same license share one backup. Restoring overwrites projects with the same name; others stay.')}</p>`;
    $('#wks-auto').onchange=e=>setST({auto:e.target.checked});
    $('#wks-up').onclick=async e=>{if(I.t&&I.t!==st.lastUp&&I.t>(st.lastKnown||0)&&!confirm(T('In der Cloud liegt eine neuere Sicherung von einem anderen Gerät. Trotzdem mit den Projekten dieses Geräts überschreiben?','The cloud has a newer backup from another device. Overwrite it with this device’s projects anyway?')))return;busy(e.target,T('Lade hoch …','Uploading …'));try{await upload()}catch(x){alert(x.message)}busy(e.target);draw()};
    const dn=$('#wks-down');if(dn)dn.onclick=async e=>{if(!confirm(T('Sicherung aus der Cloud hier einspielen? Gleichnamige Projekte werden überschrieben. Schließe vorher alle offenen WerkSuite-Apps.','Restore the cloud backup here? Projects with the same name are overwritten. Close all open WerkSuite apps first.')))return;busy(e.target,T('Lade herunter …','Downloading …'));try{await download()}catch(x){alert(x.message)}busy(e.target);draw()};
    const dl=$('#wks-del');if(dl)dl.onclick=async()=>{if(!confirm(T('Die Sicherung in der Cloud endgültig löschen? Die Projekte auf deinen Geräten bleiben.','Permanently delete the cloud backup? Projects on your devices stay.')))return;try{await api('/sync',{method:'DELETE'});setST({lastUp:0});say(T('Aus der Cloud gelöscht','Deleted from the cloud'))}catch(x){alert(x.message)}draw()}};
  draw()}
/* Automatik beim Öffnen von „Meine Dateien“ */
async function auto(){try{await window.WKPRO?.ready}catch(e){}if(!SERVER()||!window.WKPRO?.pro||ST().auto===false)return;let I;try{I=await info()}catch(e){return}const st=ST();
  if(I.t&&I.t!==st.lastUp&&I.t>(st.lastKnown||0)){const bar=document.createElement('div');bar.style.cssText='position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#2d2a40;border:1px solid #7c5cff;border-radius:10px;padding:10px 14px;z-index:40;display:flex;gap:10px;align-items:center;font-size:14px;box-shadow:0 10px 30px #000a';
    bar.innerHTML=`<span>☁ ${T(`Neuere Sicherung in der Cloud (${when(I.t)}).`,`Newer backup in the cloud (${when(I.t)}).`)}</span><button class="btn pri">${T('Einspielen','Restore')}</button><button class="btn">${T('Später','Later')}</button>`;document.body.append(bar);
    const [y,n]=bar.querySelectorAll('button');n.onclick=()=>{bar.remove();setST({lastKnown:I.t})};y.onclick=async()=>{busy(y,'…');try{await download();bar.remove()}catch(x){alert(x.message);busy(y)}};return}
  if(Date.now()-(st.lastUp||0)>AUTO_MIN*60000&&(typeof items==='undefined'||items.length)){try{await upload(true);say(T('☁ Automatisch in die Cloud gesichert','☁ Backed up to the cloud automatically'))}catch(e){}}}
const btn=$('#cloud');if(btn)btn.onclick=panel;setTimeout(auto,1500);
window.WKSync={panel,upload,download,info,pack,unpack};
})();
