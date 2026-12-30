/* MotionWerk – Kern: Komposition, Ebenen, Keyframes, Ausdrücke, Rendern, Wiedergabe, Export */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),uid=()=>Math.random().toString(36).slice(2,9);
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
let toastT;function toast(m,ms=2400){const t=$('#toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.add('hidden'),ms)}
function busy(on,txt,p,stop){$('#busy').classList.toggle('hidden',!on);if(txt)$('#busyText').textContent=txt;$('#busyProg').classList.toggle('hidden',p==null);if(p!=null)$('#busyProg').value=p;$('#busyStop').classList.toggle('hidden',!stop);$('#busyStop').onclick=stop||null}
const modal=$('#modal');function dialog(title,html,{onOk,onCancel,onInput,okText='OK',noCancel}={}){$('#mTitle').textContent=title;$('#mBody').innerHTML=html;modal.classList.remove('hidden');const close=()=>modal.classList.add('hidden');
  $('#mOk').textContent=okText;$('#mOk').classList.toggle('hidden',okText==='');$('#mCancel').textContent=noCancel?'Schließen':'Abbrechen';$('#mOk').onclick=async()=>{if(onOk&&(await onOk())===false)return;close()};$('#mCancel').onclick=()=>{onCancel&&onCancel();close()};$('#mBody').oninput=onInput||null}
function download(data,name,type){const b=data instanceof Blob?data:new Blob([data],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),8000)}
let comp={name:'Komposition 1',w:1920,h:1080,fps:30,dur:10,bg:'#14131a'},layers=[],assets=[],selId=null,selKf=new Set(),T=0,playing=false,hist=[],fut=[],twirl=new Set(),loopOn=true,res=.5,dirty=false;
const byId=id=>layers.find(l=>l.id===id),sel=()=>byId(selId),assetById=id=>assets.find(a=>a.id===id);
const fps=()=>comp.fps,snapT=t=>Math.round(t*fps())/fps(),fmtTC=t=>{const f=Math.round(t*fps()),p=n=>String(n).padStart(2,'0');return`${p(Math.floor(f/fps()/60))}:${p(Math.floor(f/fps())%60)}:${p(f%fps())}`};
const LCOL=['#a78bfa','#60a5fa','#34d399','#fbbf24','#f87171','#f472b6','#22d3ee','#a3e635'];

/* ---------- Ebenen ---------- */
function mkLayer(type,o={}){const n=layers.filter(l=>l.type===type).length+1,names={solid:'Farbfläche',shape:'Form',text:'Text',image:'Bild',video:'Video',null:'Null'};
  return{id:uid(),name:(names[type]||type)+' '+n,type,in:0,out:comp.dur,visible:true,solo:false,locked:false,parent:null,blend:'source-over',matte:'',label:LCOL[layers.length%LCOL.length],
   props:{anchor:[0,0],pos:[comp.w/2,comp.h/2],scale:[100,100],rot:0,op:100,trim:100},kf:{},ex:{},fx:[],mask:null,color:'#7c5cff',
   shape:{kind:'rect',w:400,h:400,r:30,points:5,inner:45,fill:'#a78bfa',fillOn:true,stroke:'#ffffff',sw:0},text:{content:'MotionWerk',font:'Arial',size:120,weight:'bold',color:'#ffffff',align:'center',stroke:'#000000',sw:0,track:0,anim:'',animDur:1.2},...o}}
function addLayer(type,o){pushHist('Neue Ebene');const l=mkLayer(type,o);if(type==='solid'){l.shape={...l.shape,kind:'rect',w:comp.w,h:comp.h,r:0}}layers.unshift(l);selId=l.id;refresh();return l}
const PROPS={pos:['Position',2],scale:['Skalierung',2],rot:['Drehung',1],op:['Deckkraft',1],anchor:['Ankerpunkt',2],trim:['Pfad trimmen',1]};

/* ---------- Keyframes & Ausdrücke ---------- */
const EASE={lin:u=>u,ease:u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,in:u=>u*u*u,out:u=>1-Math.pow(1-u,3),hold:()=>0,back:u=>{const c=1.70158,c3=c+1;return 1+c3*Math.pow(u-1,3)+c*Math.pow(u-1,2)},
 bounce:u=>{const n=7.5625,d=2.75;if(u<1/d)return n*u*u;if(u<2/d)return n*(u-=1.5/d)*u+.75;if(u<2.5/d)return n*(u-=2.25/d)*u+.9375;return n*(u-=2.625/d)*u+.984375}};
const EASEN={lin:'Linear',ease:'Einfache Kurve (F9)',in:'Ease In',out:'Ease Out',hold:'Halten',back:'Überschwingen',bounce:'Abprallen'};
const lerp=(a,b,u)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*u):a+(b-a)*u;
function rawVal(l,p,t){const k=l.kf[p];if(!k||!k.length)return l.props[p];if(t<=k[0].t)return k[0].v;for(let i=1;i<k.length;i++)if(t<k[i].t){const a=k[i-1],b=k[i],u=(t-a.t)/((b.t-a.t)||1);return lerp(a.v,b.v,EASE[a.e||'lin'](u))}return k[k.length-1].v}
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};const noise=x=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return(hash(i)*(1-u)+hash(i+1)*u)*2-1};
function val(l,p,t){const e=l.ex[p];let tt=t;if(e&&e.k==='loop'){const k=l.kf[p];if(k&&k.length>1){const a=k[0].t,b=k[k.length-1].t;if(t>b)tt=a+((t-a)%(b-a))}}let v=rawVal(l,p,tt);if(!e)return v;
  const seed=l.id.charCodeAt(0)*13+l.id.charCodeAt(1)*7;if(e.k==='wiggle')v=Array.isArray(v)?v.map((x,i)=>x+noise(t*e.f+seed+i*37)*e.a):v+noise(t*e.f+seed)*e.a;
  if(e.k==='spin')v=Array.isArray(v)?v:v+t*e.s;if(e.k==='pulse'){const m=1+Math.sin(t*Math.PI*2*e.f)*e.a/100;v=Array.isArray(v)?v.map(x=>x*m):v*m}return v}
function setVal(l,p,v,t=T){const k=l.kf[p];if(k&&k.length){const i=k.findIndex(q=>Math.abs(q.t-t)<.5/fps());if(i>=0)k[i].v=v;else{k.push({t:snapT(t),v,e:'lin'});k.sort((a,b)=>a.t-b.t)}}else l.props[p]=v}
function toggleKf(l,p){if(l.kf[p]&&l.kf[p].length){l.props[p]=val(l,p,T);delete l.kf[p]}else l.kf[p]=[{t:snapT(T),v:JSON.parse(JSON.stringify(val(l,p,T))),e:'lin'}]}
function addKfHere(l,p){const v=JSON.parse(JSON.stringify(rawVal(l,p,T)));l.kf[p]=l.kf[p]||[];const k=l.kf[p],i=k.findIndex(q=>Math.abs(q.t-T)<.5/fps());if(i>=0)k.splice(i,1);else{k.push({t:snapT(T),v,e:'lin'});k.sort((a,b)=>a.t-b.t)}if(!k.length){l.props[p]=v;delete l.kf[p]}}

/* ---------- Rendern ---------- */
let comp_cv=$('#comp'),cctx=comp_cv.getContext('2d'),off=document.createElement('canvas'),offx=off.getContext('2d',{willReadFrequently:true}),mat_c=document.createElement('canvas'),matx=mat_c.getContext('2d'),tmp=document.createElement('canvas'),tmpx=tmp.getContext('2d');
function worldMat(l,t){const p=l.parent&&byId(l.parent);let m=p?worldMat(p,t):new DOMMatrix();const pos=val(l,'pos',t),sc=val(l,'scale',t),an=val(l,'anchor',t),r=val(l,'rot',t);return m.translate(pos[0],pos[1]).rotate(r).scale(sc[0]/100,sc[1]/100).translate(-an[0],-an[1])}
function shapePath(s){const p=new Path2D(),w=s.w,h=s.h;let len=0;if(s.kind==='ellipse'){p.ellipse(0,0,w/2,h/2,0,0,7);const a=w/2,b=h/2;len=Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)))}
  else if(s.kind==='star'||s.kind==='poly'){const n=s.kind==='star'?s.points*2:s.points,R=Math.min(w,h)/2;let prev=null,first=null;for(let i=0;i<n;i++){const rr=s.kind==='star'&&i%2?R*s.inner/100:R,a=-Math.PI/2+i*Math.PI*2/n,pt=[Math.cos(a)*rr,Math.sin(a)*rr];i?p.lineTo(...pt):p.moveTo(...pt);if(prev)len+=Math.hypot(pt[0]-prev[0],pt[1]-prev[1]);else first=pt;prev=pt}p.closePath();len+=Math.hypot(first[0]-prev[0],first[1]-prev[1])}
  else{const r=Math.min(s.r,w/2,h/2);p.roundRect?p.roundRect(-w/2,-h/2,w,h,r):p.rect(-w/2,-h/2,w,h);len=2*(w+h)}return{p,len}}
const vids={};function vidFor(l){const a=assetById(l.src);if(!a)return null;let v=vids[l.id];if(!v||v._src!==a.url){v=document.createElement('video');v.src=a.url;v.muted=true;v.preload='auto';v.playsInline=true;v._src=a.url;v.onseeked=v.onloadeddata=()=>!playing&&requestDraw();vids[l.id]=v}return v}
function drawContent(x,l,t){if(l.type==='solid'||l.type==='shape'){const s=l.shape,{p,len}=shapePath(s),tr=val(l,'trim',t);if(s.fillOn&&(l.type==='solid'||tr>=100)){x.fillStyle=l.type==='solid'?l.color:s.fill;x.fill(p)}
    if(s.sw>0){x.lineWidth=s.sw;x.strokeStyle=s.stroke;x.lineJoin='round';x.lineCap='round';if(tr<100)x.setLineDash([len*tr/100,len+10]);x.stroke(p);x.setLineDash([])}else if(tr<100&&s.fillOn){x.lineWidth=Math.max(4,Math.min(s.w,s.h)*.04);x.strokeStyle=s.fill;x.setLineDash([len*tr/100,len+10]);x.stroke(p);x.setLineDash([])}return}
  if(l.type==='text'){drawText(x,l,t);return}
  if(l.type==='image'){const a=assetById(l.src);if(a&&a.img)x.drawImage(a.img,-a.w/2,-a.h/2);return}
  if(l.type==='video'){const a=assetById(l.src),v=vidFor(l);if(v&&v.readyState>=2)x.drawImage(v,-a.w/2,-a.h/2,a.w,a.h)}}
function drawText(x,l,t){const T_=l.text,lines=T_.content.split('\n'),sz=T_.size,lh=sz*1.2;x.font=`${T_.weight} ${sz}px "${T_.font}"`;x.textBaseline='middle';if('letterSpacing' in x)x.letterSpacing=T_.track+'px';
  const at=t-l.in,an=T_.anim,dur=Math.max(.1,T_.animDur),total=lines.join('').length||1;let ci=0;
  lines.forEach((line,li)=>{const y=-((lines.length-1)*lh)/2+li*lh,w=x.measureText(line).width,x0=T_.align==='left'?0:T_.align==='right'?-w:-w/2;
    if(!an){x.textAlign='left';if(T_.sw){x.lineWidth=T_.sw;x.strokeStyle=T_.stroke;x.lineJoin='round';x.strokeText(line,x0,y)}x.fillStyle=T_.color;x.fillText(line,x0,y);ci+=line.length;return}
    let cx=x0;[...line].forEach(ch=>{const cw=x.measureText(ch).width+(T_.track||0),i=ci++,stag=i/total*dur*.7,u=clamp((at-stag)/(dur*.3+.001),0,1);let a=1,dy=0,s=1;
      if(an==='type'){a=at>=i/total*dur?1:0}else if(an==='fade'){a=u}else if(an==='fly'){a=u;dy=(1-EASE.out(u))*sz*1.2}else if(an==='pop'){s=EASE.back(u);a=u>0?1:0}else if(an==='wave'){dy=Math.sin(at*5-i*.5)*sz*.15}else if(an==='blur'){a=u}
      if(a>0){x.save();x.globalAlpha*=a;x.translate(cx+cw/2,y+dy);x.scale(s,s);if(an==='blur'&&u<1)x.filter=`blur(${(1-u)*12}px)`;x.textAlign='center';if(T_.sw){x.lineWidth=T_.sw;x.strokeStyle=T_.stroke;x.strokeText(ch,0,0)}x.fillStyle=T_.color;x.fillText(ch,0,0);x.restore()}cx+=cw})})}
function fxFilter(l,k){let f='';for(const e of l.fx){if(e.off)continue;const p=e.p;if(e.t==='blur')f+=`blur(${p.r*k}px) `;if(e.t==='color')f+=`brightness(${1+p.b/100}) contrast(${1+p.c/100}) saturate(${1+p.s/100}) hue-rotate(${p.h}deg) `;if(e.t==='bw')f+='grayscale(1) ';if(e.t==='invert')f+='invert(1) ';
  if(e.t==='shadow'){const a=p.a*Math.PI/180;f+=`drop-shadow(${Math.cos(a)*p.d*k}px ${Math.sin(a)*p.d*k}px ${p.b*k}px ${hexA(p.c,p.o/100)}) `}}return f.trim()||'none'}
const hexA=(h,a)=>{const n=parseInt(h.slice(1),16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${a})`};
function renderLayerTo(c,cx,l,t,k){c.width!==off.width&&0;cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,c.width,c.height);const m=new DOMMatrix().scale(k,k).multiply(worldMat(l,t));cx.setTransform(m);drawContent(cx,l,t);cx.setTransform(1,0,0,1,0,0);
  for(const e of l.fx){if(e.off)continue;const p=e.p;
    if(e.t==='fill'){cx.save();cx.globalCompositeOperation='source-atop';cx.globalAlpha=p.o/100;cx.fillStyle=p.c;cx.fillRect(0,0,c.width,c.height);cx.restore()}
    if(e.t==='ramp'){cx.save();cx.globalCompositeOperation='source-atop';const a=p.a*Math.PI/180,R=Math.hypot(c.width,c.height)/2,g=cx.createLinearGradient(c.width/2-Math.cos(a)*R,c.height/2-Math.sin(a)*R,c.width/2+Math.cos(a)*R,c.height/2+Math.sin(a)*R);g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);cx.fillStyle=g;cx.fillRect(0,0,c.width,c.height);cx.restore()}
    if(e.t==='glow'){tmp.width=c.width;tmp.height=c.height;tmpx.filter=`blur(${p.r*k}px)`;tmpx.drawImage(c,0,0);tmpx.filter='none';cx.save();cx.globalCompositeOperation='lighter';cx.globalAlpha=p.a/100;cx.drawImage(tmp,0,0);cx.drawImage(tmp,0,0);cx.restore()}
    if(e.t==='noise'){const im=cx.getImageData(0,0,c.width,c.height),d=im.data,a=p.a*2;for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const n=(Math.random()-.5)*a;d[i]+=n;d[i+1]+=n;d[i+2]+=n}cx.putImageData(im,0,0)}
    if(e.t==='mosaic'){const s=Math.max(2,p.s*k),w=Math.max(1,c.width/s|0),h=Math.max(1,c.height/s|0);tmp.width=w;tmp.height=h;tmpx.drawImage(c,0,0,w,h);cx.save();cx.clearRect(0,0,c.width,c.height);cx.imageSmoothingEnabled=false;cx.drawImage(tmp,0,0,c.width,c.height);cx.restore()}}
  const M=l.mask;if(M&&M.on){tmp.width=c.width;tmp.height=c.height;tmpx.setTransform(new DOMMatrix().scale(k,k).multiply(worldMat(l,t)));tmpx.filter=M.fe?`blur(${M.fe*k}px)`:'none';tmpx.fillStyle='#fff';tmpx.beginPath();if(M.kind==='ellipse')tmpx.ellipse(M.x,M.y,M.w/2,M.h/2,0,0,7);else tmpx.rect(M.x-M.w/2,M.y-M.h/2,M.w,M.h);tmpx.fill();tmpx.setTransform(1,0,0,1,0,0);tmpx.filter='none';
    cx.save();cx.globalCompositeOperation=M.inv?'destination-out':'destination-in';cx.drawImage(tmp,0,0);cx.restore()}}
function renderFrame(x,t){const W=x.canvas.width,H=x.canvas.height,k=W/comp.w;for(const c of[off,mat_c])if(c.width!==W||c.height!==H){c.width=W;c.height=H}x.save();x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.fillStyle=comp.bg;x.fillRect(0,0,W,H);
  const solo=layers.some(l=>l.solo);for(let i=layers.length-1;i>=0;i--){const l=layers[i];if(!l.visible||(solo&&!l.solo)||t<l.in||t>=l.out||l.type==='null')continue;if(layers[i+1]&&layers[i+1].matte&&layers[i+1].visible)continue;
    renderLayerTo(off,offx,l,t,k);if(l.matte&&layers[i-1]){const ml=layers[i-1];renderLayerTo(mat_c,matx,ml,t,k);if(l.matte.startsWith('luma')){tmp.width=W;tmp.height=H;tmpx.filter='url(#lumA)';tmpx.drawImage(mat_c,0,0);tmpx.filter='none';matx.clearRect(0,0,W,H);matx.drawImage(tmp,0,0)}
      offx.save();offx.globalCompositeOperation=l.matte.endsWith('Inv')?'destination-out':'destination-in';offx.drawImage(mat_c,0,0);offx.restore()}
    x.globalAlpha=clamp(val(l,'op',t),0,100)/100;x.globalCompositeOperation=l.blend;x.filter=fxFilter(l,k);x.drawImage(off,0,0);x.filter='none'}x.restore()}

/* ---------- Wiedergabe ---------- */
let rq=false,t0=0,p0=0,raf=0;function requestDraw(){if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;draw()})}
function draw(){renderFrame(cctx,T);window.drawOverlay&&drawOverlay();window.updTime&&updTime()}
/* auch Videos in Unterkompositionen, mit deren eigener Zeit */
function syncVids(play){const S=new Map(),geh=(L,t,an,rate,d)=>L.forEach(l=>{const act=an&&t>=l.in&&t<l.out,r=rate*(l.type==='comp'?l.stretch||1:1),q=(t-l.in)*(l.type==='comp'?l.stretch||1:1)+(l.srcIn||0);if(l.type==='comp'){const C=d<6&&comps.find(c=>c.id===l.src);if(C&&C.id!==cid)geh(C.layers,q,act,r,d+1);return}if(l.type!=='video')return;const v=vidFor(l);if(v&&(act||!S.has(v)))S.set(v,{act,want:Math.max(0,q),rate})});geh(layers,T,true,1,0);
  S.forEach(({act,want,rate},v)=>{if(!act){v.pause();return}if(play){v.playbackRate=clamp(rate,.0625,16);if(v.paused){v.currentTime=want;v.play().catch(()=>{})}else if(Math.abs(v.currentTime-want)>.25)v.currentTime=want}else{v.pause();if(Math.abs(v.currentTime-want)>.5/fps())v.currentTime=want+.003}})}
function play(){if(playing)return pause();playing=true;if(T>=comp.dur-.01)T=0;t0=performance.now();p0=T;syncVids(true);loop();uiPlay()}
function loop(){if(!playing)return;T=p0+(performance.now()-t0)/1000;if(T>=comp.dur){if(loopOn&&!exporting){T=0;t0=performance.now();p0=0;syncVids(true)}else{T=comp.dur;pause();return}}syncVids(true);draw();raf=requestAnimationFrame(loop)}
function pause(){playing=false;cancelAnimationFrame(raf);syncVids(false);draw();uiPlay()}
function setTime(t){T=clamp(t,0,comp.dur);if(playing){t0=performance.now();p0=T}syncVids(playing);requestDraw();window.buildProps&&!playing&&queueProps()}
let qp;function queueProps(){clearTimeout(qp);qp=setTimeout(()=>{window.buildProps&&buildProps();window.buildTimeline&&buildTimeline()},80)}
function uiPlay(){$$('[data-play]').forEach(b=>b.textContent=playing?'⏸':'▶')}
function resizeComp(){comp_cv.width=Math.round(comp.w*res);comp_cv.height=Math.round(comp.h*res);fitComp();requestDraw()}
function fitComp(){const w=$('#vwrap').clientWidth-20,h=$('#vwrap').clientHeight-20,a=comp.w/comp.h;let cw=w,ch=w/a;if(ch>h){ch=h;cw=h*a}comp_cv.style.width=cw+'px';comp_cv.style.height=ch+'px';window.drawOverlay&&drawOverlay()}
new ResizeObserver(fitComp).observe($('#vwrap'));

/* ---------- Verlauf & Speichern ---------- */
function snap(){return JSON.stringify({comp,layers})}
function pushHist(n){hist.push({n,s:snap()});if(hist.length>80)hist.shift();fut=[];dirty=true;scheduleSave()}
function applySnap(s){const o=JSON.parse(s);comp=o.comp;layers=o.layers;if(!byId(selId))selId=null;resizeComp();refresh()}
function undo(){if(!hist.length)return toast('Nichts zum Rückgängigmachen');const h=hist.pop();fut.push({n:h.n,s:snap()});applySnap(h.s);scheduleSave();toast('Rückgängig: '+h.n,1000)}
function redo(){if(!fut.length)return;const f=fut.pop();hist.push({n:f.n,s:snap()});applySnap(f.s);scheduleSave()}
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('motionwerk',1);r.onupgradeneeded=()=>{r.result.createObjectStore('d');r.result.createObjectStore('a',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
let saveT;function scheduleSave(){window.WKAbs?.merke();clearTimeout(saveT);saveT=setTimeout(async()=>{try{const db=await idb();db.transaction('d','readwrite').objectStore('d').put({s:snap(),assets:assets.map(a=>({id:a.id,name:a.name,type:a.type,w:a.w,h:a.h,dur:a.dur}))},'auto')}catch(e){}},1000)}
async function saveAsset(a){try{const db=await idb();db.transaction('a','readwrite').objectStore('a').put({id:a.id,blob:a.blob})}catch(e){}}
async function loadAuto(){try{const db=await idb(),d=await new Promise(r=>{const q=db.transaction('d').objectStore('d').get('auto');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});if(!d)return false;
  for(const m of d.assets){const rec=await new Promise(r=>{const q=db.transaction('a').objectStore('a').get(m.id);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});if(!rec)continue;const a={...m,blob:rec.blob,url:URL.createObjectURL(rec.blob)};if(a.type==='image'){a.img=await createImageBitmap(rec.blob)}assets.push(a)}
  const o=JSON.parse(d.s);comp=o.comp;layers=o.layers;return true}catch(e){return false}}
async function importMedia(files){for(const f of files){const type=f.type.startsWith('video/')?'video':f.type.startsWith('image/')?'image':null;if(!type){toast(f.name+': nicht unterstützt');continue}const a={id:uid(),name:f.name,type,blob:f,url:URL.createObjectURL(f)};
  if(type==='image'){a.img=await createImageBitmap(f);a.w=a.img.width;a.h=a.img.height}else{await new Promise(r=>{const v=document.createElement('video');v.preload='metadata';v.src=a.url;v.onloadedmetadata=()=>{a.w=v.videoWidth;a.h=v.videoHeight;a.dur=isFinite(v.duration)?v.duration:comp.dur;r()};v.onerror=r})}
  assets.push(a);saveAsset(a);const l=addLayer(type,{src:a.id,name:f.name});const s=Math.min(1,comp.w/a.w,comp.h/a.h)*100;l.props.scale=[s,s];if(type==='video')l.out=Math.min(comp.dur,a.dur||comp.dur)}refresh()}

/* ---------- Export ---------- */
let exporting=false;
/* Bild für Bild mit dem Encoder des Browsers: genau und ohne Ruckler. Nur ohne WebCodecs wird in Echtzeit aufgenommen. */
async function bildFertig(x,t){T=t;syncVids(false);renderFrame(x,t);let n=0;while(Object.values(vids).some(v=>v.seeking||v.src&&v.readyState<2&&!v.error)&&n++<300){await new Promise(r=>setTimeout(r,n<20?2:10));if(!Object.values(vids).some(v=>v.seeking)){renderFrame(x,t);if(Object.values(vids).every(v=>v.readyState>=2||v.error||!v.src))break}}if(n)renderFrame(x,t)}
async function exportVideo(scale,mbps){if(playing)pause();const W=Math.round(comp.w*scale/2)*2,H=Math.round(comp.h*scale/2)*2,F=comp.fps,N=Math.max(1,Math.round(comp.dur*F));let stop=false,M,cod=null;const halt=()=>stop=true,alt=T;busy(true,'Bereite Export vor…',0,halt);
  if(window.VideoEncoder)try{M=await import('https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs');cod=await M.getFirstEncodableVideoCodec(['avc','vp9','vp8'],{width:W,height:H,bitrate:mbps*1e6})}catch(e){}
  if(!cod){busy(false);return exportEchtzeit(scale,mbps)}
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),mp4=cod==='avc',o=new M.Output({format:mp4?new M.Mp4OutputFormat({fastStart:'in-memory'}):new M.WebMOutputFormat(),target:new M.BufferTarget()}),q=new M.CanvasSource(c,{codec:cod,bitrate:mbps*1e6});let b=null;
  try{exporting=true;o.addVideoTrack(q,{frameRate:F});await o.start();for(let i=0;i<N&&!stop;i++){await bildFertig(x,i/F);await q.add(i/F,1/F);if(i%5===0){busy(true,`Exportiere… ${fmtTC(i/F)} / ${fmtTC(comp.dur)}`,i/N,halt);await new Promise(r=>setTimeout(r))}}if(stop)await o.cancel();else{await o.finalize();b=new Blob([o.target.buffer],{type:mp4?'video/mp4':'video/webm'})}}catch(e){try{await o.cancel()}catch(_){}throw e}finally{exporting=false;T=alt;syncVids(false);busy(false);requestDraw()}
  if(!b)return toast('Export abgebrochen');download(b,comp.name+(mp4?'.mp4':'.webm'));toast(`Video exportiert (${(b.size/1048576).toFixed(1)} MB)`)}
async function exportEchtzeit(scale,mbps){if(playing)pause();const mime=await WKVideoMime(Math.round(comp.w*scale/2)*2,Math.round(comp.h*scale/2)*2);if(!mime)return toast('Videoexport wird von diesem Browser nicht unterstützt.');
  const c=document.createElement('canvas');c.width=Math.round(comp.w*scale/2)*2;c.height=Math.round(comp.h*scale/2)*2;const x=c.getContext('2d'),st=c.captureStream(comp.fps),rec=new MediaRecorder(st,{mimeType:mime,videoBitsPerSecond:mbps*1e6}),ch=[];rec.ondataavailable=e=>e.data.size&&ch.push(e.data);
  let stop=false;exporting=true;T=0;syncVids(false);busy(true,'Bereite Export vor…',0,()=>stop=true);await new Promise(r=>setTimeout(r,600));renderFrame(x,0);rec.start(200);const s0=performance.now();syncVids(true);playing=true;
  await new Promise(res=>{const step=()=>{if(stop)return res();T=(performance.now()-s0)/1000;if(T>=comp.dur){T=comp.dur;return res()}syncVids(true);renderFrame(x,T);busy(true,`Exportiere… ${fmtTC(T)} / ${fmtTC(comp.dur)}`,T/comp.dur,()=>stop=true);requestAnimationFrame(step)};step()});
  playing=false;await new Promise(r=>setTimeout(r,250));rec.stop();await new Promise(r=>rec.onstop=r);exporting=false;syncVids(false);busy(false);if(stop)return toast('Export abgebrochen');const b=new Blob(ch,{type:mime.split(';')[0]});if(!b.size)return toast('Videoexport wird von diesem Browser nicht unterstützt.',5000);download(b,comp.name+(mime.includes('mp4')?'.mp4':'.webm'));toast(`Video exportiert (${(b.size/1048576).toFixed(1)} MB)`)}
async function exportPngSeq(scale){const n=Math.round(comp.dur*comp.fps);if(n>900&&!await WKFrage([n+' Einzelbilder exportieren?','Export '+n+' single frames?'],['Das kann einige Minuten dauern.','This can take a few minutes.'],['Bilder exportieren','Export frames'],true))return;let Z=window.JSZip;if(!Z){await new Promise((r,j)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=r;s.onerror=j;document.head.append(s)});Z=window.JSZip}
  const z=new Z(),c=document.createElement('canvas');c.width=Math.round(comp.w*scale);c.height=Math.round(comp.h*scale);const x=c.getContext('2d');let stop=false;
  for(let i=0;i<n&&!stop;i++){await bildFertig(x,i/comp.fps);z.file(`${comp.name}_${String(i).padStart(5,'0')}.png`,await new Promise(r=>c.toBlob(r,'image/png')));busy(true,`Bild ${i+1} von ${n}`,i/n,()=>stop=true)}
  if(stop){busy(false);return}busy(true,'Erstelle ZIP…');download(await z.generateAsync({type:'blob'}),comp.name+'_PNG.zip','application/zip');busy(false);toast(n+' Einzelbilder exportiert')}
function exportFrame(){const c=document.createElement('canvas');c.width=comp.w;c.height=comp.h;renderFrame(c.getContext('2d'),T);c.toBlob(b=>download(b,`${comp.name}_${fmtTC(T).replace(/:/g,'-')}.png`),'image/png')}
