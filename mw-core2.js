/* MotionWerk – Erweiterung Kern: mehrere Kompositionen, Unterkompositionen, Einstellungsebenen, Arbeitsbereich, Marker, weitere Effekte */
let comps=[],cid=null,openTabs=[],rendering=false,depth=0;
const blankComp=()=>({name:'Komposition',w:1920,h:1080,fps:30,dur:10,bg:'#14131a',wa:null,markers:[]});
const curC=()=>comps.find(c=>c.id===cid),hasComp=()=>!!curC();
function syncCur(){const c=curC();if(c){c.comp=comp;c.layers=layers}}
function newComp(o={},silent){if(!silent)pushHist('Neue Komposition');syncCur();const c={id:uid(),comp:{...blankComp(),name:'Komposition '+(comps.length+1),...o},layers:[]};comps.push(c);openComp(c.id);return c}
function openComp(id){syncCur();const c=comps.find(x=>x.id===id);if(!c)return;cid=id;comp=c.comp;comp.markers=comp.markers||[];layers=c.layers;if(!openTabs.includes(id))openTabs.push(id);selId=null;selKf.clear();T=clamp(T,0,comp.dur);resizeComp();refresh()}
function closeComp(id){syncCur();openTabs=openTabs.filter(x=>x!==id);if(cid===id){const n=openTabs[openTabs.length-1];if(n)return openComp(n);cid=null;comp=blankComp();layers=[]}refresh()}
function deleteComp(id){if(comps.some(c=>c.layers.some(l=>l.type==='comp'&&l.src===id))&&!confirm('Diese Komposition wird in einer anderen verwendet. Trotzdem löschen?'))return;pushHist('Komposition löschen');comps=comps.filter(c=>c.id!==id);comps.forEach(c=>c.layers=c.layers.filter(l=>!(l.type==='comp'&&l.src===id)));closeComp(id)}
window.snap=function(){syncCur();return JSON.stringify({comps,cid,openTabs,v:2})};
window.applySnap=function(s){const o=JSON.parse(s);if(o.comps){comps=o.comps;cid=o.cid;openTabs=o.openTabs||[]}else{const c={id:uid(),comp:{...blankComp(),...o.comp},layers:o.layers||[]};comps=[c];cid=c.id;openTabs=[c.id]}const c=curC();if(c){comp=c.comp;layers=c.layers}else{cid=null;comp=blankComp();layers=[]}if(!byId(selId))selId=null;resizeComp();refresh()};
window.loadAuto=async function(){try{const db=await idb(),d=await new Promise(r=>{const q=db.transaction('d').objectStore('d').get('auto');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});if(!d)return false;
  for(const m of d.assets||[]){const rec=await new Promise(r=>{const q=db.transaction('a').objectStore('a').get(m.id);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});if(!rec)continue;const a={...m,blob:rec.blob,url:URL.createObjectURL(rec.blob)};if(a.type==='image')a.img=await createImageBitmap(rec.blob);assets.push(a)}
  const o=JSON.parse(d.s);if(o.comps){comps=o.comps;cid=o.cid;openTabs=o.openTabs||[]}else{const c={id:uid(),comp:{...blankComp(),...o.comp},layers:o.layers};comps=[c];cid=c.id;openTabs=[c.id]}const c=curC();if(c){comp=c.comp;layers=c.layers}else cid=null;return comps.length>0}catch(e){return false}};

/* ---------- Arbeitsbereich & Wiedergabe ---------- */
const waA=()=>comp.wa?comp.wa[0]:0,waB=()=>comp.wa?comp.wa[1]:comp.dur;
window.play=function(){if(!hasComp())return;if(playing)return pause();playing=true;if(T>=waB()-.01||T<waA())T=waA();t0=performance.now();p0=T;syncVids(true);loop();uiPlay()};
window.loop=function(){if(!playing)return;T=p0+(performance.now()-t0)/1000;if(T>=waB()){if(loopOn&&!exporting){T=waA();t0=performance.now();p0=T;syncVids(true)}else{T=waB();pause();return}}syncVids(true);draw();raf=requestAnimationFrame(loop)};

/* ---------- Rendern mit Unterkompositionen & Einstellungsebenen ---------- */
const pools=[];function pool(d){if(!pools[d]){const mkC=()=>{const c=document.createElement('canvas');return[c,c.getContext('2d',{willReadFrequently:true})]};const [o,ox]=mkC(),[m,mx]=mkC(),[t,tx]=mkC();pools[d]={off:o,offx:ox,mat_c:m,matx:mx,tmp:t,tmpx:tx}}return pools[d]}
function usePool(d){const p=pool(d);off=p.off;offx=p.offx;mat_c=p.mat_c;matx=p.matx;tmp=p.tmp;tmpx=p.tmpx}
const nestCv={};let curK=1;
const _drawContentX=window.drawContent;window.drawContent=function(x,l,t){if(l.type!=='comp')return _drawContentX(x,l,t);const C=comps.find(c=>c.id===l.src);if(!C||depth>4)return;
  const w=Math.max(1,Math.round(C.comp.w*curK)),h=Math.max(1,Math.round(C.comp.h*curK));let cv=nestCv[l.id];if(!cv){cv=document.createElement('canvas');nestCv[l.id]=cv}if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  const sc=comp,sl=layers,sk=curK,st=x.getTransform();depth++;usePool(depth);comp=C.comp;layers=C.layers;try{renderFrame(cv.getContext('2d'),(t-l.in)*(l.stretch||1)+(l.srcIn||0),true)}finally{comp=sc;layers=sl;depth--;usePool(depth);curK=sk}x.setTransform(st);x.drawImage(cv,-C.comp.w/2,-C.comp.h/2,C.comp.w,C.comp.h)};
const _renderLayerToX=window.renderLayerTo;window.renderLayerTo=function(c,cx,l,t,k){curK=k;_renderLayerToX(c,cx,l,t,k);extraFx(c,cx,l,t,k)};
function extraFx(c,cx,l,t,k){const W=c.width,H=c.height;for(const e of l.fx){if(e.off)continue;const p=e.p;
  if(e.t==='key'){const im=cx.getImageData(0,0,W,H),d=im.data,n=parseInt(p.c.slice(1),16),kr=n>>16&255,kg=n>>8&255,kb=n&255,tol=p.tol*2.2,soft=p.soft*2.2+1;for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const dist=Math.hypot(d[i]-kr,d[i+1]-kg,d[i+2]-kb);if(dist<tol)d[i+3]=0;else if(dist<tol+soft)d[i+3]*=(dist-tol)/soft}cx.putImageData(im,0,0)}
  if(e.t==='wipe'||e.t==='rwipe'){const g=e.t==='wipe'?(()=>{const a=p.a*Math.PI/180,R=Math.hypot(W,H)/2,gr=cx.createLinearGradient(W/2-Math.cos(a)*R,H/2-Math.sin(a)*R,W/2+Math.cos(a)*R,H/2+Math.sin(a)*R),c0=p.v/100,f=Math.max(.001,p.f/100);gr.addColorStop(clamp(c0-f/2,0,1),'rgba(0,0,0,0)');gr.addColorStop(clamp(c0+f/2,0,1),'rgba(0,0,0,1)');return gr})():null;
    cx.save();cx.globalCompositeOperation='destination-in';if(g){cx.fillStyle=g;cx.fillRect(0,0,W,H)}else{cx.beginPath();cx.moveTo(W/2,H/2);cx.arc(W/2,H/2,Math.hypot(W,H),-Math.PI/2+p.v/100*Math.PI*2,-Math.PI/2+Math.PI*2);cx.closePath();cx.fill()}cx.restore()}
  if(e.t==='grid'){cx.save();cx.globalCompositeOperation='source-atop';cx.strokeStyle=p.c;cx.lineWidth=p.w*k;cx.beginPath();const s=p.s*k;for(let x=0;x<W;x+=s){cx.moveTo(x,0);cx.lineTo(x,H)}for(let y=0;y<H;y+=s){cx.moveTo(0,y);cx.lineTo(W,y)}cx.stroke();cx.restore()}
  if(e.t==='tint'){const im=cx.getImageData(0,0,W,H),d=im.data,a=parseInt(p.b.slice(1),16),b=parseInt(p.w.slice(1),16),A=[a>>16&255,a>>8&255,a&255],B=[b>>16&255,b>>8&255,b&255],am=p.o/100;for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const L=(.299*d[i]+.587*d[i+1]+.114*d[i+2])/255;for(let ch=0;ch<3;ch++)d[i+ch]=d[i+ch]*(1-am)+(A[ch]+(B[ch]-A[ch])*L)*am}cx.putImageData(im,0,0)}
  if(e.t==='wave'){tmp.width=W;tmp.height=H;tmpx.drawImage(c,0,0);cx.clearRect(0,0,W,H);const amp=p.a*k,wl=Math.max(2,p.l*k),ph=t*p.s*Math.PI*2,st=Math.max(1,Math.round(2*k));for(let y=0;y<H;y+=st){cx.drawImage(tmp,0,y,W,st,Math.sin(y/wl*Math.PI*2+ph)*amp,y,W,st)}}
  if(e.t==='echo'){/* handled in render */}}}
window.renderFrame=function(x,t,nested){const W=x.canvas.width,H=x.canvas.height,k=W/comp.w;usePool(depth);for(const c of[off,mat_c])if(c.width!==W||c.height!==H){c.width=W;c.height=H}x.save();x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';
  if(nested)x.clearRect(0,0,W,H);else{x.fillStyle=comp.bg;x.fillRect(0,0,W,H)}const solo=layers.some(l=>l.solo);
  for(let i=layers.length-1;i>=0;i--){const l=layers[i];if(!l.visible||(solo&&!l.solo&&l.type!=='adjust')||t<l.in||t>=l.out||l.type==='null'||(l.guide&&(rendering||depth>0)))continue;if(layers[i+1]&&layers[i+1].matte&&layers[i+1].visible)continue;
    if(l.type==='adjust'){tmp.width=W;tmp.height=H;tmpx.drawImage(x.canvas,0,0);const k2=k;tmpx.save();const fx=fxFilter(l,k2);if(fx!=='none'){const t2=document.createElement('canvas');t2.width=W;t2.height=H;const x2=t2.getContext('2d',{willReadFrequently:true});x2.filter=fx;x2.drawImage(tmp,0,0);extraFx(t2,x2,l,t,k2);x.globalAlpha=clamp(val(l,'op',t),0,100)/100;x.drawImage(t2,0,0);x.globalAlpha=1}else{extraFx(tmp,tmpx,l,t,k2);x.globalAlpha=clamp(val(l,'op',t),0,100)/100;x.drawImage(tmp,0,0);x.globalAlpha=1}tmpx.restore();continue}
    renderLayerTo(off,offx,l,t,k);if(l.matte&&layers[i-1]){const ml=layers[i-1];renderLayerTo(mat_c,matx,ml,t,k);if(l.matte.startsWith('luma')){tmp.width=W;tmp.height=H;tmpx.filter='url(#lumA)';tmpx.drawImage(mat_c,0,0);tmpx.filter='none';matx.clearRect(0,0,W,H);matx.drawImage(tmp,0,0)}
      offx.save();offx.globalCompositeOperation=l.matte.endsWith('Inv')?'destination-out':'destination-in';offx.drawImage(mat_c,0,0);offx.restore()}
    const echo=l.fx.find(e=>e.t==='echo'&&!e.off);if(echo&&depth<3){const n=Math.min(8,echo.p.n|0);for(let j=n;j>=1;j--){const tt=t-j*echo.p.d;if(tt<l.in)continue;renderLayerTo(off,offx,l,tt,k);x.globalAlpha=clamp(val(l,'op',tt),0,100)/100*Math.pow(echo.p.dec/100,j);x.globalCompositeOperation=l.blend;x.drawImage(off,0,0)}renderLayerTo(off,offx,l,t,k)}
    x.globalAlpha=clamp(val(l,'op',t),0,100)/100;x.globalCompositeOperation=l.blend;x.filter=fxFilter(l,k);x.drawImage(off,0,0);x.filter='none'}x.restore()};
