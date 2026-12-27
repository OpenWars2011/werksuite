/* PixelWerk – Menüs, Bedienfelder, Reparatur & Verflüssigen, Tastenkürzel */
const BLENDS=[['source-over','Normal'],['multiply','Multiplizieren'],['screen','Negativ multiplizieren'],['overlay','Ineinanderkopieren'],['darken','Abdunkeln'],['lighten','Aufhellen'],['color-dodge','Farbig abwedeln'],['color-burn','Farbig nachbelichten'],['lighter','Linear abwedeln (Addieren)'],['soft-light','Weiches Licht'],['hard-light','Hartes Licht'],['difference','Differenz'],['exclusion','Ausschluss'],['hue','Farbton'],['saturation','Sättigung'],['color','Farbe'],['luminosity','Luminanz']];
const opts=a=>a.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('');

/* ---------- Letzter Filter & Verblassen ---------- */
let lastFilter=null,fadeInfo=null,lastVals={};
const _live=window.liveDialog,_quick=window.quick;
window.liveDialog=function(title,fields,compute){if(!guardEdit())return;const lv=lastVals[title];fields=fields.map(f=>lv&&f.id in lv?{...f,val:lv[f.id]}:f);const before=copyCanvas(L().canvas);
  _live(title,fields,compute);const ok=$('#mOk').onclick;
  $('#mOk').onclick=()=>{const v=Object.fromEntries(fields.map(f=>{const el=$('#'+f.id);return[f.id,el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value]}));lastVals[title]=v;ok();
    lastFilter={title,run:()=>{if(!guardEdit())return;const b=copyCanvas(L().canvas);applyResult(title.replace('…',''),compute(L().canvas,v));fadeInfo={before:b,canvas:L().canvas}}};fadeInfo={before,canvas:L().canvas}}};
window.quick=function(name,fn){if(!guardEdit())return;const before=copyCanvas(L().canvas);_quick(name,fn);lastFilter={title:name,run:()=>{const b=copyCanvas(L().canvas);_quick(name,fn);fadeInfo={before:b,canvas:L().canvas}}};fadeInfo={before,canvas:L().canvas}};
function runLastFilter(){if(lastFilter)lastFilter.run();else toast('Noch kein Filter angewendet.')}
function fade(){if(!fadeInfo||fadeInfo.canvas!==L().canvas){toast('Es gibt nichts zum Verblassen.');return}const after=copyCanvas(L().canvas),before=fadeInfo.before;
  _live('Verblassen…',[S('o','Deckkraft (%)',0,100,100),{id:'m',type:'select',label:'Modus',opts:BLENDS}],(s,v)=>{const c=copyCanvas(before),x=c.getContext('2d');x.globalAlpha=v.o/100;x.globalCompositeOperation=v.m;x.drawImage(after,0,0);return c})}
['clearSel','fillSel','strokeSel','cutSel','startTransform','flipLayer'].forEach(n=>{const f=window[n];window[n]=(...a)=>{if(guardEdit())f(...a)}});

/* ---------- Inhaltsbasierte Füllung / Reparatur ---------- */
function inpaint(c,mask){const b=contentBounds(mask);if(!b)return;const pad=8,x0=Math.max(0,b.x-pad),y0=Math.max(0,b.y-pad),x1=Math.min(W,b.x+b.w+pad),y1=Math.min(H,b.y+b.h+pad),w=x1-x0,h=y1-y0;
  const cx=c.getContext('2d'),img=cx.getImageData(x0,y0,w,h),d=img.data,md=mask.getContext('2d').getImageData(x0,y0,w,h).data,N=w*h,U=new Uint8Array(N),F=new Uint8Array(N);
  for(let i=0;i<N;i++)if(md[i*4+3]>10){U[i]=1;F[i]=1}
  const DX=[-1,1,0,0,-1,1,-1,1],DY=[0,0,-1,1,-1,-1,1,1],WT=[1,1,1,1,.7,.7,.7,.7];
  const nbr=(i,k)=>{const x=i%w+DX[k],y=((i/w)|0)+DY[k];return x<0||y<0||x>=w||y>=h?-1:y*w+x};
  let front=[];const inF=new Uint8Array(N);for(let i=0;i<N;i++)if(U[i])for(let k=0;k<4;k++){const j=nbr(i,k);if(j>=0&&!U[j]){front.push(i);inF[i]=1;break}}
  while(front.length){const vals=front.map(i=>{const s=[0,0,0,0];let ws=0;for(let k=0;k<8;k++){const j=nbr(i,k);if(j<0||U[j])continue;for(let c=0;c<4;c++)s[c]+=d[j*4+c]*WT[k];ws+=WT[k]}return ws?s.map(v=>v/ws):null});
    const next=[];front.forEach((i,n)=>{const v=vals[n];if(!v)return;for(let c=0;c<4;c++)d[i*4+c]=v[c];U[i]=0});
    front.forEach(i=>{for(let k=0;k<4;k++){const j=nbr(i,k);if(j>=0&&U[j]&&!inF[j]){inF[j]=1;next.push(j)}}});front=next}
  for(let pass=0;pass<6;pass++)for(let i=0;i<N;i++){if(!F[i])continue;const s=[0,0,0,0];let n=0;for(let k=0;k<4;k++){const j=nbr(i,k);if(j<0)continue;for(let c=0;c<4;c++)s[c]+=d[j*4+c];n++}for(let c=0;c<4;c++)d[i*4+c]=(d[i*4+c]+s[c])/(n+1)}
  for(let i=0;i<N;i++)if(F[i]){const nz=(Math.random()-.5)*7;for(let c=0;c<3;c++)d[i*4+c]+=nz}
  cx.putImageData(img,x0,y0)}
function contentAware(){if(!sel){toast('Zuerst den Bereich auswählen, der entfernt werden soll.');return}if(!guardEdit())return;pushHistory('Inhaltsbasierte Füllung');inpaint(L().canvas,sel.mask);refresh()}

/* ---------- Neue Werkzeuge: Bereichsreparatur & Verflüssigen ---------- */
ICONS.heal='<rect x="3" y="7" width="14" height="6" rx="3" transform="rotate(-45 10 10)"/><path d="M8.5 10h3M10 8.5v3"/>';
ICONS.liquify='<path d="M3 13c2-3 4 3 7 0s4-3 7 0M3 8c2-3 4 3 7 0s4-3 7 0"/>';
TOOLS.push(['heal','Bereichsreparatur','J'],['liquify','Verflüssigen','Strg+Umschalt+X']);
HINTS.heal='Über Störungen malen – sie werden mit der Umgebung aufgefüllt';HINTS.liquify='Pixel verschieben, aufblasen, zusammenziehen oder drehen';
SIZE_TOOLS.add('heal');SIZE_TOOLS.add('liquify');EFFECT_TOOLS.add('liquify');KEYS.j='heal';
for(const id of['heal','liquify']){const b=document.createElement('button');b.className='tool';b.dataset.tool=id;b.title=TOOLS.find(t=>t[0]===id)[1];b.innerHTML=`<svg viewBox="0 0 20 20">${ICONS[id]}</svg>`;b.onclick=()=>setTool(id);tb.insertBefore(b,$('.colors'))}
$('#oSize').closest('label').dataset.for+=' heal liquify';$('#oOp').closest('label').dataset.for+=' liquify';
$('#options').insertAdjacentHTML('beforeend','<label data-for="liquify" class="hidden">Modus <select id="oLiq"><option value="push">Vorwärts schieben</option><option value="bloat">Aufblasen</option><option value="pinch">Zusammenziehen</option><option value="twr">Strudel rechts</option><option value="twl">Strudel links</option></select></label>');
opt.liq='push';$('#oLiq').onchange=e=>opt.liq=e.target.value;
const healC=mk(),hcx=healC.getContext('2d');let cd=null,holdT=null;
function liquifyDab(cx0,cy0,dx,dy){const c=L().canvas,r=Math.max(2,opt.size/2),x0=Math.max(0,Math.floor(cx0-r)),y0=Math.max(0,Math.floor(cy0-r)),x1=Math.min(W,Math.ceil(cx0+r)),y1=Math.min(H,Math.ceil(cy0+r)),w=x1-x0,h=y1-y0;if(w<2||h<2)return;
  const ctx=c.getContext('2d'),img=ctx.getImageData(x0,y0,w,h),src=new Uint8ClampedArray(img.data),d=img.data,s=opt.opacity/100,m=opt.liq,r2=r*r;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const px=x0+x,py=y0+y,ddx=px-cx0,ddy=py-cy0,q=ddx*ddx+ddy*ddy;if(q>=r2)continue;const f=(1-q/r2)**2*s;let sx,sy;
    if(m==='push'){sx=px-dx*f;sy=py-dy*f}else if(m==='bloat'||m==='pinch'){const k=1+(m==='bloat'?-.09:.09)*f;sx=cx0+ddx*k;sy=cy0+ddy*k}else{const a=(m==='twr'?-.09:.09)*f,co=Math.cos(a),si=Math.sin(a);sx=cx0+ddx*co-ddy*si;sy=cy0+ddx*si+ddy*co}
    bil(src,w,h,Math.min(w-1,Math.max(0,sx-x0)),Math.min(h-1,Math.max(0,sy-y0)),d,(y*w+x)*4)}
  ctx.putImageData(img,x0,y0)}
stage.addEventListener('pointerdown',e=>{if(!(tool==='heal'||tool==='liquify')||e.button!==0||spaceDown||xf)return;e.stopImmediatePropagation();stage.setPointerCapture(e.pointerId);if(!guardEdit())return;const p=docPt(e);
  pushHistory(tool==='heal'?'Bereichsreparatur':'Verflüssigen');cd={last:p,rest:0};
  if(tool==='heal'){hcx.clearRect(0,0,W,H);hcx.fillStyle='#ff2d6f';hcx.beginPath();hcx.arc(p.x,p.y,opt.size/2,0,7);hcx.fill();drawOverlay()}
  else if(opt.liq!=='push')holdT=setInterval(()=>{liquifyDab(cd.last.x,cd.last.y,0,0);render()},40)},true);
stage.addEventListener('pointermove',e=>{if(!cd)return;e.stopImmediatePropagation();const p=docPt(e);cursorPt=p;
  if(tool==='heal'){hcx.strokeStyle='#ff2d6f';hcx.lineWidth=opt.size;hcx.lineCap='round';hcx.beginPath();hcx.moveTo(cd.last.x,cd.last.y);hcx.lineTo(p.x,p.y);hcx.stroke();cd.last=p;drawOverlay();return}
  const sp=Math.max(1,opt.size/8),dx=p.x-cd.last.x,dy=p.y-cd.last.y,dist=Math.hypot(dx,dy);if(dist<sp&&opt.liq==='push')return;
  const steps=Math.max(1,Math.round(dist/sp));for(let i=1;i<=steps;i++){const x=cd.last.x+dx*i/steps,y=cd.last.y+dy*i/steps;liquifyDab(x,y,dx/steps,dy/steps)}cd.last=p;req()},true);
const endCustom=e=>{if(!cd)return;e.stopImmediatePropagation();clearInterval(holdT);holdT=null;if(tool==='heal'){inpaint(L().canvas,healC);hcx.clearRect(0,0,W,H)}cd=null;refresh()};
stage.addEventListener('pointerup',endCustom,true);stage.addEventListener('pointercancel',endCustom,true);
const _drawOverlay=window.drawOverlay;window.drawOverlay=function(){_drawOverlay();if(cd&&tool==='heal'){octx.save();octx.globalAlpha=.45;octx.drawImage(healC,0,0);octx.restore()}};
const _setSize2=window.setSize;window.setSize=function(w,h){_setSize2(w,h);healC.width=w;healC.height=h};

/* ---------- Auswahl-Extras ---------- */
let lastSel=null,savedSels=[];
const _deselect=window.deselect;window.deselect=function(){if(sel)lastSel=sel;_deselect()};
function reselect(){if(lastSel&&lastSel.mask.width===W&&lastSel.mask.height===H){sel=lastSel;refresh()}}
function avgSelColor(src){const d=src.getContext('2d').getImageData(0,0,W,H).data,m=sel.mask.getContext('2d').getImageData(0,0,W,H).data;let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=4)if(m[i+3]>127){r+=d[i];g+=d[i+1];b+=d[i+2];n++}n=n||1;return[r/n,g/n,b/n]}
function selectSimilar(contig){if(!sel){toast('Keine Auswahl vorhanden.');return}const f=flatCanvas(),d=f.getContext('2d').getImageData(0,0,W,H).data,c=avgSelColor(f),t=Math.max(opt.tolerance,16),md=sel.mask.getContext('2d').getImageData(0,0,W,H).data;
  const ok=k=>Math.abs(d[k]-c[0])<=t&&Math.abs(d[k+1]-c[1])<=t&&Math.abs(d[k+2]-c[2])<=t,m=mk(),mx=m.getContext('2d'),img=mx.createImageData(W,H),o=img.data;
  if(contig){const st=[];for(let p=0;p<W*H;p++)if(md[p*4+3]>127){o[p*4+3]=255;st.push(p)}while(st.length){const p=st.pop(),x=p%W;for(const q of[x>0?p-1:-1,x<W-1?p+1:-1,p-W,p+W]){if(q<0||q>=W*H||o[q*4+3])continue;if(ok(q*4)){o[q*4+3]=255;st.push(q)}}}}
  else for(let p=0;p<W*H;p++)if(ok(p*4)||md[p*4+3]>127)o[p*4+3]=255;
  mx.putImageData(img,0,0);sel=makeSel(m,null);refresh()}
function colorRange(){dialog('Farbbereich auswählen',`<label class="f">Farbe<input type="color" id="crc" value="${fg()}"></label><label class="sl"><span>Toleranz</span><input type="range" id="crt" min="1" max="200" value="40"><output>40</output></label><p class="hint">Tipp: Farbe vorher mit der Pipette (I) aufnehmen.</p>`,{
  onInput:e=>{if(e.target.type==='range')e.target.nextElementSibling.value=e.target.value},
  onOk:()=>{const [r,g,b]=hex2rgb($('#crc').value),t=+$('#crt').value,d=flatCanvas().getContext('2d').getImageData(0,0,W,H).data,m=mk(),mx=m.getContext('2d'),img=mx.createImageData(W,H),o=img.data;
    for(let i=0;i<d.length;i+=4){const dist=Math.max(Math.abs(d[i]-r),Math.abs(d[i+1]-g),Math.abs(d[i+2]-b));o[i+3]=Math.max(0,Math.min(255,(1-dist/t)*2*255))}mx.putImageData(img,0,0);sel=makeSel(m,null);refresh()}})}
function borderSel(){if(!sel)return toast('Keine Auswahl vorhanden.');const r=+prompt('Randbreite (px):','8');if(!(r>0))return;const g=growMask(sel.mask,r/2),i=invMask(growMask(invMask(sel.mask),r/2)),x=g.getContext('2d');x.globalCompositeOperation='destination-out';x.drawImage(i,0,0);sel=makeSel(g,null);refresh()}
function smoothSel(){if(!sel)return toast('Keine Auswahl vorhanden.');const r=+prompt('Radius (px):','5');if(!(r>0))return;const m=filterCanvas(sel.mask,`blur(${r}px)`);const out=pixelMap(m,(d,i)=>{d[i+3]=d[i+3]>=128?255:0});sel=makeSel(out,null);refresh()}
function saveSel(){if(!sel)return toast('Keine Auswahl vorhanden.');const n=prompt('Name der Auswahl:','Auswahl '+(savedSels.length+1));if(n){savedSels.push({name:n,sel});toast('Auswahl gespeichert')}}
function loadSel(){if(!savedSels.length)return toast('Keine gespeicherten Auswahlen.');dialog('Auswahl laden',`<label class="f">Auswahl<select id="ls">${savedSels.map((s,i)=>`<option value="${i}">${s.name}</option>`).join('')}</select></label><label class="f">Vorgang<select id="lm"><option value="new">Neue Auswahl</option><option value="add">Hinzufügen</option><option value="sub">Abziehen</option></select></label>`,{
  onOk:()=>{const s=savedSels[+$('#ls').value].sel;if(s.mask.width!==W||s.mask.height!==H){toast('Bildgröße hat sich geändert.');return}combineSel(copyCanvas(s.mask),s.path,$('#lm').value);refresh()}})}

/* ---------- Bearbeiten-Extras ---------- */
function copyMerged(){const f=flatCanvas(),r=sel?{x:sel.x,y:sel.y,w:sel.w,h:sel.h}:{x:0,y:0,w:W,h:H},c=mk(r.w,r.h),x=c.getContext('2d');x.drawImage(f,-r.x,-r.y);if(sel){x.globalCompositeOperation='destination-in';x.drawImage(sel.mask,-r.x,-r.y)}clip={c,x:r.x,y:r.y};toast('Auf eine Ebene reduziert kopiert')}
function pasteInto(){if(!clip)return toast('Zwischenablage ist leer.');if(!sel)return pasteInternal();const s=sel;pasteInternal();sel=s;addMask('revealSel')}
function toggleLast(){fut.length?redo():undo()}
function fillDialog(){if(!guardEdit())return;dialog('Fläche füllen',`<label class="f">Inhalt<select id="fc">${opts([['fg','Vordergrundfarbe'],['bg','Hintergrundfarbe'],['color','Farbe…'],['pat','Muster'],['ca','Inhaltsbasiert'],['black','Schwarz'],['gray','50 % Grau'],['white','Weiß']])}</select></label>
  <label class="f">Farbe<input type="color" id="fcol" value="${fg()}"></label><label class="f">Modus<select id="fm">${opts(BLENDS)}</select></label><label class="f">Deckkraft (%)<input type="number" id="fo" value="100" min="1" max="100"></label>`,{
  onOk:()=>{const k=$('#fc').value;if(k==='ca'){contentAware();return}pushHistory('Fläche füllen');const col={fg:fg(),bg:bgc(),color:$('#fcol').value,black:'#000000',gray:'#808080',white:'#ffffff'}[k];
    paintOver(L(),x=>{x.fillStyle=k==='pat'?x.createPattern(pattern||defaultPattern(),'repeat'):col;x.fillRect(0,0,W,H)},+$('#fo').value/100,$('#fm').value);refresh()}})}

/* ---------- Datei-Extras ---------- */
function exportDialog(){dialog('Exportieren als',`<label class="f">Format<select id="ef">${opts([['png','PNG'],['jpeg','JPG'],['webp','WebP']])}</select></label><label class="sl"><span>Qualität</span><input type="range" id="eq" min="10" max="100" value="90"><output>90</output></label>
  <label class="f">Skalierung (%)<input type="number" id="es" value="100" min="1" max="400"></label><label class="f">Dateiname<input id="en" value="bild" style="background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:4px;padding:3px 6px"></label><p id="ei" class="hint"></p>`,{
  onInput:e=>{if(e.target.type==='range')e.target.nextElementSibling.value=e.target.value;$('#ei').textContent=`Ergebnis: ${Math.round(W*$('#es').value/100)} × ${Math.round(H*$('#es').value/100)} px`},
  onOk:()=>{const s=+$('#es').value/100,w=Math.max(1,Math.round(W*s)),h=Math.max(1,Math.round(H*s)),f=$('#ef').value,q=+$('#eq').value/100,name=$('#en').value||'bild',c=mk(w,h),x=c.getContext('2d');
    if(f==='jpeg'){x.fillStyle='#fff';x.fillRect(0,0,w,h)}x.imageSmoothingQuality='high';x.drawImage(flatCanvas(),0,0,w,h);c.toBlob(b=>download(b,name+'.'+(f==='jpeg'?'jpg':f)),'image/'+f,q)}});$('#ei').textContent=`Ergebnis: ${W} × ${H} px`}
function printImg(){const url=flatCanvas().toDataURL('image/png'),w=window.open('','_blank');if(!w)return toast('Das Druckfenster wurde blockiert.');w.document.write(`<title>Drucken</title><img src="${url}" style="max-width:100%" onload="print()">`);w.document.close()}
window.saveProject=function(){normalize();const data={app:'PixelWerk',v:2,W,H,active,layers:layers.map(l=>({name:l.name,visible:l.visible,opacity:l.opacity,blend:l.blend,clip:l.clip,locked:l.locked,maskOn:l.maskOn,text:l.text,data:l.canvas.toDataURL(),mask:l.mask?l.mask.toDataURL():null}))};
  download(new Blob([JSON.stringify(data)],{type:'application/json'}),'projekt.pxw');toast('Projekt gespeichert')};
window.loadProject=async function(f){try{const data=JSON.parse(await f.text());if(data.app!=='PixelWerk')throw 0;const li=u=>u?new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=u}):null;
  const imgs=await Promise.all(data.layers.map(l=>Promise.all([li(l.data),li(l.mask)])));setSize(data.W,data.H);
  layers=data.layers.map((d,i)=>{const l=newLayer(d.name);Object.assign(l,{visible:d.visible,opacity:d.opacity,blend:d.blend,clip:!!d.clip,locked:!!d.locked,maskOn:d.maskOn!==false,text:d.text||null});l.ctx.drawImage(imgs[i][0],0,0);if(imgs[i][1]){l.mask=mk();l.mask.getContext('2d').drawImage(imgs[i][1],0,0)}return l});
  active=Math.min(data.active||0,layers.length-1);sel=null;hist=[];fut=[];fit();refresh()}catch(e){toast('Die Projektdatei konnte nicht gelesen werden.')}};
function toggleFull(){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>toast('Vollbild nicht möglich.'))}

/* ---------- Bedienfelder: Navigator, Histogramm, Info ---------- */
const secs=document.querySelectorAll('#side .sec');secs[0].id='pLayers';secs[1].id='pSwatch';secs[2].id='pHistory';
$('#side').insertAdjacentHTML('afterbegin',`<div class="sec" id="pNav"><h3>Navigator</h3><canvas id="nav" width="256" height="160" style="width:100%;cursor:pointer;background:#111;border-radius:4px"></canvas></div>
  <div class="sec hidden" id="pHisto"><h3>Histogramm</h3><canvas id="histo" width="256" height="90" style="width:100%;background:#111;border-radius:4px"></canvas></div>
  <div class="sec hidden" id="pInfo"><h3>Info</h3><div id="info" style="font:12px ui-monospace,Consolas,monospace;color:var(--muted);line-height:1.7"></div></div>`);
const nav=$('#nav'),nctx=nav.getContext('2d'),histo=$('#histo'),hctx2=histo.getContext('2d');let pdT=null;
window.panelsDirty=function(){clearTimeout(pdT);pdT=setTimeout(()=>{drawNav();drawHisto()},120)};
function drawNav(){if($('#pNav').classList.contains('hidden'))return;const nw=256,nh=Math.max(40,Math.min(200,Math.round(nw*H/W)));if(nav.height!==nh)nav.height=nh;const s=Math.min(nw/W,nh/H),ox=(nw-W*s)/2,oy=(nh-H*s)/2;
  nctx.clearRect(0,0,nw,nh);nctx.drawImage(view,ox,oy,W*s,H*s);const r=stage.getBoundingClientRect();nctx.strokeStyle='#ff4d4d';nctx.lineWidth=2;nctx.strokeRect(ox+(-panX/zoom)*s,oy+(-panY/zoom)*s,r.width/zoom*s,r.height/zoom*s);nav._m={s,ox,oy}}
function navGo(e){const m=nav._m;if(!m)return;const b=nav.getBoundingClientRect(),k=nav.width/b.width,x=((e.clientX-b.left)*k-m.ox)/m.s,y=((e.clientY-b.top)*k-m.oy)/m.s,r=stage.getBoundingClientRect();panX=r.width/2-x*zoom;panY=r.height/2-y*zoom;applyView()}
nav.addEventListener('pointerdown',e=>{nav.setPointerCapture(e.pointerId);navGo(e);nav.onpointermove=navGo});nav.addEventListener('pointerup',()=>nav.onpointermove=null);
function drawHisto(){if($('#pHisto').classList.contains('hidden'))return;const s=Math.min(1,256/Math.max(W,H)),w=Math.max(1,Math.round(W*s)),h=Math.max(1,Math.round(H*s)),c=mk(w,h);c.getContext('2d').drawImage(view,0,0,w,h);
  const d=c.getContext('2d').getImageData(0,0,w,h).data,hs=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)];for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;hs[0][d[i]]++;hs[1][d[i+1]]++;hs[2][d[i+2]]++}
  const mx=Math.max(1,...hs.map(a=>Math.max(...a)));hctx2.clearRect(0,0,256,90);hctx2.globalCompositeOperation='lighter';['#ff4040','#40ff40','#4080ff'].forEach((col,ch)=>{hctx2.fillStyle=col;hctx2.globalAlpha=.75;for(let x=0;x<256;x++){const v=hs[ch][x]/mx*88;hctx2.fillRect(x,90-v,1,v)}});hctx2.globalAlpha=1;hctx2.globalCompositeOperation='source-over'}
const _applyView=window.applyView;window.applyView=function(){_applyView();drawNav()};
stage.addEventListener('pointermove',e=>{if($('#pInfo').classList.contains('hidden'))return;const p=docPt(e),x=Math.floor(p.x),y=Math.floor(p.y);let px='–';
  if(x>=0&&y>=0&&x<W&&y<H){const d=vctx.getImageData(x,y,1,1).data;px=`R ${d[0]}  G ${d[1]}  B ${d[2]}  A ${d[3]}<br>HEX ${rgb2hex(d[0],d[1],d[2])} <span style="display:inline-block;width:12px;height:12px;vertical-align:middle;background:${rgb2hex(d[0],d[1],d[2])};border:1px solid #000"></span>`}
  $('#info').innerHTML=`X ${x}  Y ${y}<br>${px}<br>Dokument ${W} × ${H}${sel?`<br>Auswahl ${sel.w} × ${sel.h}`:''}`});
function togglePanel(id){$(id).classList.toggle('hidden');panelsDirty()}
document.head.insertAdjacentHTML('beforeend','<style>.collapsed{visibility:hidden;overflow:hidden!important;border:0!important;padding:0!important}</style>');
function toggleArea(sel_){const el=$(sel_);el.classList.toggle('collapsed');const app=$('#app'),c=s=>$(s).classList.contains('collapsed');app.style.gridTemplateColumns=`${c('#tools')?'0':'78px'} 1fr ${c('#side')?'0':'280px'}`;app.style.gridTemplateRows=`36px ${c('#options')?'0':'40px'} 1fr 24px`;setTimeout(()=>{sizeOverlay();applyView()},0)}

/* ---------- Menüs ---------- */
const M2={
 Datei:[['Neu…','Strg+N',newDocDialog],['Öffnen…','Strg+O',()=>openFile(false)],['Platzieren und einbetten…','',()=>openFile(true)],'-',['Speichern (Projekt .pxw)','Strg+S',saveProject],['Exportieren als…','Alt+Umschalt+Strg+W',exportDialog],['Schnell-Export als PNG','',()=>exportImg('png')],'-',['Drucken…','Strg+P',printImg]],
 Bearbeiten:[['Rückgängig','Strg+Z',undo],['Wiederholen','Umschalt+Strg+Z',redo],['Letzten Status ein/aus','Alt+Strg+Z',toggleLast],'-',['Verblassen…','Umschalt+Strg+F',fade],'-',['Ausschneiden','Strg+X',cutSel],['Kopieren','Strg+C',copySel],['Auf eine Ebene reduziert kopieren','Umschalt+Strg+C',copyMerged],['Einfügen','Strg+V',pasteInternal],['In die Auswahl einfügen','Alt+Umschalt+Strg+V',pasteInto],['Löschen','Entf',clearSel],'-',
  ['Fläche füllen…','Umschalt+F5',fillDialog],['Kontur füllen…','',strokeSel],['Inhaltsbasierte Füllung','',contentAware],'-',['Frei transformieren','Strg+T',startTransform],'#Transformieren',['Horizontal spiegeln','',()=>xf?xfFlip(true):flipLayer(true)],['Vertikal spiegeln','',()=>xf?xfFlip(false):flipLayer(false)],'-',['Muster festlegen…','',definePattern]],
 Bild:['#Korrekturen',['Helligkeit/Kontrast…','',adjBC],['Tonwertkorrektur…','Strg+L',adjLevels],['Gradationskurven…','Strg+M',adjCurves],['Belichtung…','',adjExposure],['Dynamik…','',adjVibrance],['Farbton/Sättigung…','Strg+U',adjHS],['Farbbalance…','Strg+B',adjBalance],['Schwarzweiß…','Alt+Umschalt+Strg+B',adjBW],['Fotofilter…','',adjPhoto],['Kanalmixer…','',adjMixer],
  ['Umkehren','Strg+I',invert],['Tontrennung…','',adjPosterize],['Schwellenwert…','',adjThreshold],['Verlaufsumsetzung…','',adjGradMap],['Tiefen/Lichter…','',adjShadowsHi],['Sättigung verringern','Umschalt+Strg+U',desaturate],['Farbe ersetzen…','',adjReplace],['Tonwertangleichung','',adjEqualize],'-',
  ['Auto-Farbton','Umschalt+Strg+L',autoContrast],['Auto-Kontrast','Alt+Umschalt+Strg+L',autoContrastGlobal],['Auto-Farbe','Umschalt+Strg+B',autoColor],'-',['Bildgröße…','Alt+Strg+I',resizeDialog],['Arbeitsfläche…','Alt+Strg+C',canvasSizeDialog],['Bilddrehung 180°','',()=>rotate(2)],['90° im UZS','',()=>rotate(1)],['90° gegen UZS','',()=>rotate(-1)],['Arbeitsfläche horizontal spiegeln','',()=>flip(true)],['Arbeitsfläche vertikal spiegeln','',()=>flip(false)],'-',['Freistellen','',crop],['Zuschneiden…','',trimImg]],
 Ebene:['#Neu',['Ebene…','Umschalt+Strg+N',addLayer],['Ebene durch Kopie','Strg+J',dupLayer],['Ebene durch Ausschneiden','Umschalt+Strg+J',cutToLayer],['Ebene umbenennen…','',renameLayer],['Ebene löschen','',delLayer],'#Ebenenstil',['Schlagschatten…','',styleShadow],['Schein nach außen…','',styleGlow],['Schein nach innen…','',styleInnerGlow],['Kontur…','',styleStroke],['Abgeflachte Kante und Relief…','',styleBevel],['Farbüberlagerung…','',styleColorOverlay],['Verlaufsüberlagerung…','',styleGradOverlay],
  '#Neue Füllebene',['Volltonfarbe…','',()=>fillLayer('color')],['Verlauf…','',()=>fillLayer('grad')],['Muster…','',()=>fillLayer('pat')],'#Ebenenmaske',['Alles einblenden','',()=>addMask('reveal')],['Alles ausblenden','',()=>addMask('hide')],['Auswahl einblenden','',()=>addMask('revealSel')],['Auswahl ausblenden','',()=>addMask('hideSel')],['Maske deaktivieren/aktivieren','',toggleMaskOn],['Maske anwenden','',applyMask],['Maske löschen','',deleteMask],
  ['Schnittmaske erstellen / zurückwandeln','Alt+Strg+G',toggleClip],'#Anordnen',['In den Vordergrund','Umschalt+Strg+]',()=>arrange('front')],['Schrittweise vorwärts','Strg+]',()=>arrange('fwd')],['Schrittweise rückwärts','Strg+[',()=>arrange('bwd')],['In den Hintergrund','Umschalt+Strg+[',()=>arrange('back')],
  '#Ausrichten',['Linke Kanten','',()=>alignLayer('l')],['Horizontal zentrieren','',()=>alignLayer('ch')],['Rechte Kanten','',()=>alignLayer('r')],['Oberkanten','',()=>alignLayer('t')],['Vertikal zentrieren','',()=>alignLayer('cv')],['Unterkanten','',()=>alignLayer('b')],'-',
  ['Ebenen fixieren / lösen','Strg+/',toggleLock],['Ebene ausblenden','Strg+,',toggleHide],'-',['Auf eine Ebene reduzieren','Strg+E',mergeDown],['Sichtbare auf eine Ebene reduzieren','Umschalt+Strg+E',mergeVisible],['Auf Hintergrundebene reduzieren','',flatten]],
 Schrift:[['Text bearbeiten…','',editText],['Neuer Text (Textwerkzeug)','T',()=>setTool('text')],['Textebene rastern','',rasterizeText]],
 Auswahl:[['Alles auswählen','Strg+A',selAll],['Auswahl aufheben','Strg+D',deselect],['Erneut auswählen','Umschalt+Strg+D',reselect],['Auswahl umkehren','Umschalt+Strg+I',invertSel],'-',['Farbbereich…','',colorRange],'#Auswahl verändern',['Rand…','',borderSel],['Abrunden…','',smoothSel],['Erweitern…','',()=>modifySel('grow')],['Verkleinern…','',()=>modifySel('shrink')],['Weiche Kante…','Umschalt+F6',()=>modifySel('feather')],'-',
  ['Auswahl vergrößern','',()=>selectSimilar(true)],['Ähnliches auswählen','',()=>selectSimilar(false)],'-',['Auswahl laden…','',loadSel],['Auswahl speichern…','',saveSel]],
 Filter:[['Letzter Filter','Alt+Strg+F',runLastFilter],'-',['Foto-Entwicklung…','Umschalt+Strg+A',fRaw],['Objektivkorrektur…','',fLens],['Verflüssigen','Umschalt+Strg+X',()=>setTool('liquify')],
  '#Rauschfilter',['Rauschen hinzufügen…','',fNoise],['Rauschen entfernen','',fDenoise],['Median…','',fMedian],'#Renderfilter',['Wolken','',fClouds],['Differenz-Wolken','',fDiffClouds],['Blendenflecke…','',fFlare],
  '#Scharfzeichnungsfilter',['Scharfzeichnen','',fSharpen],['Stärker scharfzeichnen','',fSharpenMore],['Unscharf maskieren…','',fUnsharp],'#Stilisierungsfilter',['Relief','',fEmboss],['Konturen finden','',fEdges],['Leuchtende Konturen','',fGlowEdges],['Solarisation','',fSolarize],['Windeffekt…','',fWind],['Ölfarbe…','',fOil],
  '#Vergröberungsfilter',['Mosaik…','',fMosaic],['Farbraster…','',fHalftone],['Kristallisieren…','',fCrystal],['Punktieren…','',fPointillize],'#Verzerrungsfilter',['Wölben…','',fSpherize],['Strudel…','',fTwirl],['Wellen…','',fWave],['Kräuseln…','',fRipple],['Polarkoordinaten…','',fPolar],
  '#Weichzeichnungsfilter',['Durchschnitt berechnen','',fAverage],['Weichzeichnen','',fBlurLight],['Stark weichzeichnen','',fBlurMore],['Gaußscher Weichzeichner…','',fGauss],['Bewegungsunschärfe…','',fMotion],['Radialer Weichzeichner…','',fRadial],['Tilt-Shift…','',fTilt],['Weiches Leuchten…','',fGlow],
  '#Sonstige Filter',['Hochpass…','',fHighPass],['Minimum…','',fMin],['Maximum…','',fMax],['Verschiebungseffekt…','',fOffset],['Vignette…','',fVignette]],
 Ansicht:[['Einzoomen','Strg++',()=>zoomBy(1.25)],['Auszoomen','Strg+−',()=>zoomBy(.8)],['Ganzes Bild','Strg+0',fit],['100 %','Strg+1',()=>setZoom(1)],'-',['Raster ein/aus',"Strg+'",()=>{showGrid=!showGrid;drawOverlay()}],['Vollbildmodus','F',toggleFull]],
 Fenster:[['Navigator','',()=>togglePanel('#pNav')],['Histogramm','',()=>togglePanel('#pHisto')],['Info','F8',()=>togglePanel('#pInfo')],['Ebenen','F7',()=>togglePanel('#pLayers')],['Farbfelder','',()=>togglePanel('#pSwatch')],['Protokoll','',()=>togglePanel('#pHistory')],'-',['Optionen','',()=>toggleArea('#options')],['Werkzeuge','',()=>toggleArea('#tools')],['Bedienfelder','Tab',()=>toggleArea('#side')]],
 Hilfe:[['Tastenkürzel','F1',helpDialog],['Über PixelWerk','',()=>{dialog('PixelWerk','<p>Eigenständiger Bildeditor im Browser – ohne Installation, ohne Konto. Alle Daten bleiben auf deinem Gerät.</p>');$('#mOk').classList.add('hidden');$('#mCancel').textContent='Schließen'}]]};
document.querySelectorAll('#menubar .menu').forEach(m=>m.remove());
for(const [name,items] of Object.entries(M2)){const m=document.createElement('div');m.className='menu';m.innerHTML=`<button>${name}</button><div class="dropdown"></div>`;const dd=m.querySelector('.dropdown');
  items.forEach(it=>{if(it==='-'){dd.append(document.createElement('hr'));return}if(typeof it==='string'){dd.insertAdjacentHTML('beforeend',`<div class="hd">${it.slice(1)}</div>`);return}
    const b=document.createElement('button');b.innerHTML=`<span>${it[0]}</span><kbd>${it[1]}</kbd>`;b.onclick=e=>{e.stopPropagation();closeMenus();it[2]()};dd.append(b)});
  m.firstChild.onclick=e=>{e.stopPropagation();const o=m.classList.contains('open');closeMenus();if(!o)m.classList.add('open')};
  m.firstChild.onmouseenter=()=>{if(document.querySelector('.menu.open')&&!m.classList.contains('open')){closeMenus();m.classList.add('open')}};mb.append(m)}
$('#side .sec .row').insertAdjacentHTML('beforeend','<button class="btn" title="Ebenenmaske hinzufügen" onclick="addMask(sel?\'revealSel\':\'reveal\')">◐</button><button class="btn" title="Fixieren" onclick="toggleLock()">🔒</button>');

/* ---------- Zusätzliche Tastenkürzel ---------- */
const K2={'cs+e':mergeVisible,'cs+s':exportDialog,'cas+w':exportDialog,'ca+z':toggleLast,'cs+c':copyMerged,'cas+v':pasteInto,'cs+j':cutToLayer,'ca+g':toggleClip,'ca+f':runLastFilter,'cs+f':fade,'s+F5':fillDialog,'c+Slash':toggleLock,'c+Comma':toggleHide,
  'c+BracketRight':()=>arrange('fwd'),'c+BracketLeft':()=>arrange('bwd'),'cs+BracketRight':()=>arrange('front'),'cs+BracketLeft':()=>arrange('back'),'cs+d':reselect,'c+p':printImg,'cs+x':()=>setTool('liquify'),'cs+a':fRaw,'ca+i':resizeDialog,'ca+c':canvasSizeDialog,
  'cs+l':autoContrast,'cas+l':autoContrastGlobal,'cs+b':autoColor,'c+b':adjBalance,'cs+u':desaturate,'cas+b':adjBW,'+f':toggleFull,'+F8':()=>togglePanel('#pInfo'),'+F7':()=>togglePanel('#pLayers'),'+Tab':()=>toggleArea('#side')};
document.addEventListener('keydown',e=>{if(!modal.classList.contains('hidden')||e.target.matches('input,select,textarea'))return;
  const k=e.code&&e.code.startsWith('Key')?e.code.slice(3).toLowerCase():e.code||(e.key.length===1?e.key.toLowerCase():e.key),combo=(e.ctrlKey||e.metaKey?'c':'')+(e.altKey?'a':'')+(e.shiftKey?'s':'')+'+'+k,f=K2[combo];
  if(f){e.preventDefault();e.stopImmediatePropagation();if(xf&&combo!=='+f')applyTransform();f()}},true);

/* ---------- Start ---------- */
sizeOverlay();newDoc(1200,800,'#ffffff');panelsDirty();
