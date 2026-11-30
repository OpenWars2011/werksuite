/* PDFWerk – Kern: Laden, Anzeigen, Navigation, Suche, Verlauf */
pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const {PDFDocument,StandardFonts,rgb,degrees,BlendMode,PDFName,PDFString,PDFNumber,pushGraphicsState,popGraphicsState,concatTransformationMatrix,setTextRenderingMode,TextRenderingMode}=PDFLib;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let bytes=null,fileName='dokument.pdf',pdf=null,pages=[],objs=[],zoom=1,cur=0,hist=[],fut=[],textCache=[],selPages=new Set(),dirty=false;
const dpr=()=>window.devicePixelRatio||1;

/* ---------- Hilfen ---------- */
let toastT;function toast(m,ms=2800){const t=$('#toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.add('hidden'),ms)}
function busy(on,txt){$('#busy').classList.toggle('hidden',!on);if(txt)$('#busyText').textContent=txt}
const modal=$('#modal');
function dialog(title,html,{onOk,onCancel,onInput,okText='OK',noCancel}={}){$('#mTitle').textContent=title;$('#mBody').innerHTML=html;modal.classList.remove('hidden');
  const close=()=>modal.classList.add('hidden');$('#mOk').textContent=okText;$('#mOk').classList.toggle('hidden',okText==='');$('#mCancel').textContent=noCancel?'Schließen':'Abbrechen';
  $('#mOk').onclick=async()=>{if(onOk&&(await onOk())===false)return;close()};$('#mCancel').onclick=()=>{onCancel&&onCancel();close()};$('#mBody').oninput=onInput||null;$('#mBody').onchange=onInput||null}
function download(data,name,type='application/pdf'){const b=data instanceof Blob?data:new Blob([data],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
const fmtSize=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const baseName=()=>fileName.replace(/\.pdf$/i,'');
function pickFiles(accept,multiple){return new Promise(res=>{const i=$('#fileIn');i.accept=accept;i.multiple=!!multiple;i.value='';i.onchange=()=>res([...i.files]);i.click()})}
const readBuf=f=>f.arrayBuffer().then(b=>new Uint8Array(b));
function needDoc(){if(!pdf){toast('Zuerst ein PDF öffnen.');return false}return true}
function hexRgb(h){const n=parseInt(h.slice(1),16);return rgb((n>>16&255)/255,(n>>8&255)/255,(n&255)/255)}

/* ---------- Laden ---------- */
async function loadBytes(b,name,{keepObjs=false,keepHist=false,scrollTo}={}){
  const old=cur;bytes=b;if(name)fileName=name;
  try{pdf=await pdfjsLib.getDocument({data:b.slice()}).promise}catch(e){busy(false);if(e.name==='PasswordException'){return askPassword(b,name)}toast('Datei konnte nicht gelesen werden: '+e.message);throw e}
  pages=[];for(let i=0;i<pdf.numPages;i++){const p=await pdf.getPage(i+1),vp=p.getViewport({scale:1});pages.push({w:vp.width,h:vp.height,vp,rot:p.rotate})}
  if(!keepObjs)objs=pages.map(()=>[]);while(objs.length<pages.length)objs.push([]);objs.length=pages.length;
  if(!keepHist){hist=[];fut=[]}textCache=[];selPages.clear();
  $('#welcome').classList.add('hidden');document.title=fileName+' – PDFWerk';buildPages();buildThumbs();loadOutline();
  if(scrollTo!=null)gotoPage(Math.min(scrollTo,pages.length-1));else if(keepObjs||keepHist)gotoPage(Math.min(old,pages.length-1),true);status()}
function askPassword(b,name){dialog('Passwortgeschütztes PDF','<div class="f">Passwort<input type="password" id="pw" autofocus></div>',{okText:'Öffnen',onOk:async()=>{try{const d=await pdfjsLib.getDocument({data:b.slice(),password:$('#pw').value}).promise;
  busy(true,'Entsperre…');const out=await rasterizeDoc(d,2,'png');busy(false);toast('Geöffnet. Hinweis: geschützte Dateien werden als Bildseiten weiterbearbeitet.');await loadBytes(out,name)}catch(e){toast('Falsches Passwort');return false}}})}
async function openFile(f){if(!f)return;busy(true,'Öffne '+f.name+'…');try{
  if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){const b=await readBuf(f);await loadBytes(b,f.name);addRecent(f.name,b)}
  else if(f.type.startsWith('image/')){const b=await imagesToPdf([f]);await loadBytes(b,f.name.replace(/\.[^.]+$/,'')+'.pdf')}
  else toast('Dieses Dateiformat wird nicht unterstützt.')}finally{busy(false)}}
async function openPdfDialog(){const [f]=await pickFiles('application/pdf,image/*');openFile(f)}

/* ---------- Seitenansicht ---------- */
let io=null;
function buildPages(){const box=$('#pages');box.innerHTML='';io&&io.disconnect();
  io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)renderPage(+e.target.dataset.i)}),{root:$('#viewer'),rootMargin:'600px'});
  pages.forEach((p,i)=>{const d=document.createElement('div');d.className='page';d.dataset.i=i;d.style.width=p.w*zoom+'px';d.style.height=p.h*zoom+'px';
    d.innerHTML=`<canvas></canvas><div class="tl"></div><svg class="ov" viewBox="0 0 ${p.w} ${p.h}" xmlns="http://www.w3.org/2000/svg"></svg>`;box.append(d);io.observe(d);p.rz=0;window.drawObjs&&drawObjs(i)})}
async function renderPage(i){const p=pages[i],d=pageEl(i);if(!d||p.rz===zoom)return;p.rz=zoom;const pg=await pdf.getPage(i+1),c=d.querySelector('canvas');
  let s=zoom*dpr();const maxPx=16e6;if(p.w*p.h*s*s>maxPx)s=Math.sqrt(maxPx/(p.w*p.h));const vp=pg.getViewport({scale:s});
  const tmp=document.createElement('canvas');tmp.width=Math.floor(vp.width);tmp.height=Math.floor(vp.height);
  try{p.task&&p.task.cancel();p.task=pg.render({canvasContext:tmp.getContext('2d'),viewport:vp,annotationMode:pdfjsLib.AnnotationMode.ENABLE_FORMS});await p.task.promise;c.width=tmp.width;c.height=tmp.height;c.getContext('2d').drawImage(tmp,0,0)}catch(e){if(e.name!=='RenderingCancelledException')console.warn(e);p.rz=0}
  if(document.body.classList.contains('editmode')||searchHits.length)buildTextLayer(i)}
const pageEl=i=>$(`.page[data-i="${i}"]`);
function setZoom(z,keep=true){const v=$('#viewer'),rel=v.scrollTop/(v.scrollHeight||1);zoom=Math.min(6,Math.max(.1,z));
  pages.forEach((p,i)=>{const d=pageEl(i);if(!d)return;d.style.width=p.w*zoom+'px';d.style.height=p.h*zoom+'px';p.rz=0;const tl=d.querySelector('.tl');tl.innerHTML='';tl.dataset.built=''});
  if(keep)v.scrollTop=rel*v.scrollHeight;$$('.page').forEach(d=>{const r=d.getBoundingClientRect(),vr=v.getBoundingClientRect();if(r.bottom>vr.top-600&&r.top<vr.bottom+600)renderPage(+d.dataset.i)});status();updZoomSel()}
function fitWidth(){if(!pages.length)return;const w=$('#viewer').clientWidth-60;setZoom(w/Math.max(...pages.map(p=>p.w)))}
function fitPage(){if(!pages.length)return;const v=$('#viewer'),p=pages[cur];setZoom(Math.min((v.clientWidth-60)/p.w,(v.clientHeight-50)/p.h));gotoPage(cur)}
function gotoPage(i,instant){if(!pages.length)return;i=Math.max(0,Math.min(pages.length-1,i));const d=pageEl(i);if(d)$('#viewer').scrollTo({top:d.offsetTop-12,behavior:instant?'auto':'smooth'});cur=i;updCur()}
$('#viewer').addEventListener('scroll',()=>{const v=$('#viewer'),mid=v.scrollTop+v.clientHeight/3;let best=0;$$('.page').forEach(d=>{if(d.offsetTop<=mid)best=+d.dataset.i});if(best!==cur){cur=best;updCur()}});
function updCur(){const pi=$('#pageIn');if(pi)pi.value=cur+1;$$('.thumb').forEach(t=>t.classList.toggle('cur',+t.dataset.i===cur));const t=$(`.thumb[data-i="${cur}"]`);if(t){const b=$('#thumbs'),r=t.getBoundingClientRect(),br=b.getBoundingClientRect();if(r.top<br.top||r.bottom>br.bottom)t.scrollIntoView({block:'nearest'})}status()}
function status(){$('#sPage').textContent=pdf?`Seite ${cur+1} von ${pages.length}`:'Kein Dokument';$('#sZoom').textContent=pdf?Math.round(zoom*100)+' %':'';$('#sSize').textContent=pdf?`${fileName} · ${fmtSize(bytes.length)}${pages[cur]?` · ${(pages[cur].w*25.4/72).toFixed(0)} × ${(pages[cur].h*25.4/72).toFixed(0)} mm`:''}`:''}

/* ---------- Miniaturen ---------- */
let tio=null;
function buildThumbs(){const box=$('#thumbs');box.innerHTML='';tio&&tio.disconnect();tio=new IntersectionObserver(es=>es.forEach(async e=>{if(!e.isIntersecting||e.target.dataset.r)return;e.target.dataset.r=1;const i=+e.target.dataset.i,pg=await pdf.getPage(i+1),vp=pg.getViewport({scale:130/pages[i].w*1.5}),c=e.target.querySelector('canvas');c.width=vp.width;c.height=vp.height;pg.render({canvasContext:c.getContext('2d'),viewport:vp})}),{root:box,rootMargin:'300px'});
  pages.forEach((p,i)=>{const t=document.createElement('div');t.className='thumb'+(i===cur?' cur':'')+(selPages.has(i)?' sel':'');t.dataset.i=i;t.draggable=true;t.innerHTML=`<canvas style="aspect-ratio:${p.w}/${p.h}"></canvas>${i+1}`;
    t.onclick=e=>{if(e.ctrlKey||e.metaKey){selPages.has(i)?selPages.delete(i):selPages.add(i)}else if(e.shiftKey&&selPages.size){const a=Math.min(i,...selPages),b=Math.max(i,...selPages);for(let k=a;k<=b;k++)selPages.add(k)}else{selPages.clear();selPages.add(i)}$$('.thumb').forEach(x=>x.classList.toggle('sel',selPages.has(+x.dataset.i)));gotoPage(i)};
    t.oncontextmenu=e=>{e.preventDefault();if(!selPages.has(i)){selPages.clear();selPages.add(i)}window.thumbMenu&&thumbMenu(e)};box.append(t);tio.observe(t)});
  window.bindThumbDrag&&bindThumbDrag()}
$$('.tabs button').forEach(b=>b.onclick=()=>{$$('.tabs button').forEach(x=>x.classList.toggle('on',x===b));['thumbs','outline','results'].forEach(id=>$('#'+id).classList.toggle('hidden',id!==b.dataset.tab))});
async function loadOutline(){const box=$('#outline');box.innerHTML='';const ol=await pdf.getOutline();if(!ol||!ol.length){box.innerHTML='<span class="hint">Keine Lesezeichen vorhanden.</span>';return}
  const add=(items,lv)=>items.forEach(it=>{const d=document.createElement('div');d.style.paddingLeft=6+lv*14+'px';d.textContent=it.title;d.onclick=async()=>{try{let dest=it.dest;if(typeof dest==='string')dest=await pdf.getDestination(dest);if(dest)gotoPage(await pdf.getPageIndex(dest[0]))}catch(e){}};box.append(d);if(it.items)add(it.items,lv+1)});add(ol,0)}

/* ---------- Text & Suche ---------- */
async function getText(i){if(textCache[i])return textCache[i];const pg=await pdf.getPage(i+1),tc=await pg.getTextContent(),vp=pages[i].vp;
  return textCache[i]=tc.items.filter(it=>it.str).map(it=>{const t=pdfjsLib.Util.transform(vp.transform,it.transform),h=Math.hypot(t[2],t[3]),fsz=Math.hypot(it.transform[2],it.transform[3])||h;
    return{str:it.str,x:t[4],y:t[5]-h,h,w:it.width*(h/fsz),angle:Math.atan2(t[1],t[0]),font:tc.styles[it.fontName]?.fontFamily||'sans-serif'}})}
async function buildTextLayer(i){const d=pageEl(i);if(!d)return;const tl=d.querySelector('.tl');if(tl.dataset.built==String(zoom)){markHits(i);return}tl.dataset.built=zoom;const items=await getText(i);tl.innerHTML='';
  items.forEach((it,k)=>{const s=document.createElement('span');s.textContent=it.str;s.dataset.k=k;s.style.left=it.x*zoom+'px';s.style.top=it.y*zoom+'px';s.style.fontSize=it.h*zoom+'px';s.style.fontFamily=it.font;
    s.style.height=it.h*zoom+'px';s.style.width=Math.max(2,it.w*zoom)+'px';if(it.angle)s.style.transform=`rotate(${it.angle}rad)`;tl.append(s)});markHits(i);window.bindTextEdit&&bindTextEdit(i)}
let searchHits=[],hitIdx=-1;
async function runSearch(q){searchHits=[];hitIdx=-1;$$('.tl span.hit,.tl span.hitcur').forEach(s=>s.classList.remove('hit','hitcur'));const box=$('#results');box.innerHTML='';if(!q||!pdf)return;q=q.toLowerCase();busy(true,'Suche…');
  for(let i=0;i<pages.length;i++){const items=await getText(i);items.forEach((it,k)=>{if(it.str.toLowerCase().includes(q))searchHits.push({i,k,str:it.str})})}busy(false);
  $('.tabs button[data-tab="results"]').click();box.innerHTML=`<div class="hint" style="cursor:default">${searchHits.length} Treffer</div>`;
  searchHits.forEach((h,n)=>{const d=document.createElement('div');d.innerHTML=`<b>S. ${h.i+1}</b> ${h.str.replace(/</g,'&lt;').slice(0,60)}`;d.onclick=()=>showHit(n);box.append(d)});
  for(const i of new Set(searchHits.map(h=>h.i)))buildTextLayer(i);if(searchHits.length)showHit(0);else toast('Keine Treffer.')}
function markHits(i){const tl=pageEl(i)?.querySelector('.tl');if(!tl)return;searchHits.forEach((h,n)=>{if(h.i!==i)return;const s=tl.querySelector(`span[data-k="${h.k}"]`);if(s){s.classList.add('hit');s.classList.toggle('hitcur',n===hitIdx)}})}
async function showHit(n){if(!searchHits.length)return;hitIdx=(n+searchHits.length)%searchHits.length;const h=searchHits[hitIdx];$$('.tl span.hitcur').forEach(s=>s.classList.remove('hitcur'));
  await buildTextLayer(h.i);const s=pageEl(h.i).querySelector(`span[data-k="${h.k}"]`);if(s){s.classList.add('hitcur');s.scrollIntoView({block:'center',behavior:'smooth'})}toast(`Treffer ${hitIdx+1} von ${searchHits.length}`,1200)}

/* ---------- Verlauf ---------- */
const cloneObjs=()=>JSON.parse(JSON.stringify(objs));
function pushHist(name){hist.push({name,bytes,objs:cloneObjs(),fileName});if(hist.length>30)hist.shift();fut=[];dirty=true}
async function applyState(s){const same=s.bytes===bytes;objs=JSON.parse(JSON.stringify(s.objs));fileName=s.fileName;if(same){pages.forEach((_,i)=>drawObjs(i));status()}else await loadBytes(s.bytes,null,{keepObjs:true,keepHist:true})}
async function undo(){if(!hist.length)return;const h=hist.pop();fut.push({name:h.name,bytes,objs:cloneObjs(),fileName});await applyState(h);toast('Rückgängig: '+h.name,1500)}
async function redo(){if(!fut.length)return;const f=fut.pop();hist.push({name:f.name,bytes,objs:cloneObjs(),fileName});await applyState(f)}

/* ---------- Zuletzt verwendet (IndexedDB) ---------- */
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('pdfwerk',1);r.onupgradeneeded=()=>r.result.createObjectStore('recent',{keyPath:'name'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function addRecent(name,b){try{if(b.length>40e6)return;const db=await idb(),tx=db.transaction('recent','readwrite'),st=tx.objectStore('recent');st.put({name,date:Date.now(),bytes:b});
  const all=await new Promise(r=>{const q=st.getAll();q.onsuccess=()=>r(q.result)});all.sort((a,b)=>b.date-a.date).slice(8).forEach(x=>st.delete(x.name));showRecent()}catch(e){}}
async function getRecent(){try{const db=await idb();return await new Promise(r=>{const q=db.transaction('recent').objectStore('recent').getAll();q.onsuccess=()=>r(q.result.sort((a,b)=>b.date-a.date))})}catch(e){return[]}}
async function showRecent(){const l=await getRecent(),box=$('#recentList');if(!l.length)return;box.innerHTML='';l.forEach(r=>{const d=document.createElement('div');d.innerHTML=`<span>📄 ${r.name}</span><span>${new Date(r.date).toLocaleDateString('de-CH')} · ${fmtSize(r.bytes.length)}</span>`;d.onclick=()=>{busy(true);loadBytes(r.bytes,r.name).finally(()=>busy(false))};box.append(d)})}
async function recentDialog(){const l=await getRecent();if(!l.length)return toast('Noch keine zuletzt verwendeten Dateien.');dialog('Zuletzt verwendete Dateien',l.map((r,i)=>`<div class="f" style="cursor:pointer" data-r="${i}"><span>📄 ${r.name}</span><span>${new Date(r.date).toLocaleString('de-CH')}</span></div>`).join(''),{okText:'',noCancel:true});
  $$('#mBody [data-r]').forEach(d=>d.onclick=()=>{modal.classList.add('hidden');const r=l[+d.dataset.r];busy(true);loadBytes(r.bytes,r.name).finally(()=>busy(false))})}

/* ---------- Drag & Drop ---------- */
const vw=$('#viewer');
vw.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('#dropHint').classList.remove('hidden')}});
vw.addEventListener('dragleave',e=>{if(!vw.contains(e.relatedTarget))$('#dropHint').classList.add('hidden')});
vw.addEventListener('drop',async e=>{if(!e.dataTransfer.files.length)return;e.preventDefault();$('#dropHint').classList.add('hidden');const fs=[...e.dataTransfer.files];
  if(!pdf||fs.length===1&&!pdf)return openFile(fs[0]);dialog('Dateien hinzufügen',`<p>${fs.length} Datei(en) abgelegt.</p>`,{okText:'An Dokument anhängen',onOk:()=>appendFiles(fs),onCancel:()=>openFile(fs[0])});$('#mCancel').textContent='Stattdessen öffnen'});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
showRecent();
