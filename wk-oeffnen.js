/* WerkSuite – Datei öffnen, die per Doppelklick im Explorer übergeben wurde (installierte Version: oeffnen.ps1 schreibt eingang.js, die App startet mit #oeffnen).
   Nutzt die passenden Öffnen-Funktionen der App (PSD, AI, PPTX, IDML, Projektdateien, Bilder, Audio, Video …). */
(()=>{if(!/^#oeffnen/.test(location.hash))return;history.replaceState(null,'',location.pathname);
const APP=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');
const load=()=>new Promise((res,rej)=>{const s=document.createElement('script');s.src='eingang.js?t='+Date.now();s.onload=()=>res(window.__wkOpen);s.onerror=()=>rej(new Error('eingang.js fehlt'));document.head.append(s)});
const MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',svg:'image/svg+xml',pdf:'application/pdf',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',csv:'text/csv',txt:'text/plain',md:'text/markdown',json:'application/json'};
async function go(){let d;try{d=await load()}catch(e){return}if(!d||!d.b64)return;if(Date.now()-d.t>120000)return; /* alte Datei nicht nochmals öffnen */
  const bin=atob(d.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const ext=(d.name.split('.').pop()||'').toLowerCase(),f=new File([u],d.name,{type:MIME[ext]||''});
  const SP={PixelWerk:{psd:'openPSD'},VektorWerk:{ai:'openAI',pdf:'openAI'},FolienWerk:{pptx:'openPPTX'},LayoutWerk:{idml:'openIDML'}}[APP]||{};
  if(SP[ext]&&typeof window[SP[ext]]==='function')return window[SP[ext]](f);
  if(APP==='VideoWerk'&&typeof importFiles==='function')return importFiles([f],{toTimeline:true});
  /* 1) verstecktes Datei-Feld der App */const inp=[...document.querySelectorAll('input[type=file]')].find(i=>i.accept&&i.accept.split(',').some(a=>a.trim()==='.'+ext||(a.endsWith('/*')&&f.type.startsWith(a.slice(0,-1)))));
  if(inp){const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));return}
  /* 2) Öffnen-Befehl der App mit vorgegebener Datei */const btn=[...document.querySelectorAll('.menu .dropdown button,.menu .dd button')].find(b=>/^(Öffnen|Importieren|Datei öffnen|Audio importieren|Bild öffnen|PDF öffnen)/.test((b.querySelector('span')||b).textContent.trim()));
  if(btn&&typeof window.pickFile==='function'){const o=window.pickFile;window.pickFile=async()=>[f];setTimeout(()=>window.pickFile=o,3000);btn.click();return}
  /* 3) wie Ziehen & Ablegen */const t=document.querySelector('#stage,#work,#canvasWrap,#view,main')||document.body,dt=new DataTransfer();dt.items.add(f);
  t.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));t.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}))}
addEventListener('load',async()=>{try{if(typeof kvGet==='function')await kvGet('__wk_probe')}catch(e){}setTimeout(()=>go().catch(e=>console.warn('Öffnen:',e)),1200)});
})();
