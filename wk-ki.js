/* WerkSuite – KI direkt im Browser (keine Daten verlassen das Gerät). Modelle werden beim ersten Mal geladen und dann im Browser zwischengespeichert.
   Hintergrund entfernen: MODNet (Personen, Apache-2.0); alle Motive: BiRefNet-lite (MIT, mit WebGPU) bzw. ormbg (Apache-2.0, ohne WebGPU). Untertitel: Whisper (MIT/Apache-2.0).
   Bibliothek: Transformers.js 3.8.1 (Apache-2.0). */
const WerkKI=(()=>{
const LIB='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
let libP=null,cache={};
const lib=()=>libP||(libP=import(LIB).then(T=>{T.env.allowLocalModels=false;T.env.useBrowserCache=true;return T}).catch(e=>{libP=null;throw new Error('KI-Bibliothek konnte nicht geladen werden (Internet beim ersten Mal nötig): '+e.message)}));
const hasGPU=async()=>{try{return !!(navigator.gpu&&await navigator.gpu.requestAdapter())}catch(e){return false}};
/* ---------- Fortschrittsanzeige ---------- */
let ov=null;
function show(title){if(!ov){ov=document.createElement('div');ov.id='wkki';ov.innerHTML=`<div style="background:#25252b;border:1px solid #45454f;border-radius:12px;padding:20px 24px;width:min(420px,90vw);box-shadow:0 20px 50px #000a;font:13px system-ui,'Segoe UI',sans-serif;color:#e8e8ee"><b id="wkkiT" style="font-size:15px"></b><div id="wkkiM" style="color:#a5a5b0;margin:8px 0 12px;min-height:18px"></div><div style="height:8px;background:#3a3a44;border-radius:4px;overflow:hidden"><div id="wkkiB" style="height:100%;width:0;background:linear-gradient(90deg,#7c5cff,#ec4899);transition:width .2s"></div></div><div style="color:#8a8a95;font-size:11.5px;margin-top:10px">🔒 Läuft komplett auf deinem Gerät – nichts wird hochgeladen.</div></div>`;ov.style.cssText='position:fixed;inset:0;background:#0009;z-index:9800;display:flex;align-items:center;justify-content:center';}
  document.body.append(ov);ov.querySelector('#wkkiT').textContent=title;msg('Starte …',0)}
function msg(t,p){if(!ov)return;ov.querySelector('#wkkiM').textContent=t;if(p!=null)ov.querySelector('#wkkiB').style.width=Math.round(p*100)+'%'}
const hide=()=>ov&&ov.remove();
function prog(label){const files={};return x=>{if(x.status==='progress'&&x.total){files[x.file]=[x.loaded,x.total];let l=0,t=0;for(const [a,b] of Object.values(files)){l+=a;t+=b}msg(`${label}: ${(l/1048576).toFixed(0)} von ${(t/1048576).toFixed(0)} MB (nur beim ersten Mal)`,l/t*.9)}else if(x.status==='ready')msg('Modell bereit',.92)}}
const nextFrame=()=>new Promise(r=>setTimeout(r,30));
/* ---------- Hintergrund entfernen ---------- */
const BG={person:{id:'Xenova/modnet',name:'MODNet (Personen)',size:'7 MB'},object:{id:'onnx-community/ormbg-ONNX',name:'ormbg (alle Motive)',size:'45–115 MB',gpuId:'onnx-community/BiRefNet_lite-ONNX',gpuName:'BiRefNet-lite (alle Motive)'}};
let noGPU=false;
async function segment(canvas,kind='object'){try{return await segment1(canvas,kind)}catch(e){if(noGPU||!(await hasGPU()))throw e;console.warn('WebGPU-Modell fehlgeschlagen, nehme Prozessor-Modell:',e);noGPU=true;return segment1(canvas,kind)}}
async function segment1(canvas,kind){const T=await lib(),M=BG[kind],gpu=!noGPU&&await hasGPU(),key='bg-'+kind+(gpu?'-gpu':'');
  if(!cache[key]){msg('Lade KI-Modell …',.02);const dtype=kind==='object'?(gpu?'fp16':'uint8'):(gpu?'fp32':'uint8'),id=gpu&&M.gpuId?M.gpuId:M.id;
   cache[key]=T.pipeline('background-removal',id,{device:gpu?'webgpu':'wasm',dtype,progress_callback:prog(gpu&&M.gpuName?M.gpuName:M.name)}).catch(e=>{delete cache[key];throw e})}
  const seg=await cache[key];msg('Erkenne Motiv …',.94);await nextFrame();
  const img=T.RawImage.fromCanvas?T.RawImage.fromCanvas(canvas):await T.RawImage.fromBlob(await new Promise(r=>canvas.toBlob(r,'image/png')));
  const out=await seg(img),r=Array.isArray(out)?out[0]:out;
  const W=canvas.width,H=canvas.height,m=document.createElement('canvas');m.width=r.width;m.height=r.height;const id=new ImageData(r.width,r.height),ch=r.channels||4;
  for(let i=0,j=0;i<r.width*r.height;i++,j+=ch){const a=ch===4?r.data[j+3]:r.data[j];id.data[i*4]=id.data[i*4+1]=id.data[i*4+2]=a;id.data[i*4+3]=255}
  m.getContext('2d').putImageData(id,0,0);if(r.width===W&&r.height===H)return m;const s=document.createElement('canvas');s.width=W;s.height=H;const x=s.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(m,0,0,W,H);return s}
/* ---------- Sprache erkennen (Untertitel) ---------- */
const ASR={schnell:{id:'onnx-community/whisper-tiny',size:'ca. 40 MB'},genau:{id:'onnx-community/whisper-base',size:'ca. 80 MB'}};
async function transcribe(f32,{lang='german',model='genau',onPart}={}){const T=await lib(),M=ASR[model],key='asr-'+model;
  if(!cache[key]){msg('Lade Spracherkennung …',.02);cache[key]=T.pipeline('automatic-speech-recognition',M.id,{device:'wasm',dtype:'q8',progress_callback:prog('Whisper')}).catch(e=>{delete cache[key];throw e})}
  const asr=await cache[key],dur=f32.length/16000,out=[],STEP=30;
  for(let t0=0;t0<dur;t0+=STEP){msg(`Höre zu … ${Math.min(dur,t0+STEP).toFixed(0)} von ${dur.toFixed(0)} s`,.92+.08*t0/dur);await nextFrame();
   const part=f32.subarray(Math.floor(t0*16000),Math.min(f32.length,Math.floor((t0+STEP)*16000)));let rms=0;for(let i=0;i<part.length;i+=16)rms+=part[i]*part[i];if(Math.sqrt(rms/(part.length/16))<.004)continue;
   const r=await asr(part,{language:lang==='auto'?null:lang,task:'transcribe',return_timestamps:true});
   for(const c of r.chunks||[{timestamp:[0,part.length/16000],text:r.text}]){const s=t0+(c.timestamp[0]??0),e=t0+(c.timestamp[1]??Math.min(STEP,part.length/16000)),tx=(c.text||'').trim();if(tx&&!/^\[.*\]$|^\(.*\)$/.test(tx))out.push({s,e:Math.max(e,s+.5),text:tx})}onPart&&onPart(out)}
  return out}
/* lange Sätze in Untertitel mit höchstens 2 Zeilen à 42 Zeichen teilen */
function toCaptions(segs,max=42){const res=[];for(const g of segs){const words=g.text.split(/\s+/),lines=[];let cur='';for(const w of words){if((cur+' '+w).trim().length>max&&cur){lines.push(cur);cur=w}else cur=(cur+' '+w).trim()}if(cur)lines.push(cur);
  const blocks=[];for(let i=0;i<lines.length;i+=2)blocks.push(lines.slice(i,i+2).join('\n'));const tot=blocks.reduce((a,b)=>a+b.length,0)||1;let t=g.s;for(const b of blocks){const d=(g.e-g.s)*b.length/tot;res.push({s:+t.toFixed(3),e:+(t+d).toFixed(3),text:b});t+=d}}return res}
return{lib,segment,transcribe,toCaptions,show,msg,hide,BG,ASR,hasGPU};
})();
