/* VideoWerk – Kern: Zustand, Medien-Import, Projektfenster, Verlauf, Autospeichern */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),uid=()=>Math.random().toString(36).slice(2,10);
let media=[],seq=null,sel=new Set(),playhead=0,playing=false,tool='select',snapOn=true,linkedSel=true,pps=60,hist=[],fut=[],clipboard=null,targets={v:'v1',a:'a1'},dirty=false;
let toastT;function toast(m,ms=2600){const t=$('#toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.add('hidden'),ms)}
function busy(on,txt,prog,stop){$('#busy').classList.toggle('hidden',!on);if(txt)$('#busyText').textContent=txt;$('#busyProg').classList.toggle('hidden',prog==null);if(prog!=null)$('#busyProg').value=prog;$('#busyStop').classList.toggle('hidden',!stop);$('#busyStop').onclick=stop||null}
const modal=$('#modal');
function dialog(title,html,{onOk,onCancel,onInput,okText='OK',noCancel}={}){$('#mTitle').textContent=title;$('#mBody').innerHTML=html;modal.classList.remove('hidden');const close=()=>modal.classList.add('hidden');
  $('#mOk').textContent=okText;$('#mOk').classList.toggle('hidden',okText==='');$('#mCancel').textContent=noCancel?'Schließen':'Abbrechen';
  $('#mOk').onclick=async()=>{if(onOk&&(await onOk())===false)return;close()};$('#mCancel').onclick=()=>{onCancel&&onCancel();close()};$('#mBody').oninput=onInput||null;$('#mBody').onchange=onInput||null}
function download(data,name,type){const b=data instanceof Blob?data:new Blob([data],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),8000)}
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function fmtTC(t,fps=seq?.fps||30){t=Math.max(0,t);const f=Math.floor(t*fps+1e-6),ff=f%fps,s=Math.floor(f/fps),p=n=>String(n).padStart(2,'0');return`${p(Math.floor(s/3600))}:${p(Math.floor(s/60)%60)}:${p(s%60)}:${p(ff)}`}
const fmtDur=t=>t>=3600*9?'∞':t<60?':'+String(Math.round(t)).padStart(2,'0'):Math.floor(t/60)+':'+String(Math.round(t%60)).padStart(2,'0');
function parseTC(s,fps=seq.fps){const p=s.trim().split(/[:;.,]/).map(Number);if(p.some(isNaN))return null;while(p.length<4)p.unshift(0);return p[0]*3600+p[1]*60+p[2]+p[3]/fps}
const snapT=t=>Math.round(t*seq.fps)/seq.fps,frame=()=>1/seq.fps;

/* ---------- Sequenz-Modell ---------- */
const trk=(n)=>({id:n.toLowerCase(),name:n,mute:false,solo:false,lock:false,hide:false,vol:1});
function newSeq(o={}){return{name:o.name||'Sequenz 01',w:o.w||1920,h:o.h||1080,fps:o.fps||30,bg:'#000000',v:[trk('V1'),trk('V2'),trk('V3')],a:[trk('A1'),trk('A2'),trk('A3')],clips:[],markers:[],captions:[],inPt:null,outPt:null,master:1}}
const isV=id=>id[0]==='v',trackById=id=>(isV(id)?seq.v:seq.a).find(t=>t.id===id),mediaById=id=>media.find(m=>m.id===id),clipById=id=>seq.clips.find(c=>c.id===id);
const clipsOn=tid=>seq.clips.filter(c=>c.track===tid).sort((a,b)=>a.start-b.start);
const cEnd=c=>c.start+c.dur,seqDur=()=>seq.clips.reduce((m,c)=>Math.max(m,cEnd(c)),0);
const srcLen=c=>{const m=mediaById(c.mid);return m?(m.inf?1e9:m.dur):1e9};
const linked=c=>c.link?seq.clips.filter(x=>x.link===c.link):[c];
function defProps(){return{opacity:100,x:0,y:0,scale:100,rot:0,volume:0,blend:'source-over'}}
function mkClip(o){return{id:uid(),start:0,in:0,dur:5,speed:1,link:null,off:false,props:defProps(),kf:{},fx:[],trIn:null,trOut:null,...o}}

/* ---------- Verlauf ---------- */
function pushHist(name){hist.push({name,s:JSON.stringify(seq)});if(hist.length>80)hist.shift();fut=[];dirty=true;scheduleSave()}
function undo(){if(!hist.length)return toast('Nichts zum Rückgängigmachen');const h=hist.pop();fut.push({name:h.name,s:JSON.stringify(seq)});seq=JSON.parse(h.s);sel.clear();refreshAll();scheduleSave();toast('Rückgängig: '+h.name,1200)}
function redo(){if(!fut.length)return;const f=fut.pop();hist.push({name:f.name,s:JSON.stringify(seq)});seq=JSON.parse(f.s);sel.clear();refreshAll();scheduleSave()}

/* ---------- Import ---------- */
let actx=null;const ac=()=>actx||(actx=new (window.AudioContext||window.webkitAudioContext)());
const kindOf=f=>f.type.startsWith('video/')||/\.(mp4|mov|webm|mkv|m4v|ogv)$/i.test(f.name)?'video':f.type.startsWith('audio/')||/\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i.test(f.name)?'audio':f.type.startsWith('image/')||/\.(png|jpe?g|gif|webp|bmp)$/i.test(f.name)?'image':null;
function probeVideo(m){return new Promise(res=>{const v=document.createElement('video');v.preload='auto';v.muted=true;v.src=m.url;let done=false;const fin=()=>{if(done)return;done=true;res()};
  let fixing=false;v.onloadedmetadata=()=>{m.w=v.videoWidth;m.h=v.videoHeight;if(!isFinite(v.duration)){fixing=true;v.currentTime=1e101;return}m.dur=v.duration||5;v.currentTime=Math.min(1,m.dur/3)};
  v.ondurationchange=()=>{if(fixing&&isFinite(v.duration)&&v.duration>0){fixing=false;m.dur=v.duration;v.currentTime=Math.min(1,m.dur/3)}};
  v.onseeked=()=>{if(fixing)return;const c=document.createElement('canvas');c.width=192;c.height=Math.round(192*(m.h||9)/(m.w||16));c.getContext('2d').drawImage(v,0,0,c.width,c.height);m.thumb=c.toDataURL('image/jpeg',.7);fin()};v.onerror=()=>{m.bad=true;fin()};setTimeout(fin,15000)})}
function probeImage(m){return new Promise(res=>{const i=new Image();i.onload=()=>{m.w=i.naturalWidth;m.h=i.naturalHeight;m.img=i;const c=document.createElement('canvas');c.width=192;c.height=Math.round(192*m.h/m.w);c.getContext('2d').drawImage(i,0,0,c.width,c.height);m.thumb=c.toDataURL('image/jpeg',.7);res()};i.onerror=()=>{m.bad=true;res()};i.src=m.url})}
async function decodeAudio(m,blob){if(blob.size>450e6){m.hasAudio=m.type!=='image';return}try{const buf=await ac().decodeAudioData(await blob.arrayBuffer());m.buf=buf;m.hasAudio=true;if(!m.dur||!isFinite(m.dur)||m.type==='audio')m.dur=buf.duration;
  const rate=100,n=Math.ceil(buf.duration*rate),pk=new Float32Array(n),step=buf.sampleRate/rate,chs=[...Array(buf.numberOfChannels).keys()].map(c=>buf.getChannelData(c));
  for(let i=0;i<n;i++){let mx=0;const a=Math.floor(i*step),b=Math.min(buf.length,Math.floor((i+1)*step));for(const ch of chs)for(let k=a;k<b;k+=4){const v=Math.abs(ch[k]);if(v>mx)mx=v}pk[i]=mx}m.peaks=pk;let p=0;for(const v of pk)if(v>p)p=v;m.peak=p}catch(e){m.hasAudio=false}}
async function importFiles(files,{toTimeline=false}={}){files=[...files].filter(f=>kindOf(f));if(!files.length)return toast('Keine unterstützten Mediendateien.');const added=[];
  for(let i=0;i<files.length;i++){const f=files[i],type=kindOf(f);busy(true,`Importiere ${f.name} (${i+1}/${files.length})…`,i/files.length);
    const m={id:uid(),name:f.name,type,url:URL.createObjectURL(f),blob:f,dur:5,w:0,h:0,hasAudio:false,thumb:'',size:f.size};
    if(type==='video'){await probeVideo(m);await decodeAudio(m,f)}else if(type==='audio'){await decodeAudio(m,f);m.thumb=waveThumb(m)}else{await probeImage(m);m.dur=5;m.still=true}
    if(m.bad){toast(`${f.name} konnte nicht gelesen werden (Format/Codec?).`,4000);continue}media.push(m);added.push(m);saveMediaBlob(m)}
  busy(false);if(!seq.clips.length&&added[0]&&added[0].w&&$('#autoSeq')?.checked!==false&&!seq._sized){seq.w=added[0].w>=added[0].h?Math.min(3840,added[0].w):Math.min(2160,added[0].w);seq.h=Math.round(seq.w*added[0].h/added[0].w/2)*2;seq._sized=true;resizeProgram()}
  if(toTimeline){pushHist('Einfügen');let t=seqDur();added.forEach(m=>{addMediaClips(m,t,targets);t+=m.dur})}buildBin();refreshAll();toast(added.length+' Medium/Medien importiert');scheduleSave();return added}
function waveThumb(m){const c=document.createElement('canvas');c.width=192;c.height=108;const x=c.getContext('2d');x.fillStyle='#16352a';x.fillRect(0,0,192,108);x.strokeStyle='#3fd18f';if(m.peaks){const n=m.peaks.length;x.beginPath();for(let i=0;i<192;i++){const v=m.peaks[Math.floor(i/192*n)]||0;x.moveTo(i,54-v*50);x.lineTo(i,54+v*50)}x.stroke()}x.fillStyle='#fff';x.font='bold 16px sans-serif';x.fillText('♪',8,22);return c.toDataURL()}
function importDialog(){const i=$('#fileIn');i.accept='video/*,audio/*,image/*';i.value='';i.onchange=()=>importFiles(i.files);i.click()}
function addSynthetic(kind,o={}){const names={color:'Farbfläche',bars:'Farbbalken & Ton',countdown:'Countdown',adjust:'Einstellungsebene',black:'Schwarzbild'};
  const m={id:uid(),name:o.name||names[kind],type:kind,synthetic:true,dur:kind==='countdown'?11:kind==='bars'?10:5,inf:kind!=='countdown',w:seq.w,h:seq.h,color:o.color||'#2a6cff',hasAudio:kind==='bars'||kind==='countdown',thumb:''};
  const c=document.createElement('canvas');c.width=192;c.height=108;const x=c.getContext('2d');drawSynthetic(x,m,192,108,1.2);m.thumb=c.toDataURL();media.push(m);buildBin();scheduleSave();return m}
function addMediaClips(m,t,tg=targets,inn=0,out=null,overwrite=true){const len=(out??m.dur)-inn,vc=m.type!=='audio',ac_=m.hasAudio&&m.type!=='image'&&m.type!=='adjust';const link=vc&&ac_?uid():null,made=[];
  if(vc){if(overwrite)clearRange(tg.v,t,t+len);const c=mkClip({mid:m.id,track:tg.v,start:t,in:inn,dur:len,link,kind:m.type==='adjust'?'adjust':undefined});seq.clips.push(c);made.push(c)}
  if(ac_){if(overwrite)clearRange(tg.a,t,t+len);const c=mkClip({mid:m.id,track:tg.a,start:t,in:inn,dur:len,link});seq.clips.push(c);made.push(c)}return made}

/* ---------- Projektfenster ---------- */
let binSel=null;
function buildBin(){const g=$('#binGrid'),q=$('#binSearch').value.toLowerCase();const L=media.filter(m=>m.name.toLowerCase().includes(q));
  if(!media.length){g.innerHTML=`<div class="empty" style="grid-column:1/-1">Noch keine Medien.<br>Dateien hierher ziehen oder <a href="#" onclick="importDialog();return false" style="color:var(--acc)">importieren</a>.<br><br><label><input type="checkbox" id="autoSeq" checked> Sequenzgröße an erstes Video anpassen</label></div>`;return}
  g.innerHTML='';L.forEach(m=>{const d=document.createElement('div');d.className='mi'+(binSel===m.id?' sel':'');d.draggable=true;const ic={video:'🎬',audio:'♪',image:'🖼',color:'■',bars:'▥',countdown:'⏱',adjust:'◐',black:'■'}[m.type]||'';
    d.innerHTML=`<div class="th" style="background-image:url('${m.thumb}')"><i>${ic}</i><span>${m.still?'Standbild':fmtDur(m.dur)}</span></div><b title="${esc(m.name)}">${esc(m.name)}</b><small>${m.type==='video'?`${m.w}×${m.h}`:m.type.toUpperCase()}${m.hasAudio&&m.type==='video'?' · Ton':''}</small>`;
    d.onclick=()=>{binSel=m.id;$$('.mi').forEach(x=>x.classList.toggle('sel',x===d))};d.ondblclick=()=>openSource(m);
    d.ondragstart=e=>{e.dataTransfer.setData('vw/media',m.id);e.dataTransfer.effectAllowed='copy';dragMedia=m};d.ondragend=()=>{dragMedia=null;clearGhost&&clearGhost()};
    d.oncontextmenu=e=>{e.preventDefault();binSel=m.id;ctxMenu(e,[['Im Quellmonitor öffnen',()=>openSource(m)],['In Sequenz einfügen (Abspielkopf)',()=>{pushHist('Einfügen');addMediaClips(m,playhead);refreshAll()}],['Am Ende anfügen',()=>{pushHist('Anfügen');addMediaClips(m,seqDur());refreshAll()}],['Neue Sequenz aus Clip',()=>seqFromClip(m)],['Umbenennen…',()=>{const n=prompt('Name:',m.name);if(n){m.name=n;buildBin();refreshAll()}}],['Eigenschaften…',()=>mediaInfo(m)],['Entfernen',()=>removeMedia(m)]])};g.append(d)})}
let dragMedia=null;$('#binSearch').oninput=buildBin;
async function removeMedia(m){const used=seq.clips.some(c=>c.mid===m.id);if(used&&!await WKFrage(["Medium entfernen?", "Remove media?"],["Es wird in der Sequenz verwendet. Die Clips dort werden mit entfernt.", "It is used in the sequence. The clips there are removed too."],["Medium entfernen", "Remove media"]))return;pushHist('Medium entfernen');seq.clips=seq.clips.filter(c=>c.mid!==m.id);media=media.filter(x=>x!==m);delMediaBlob(m.id);buildBin();refreshAll()}
function mediaInfo(m){dialog('Eigenschaften: '+m.name,`<div class="f">Typ<span>${m.type}</span></div><div class="f">Dauer<span>${m.inf?'beliebig':fmtTC(m.dur)}</span></div>${m.w?`<div class="f">Auflösung<span>${m.w} × ${m.h}</span></div>`:''}<div class="f">Ton<span>${m.hasAudio?'ja':'nein'}</span></div>${m.size?`<div class="f">Größe<span>${(m.size/1048576).toFixed(1)} MB</span></div>`:''}${m.peak!=null?`<div class="f">Spitzenpegel<span>${(20*Math.log10(m.peak||1e-6)).toFixed(1)} dB</span></div>`:''}`,{okText:'',noCancel:true})}
async function seqFromClip(m){if(seq.clips.length&&!await WKFrage(["Sequenz ersetzen?", "Replace sequence?"],["Die jetzige Sequenz mit allen Clips verschwindet aus dem Projekt.", "The current sequence with all clips disappears from the project."],["Sequenz ersetzen", "Replace sequence"]))return;pushHist('Neue Sequenz');const old=seq;seq=newSeq({name:m.name.replace(/\.[^.]+$/,''),w:m.w||old.w,h:m.h||old.h});addMediaClips(m,0);resizeProgram();refreshAll()}
function ctxMenu(e,items){closeCtx();const m=document.createElement('div');m.id='ctx';m.className='dropdown';m.style.cssText=`display:block;position:fixed;left:${Math.min(e.clientX,innerWidth-300)}px;top:${Math.min(e.clientY,innerHeight-items.length*28-10)}px;min-width:240px`;
  items.forEach(it=>{if(it==='-'){m.append(document.createElement('hr'));return}const b=document.createElement('button');b.textContent=it[0];b.onclick=()=>{closeCtx();it[1]()};m.append(b)});document.body.append(m);setTimeout(()=>document.addEventListener('pointerdown',ev=>{if(!m.contains(ev.target))closeCtx()},{once:true}),0)}
const closeCtx=()=>$('#ctx')?.remove();

/* ---------- Media-Browser (Ordner) ---------- */
async function browseFolder(){if(!window.showDirectoryPicker)return toast('Dein Browser unterstützt das Durchsuchen von Ordnern nicht – bitte „Importieren“ verwenden.',4000);
  try{const dir=await showDirectoryPicker({id:'vw-media'});$('#browsePath').textContent='📁 '+dir.name;const g=$('#browseGrid');g.innerHTML='<div class="hint">Lese Ordner…</div>';const files=[];
    for await(const [n,h] of dir.entries())if(h.kind==='file'&&kindOf({name:n,type:''}))files.push(h);g.innerHTML=files.length?'':'<div class="empty">Keine Mediendateien in diesem Ordner.</div>';
    for(const h of files.sort((a,b)=>a.name.localeCompare(b.name))){const d=document.createElement('div');d.className='mi';const k=kindOf({name:h.name,type:''});d.innerHTML=`<div class="th"><i>${k==='video'?'🎬':k==='audio'?'♪':'🖼'}</i></div><b>${esc(h.name)}</b><small>Doppelklick = importieren</small>`;
      d.ondblclick=async()=>{const f=await h.getFile();importFiles([f])};g.append(d);
      if(k!=='audio')h.getFile().then(f=>{const u=URL.createObjectURL(f);if(k==='image'){d.querySelector('.th').style.backgroundImage=`url('${u}')`;return}const v=document.createElement('video');v.muted=true;v.src=u;v.onloadeddata=()=>{v.currentTime=Math.min(1,v.duration/3)};v.onseeked=()=>{const c=document.createElement('canvas');c.width=160;c.height=90;c.getContext('2d').drawImage(v,0,0,160,90);d.querySelector('.th').style.backgroundImage=`url('${c.toDataURL()}')`;d.querySelector('small').textContent=fmtDur(v.duration)+' · Doppelklick = importieren';URL.revokeObjectURL(u)}})}}catch(e){if(e.name!=='AbortError')toast(WKKlar(e))}}

/* ---------- Autospeichern (IndexedDB) ---------- */
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('videowerk',1);r.onupgradeneeded=()=>{r.result.createObjectStore('media',{keyPath:'id'});r.result.createObjectStore('proj')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function saveMediaBlob(m){try{if(!m.blob)return;const db=await idb();db.transaction('media','readwrite').objectStore('media').put({id:m.id,blob:m.blob,name:m.name})}catch(e){}}
async function delMediaBlob(id){try{const db=await idb();db.transaction('media','readwrite').objectStore('media').delete(id)}catch(e){}}
const metaOf=m=>({id:m.id,name:m.name,type:m.type,dur:m.dur,w:m.w,h:m.h,hasAudio:m.hasAudio,thumb:m.thumb,still:m.still,synthetic:m.synthetic,inf:m.inf,color:m.color,size:m.size,peak:m.peak});
let saveT;function scheduleSave(){window.WKAbs?.merke();clearTimeout(saveT);saveT=setTimeout(async()=>{try{const db=await idb();db.transaction('proj','readwrite').objectStore('proj').put({seq,media:media.map(metaOf),date:Date.now()},'auto')}catch(e){}},1200)}
async function loadAutosave(){try{const db=await idb(),w=await window.WKAbs?.hol(),p=w||await new Promise(r=>{const q=db.transaction('proj').objectStore('proj').get('auto');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});if(!p||!w&&!p.media?.length&&!p.seq?.clips?.length)return false;
  busy(true,'Stelle letztes Projekt wieder her…');const st=db.transaction('media').objectStore('media');
  for(const mm of p.media){const m={...mm};if(!m.synthetic){const rec=await new Promise(r=>{const q=st.get(m.id);q.onsuccess=()=>r(q.result)});if(!rec){m.offline=true;m.url='';}else{m.blob=rec.blob;m.url=URL.createObjectURL(rec.blob);if(m.type==='image')await probeImage(m);if(m.hasAudio&&m.type!=='image')decodeAudio(m,rec.blob).then(()=>buildTimeline())}}media.push(m)}
  seq=p.seq;busy(false);toast('Letztes Projekt wiederhergestellt ('+new Date(p.date).toLocaleString('de-CH')+')',3500);return true}catch(e){busy(false);return false}}
async function clearAutosave(){window.WKAbs?.merke();try{const db=await idb();db.transaction(['proj','media'],'readwrite').objectStore('proj').clear();db.transaction('media','readwrite').objectStore('media').clear()}catch(e){}}

/* ---------- Drag & Drop von Dateien ---------- */
window.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('#dropHint').classList.remove('hidden')}});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#dropHint').classList.add('hidden')});
window.addEventListener('drop',e=>{$('#dropHint').classList.add('hidden');if(!e.dataTransfer.files.length)return;e.preventDefault();const overTl=e.target.closest&&e.target.closest('#rows');importFiles(e.dataTransfer.files,{toTimeline:!!overTl})});
$$('.ptabs[data-group] button').forEach(b=>b.onclick=()=>{const g=b.parentElement;g.querySelectorAll('button').forEach(x=>{x.classList.toggle('on',x===b);$('#'+x.dataset.p).classList.toggle('hidden',x!==b)});window.onTab&&onTab(b.dataset.p)});
function showTab(p){const b=$(`.ptabs button[data-p="${p}"]`);b&&b.click()}
