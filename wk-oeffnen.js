/* WerkSuite – Datei öffnen, die per Doppelklick im Explorer übergeben wurde (installierte Version: oeffnen.ps1 schreibt eingang.js, die App startet mit #oeffnen).
   Nutzt die passenden Öffnen-Funktionen der App (PSD, AI, PPTX, IDML, Projektdateien, Bilder, Audio, Video …). */
(()=>{
/* Übergabe zwischen Seiten derselben Adresse (z. B. scan.html → PDFWerk): eine Datei in der Browser-Datenbank, höchstens zwei Minuten gültig */
const db=()=>new Promise((r,j)=>{const q=indexedDB.open('wk-uebergabe',1);q.onupgradeneeded=()=>q.result.createObjectStore('d');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const tx=async(fn)=>{const d=await db();try{return await new Promise((r,j)=>{const t=d.transaction('d','readwrite'),q=fn(t.objectStore('d'));t.oncomplete=()=>r(q.result);t.onerror=()=>j(t.error)})}finally{d.close()}};
const hole=async()=>{const d=await tx(s=>{const q=s.get('x');s.delete('x');return q});return d&&Date.now()-d.t<120000?d.f:null};
window.WKOeffnen={hole,uebergeben:f=>tx(s=>s.put({f,t:Date.now()},'x'))};
const wo=(/^#(oeffnen|uebergabe|erweiterung)\b/.exec(location.hash)||[])[1];if(!wo)return;history.replaceState(null,'',location.pathname);
/* Datei aus der Browser-Erweiterung: ihr Inhaltsskript antwortet auf „bereit“ mit der Datei */
const vonErw=()=>new Promise((r,j)=>{const h=e=>{if(e.source!==window||e.origin!==location.origin||e.data?.wk!=='datei')return;removeEventListener('message',h);clearInterval(i);r(e.data)},i=setInterval(()=>postMessage({wk:'bereit'},location.origin),400);addEventListener('message',h);setTimeout(()=>{clearInterval(i);j(Error('Zeit'))},12000)});
const APP=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');
const load=()=>new Promise((res,rej)=>{const s=document.createElement('script');s.src='eingang.js?t='+Date.now();s.onload=()=>res(window.__wkOpen);s.onerror=()=>rej(new Error('eingang.js fehlt'));document.head.append(s)});
const MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',svg:'image/svg+xml',pdf:'application/pdf',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',csv:'text/csv',txt:'text/plain',md:'text/markdown',json:'application/json'};
async function go(){if(window.wkApp&&wo==='oeffnen'){const d=await wkApp.datei();if(!d)return;const e=(d.name.split('.').pop()||'').toLowerCase();return oeffne(new File([d.daten],d.name,{type:MIME[e]||''}))}if(wo==='uebergabe'){const f=await hole();if(f)oeffne(f);return}
  let d;try{d=await(wo==='erweiterung'?vonErw():load())}catch(e){return}if(!d||!d.b64)return;d.name=String(d.name||'Datei');if(Date.now()-d.t>120000)return; /* alte Datei nicht nochmals öffnen */
  const bin=atob(d.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const ext=(d.name.split('.').pop()||'').toLowerCase(),f=new File([u],d.name,{type:MIME[ext]||''});return oeffne(f)}
function oeffne(f){const ext=(f.name.split('.').pop()||'').toLowerCase();
  const SP={PixelWerk:{psd:'openPSD'},VektorWerk:{ai:'openAI',pdf:'openAI'},FolienWerk:{pptx:'openPPTX'},LayoutWerk:{idml:'openIDML'}}[APP]||{};
  if(SP[ext]&&typeof window[SP[ext]]==='function')return window[SP[ext]](f);
  if(APP==='PDFWerk'&&typeof openFile==='function')return openFile(f);
  if(APP==='VideoWerk'&&typeof importFiles==='function')return importFiles([f],{toTimeline:true});
  /* 1) verstecktes Datei-Feld der App */const inp=[...document.querySelectorAll('input[type=file]')].find(i=>i.accept&&i.accept.split(',').some(a=>a.trim()==='.'+ext||(a.endsWith('/*')&&f.type.startsWith(a.slice(0,-1)))));
  if(inp){const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));return}
  /* 2) Öffnen-Befehl der App mit vorgegebener Datei */const btn=[...document.querySelectorAll('.menu .dropdown button,.menu .dd button')].find(b=>/^(Öffnen|Importieren|Datei öffnen|Audio importieren|Bild öffnen|PDF öffnen)/.test((b.querySelector('span')||b).textContent.trim()));
  if(btn&&typeof window.pickFile==='function'){const o=window.pickFile;window.pickFile=async()=>[f];setTimeout(()=>window.pickFile=o,3000);btn.click();return}
  /* 3) wie Ziehen & Ablegen */const t=document.querySelector('#stage,#work,#canvasWrap,#view,main')||document.body,dt=new DataTransfer();dt.items.add(f);
  t.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));t.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}))}
addEventListener('load',async()=>{try{if(typeof kvGet==='function')await kvGet('__wk_probe')}catch(e){}setTimeout(()=>go().catch(e=>console.warn('Öffnen:',e)),1200)});
})();
