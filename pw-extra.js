/* PixelWerk – Einstellungsebenen, Ebenengruppen, Verzerren/Perspektive, Auswählen und maskieren, Filtergalerie, Lineale & Hilfslinien */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),$$=s=>[...document.querySelectorAll(s)];
let groups=[],layerSel=new Set(),guides=[],showRulers=false,showGuides=true,lockGuides=false,refPrev=null;
const grpBuf=mk(),grpCtx=grpBuf.getContext('2d'),adjSrc=mk(),adjCtx=adjSrc.getContext('2d');
const _setSizeX=window.setSize;window.setSize=function(w,h){_setSizeX(w,h);for(const c of[grpBuf,adjSrc]){c.width=w;c.height=h}};

/* ---------- Einstellungsebenen ---------- */
const lut3=(s,f)=>{const L=new Uint8ClampedArray(256);for(let i=0;i<256;i++)L[i]=f(i);return pixelMap(s,(d,i)=>{d[i]=L[d[i]];d[i+1]=L[d[i+1]];d[i+2]=L[d[i+2]]})};
const ADJ={
 bc:{n:'Helligkeit/Kontrast',f:[S('b','Helligkeit',-100,100,0),S('c','Kontrast',-100,100,0)],fn:(s,v)=>filterCanvas(s,`brightness(${100+v.b}%) contrast(${100+v.c}%)`)},
 levels:{n:'Tonwertkorrektur',f:[S('ib','Tiefen',0,254,0),S('iw','Lichter',1,255,255),S('g','Gamma',.1,3,1,.01)],fn:(s,v)=>{const lo=Math.min(v.ib,v.iw-1);return lut3(s,i=>Math.pow(clamp((i-lo)/(v.iw-lo),0,1),1/v.g)*255)}},
 curves:{n:'Gradationskurve',f:[S('sh','Tiefen',-100,100,0),S('mid','Mitteltöne',-100,100,0),S('hi','Lichter',-100,100,0)],fn:(s,v)=>lut3(s,i=>{const t=i/255;return i+(v.sh*Math.max(0,1-t*2.5)+v.mid*Math.max(0,1-Math.abs(t-.5)*2.6)+v.hi*Math.max(0,t*2.5-1.5))*1.1})},
 exposure:{n:'Belichtung',f:[S('e','Belichtung',-3,3,0,.05),S('g','Gamma',.2,3,1,.01)],fn:(s,v)=>lut3(s,i=>Math.pow(Math.min(1,i/255*Math.pow(2,v.e)),1/v.g)*255)},
 vibrance:{n:'Dynamik',f:[S('v','Dynamik',-100,100,40),S('s','Sättigung',-100,100,0)],fn:(s,v)=>pixelMap(s,(d,i)=>{const r=d[i],g=d[i+1],b=d[i+2],avg=(r+g+b)/3,mx=Math.max(r,g,b),k=v.s/100+v.v/100*(1-(mx-avg)/127)*1.4;d[i]=r+(r-avg)*k;d[i+1]=g+(g-avg)*k;d[i+2]=b+(b-avg)*k})},
 hs:{n:'Farbton/Sättigung',f:[S('h','Farbton',-180,180,0),S('s','Sättigung',-100,100,0),S('l','Helligkeit',-100,100,0)],fn:(s,v)=>filterCanvas(s,`hue-rotate(${v.h}deg) saturate(${100+v.s}%) brightness(${100+v.l}%)`)},
 balance:{n:'Farbbalance',f:[S('r','Cyan ↔ Rot',-100,100,0),S('g','Magenta ↔ Grün',-100,100,0),S('b','Gelb ↔ Blau',-100,100,0)],fn:(s,v)=>pixelMap(s,(d,i)=>{d[i]+=v.r;d[i+1]+=v.g;d[i+2]+=v.b})},
 bw:{n:'Schwarzweiß',f:[S('r','Rot',-100,200,40),S('g','Grün',-100,200,40),S('b','Blau',-100,200,20)],fn:(s,v)=>{const t=(v.r+v.g+v.b)||1;return pixelMap(s,(d,i)=>{d[i]=d[i+1]=d[i+2]=(d[i]*v.r+d[i+1]*v.g+d[i+2]*v.b)/t})}},
 photo:{n:'Fotofilter',f:[{id:'c',type:'color',label:'Farbe',val:'#ec8a00'},S('d','Dichte',0,100,25)],fn:(s,v)=>{const [r,g,b]=hex2rgb(v.c),k=v.d/100;return pixelMap(s,(d,i)=>{const y=lumA(d,i),nr=d[i]*(1-k+k*r/255),ng=d[i+1]*(1-k+k*g/255),nb=d[i+2]*(1-k+k*b/255),f=y/((.299*nr+.587*ng+.114*nb)||1);d[i]=nr*f;d[i+1]=ng*f;d[i+2]=nb*f})}},
 invert:{n:'Umkehren',f:[],fn:s=>pixelMap(s,(d,i)=>{d[i]=255-d[i];d[i+1]=255-d[i+1];d[i+2]=255-d[i+2]})},
 posterize:{n:'Tontrennung',f:[S('n','Stufen',2,32,4)],fn:(s,v)=>lut3(s,i=>Math.round(i/(255/(v.n-1)))*(255/(v.n-1)))},
 threshold:{n:'Schwellenwert',f:[S('t','Schwelle',1,255,128)],fn:(s,v)=>pixelMap(s,(d,i)=>{d[i]=d[i+1]=d[i+2]=lumA(d,i)>=v.t?255:0})},
 gradmap:{n:'Verlaufsumsetzung',f:[{id:'a',type:'color',label:'Tiefen',val:'#1b1464'},{id:'b',type:'color',label:'Lichter',val:'#ffcf6e'}],fn:(s,v)=>{const A=hex2rgb(v.a),B=hex2rgb(v.b);return pixelMap(s,(d,i)=>{const t=lumA(d,i)/255;for(let c=0;c<3;c++)d[i+c]=A[c]+(B[c]-A[c])*t})}}};
function fieldsHtml(fields,vals){return fields.map(f=>{const v=vals[f.id]??f.val;return f.type==='color'?`<label class="f">${f.label}<input type="color" id="${f.id}" value="${v}"></label>`:`<label class="sl"><span>${f.label}</span><input type="range" id="${f.id}" min="${f.min}" max="${f.max}" step="${f.step||1}" value="${v}"><output>${v}</output></label>`}).join('')}
const readFields=fields=>Object.fromEntries(fields.map(f=>{const el=$('#'+f.id);return[f.id,el.type==='range'?+el.value:el.value]}));
function adjDialog(l,isNew){const A=ADJ[l.adj.k],old={...l.adj.v};
  dialog((isNew?'Neue Einstellungsebene: ':'Einstellungsebene: ')+A.n,fieldsHtml(A.f,l.adj.v)+'<p class="hint">Nicht-destruktiv: Die Einstellung kann jederzeit per Doppelklick auf die Ebene geändert werden. Mit Schwarz auf der Maske malen, um sie stellenweise auszublenden.</p>',{
    onInput:e=>{if(e.target.type==='range')e.target.nextElementSibling.value=e.target.value;l.adj.v=readFields(A.f);req()},onOk:()=>{l.adj.v=readFields(A.f);refresh()},
    onCancel:()=>{if(isNew){layers.splice(layers.indexOf(l),1);active=Math.max(0,active-1);hist.pop()}else{l.adj.v=old;hist.pop()}refresh()}})}
function newAdjLayer(k){pushHistory('Einstellungsebene');const A=ADJ[k],l=newLayer(A.n);l.adj={k,v:Object.fromEntries(A.f.map(f=>[f.id,f.val]))};const m=mk(),x=m.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);
  if(sel){x.fillStyle='#000';x.fillRect(0,0,W,H);const s=copyCanvas(sel.mask),sx=s.getContext('2d');sx.globalCompositeOperation='source-in';sx.fillStyle='#fff';sx.fillRect(0,0,W,H);x.drawImage(s,0,0)}
  l.mask=m;l.maskOn=true;const g=L()?.group;if(g)l.group=g;layers.splice(active+1,0,l);active++;setMaskEdit(l,true);refresh();adjDialog(l,true)}
function applyAdj(x,l,i){const A=ADJ[l.adj.k];if(!A)return;const W_=x.canvas.width,H_=x.canvas.height;if(adjSrc.width!==W_){adjSrc.width=W_;adjSrc.height=H_}adjCtx.clearRect(0,0,W_,H_);adjCtx.drawImage(x.canvas,0,0);let res=A.fn(adjSrc,l.adj.v);
  const mask=l.maskOn&&l.mask?(l.editMask?(i===active&&stroking?activeComposite(l):l.canvas):l.mask):null;
  if(mask){mActx.clearRect(0,0,W,H);mActx.filter='url(#pwLumA)';mActx.drawImage(mask,0,0);mActx.filter='none';const rx=res.getContext('2d');rx.globalCompositeOperation='destination-in';rx.drawImage(mAc,0,0);rx.globalCompositeOperation='source-over'}
  x.save();x.globalAlpha=l.opacity;x.globalCompositeOperation=l.blend;x.drawImage(res,0,0);x.restore()}

/* ---------- Zusammensetzen mit Gruppen & Einstellungsebenen ---------- */
function compositeRange(x,a,b){let i=a;while(i<b){const base=layers[i];if(base.adj){if(base.visible)applyAdj(x,base,i);i++;continue}let j=i+1;while(j<b&&layers[j].clip&&!layers[j].adj)j++;
    if(base.visible){if(j===i+1)drawL(x,layerImage(base,i),base);else{gctx.globalCompositeOperation='copy';gctx.globalAlpha=1;gctx.drawImage(layerImage(base,i),0,0);gctx.globalCompositeOperation='source-atop';for(let k=i+1;k<j;k++){const l=layers[k];if(!l.visible)continue;gctx.globalAlpha=l.opacity;gctx.drawImage(layerImage(l,k),0,0)}gctx.globalAlpha=1;gctx.globalCompositeOperation='source-over';drawL(x,gbuf,base)}}
    i=j}}
window.compositeAll=function(x){const n=layers.length;let i=0;while(i<n){const g=layers[i].group;if(g){let j=i;while(j<n&&layers[j].group===g)j++;const G=groups.find(q=>q.id===g);
    if(!G||G.visible!==false){grpCtx.clearRect(0,0,W,H);compositeRange(grpCtx,i,j);x.save();x.globalAlpha=G?.opacity??1;x.globalCompositeOperation=G?.blend||'source-over';x.drawImage(grpBuf,0,0);x.restore()}i=j;continue}
    let j=i;while(j<n&&!layers[j].group)j++;compositeRange(x,i,j);i=j}};
window.compositeTo=x=>compositeAll(x);
const _snapX=window.snap;window.snap=function(){const s=_snapX();s.groups=JSON.parse(JSON.stringify(groups));s.layers.forEach((o,i)=>{o.group=layers[i].group||null;o.adj=layers[i].adj?JSON.parse(JSON.stringify(layers[i].adj)):null});return s};
const _restoreX=window.restore;window.restore=function(s){groups=JSON.parse(JSON.stringify(s.groups||[]));const a=s.layers.map(o=>o.adj);_restoreX(s);layers.forEach((l,i)=>{if(a[i])l.adj=JSON.parse(JSON.stringify(a[i]))});layerSel.clear();refresh()};
const _mergeDownX=window.mergeDown;window.mergeDown=function(){const top=L(),bot=layers[active-1];if(!top||!bot)return;if(top.adj){normalize();pushHistory('Einstellung anwenden');const c=copyCanvas(contentOf(bot)),alpha=copyCanvas(c),x=c.getContext('2d');applyAdj(x,top,-1);x.globalCompositeOperation='destination-in';x.drawImage(alpha,0,0);
    const b=contentOf(bot).getContext('2d');b.clearRect(0,0,W,H);b.drawImage(c,0,0);layers.splice(layers.indexOf(top),1);active=layers.indexOf(bot);refresh();return}_mergeDownX()};

/* ---------- Ebenengruppen ---------- */
function groupLayers(){const idx=(layerSel.size?[...layerSel]:[active]).sort((a,b)=>a-b);pushHistory('Ebenen gruppieren');const id=uidG(),members=idx.map(i=>layers[i]),top=idx[idx.length-1];
  const rest=layers.filter(l=>!members.includes(l));let pos=rest.indexOf(layers.slice(top+1).find(l=>!members.includes(l)));if(pos<0)pos=rest.length;rest.splice(pos,0,...members);layers=rest;
  members.forEach(l=>l.group=id);groups.push({id,name:'Gruppe '+(groups.length+1),visible:true,opacity:1,blend:'source-over',open:true});active=layers.indexOf(members[members.length-1]);layerSel.clear();refresh()}
function ungroupLayers(){const g=L().group;if(!g)return toast('Die aktive Ebene ist in keiner Gruppe.');pushHistory('Gruppierung aufheben');layers.forEach(l=>{if(l.group===g)l.group=null});groups=groups.filter(q=>q.id!==g);refresh()}
const uidG=()=>'g'+Math.random().toString(36).slice(2,8);
function groupDialog(G){dialog('Gruppe',`<label class="f">Name<input id="gn" value="${G.name.replace(/"/g,'&quot;')}"></label><label class="sl"><span>Deckkraft</span><input type="range" id="go" min="0" max="100" value="${Math.round(G.opacity*100)}"><output>${Math.round(G.opacity*100)}</output></label><label class="f">Modus<select id="gb">${[...$('#lBlend').options].map(o=>`<option value="${o.value}" ${o.value===G.blend?'selected':''}>${o.text}</option>`).join('')}</select></label>`,{
  onInput:e=>{if(e.target.type==='range')e.target.nextElementSibling.value=e.target.value;G.opacity=$('#go').value/100;G.blend=$('#gb').value;req()},onOk:()=>{pushHistory('Gruppe');G.name=$('#gn').value||G.name;G.opacity=$('#go').value/100;G.blend=$('#gb').value;refresh()}})}

/* ---------- Ebenenbedienfeld ergänzen ---------- */
const _buildLayersX=window.buildLayers;window.buildLayers=function(){_buildLayersX();const rows=[...document.querySelectorAll('#layerList .layer')],n=layers.length;
  rows.forEach((r,k)=>{const i=n-1-k,l=layers[i];r.dataset.i=i;if(layerSel.has(i))r.style.boxShadow='inset 3px 0 0 #ffd23f';
    if(l.adj){const th=r.querySelector('canvas');if(th){const s=document.createElement('span');s.textContent='◐';s.title=ADJ[l.adj.k]?.n;s.style.cssText='width:48px;height:36px;display:grid;place-items:center;font-size:20px;background:#333;border-radius:3px;flex:none';th.replaceWith(s)}r.querySelector('.name').ondblclick=()=>{active=i;pushHistory('Einstellung ändern');adjDialog(l,false)}}
    if(l.group){r.style.marginLeft='14px';const G=groups.find(q=>q.id===l.group);if(G&&!G.open)r.style.display='none'}
    r.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey){e.stopImmediatePropagation();layerSel.has(i)?layerSel.delete(i):layerSel.add(i);layerSel.add(active);buildLayers()}else if(!e.shiftKey)layerSel.clear()},true)});
  groups.forEach(G=>{const firstTop=rows.find(r=>layers[+r.dataset.i]?.group===G.id);if(!firstTop)return;const h=document.createElement('div');h.className='layer';h.style.cssText='font-weight:600;gap:6px';
    h.innerHTML=`<button class="eye" title="Ein-/Ausblenden">${G.visible!==false?'●':'○'}</button><span style="cursor:pointer">${G.open?'▾':'▸'} 📁</span><span class="name">${G.name}</span><span class="hint">${Math.round(G.opacity*100)}%</span>`;
    h.querySelector('.eye').onclick=()=>{G.visible=G.visible===false;refresh()};h.children[1].onclick=()=>{G.open=!G.open;buildLayers()};h.querySelector('.name').ondblclick=()=>groupDialog(G);h.onclick=e=>{if(e.target.closest('.eye')||e.target.closest('span')===h.children[1])return;active=+firstTop.dataset.i;buildLayers()};firstTop.before(h)})};

/* ---------- Verzerren / Perspektivisch / Neigen ---------- */
function sq2q(C){const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=C,dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;let g=0,h=0;if(Math.abs(dx3)>1e-9||Math.abs(dy3)>1e-9){const den=dx1*dy2-dx2*dy1||1e-9;g=(dx3*dy2-dx2*dy3)/den;h=(dx1*dy3-dx3*dy1)/den}
  const a=x1-x0+g*x1,b=x3-x0+h*x3,c=x0,d=y1-y0+g*y1,e=y3-y0+h*y3,f=y0;return(u,v)=>{const w=g*u+h*v+1;return[(a*u+b*v+c)/w,(d*u+e*v+f)/w]}}
function drawTri(x,img,s,d){const[[sx0,sy0],[sx1,sy1],[sx2,sy2]]=s,[[dx0,dy0],[dx1,dy1],[dx2,dy2]]=d,den=sx0*(sy2-sy1)-sx1*sy2+sx2*sy1+(sx1-sx2)*sy0;if(!den)return;
  const cx=(dx0+dx1+dx2)/3,cy=(dy0+dy1+dy2)/3,ex=(px,py)=>{const vx=px-cx,vy=py-cy,l=Math.hypot(vx,vy)||1;return[px+vx/l*.7,py+vy/l*.7]};x.save();x.beginPath();x.moveTo(...ex(dx0,dy0));x.lineTo(...ex(dx1,dy1));x.lineTo(...ex(dx2,dy2));x.closePath();x.clip();
  const a=-(sy0*(dx2-dx1)-sy1*dx2+sy2*dx1+(sy1-sy2)*dx0)/den,b=(sy1*dy2+sy0*(dy1-dy2)-sy2*dy1+(sy2-sy1)*dy0)/den,c=(sx0*(dx2-dx1)-sx1*dx2+sx2*dx1+(sx1-sx2)*dx0)/den,dd=-(sx1*dy2+sx0*(dy1-dy2)-sx2*dy1+(sx2-sx1)*dy0)/den,
    e=(sx0*(sy2*dx1-sy1*dx2)+sy0*(sx1*dx2-sx2*dx1)+(sx2*sy1-sx1*sy2)*dx0)/den,f=(sx0*(sy2*dy1-sy1*dy2)+sy0*(sx1*dy2-sx2*dy1)+(sx2*sy1-sx1*sy2)*dy0)/den;x.transform(a,b,c,dd,e,f);x.drawImage(img,0,0);x.restore()}
function drawQuad(x,img,C,N=16){const map=sq2q(C),w=img.width,h=img.height,P=[];for(let j=0;j<=N;j++){P[j]=[];for(let i=0;i<=N;i++)P[j][i]=map(i/N,j/N)}x.save();x.imageSmoothingQuality='high';
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const s00=[i/N*w,j/N*h],s10=[(i+1)/N*w,j/N*h],s11=[(i+1)/N*w,(j+1)/N*h],s01=[i/N*w,(j+1)/N*h];drawTri(x,img,[s00,s10,s11],[P[j][i],P[j][i+1],P[j+1][i+1]]);drawTri(x,img,[s00,s11,s01],[P[j][i],P[j+1][i+1],P[j+1][i]])}x.restore()}
function startDistort(mode){if(!xf)startTransform();if(!xf)return;if(!xf.corners){const c=Math.cos(xf.a),s=Math.sin(xf.a);xf.corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{const lx=u*xf.w/2,ly=v*xf.h/2;return[xf.cx+lx*c-ly*s,xf.cy+lx*s+ly*c]})}xf.mode=mode;
  $('#toolName').textContent={distort:'Verzerren',persp:'Perspektivisch',skew:'Neigen'}[mode];toast({distort:'Ecken frei ziehen',persp:'Ecke ziehen – die gegenüberliegende bewegt sich gespiegelt',skew:'Ecke ziehen – die ganze Kante verschiebt sich'}[mode]+' · Enter = anwenden');render()}
const _activeCompositeX=window.activeComposite;window.activeComposite=function(l){if(!(xf&&xf.corners))return _activeCompositeX(l);const s=xf;xf=null;const r=_activeCompositeX(l);xf=s;drawQuad(tctx,xf.src,xf.corners,10);return r};
const _applyTransformX=window.applyTransform;window.applyTransform=function(){if(!(xf&&xf.corners))return _applyTransformX();const l=L();drawQuad(l.ctx,xf.src,xf.corners,24);xf=null;updateOptions();setTool(tool);refresh()};
const _xfHitX=window.xfHit;window.xfHit=function(p){if(!xf.corners)return _xfHitX(p);const r=10/zoom,i=xf.corners.findIndex(q=>Math.hypot(q[0]-p.x,q[1]-p.y)<r);if(i>=0)return{type:'corner',i};
  const C=xf.corners;let inside=false;for(let a=0,b=3;a<4;b=a++){const[xa,ya]=C[a],[xb,yb]=C[b];if((ya>p.y)!==(yb>p.y)&&p.x<(xb-xa)*(p.y-ya)/(yb-ya)+xa)inside=!inside}return{type:inside?'move':'none'}};
const _xfDragX=window.xfDrag;window.xfDrag=function(p,shift){if(!xf.corners)return _xfDragX(p,shift);const d=drag;if(!d.c0)d.c0=xf.corners.map(q=>[...q]);const dx=p.x-d.p0.x,dy=p.y-d.p0.y,C=xf.corners,c0=d.c0;
  if(d.h.type==='move')C.forEach((q,k)=>{q[0]=c0[k][0]+dx;q[1]=c0[k][1]+dy});else if(d.h.type==='corner'){const i=d.h.i,row={0:1,1:0,2:3,3:2}[i],col={0:3,3:0,1:2,2:1}[i];C.forEach((q,k)=>{q[0]=c0[k][0];q[1]=c0[k][1]});
    if(xf.mode==='distort'||shift){C[i][0]+=dx;C[i][1]+=dy}else if(xf.mode==='skew'){if(Math.abs(dx)>=Math.abs(dy)){C[i][0]+=dx;C[row][0]+=dx}else{C[i][1]+=dy;C[col][1]+=dy}}
    else{if(Math.abs(dx)>=Math.abs(dy)){C[i][0]+=dx;C[row][0]-=dx}else{C[i][1]+=dy;C[col][1]-=dy}}}};

/* ---------- Overlay: Verzerrrahmen, Hilfslinien, Masken-Vorschau ---------- */
const _drawOverlayX=window.drawOverlay;window.drawOverlay=function(){let s=null;if(xf&&xf.corners){s=xf;xf=null}_drawOverlayX();if(s)xf=s;const lw=1/zoom;octx.setTransform(dpr*zoom,0,0,dpr*zoom,dpr*panX,dpr*panY);
  if(refPrev){octx.save();octx.globalAlpha=.5;octx.drawImage(refPrev,0,0);octx.restore()}
  if(xf&&xf.corners){const C=xf.corners;octx.strokeStyle='#4f8cff';octx.lineWidth=1.5*lw;octx.beginPath();C.forEach((q,k)=>k?octx.lineTo(...q):octx.moveTo(...q));octx.closePath();octx.stroke();C.forEach(q=>{octx.fillStyle='#fff';octx.fillRect(q[0]-4*lw,q[1]-4*lw,8*lw,8*lw);octx.strokeRect(q[0]-4*lw,q[1]-4*lw,8*lw,8*lw)})}
  if(showGuides&&guides.length){octx.lineWidth=lw;octx.strokeStyle='#00e5ff';octx.beginPath();guides.forEach(g=>{if(g.o==='h'){octx.moveTo(-1e4,g.p);octx.lineTo(1e5,g.p)}else{octx.moveTo(g.p,-1e4);octx.lineTo(g.p,1e5)}});octx.stroke()}
  drawRulers()};

/* ---------- Lineale & Hilfslinien ---------- */
document.querySelector('#stage').insertAdjacentHTML('beforeend','<canvas id="rulH" class="hidden" style="position:absolute;left:0;top:0;height:18px;cursor:s-resize;z-index:3"></canvas><canvas id="rulV" class="hidden" style="position:absolute;left:0;top:0;width:18px;cursor:e-resize;z-index:3"></canvas>');
const rulH=$('#rulH'),rulV=$('#rulV');
function drawRulers(){rulH.classList.toggle('hidden',!showRulers);rulV.classList.toggle('hidden',!showRulers);if(!showRulers)return;const r=stage.getBoundingClientRect();
  for(const [c,horiz] of [[rulH,true],[rulV,false]]){const len=horiz?r.width:r.height;c.width=(horiz?len:18)*dpr;c.height=(horiz?18:len)*dpr;c.style.width=(horiz?len:18)+'px';c.style.height=(horiz?18:len)+'px';const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
    x.fillStyle='#232428';x.fillRect(0,0,horiz?len:18,horiz?18:len);x.strokeStyle='#6b6e75';x.fillStyle='#9a9ca3';x.font='9px system-ui';const steps=[1,2,5,10,20,50,100,200,500,1000,2000],st=steps.find(s=>s*zoom>=50)||5000,off=horiz?panX:panY,a=Math.floor(-off/zoom/st)*st;x.beginPath();
    for(let v=a;v*zoom+off<len;v+=st){const p=Math.round(v*zoom+off)+.5;if(horiz){x.moveTo(p,8);x.lineTo(p,18);x.fillText(v,p+2,9)}else{x.moveTo(8,p);x.lineTo(18,p);x.save();x.translate(9,p+2);x.rotate(-Math.PI/2);x.fillText(v,-x.measureText(v).width-2,0);x.restore()}
      for(let k=1;k<10;k++){const q=Math.round((v+st*k/10)*zoom+off)+.5;if(horiz){x.moveTo(q,k===5?12:15);x.lineTo(q,18)}else{x.moveTo(k===5?12:15,q);x.lineTo(18,q)}}}x.stroke();
    if(cursorPt){x.strokeStyle='#4f8cff';x.beginPath();const p=(horiz?cursorPt.x:cursorPt.y)*zoom+off;if(horiz){x.moveTo(p,0);x.lineTo(p,18)}else{x.moveTo(0,p);x.lineTo(18,p)}x.stroke()}}}
function dragGuide(g,e){showGuides=true;const el=e.currentTarget||stage;const mv=ev=>{const p=docPt(ev);g.p=Math.round(g.o==='h'?p.y:p.x);drawOverlay()};const up=ev=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);const p=docPt(ev),v=g.o==='h'?p.y:p.x,max=g.o==='h'?H:W;if(v<0||v>max)guides=guides.filter(x=>x!==g);drawOverlay()};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)}
rulH.addEventListener('pointerdown',e=>{e.stopPropagation();const g={o:'h',p:0};guides.push(g);dragGuide(g,e)});rulV.addEventListener('pointerdown',e=>{e.stopPropagation();const g={o:'v',p:0};guides.push(g);dragGuide(g,e)});
stage.addEventListener('pointerdown',e=>{if(!showGuides||lockGuides||tool!=='move'||xf||!guides.length)return;const p=docPt(e),t=5/zoom,g=guides.find(g=>Math.abs((g.o==='h'?p.y:p.x)-g.p)<t);if(!g)return;e.stopImmediatePropagation();dragGuide(g,e)},true);
stage.addEventListener('pointermove',()=>{if(showRulers)drawRulers()});
function newGuideDialog(){dialog('Neue Hilfslinie',`<label class="f">Ausrichtung<select id="go2"><option value="h">Horizontal</option><option value="v">Vertikal</option></select></label><label class="f">Position (px)<input type="number" id="gp" value="${Math.round(H/2)}"></label>`,{onOk:()=>{guides.push({o:$('#go2').value,p:+$('#gp').value});showGuides=true;drawOverlay()}})}
function guideLayout(){dialog('Hilfslinienlayout',`<label class="f">Spalten<input type="number" id="gc" value="3" min="0" max="24"></label><label class="f">Zeilen<input type="number" id="gr" value="3" min="0" max="24"></label><label class="f">Rand (px)<input type="number" id="gm" value="0" min="0"></label>`,{onOk:()=>{const c=+$('#gc').value,r=+$('#gr').value,m=+$('#gm').value;for(let i=0;i<=c;i++)if(c)guides.push({o:'v',p:Math.round(m+(W-2*m)*i/c)});for(let i=0;i<=r;i++)if(r)guides.push({o:'h',p:Math.round(m+(H-2*m)*i/r)});showGuides=true;drawOverlay()}})}

/* ---------- Auswählen und maskieren ---------- */
function refineMask(src,v){let m=copyCanvas(src);if(v.smooth){const b=filterCanvas(m,`blur(${v.smooth}px)`);m=pixelMap(b,(d,i)=>{d[i+3]=d[i+3]>=128?255:0})}
  if(v.shift){const r=Math.abs(v.shift)/100*Math.max(4,Math.min(W,H)*.02);m=v.shift>0?growMask(m,r):invMask(growMask(invMask(m),r))}
  if(v.contrast){const k=1+v.contrast/25;m=pixelMap(m,(d,i)=>{d[i+3]=clamp((d[i+3]-128)*k+128,0,255)})}if(v.feather)m=filterCanvas(m,`blur(${v.feather}px)`);
  const out=mk(),x=out.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.globalCompositeOperation='destination-in';x.drawImage(m,0,0);return out}
function selectAndMask(){if(!sel)return toast('Zuerst eine Auswahl erstellen (z. B. mit dem Zauberstab).');const base=sel.mask,fields=[S('smooth','Abrunden',0,30,0),S('feather','Weiche Kante',0,60,0,.5),S('contrast','Kontrast',0,100,0),S('shift','Kante verschieben',-100,100,0)];
  const prev=()=>{const r=refineMask(base,readFields(fields)),p=mk(),x=p.getContext('2d');x.fillStyle='#ff1744';x.fillRect(0,0,W,H);x.globalCompositeOperation='destination-out';x.drawImage(r,0,0);refPrev=p;drawOverlay();return r};
  dialog('Auswählen und maskieren',fieldsHtml(fields,{})+`<label class="f">Ausgabe an<select id="smOut"><option value="sel">Auswahl</option><option value="mask">Ebenenmaske</option><option value="layer">Neue Ebene</option><option value="layermask">Neue Ebene mit Maske</option></select></label><p class="hint">Rot = nicht ausgewählt.</p>`,{
    onInput:e=>{if(e.target.type==='range'){e.target.nextElementSibling.value=e.target.value;prev()}},onCancel:()=>{refPrev=null;drawOverlay()},
    onOk:()=>{const r=prev(),out=$('#smOut').value;refPrev=null;sel=makeSel(r,null);if(out==='mask'){addMask('revealSel')}else if(out==='layer'){dupLayer();sel=null}else if(out==='layermask'){pushHistory('Ebene mit Maske');const s=L(),n=newLayer(s.name+' (maskiert)');n.ctx.drawImage(contentOf(s),0,0);layers.splice(active+1,0,n);active++;hist.pop();addMask('revealSel');s.visible=false}refresh()}});prev()}

/* ---------- Filtergalerie ---------- */
function filterGallery(){const items=M2.Filter;let cat='',html='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-height:60vh;overflow:auto">';const fns=[];
  const ic={Weichzeichnen:'🌫',Scharfzeichnen:'🔪',Rausch:'✨',Render:'☁',Stilis:'🎨',Vergröb:'▦',Verzerr:'🌀',Sonstige:'⚙',Foto:'📷',Objektiv:'🔭',Verflüss:'💧',Letzter:'↻'};
  items.forEach(it=>{if(typeof it==='string'&&it.startsWith('#')){cat=it.slice(1);html+=`<div style="grid-column:1/-1;color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.06em;margin-top:6px">${cat}</div>`;return}if(!Array.isArray(it))return;
    const e=Object.entries(ic).find(([k])=>(cat+it[0]).includes(k))?.[1]||'◆';fns.push(it[2]);html+=`<button class="btn" data-g="${fns.length-1}" style="text-align:left;padding:10px">${e} ${it[0].replace('…','')}</button>`});
  dialog('Filtergalerie',html+'</div>',{okText:''});$('#mCancel').textContent='Schließen';$$('#mBody [data-g]').forEach(b=>b.onclick=()=>{modal.classList.add('hidden');fns[+b.dataset.g]()})}

/* ---------- Menüs & Tastenkürzel ---------- */
M2.Ebene.splice(M2.Ebene.indexOf('#Ebenenstil'),0,'#Neue Einstellungsebene',...Object.entries(ADJ).map(([k,a])=>[a.n+'…','',()=>newAdjLayer(k)]),'#Gruppen',['Ebenen gruppieren','Strg+G',groupLayers],['Ebenengruppierung aufheben','Umschalt+Strg+G',ungroupLayers],['Gruppeneigenschaften…','',()=>{const G=groups.find(q=>q.id===L().group);G?groupDialog(G):toast('Keine Gruppe aktiv.')}]);
const bi=M2.Bearbeiten.indexOf('#Transformieren');M2.Bearbeiten.splice(bi+1,0,['Verzerren','',()=>startDistort('distort')],['Perspektivisch','',()=>startDistort('persp')],['Neigen','',()=>startDistort('skew')]);
M2.Auswahl.splice(4,0,['Auswählen und maskieren…','Alt+Strg+R',selectAndMask]);
M2.Filter.splice(1,0,['Filtergalerie…','',filterGallery]);
M2.Ansicht.push('-',['Lineale','Strg+R',()=>{showRulers=!showRulers;drawOverlay()}],['Hilfslinien einblenden/ausblenden','',()=>{showGuides=!showGuides;drawOverlay()}],['Hilfslinien sperren','',()=>{lockGuides=!lockGuides;toast(lockGuides?'Hilfslinien gesperrt':'Hilfslinien entsperrt')}],['Neue Hilfslinie…','',newGuideDialog],['Neues Hilfslinienlayout…','',guideLayout],['Hilfslinien löschen','',()=>{guides=[];drawOverlay()}]);
function rebuildMenus(){document.querySelectorAll('#menubar .menu').forEach(m=>m.remove());for(const [name,items] of Object.entries(M2)){const m=document.createElement('div');m.className='menu';m.innerHTML=`<button>${name}</button><div class="dropdown"></div>`;const dd=m.querySelector('.dropdown');
  items.forEach(it=>{if(it==='-'){dd.append(document.createElement('hr'));return}if(typeof it==='string'){dd.insertAdjacentHTML('beforeend',`<div class="hd">${it.slice(1)}</div>`);return}const b=document.createElement('button');b.innerHTML=`<span>${it[0]}</span><kbd>${it[1]}</kbd>`;b.onclick=e=>{e.stopPropagation();closeMenus();it[2]()};dd.append(b)});
  m.firstChild.onclick=e=>{e.stopPropagation();const o=m.classList.contains('open');closeMenus();if(!o)m.classList.add('open')};m.firstChild.onmouseenter=()=>{if(document.querySelector('.menu.open')&&!m.classList.contains('open')){closeMenus();m.classList.add('open')}};mb.append(m)}}
rebuildMenus();
document.querySelector('#side .sec .row').insertAdjacentHTML('beforeend','<button class="btn" title="Neue Einstellungsebene" onclick="adjMenu(event)">◑</button><button class="btn" title="Gruppieren (Strg+G)" onclick="groupLayers()">📁</button>');
function adjMenu(e){e.stopPropagation();const m=document.createElement('div');m.className='dropdown';m.style.cssText=`display:block;position:fixed;left:${e.clientX-200}px;top:${e.clientY}px`;Object.entries(ADJ).forEach(([k,a])=>{const b=document.createElement('button');b.textContent=a.n+'…';b.onclick=()=>{m.remove();newAdjLayer(k)};m.append(b)});document.body.append(m);setTimeout(()=>document.addEventListener('click',()=>m.remove(),{once:true}),0)}
document.addEventListener('keydown',e=>{if(!modal.classList.contains('hidden')||e.target.matches('input,select,textarea'))return;const c=e.ctrlKey||e.metaKey,k=(e.key||'').toLowerCase();
  if(c&&k==='g'){e.preventDefault();e.stopImmediatePropagation();e.shiftKey?ungroupLayers():groupLayers()}else if(c&&k==='r'){e.preventDefault();e.stopImmediatePropagation();if(e.altKey)selectAndMask();else{showRulers=!showRulers;drawOverlay()}}},true);
const _applyViewX=window.applyView;window.applyView=function(){_applyViewX();if(showRulers)drawRulers()};
refresh();
