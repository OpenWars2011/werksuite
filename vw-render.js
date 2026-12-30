/* VideoWerk – Wiedergabe: Programm-/Quellmonitor, Zusammensetzen, Effekte, Blenden, Titel, Ton */
const prog=$('#prog'),pctx=prog.getContext('2d');let res=.5,showSafe=false,shuttle=1,focusPanel='prog';
function resizeProgram(){prog.width=Math.round(seq.w*res);prog.height=Math.round(seq.h*res);fitProgram();requestDraw()}
function fitProgram(){if(!seq)return;const mon=$('#progMon'),f=$('#fitSel').value,a=seq.w/seq.h;let w=mon.clientWidth-8,h=mon.clientHeight-8;if(f!=='fit'){w=seq.w*+f;h=seq.h*+f}else if(w/h>a)w=h*a;else h=w/a;prog.style.width=w+'px';prog.style.height=h+'px';prog.style.maxWidth=f==='fit'?'100%':'none';prog.style.maxHeight=f==='fit'?'100%':'none'}
$('#resSel').onchange=e=>{res=+e.target.value;resizeProgram()};$('#fitSel').onchange=()=>{fitProgram()};new ResizeObserver(()=>fitProgram()).observe($('#progMon'));

/* ---------- Werte & Keyframes ---------- */
function pv(c,p,lt){const k=c.kf&&c.kf[p];if(!k||!k.length)return c.props[p];if(lt<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(lt<=k[i][0]){const[t0,v0]=k[i-1],[t1,v1]=k[i];return v0+(v1-v0)*(lt-t0)/((t1-t0)||1)}return k[k.length-1][1]}
const srcT=(c,t)=>c.in+(t-c.start)*c.speed;
const adjNext=c=>clipsOn(c.track).find(n=>n!==c&&Math.abs(n.start-cEnd(c))<.02),adjPrev=c=>clipsOn(c.track).find(p=>p!==c&&Math.abs(cEnd(p)-c.start)<.02);

/* ---------- Synthetische Medien ---------- */
function drawSynthetic(x,m,W,H,t){if(m.type==='color'||m.type==='black'){x.fillStyle=m.type==='black'?'#000':m.color;x.fillRect(0,0,W,H);return}
  if(m.type==='bars'){const cols=['#c0c0c0','#c0c000','#00c0c0','#00c000','#c000c0','#c00000','#0000c0'],w=W/7;cols.forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*w,0,w+1,H*.67)});['#0000c0','#131313','#c000c0','#131313','#00c0c0','#131313','#c0c0c0'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*w,H*.67,w+1,H*.08)});
    ['#00214c','#ffffff','#32006a','#131313','#090909','#131313','#1d1d1d'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*w,H*.75,w+1,H*.25)});return}
  if(m.type==='countdown'){const n=Math.max(0,10-Math.floor(t)),fr=t%1;x.fillStyle='#2b2b2b';x.fillRect(0,0,W,H);x.fillStyle='#555';x.beginPath();x.moveTo(W/2,H/2);x.arc(W/2,H/2,Math.hypot(W,H),-Math.PI/2,-Math.PI/2+fr*Math.PI*2);x.fill();
    x.strokeStyle='#ddd';x.lineWidth=Math.max(1,H/180);x.beginPath();x.arc(W/2,H/2,H*.38,0,7);x.stroke();x.beginPath();x.arc(W/2,H/2,H*.32,0,7);x.stroke();x.beginPath();x.moveTo(0,H/2);x.lineTo(W,H/2);x.moveTo(W/2,0);x.lineTo(W/2,H);x.stroke();
    x.fillStyle='#fff';x.font=`bold ${H*.45}px Arial`;x.textAlign='center';x.textBaseline='middle';x.fillText(n||'',W/2,H/2+H*.02);x.textAlign='left';x.textBaseline='alphabetic'}}

/* ---------- Effekte ---------- */
const FX={lumetri:{n:'Farbkorrektur (Lumetri-ähnlich)',p:{exp:[0,-3,3,.05,'Belichtung'],con:[0,-100,100,1,'Kontrast'],sat:[100,0,300,1,'Sättigung'],temp:[0,-100,100,1,'Temperatur'],tint:[0,-100,100,1,'Tönung'],vig:[0,0,100,1,'Vignette']}},
 blur:{n:'Gaußscher Weichzeichner',p:{r:[10,0,100,.5,'Stärke']}},bw:{n:'Schwarzweiß',p:{}},sepia:{n:'Sepia',p:{a:[100,0,100,1,'Stärke']}},invert:{n:'Umkehren',p:{}},hue:{n:'Farbton drehen',p:{deg:[90,-180,180,1,'Winkel']}},
 bc:{n:'Helligkeit & Kontrast',p:{b:[0,-100,100,1,'Helligkeit'],c:[0,-100,100,1,'Kontrast']}},flip:{n:'Spiegeln',p:{h:[1,0,1,1,'Horizontal'],v:[0,0,1,1,'Vertikal']}},crop:{n:'Zuschneiden',p:{l:[0,0,100,.5,'Links %'],r:[0,0,100,.5,'Rechts %'],t:[0,0,100,.5,'Oben %'],b:[0,0,100,.5,'Unten %']}},
 vignette:{n:'Vignette',p:{a:[50,0,100,1,'Stärke'],s:[60,10,100,1,'Größe']}},mosaic:{n:'Mosaik',p:{s:[20,2,200,1,'Blockgröße']}},key:{n:'Farbkey (Greenscreen)',p:{col:['#00ff00',0,0,0,'Keyfarbe'],tol:[35,1,100,1,'Toleranz'],soft:[10,0,50,1,'Weichheit']}},
 shadow:{n:'Schlagschatten',p:{d:[12,0,100,1,'Abstand'],b:[18,0,80,1,'Weichheit'],o:[60,0,100,1,'Deckkraft']}},glow:{n:'Leuchten',p:{r:[15,1,80,1,'Radius'],a:[60,0,100,1,'Stärke']}},sharpen:{n:'Kontrastverstärkung',p:{a:[40,0,100,1,'Stärke']}}};
const TRANS={dissolve:'Weiche Blende',dipBlack:'Abblende zu Schwarz',dipWhite:'Abblende zu Weiß',wipe:'Wischen',slide:'Schieben',zoom:'Zoom-Blende'};
const ATRANS={cf:'Konstante Leistung',fade:'Konstante Verstärkung'};
function filterStr(c,k){let f='';for(const e of c.fx){if(e.off)continue;const p=e.p;switch(e.t){
  case'lumetri':f+=`brightness(${Math.pow(2,p.exp)}) contrast(${1+p.con/100}) saturate(${p.sat/100}) `;break;case'blur':f+=`blur(${p.r*k}px) `;break;case'bw':f+='grayscale(1) ';break;case'sepia':f+=`sepia(${p.a/100}) `;break;
  case'invert':f+='invert(1) ';break;case'hue':f+=`hue-rotate(${p.deg}deg) `;break;case'bc':f+=`brightness(${1+p.b/100}) contrast(${1+p.c/100}) `;break;case'sharpen':f+=`contrast(${1+p.a/250}) saturate(${1+p.a/400}) `;break;
  case'shadow':f+=`drop-shadow(${p.d*k}px ${p.d*k}px ${p.b*k}px rgba(0,0,0,${p.o/100})) `;break}}return f.trim()||'none'}
function postFx(x,c,W,H,k){for(const e of c.fx){if(e.off)continue;const p=e.p;
  if(e.t==='lumetri'){if(p.temp||p.tint){x.save();x.globalCompositeOperation='source-atop';x.globalAlpha=Math.min(1,(Math.abs(p.temp)+Math.abs(p.tint))/220);const r=p.temp>0?255:60,b=p.temp>0?40:255,g=p.tint>0?60:200;x.fillStyle=`rgb(${r},${g},${b})`;x.globalCompositeOperation='soft-light';x.fillRect(0,0,W,H);x.restore()}if(p.vig)vig(x,W,H,p.vig,60)}
  else if(e.t==='vignette')vig(x,W,H,p.a,p.s);
  else if(e.t==='glow'){x.save();x.globalCompositeOperation='lighter';x.globalAlpha=p.a/100;x.filter=`blur(${p.r*k}px)`;x.drawImage(x.canvas,0,0);x.restore()}
  else if(e.t==='mosaic'){const s=Math.max(1,p.s*k),w=Math.max(1,Math.round(W/s)),h=Math.max(1,Math.round(H/s));tmpC.width=w;tmpC.height=h;tmpX.imageSmoothingEnabled=true;tmpX.drawImage(x.canvas,0,0,w,h);x.save();x.clearRect(0,0,W,H);x.imageSmoothingEnabled=false;x.drawImage(tmpC,0,0,W,H);x.restore()}
  else if(e.t==='key'){const im=x.getImageData(0,0,W,H),d=im.data,n=parseInt(p.col.slice(1),16),kr=n>>16&255,kg=n>>8&255,kb=n&255,tol=p.tol*2.2,soft=p.soft*2.2+1;
    for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const dist=Math.hypot(d[i]-kr,d[i+1]-kg,d[i+2]-kb);if(dist<tol)d[i+3]=0;else if(dist<tol+soft)d[i+3]*=(dist-tol)/soft;if(kg>kr&&kg>kb&&d[i+1]>Math.max(d[i],d[i+2]))d[i+1]=Math.max(d[i],d[i+2])}x.putImageData(im,0,0)}}}
function vig(x,W,H,a,s){x.save();x.globalCompositeOperation='source-atop';const R=Math.hypot(W,H)/2,g=x.createRadialGradient(W/2,H/2,R*s/100*.55,W/2,H/2,R);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${a/100})`);x.fillStyle=g;x.fillRect(0,0,W,H);x.restore()}
const lay=document.createElement('canvas'),lx=lay.getContext('2d',{willReadFrequently:true}),tmpC=document.createElement('canvas'),tmpX=tmpC.getContext('2d');

/* ---------- Titel ---------- */
const defText=()=>({text:'Dein Titel',font:'Arial',size:96,color:'#ffffff',bold:true,italic:false,align:'center',stroke:'#000000',strokeW:0,shadow:true,bg:false,bgColor:'#000000',bgOp:60,anim:'fade',lh:1.2});
function drawTitle(x,c,W,H,lt,k){const T=c.text,lines=T.text.split('\n'),sz=T.size*k,lh=sz*T.lh;x.font=`${T.italic?'italic ':''}${T.bold?'bold ':''}${sz}px "${T.font}"`;x.textAlign=T.align;x.textBaseline='middle';
  let a=1,dy=0,chars=Infinity;const d=Math.min(.6,c.dur/3);if(T.anim==='fade')a=Math.min(1,lt/d,(c.dur-lt)/d);else if(T.anim==='slideUp'){const p=Math.min(1,lt/d);dy=(1-p)*(1-p)*H*.15;a=Math.min(p*1.5,1,(c.dur-lt)/d)}else if(T.anim==='typewriter')chars=Math.floor(lt*18);else if(T.anim==='roll')dy=H*.6-(lt/c.dur)*(H*1.2+lines.length*lh);
  a=Math.max(0,a);const bw=Math.max(...lines.map(l=>x.measureText(l).width)),bh=lines.length*lh,ox=T.align==='left'?-bw/2:T.align==='right'?bw/2:0;x.globalAlpha*=a;
  if(T.bg){x.fillStyle=T.bgColor;x.globalAlpha*=T.bgOp/100;x.fillRect(-bw/2-sz*.3,-bh/2-sz*.15+dy,bw+sz*.6,bh+sz*.3);x.globalAlpha/=T.bgOp/100}
  let left=chars;lines.forEach((l,i)=>{const s=left<l.length?l.slice(0,Math.max(0,left)):l;left-=l.length+1;const y=-bh/2+lh/2+i*lh+dy;
    if(T.shadow){x.save();x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=sz*.15;x.shadowOffsetY=sz*.05;x.fillStyle=T.color;x.fillText(s,ox,y);x.restore()}
    if(T.strokeW){x.lineWidth=T.strokeW*k*2;x.strokeStyle=T.stroke;x.lineJoin='round';x.strokeText(s,ox,y)}x.fillStyle=T.color;x.fillText(s,ox,y)});return{w:bw,h:bh}}

/* ---------- Clip zeichnen ---------- */
function drawClip(x,c,t,alpha=1,o={}){const W=x.canvas.width,H=x.canvas.height,k=W/seq.w,lt=t-c.start,P=p=>pv(c,p,lt);
  if(c.kind==='adjust'){const op=P('opacity')/100*alpha;tmpC.width=W;tmpC.height=H;tmpX.filter=filterStr(c,k);tmpX.drawImage(x.canvas,0,0);tmpX.filter='none';postFx(tmpX,c,W,H,k);x.save();x.globalAlpha=op;x.drawImage(tmpC,0,0);x.restore();return}
  const m=mediaById(c.mid);let src=null,sw=seq.w,sh=seq.h;
  if(c.kind==='title'){}else if(!m)return;else if(m.type==='video'){const p=pool.get(c.id)||elFor(c);if(!p||p.el.readyState<2)return;src=p.el;sw=m.w;sh=m.h}else if(m.type==='image'){if(!m.img)return;src=m.img;sw=m.w;sh=m.h}
  if(lay.width!==W||lay.height!==H){lay.width=W;lay.height=H}else lx.clearRect(0,0,W,H);
  const flip=c.fx.find(e=>e.t==='flip'&&!e.off),crop=c.fx.find(e=>e.t==='crop'&&!e.off),sc=P('scale')/100*(o.sc||1);
  lx.save();lx.translate(W/2+P('x')*k+(o.dx||0),H/2+P('y')*k+(o.dy||0));lx.rotate(P('rot')*Math.PI/180);if(c.stab&&window.vwStab)vwStab(lx,c,t,k);lx.scale(sc*(flip&&flip.p.h?-1:1),sc*(flip&&flip.p.v?-1:1));lx.filter=filterStr(c,k);
  if(c.kind==='title')drawTitle(lx,c,W,H,lt,k);
  else{const f=Math.min(W/sw,H/sh),dw=sw*f,dh=sh*f;if(crop){const q=crop.p;lx.beginPath();lx.rect(-dw/2+dw*q.l/100,-dh/2+dh*q.t/100,dw*(1-(q.l+q.r)/100),dh*(1-(q.t+q.b)/100));lx.clip()}
    if(src)lx.drawImage(src,-dw/2,-dh/2,dw,dh);else{lx.translate(-dw/2,-dh/2);drawSynthetic(lx,m,dw,dh,srcT(c,t))}}
  lx.restore();lx.filter='none';postFx(lx,c,W,H,k);
  x.save();x.globalAlpha=clamp(P('opacity')/100*alpha,0,1);x.globalCompositeOperation=c.props.blend||'source-over';if(o.clip){x.beginPath();x.rect(...o.clip);x.clip()}x.drawImage(lay,0,0);x.restore()}

/* ---------- Bild zusammensetzen ---------- */
function renderFrame(x,t){const W=x.canvas.width,H=x.canvas.height;x.save();x.fillStyle=seq.bg;x.fillRect(0,0,W,H);
  for(const tr of seq.v){if(tr.hide)continue;const L=clipsOn(tr.id).filter(c=>!c.off);
    const B=L.find(c=>c.trIn&&adjPrev(c)&&Math.abs(t-c.start)<c.trIn.dur/2);
    if(B){const A=adjPrev(B),d=B.trIn.dur,p=clamp((t-(B.start-d/2))/d,0,1),ty=B.trIn.t;
      if(ty==='dipBlack'||ty==='dipWhite'){drawClip(x,p<.5?A:B,t);x.save();x.globalAlpha=p<.5?p*2:(1-p)*2;x.fillStyle=ty==='dipBlack'?'#000':'#fff';x.fillRect(0,0,W,H);x.restore()}
      else if(ty==='wipe'){drawClip(x,A,t);drawClip(x,B,t,1,{clip:[0,0,W*p,H]})}else if(ty==='slide'){drawClip(x,A,t,1,{dx:-p*W});drawClip(x,B,t,1,{dx:(1-p)*W})}
      else if(ty==='zoom'){drawClip(x,A,t,1-p,{sc:1+p*.3});drawClip(x,B,t,p,{sc:.7+p*.3})}else{drawClip(x,A,t);drawClip(x,B,t,p)}continue}
    const c=L.find(c=>t>=c.start&&t<cEnd(c));if(!c)continue;let a=1;
    if(c.trIn&&!adjPrev(c)&&t-c.start<c.trIn.dur)a=edgeFade(c.trIn,(t-c.start)/c.trIn.dur,x,c,t);
    if(c.trOut&&!(adjNext(c)?.trIn)&&cEnd(c)-t<c.trOut.dur)a=Math.min(a,edgeFade(c.trOut,(cEnd(c)-t)/c.trOut.dur,x,c,t));if(a>=0)drawClip(x,c,t,a)}
  drawCaptions(x,t);x.restore()}
function edgeFade(tr,p,x,c,t){if(tr.t==='dipWhite'){drawClip(x,c,t);x.save();x.globalAlpha=1-p;x.fillStyle='#fff';x.fillRect(0,0,x.canvas.width,x.canvas.height);x.restore();return -1}return p}
function drawCaptions(x,t){const cap=seq.captions.find(c=>t>=c.s&&t<c.e);if(!cap||seq.capHide)return;const W=x.canvas.width,H=x.canvas.height,k=W/seq.w,st=seq.capStyle||{size:46,color:'#ffffff',bg:true};x.save();x.font=`600 ${st.size*k}px Arial`;x.textAlign='center';x.textBaseline='bottom';
  const lines=cap.text.split('\n'),lh=st.size*k*1.25;lines.forEach((l,i)=>{const y=H-H*.08-(lines.length-1-i)*lh,w=x.measureText(l).width;if(st.bg){x.fillStyle='rgba(0,0,0,.72)';x.fillRect(W/2-w/2-10*k,y-lh+4*k,w+20*k,lh)}x.fillStyle=st.color;x.fillText(l,W/2,y)});x.restore()}

/* ---------- Medien-Elemente & Ton ---------- */
const pool=new Map();let master=null,analyser=null,exportDest=null;
function masterIn(){if(master)return master;const a=ac();master=a.createGain();analyser=a.createAnalyser();analyser.fftSize=1024;master.connect(analyser);master.connect(a.destination);return master}
function elFor(c){const m=mediaById(c.mid);if(!m||!m.url||!['video','audio'].includes(m.type))return null;let p=pool.get(c.id);if(p&&p.url===m.url)return p;if(p){p.el.pause();p.el.removeAttribute('src')}
  const isA=!isV(c.track),el=document.createElement(isA?'audio':'video');el.preload='auto';el.src=m.url;el.muted=!isA;el.playsInline=true;el.addEventListener('seeked',requestDraw);el.addEventListener('loadeddata',requestDraw);
  p={el,url:m.url,gain:null};if(isA){try{const s=ac().createMediaElementSource(el);p.gain=ac().createGain();s.connect(p.gain);p.gain.connect(masterIn())}catch(e){console.warn(e)}}pool.set(c.id,p);return p}
const dbToG=db=>Math.pow(10,db/20);
function trackAudible(tr){const solo=seq.a.some(x=>x.solo);return!tr.mute&&(!solo||tr.solo)}
function clipGain(c,t){const tr=trackById(c.track);if(!tr||!trackAudible(tr)||c.off)return 0;const lt=t-c.start;let g=dbToG(pv(c,'volume',lt))*(c.gain||1)*tr.vol*seq.master;
  const prev=adjPrev(c),next=adjNext(c),cs=(p,ty)=>ty==='cf'?Math.sin(p*Math.PI/2):p;
  if(c.trIn){const d=c.trIn.dur;if(prev){const p=(t-(c.start-d/2))/d;if(p<0)return 0;if(p<1)g*=cs(p,c.trIn.t)}else if(lt<d)g*=cs(Math.max(0,lt/d),c.trIn.t)}else if(lt<0)return 0;
  const nd=next?.trIn;if(nd){const d=nd.dur,p=(t-(cEnd(c)-d/2))/d;if(p>1)return 0;if(p>0)g*=cs(1-p,nd.t)}else{if(t>=cEnd(c))return 0;if(c.trOut&&cEnd(c)-t<c.trOut.dur)g*=cs((cEnd(c)-t)/c.trOut.dur,c.trOut.t)}return g}
function syncMedia(t,play){const rate=Math.abs(shuttle);
  for(const c of seq.clips){const m=mediaById(c.mid);if(!m||!['video','audio'].includes(m.type))continue;if(isV(c.track)&&m.type!=='video')continue;
    const pre=(c.trIn?.dur||0)/2+.4,post=(adjNext(c)?.trIn?.dur||0)/2+.4,act=!c.off&&t>=c.start-pre&&t<cEnd(c)+post;
    const p=act?elFor(c):pool.get(c.id);if(!p)continue;const el=p.el;if(!act){if(!el.paused)el.pause();if(p.gain)p.gain.gain.value=0;continue}
    const want=clamp(srcT(c,t),0,Math.max(0,m.dur-.04));if(p.gain)p.gain.gain.value=clipGain(c,t);
    if(play&&shuttle>0){el.playbackRate=clamp(c.speed*rate,.0625,16);el.preservesPitch=c.keepPitch!==false;if(el.paused){el.currentTime=want;el.play().catch(()=>{})}else if(Math.abs(el.currentTime-want)>.25)el.currentTime=want}
    else{if(!el.paused)el.pause();if(Math.abs(el.currentTime-want)>.5/seq.fps)el.currentTime=want+.003}}
  synthAudio(t,play)}
let osc=null,lastBeep=-1;function synthAudio(t,play){const a=actx;if(!a)return;const bars=play&&seq.clips.some(c=>!c.off&&!isV(c.track)&&mediaById(c.mid)?.type==='bars'&&t>=c.start&&t<cEnd(c)&&trackAudible(trackById(c.track)));
  if(bars&&!osc){osc=a.createOscillator();const g=a.createGain();g.gain.value=.08;osc.frequency.value=1000;osc.connect(g);g.connect(masterIn());osc.start()}else if(!bars&&osc){osc.stop();osc=null}
  if(play){const cd=seq.clips.find(c=>!c.off&&!isV(c.track)&&mediaById(c.mid)?.type==='countdown'&&t>=c.start&&t<cEnd(c));if(cd){const s=Math.floor(srcT(cd,t));if(s!==lastBeep&&s<10&&(srcT(cd,t)%1)<.1){lastBeep=s;const o=a.createOscillator(),g=a.createGain();g.gain.value=.15;o.frequency.value=1000;o.connect(g);g.connect(masterIn());o.start();o.stop(a.currentTime+.08)}}}}
function cleanupPool(){for(const [id,p] of pool)if(!clipById(id)){p.el.pause();p.el.removeAttribute('src');pool.delete(id)}}

/* ---------- Abspielen ---------- */
let rq=false,rafId=0,t0=0,p0=0;
function requestDraw(){if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;drawProgram()})}
function drawProgram(){renderFrame(pctx,playhead);if(showSafe){const W=prog.width,H=prog.height;pctx.save();pctx.strokeStyle='#ffffff88';pctx.lineWidth=1;pctx.strokeRect(W*.05,H*.05,W*.9,H*.9);pctx.strokeRect(W*.1,H*.1,W*.8,H*.8);pctx.restore()}
  const one=[...sel].map(clipById).filter(c=>c&&isV(c.track)&&!playing);if(one.length===1&&$('#ecP')&&!$('#ecP').classList.contains('hidden')){pctx.save();pctx.strokeStyle='#ffd23f';pctx.setLineDash([6,4]);pctx.strokeRect(1,1,prog.width-2,prog.height-2);pctx.restore()}}
const loopEnd=()=>seq.loop&&seq.outPt!=null?seq.outPt:Math.max(seqDur(),.01);
function play(sp=1){ac().resume();masterIn();shuttle=sp;if(sp>0&&playhead>=loopEnd()-.02)playhead=seq.loop&&seq.inPt!=null?seq.inPt:0;t0=performance.now();p0=playhead;if(!playing){playing=true;cancelAnimationFrame(rafId);loop()}uiPlay()}
function loop(){if(!playing)return;playhead=p0+(performance.now()-t0)/1000*shuttle;const end=loopEnd();
  if(playhead>=end){if(seq.loop&&!exporting){playhead=seq.inPt??0;t0=performance.now();p0=playhead}else{playhead=end;pause();return}}if(playhead<=0&&shuttle<0){playhead=0;pause();return}
  syncMedia(playhead,true);drawProgram();updatePlayheadUI(true);if(window.updMeters)updMeters();rafId=requestAnimationFrame(loop)}
function pause(){playing=false;shuttle=1;cancelAnimationFrame(rafId);syncMedia(playhead,false);requestDraw();updatePlayheadUI();uiPlay()}
function togglePlay(){playing?pause():play()}
function setPlayhead(t,follow){playhead=clamp(t,0,Math.max(seqDur()+60,t));if(playing){t0=performance.now();p0=playhead}syncMedia(playhead,playing);requestDraw();updatePlayheadUI(follow)}
function stepFrames(n){if(playing)pause();setPlayhead(snapT(playhead)+n/seq.fps,true)}
function uiPlay(){$$('[data-b="play"]').forEach(b=>b.innerHTML=playing?'⏸':'▶')}

/* ---------- Quellmonitor ---------- */
let src={m:null,el:null,inP:null,outP:null,t:0};
function openSource(m){showTab('srcP');const mon=$('#srcMon');mon.innerHTML='';src={m,el:null,inP:null,outP:null,t:0};
  if(m.type==='video'||m.type==='audio'){const el=document.createElement(m.type);el.src=m.url;el.preload='auto';if(m.type==='audio'){el.style.display='none';mon.innerHTML=`<img src="${m.thumb}" style="width:80%">`}mon.append(el);src.el=el;el.ontimeupdate=()=>{src.t=el.currentTime;updSrcUI()};el.onplay=el.onpause=()=>{$('#srcBtns [data-s="play"]').innerHTML=el.paused?'▶':'⏸'}}
  else{const c=document.createElement('canvas');c.width=640;c.height=Math.round(640*(m.h||seq.h)/(m.w||seq.w));const x=c.getContext('2d');if(m.type==='image')x.drawImage(m.img,0,0,c.width,c.height);else drawSynthetic(x,m,c.width,c.height,0);mon.append(c)}
  $('#srcDur').textContent=m.inf||m.still?'':fmtTC(m.dur);updSrcUI();focusPanel='src'}
function srcSeek(t){if(!src.m)return;t=clamp(t,0,src.m.dur);src.t=t;if(src.el)src.el.currentTime=t;updSrcUI()}
function updSrcUI(){const m=src.m;if(!m)return;const d=m.dur||1;$('#srcTc').textContent=fmtTC(src.t);$('#srcScrub .ph').style.left=(src.t/d*100)+'%';const a=(src.inP??0)/d*100,b=(src.outP??d)/d*100;$('#srcScrub .io').style.cssText=`left:${a}%;width:${b-a}%;${src.inP==null&&src.outP==null?'display:none':''}`}
function srcMark(which){if(!src.m)return;if(which==='i')src.inP=src.t;else if(which==='o')src.outP=src.t;else src.inP=src.outP=null;if(src.inP!=null&&src.outP!=null&&src.outP<=src.inP)src.outP=null;updSrcUI()}
function srcToTimeline(overwrite){const m=src.m;if(!m)return toast('Zuerst ein Medium im Quellmonitor öffnen.');const a=src.inP??0,b=src.outP??(m.inf?a+5:m.dur);if(b-a<frame())return;pushHist(overwrite?'Überlagern':'Einfügen');
  const t=seq.inPt??playhead,tg={v:targets.v,a:targets.a};if(!overwrite)rippleInsert([tg.v,tg.a],t,b-a);addMediaClips(m,t,tg,a,b);setPlayhead(t+(b-a));refreshAll()}
function bindScrub(el,get,set){el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);const f=ev=>{const r=el.getBoundingClientRect();set(clamp((ev.clientX-r.left)/r.width,0,1)*get())};f(e);el.onpointermove=f;el.onpointerup=()=>{el.onpointermove=null}}}
bindScrub($('#srcScrub'),()=>src.m?.dur||0,srcSeek);bindScrub($('#progScrub'),()=>Math.max(seqDur(),1),t=>{if(playing)pause();setPlayhead(t)});
$('#srcMon').addEventListener('pointerdown',()=>focusPanel='src');$('#progMon').addEventListener('pointerdown',()=>focusPanel='prog');
const B=(k,t,f)=>`<button class="ib" ${k?`data-${k}`:''} title="${t}">${f}</button>`;
$('#srcBtns').innerHTML=B('s="i"','In setzen (I)','{')+B('s="o"','Out setzen (O)','}')+B('s="gi"','Zu In gehen','⇤')+B('s="back"','1 Frame zurück','◀|')+B('s="play"','Abspielen (Leertaste)','▶')+B('s="fwd"','1 Frame vor','|▶')+B('s="go"','Zu Out gehen','⇥')+B('s="ins"','Einfügen ( , )','⤓ Einfügen')+B('s="ovr"','Überlagern ( . )','⤓ Überlagern');
$('#srcBtns').onclick=e=>{const b=e.target.closest('[data-s]');if(!b||!src.m)return;const s=b.dataset.s,fr=1/seq.fps;({i:()=>srcMark('i'),o:()=>srcMark('o'),gi:()=>srcSeek(src.inP??0),go:()=>srcSeek(src.outP??src.m.dur),back:()=>srcSeek(src.t-fr),fwd:()=>srcSeek(src.t+fr),play:()=>src.el&&(src.el.paused?src.el.play():src.el.pause()),ins:()=>srcToTimeline(false),ovr:()=>srcToTimeline(true)})[s]()};
$('#progBtns').innerHTML=B('p="i"','In setzen (I)','{')+B('p="o"','Out setzen (O)','}')+B('p="gi"','Zu In gehen (Umschalt+I)','⇤')+B('p="back"','1 Frame zurück (←)','◀|')+B('b="play"','Abspielen/Stopp (Leertaste)','▶')+B('p="fwd"','1 Frame vor (→)','|▶')+B('p="go"','Zu Out gehen (Umschalt+O)','⇥')+B('p="lift"','Herausnehmen (;)','⏏')+B('p="extract"','Extrahieren (\')','✂⏏')+B('p="loop"','Schleife','🔁')+B('p="safe"','Sichere Ränder','▣')+B('p="snap"','Frame exportieren','📷');
$('#progBtns').onclick=e=>{const b=e.target.closest('[data-p],[data-b]');if(!b)return;if(b.dataset.b)return togglePlay();({i:()=>markIn(),o:()=>markOut(),gi:()=>setPlayhead(seq.inPt??0,true),go:()=>setPlayhead(seq.outPt??seqDur(),true),back:()=>stepFrames(-1),fwd:()=>stepFrames(1),lift:()=>liftExtract(false),extract:()=>liftExtract(true),
  loop:()=>{seq.loop=!seq.loop;b.classList.toggle('on',seq.loop);toast(seq.loop?'Schleife an':'Schleife aus',1000)},safe:()=>{showSafe=!showSafe;b.classList.toggle('on',showSafe);requestDraw()},snap:exportFrame})[b.dataset.p]()};
function markIn(){if(focusPanel==='src')return srcMark('i');seq.inPt=snapT(playhead);if(seq.outPt!=null&&seq.outPt<=seq.inPt)seq.outPt=null;updatePlayheadUI();buildRuler()}
function markOut(){if(focusPanel==='src')return srcMark('o');seq.outPt=snapT(playhead);if(seq.inPt!=null&&seq.inPt>=seq.outPt)seq.inPt=null;updatePlayheadUI();buildRuler()}

/* ---------- Im Programmmonitor verschieben ---------- */
prog.addEventListener('pointerdown',e=>{const cs=[...sel].map(clipById).filter(c=>c&&isV(c.track)&&c.kind!=='adjust');if(cs.length!==1||playing)return;const c=cs[0],lt=playhead-c.start,r=prog.getBoundingClientRect(),f=seq.w/r.width;
  pushHist('Position');const x0=pv(c,'x',lt),y0=pv(c,'y',lt),sx=e.clientX,sy=e.clientY;prog.setPointerCapture(e.pointerId);
  prog.onpointermove=ev=>{const nx=Math.round(x0+(ev.clientX-sx)*f),ny=Math.round(y0+(ev.clientY-sy)*f);setProp(c,'x',nx,lt);setProp(c,'y',ny,lt);requestDraw();window.buildEC&&buildEC()};prog.onpointerup=()=>prog.onpointermove=null});
function setProp(c,p,v,lt){if(c.kf&&c.kf[p]&&c.kf[p].length){const k=c.kf[p],i=k.findIndex(q=>Math.abs(q[0]-lt)<.5/seq.fps);if(i>=0)k[i][1]=v;else{k.push([lt,v]);k.sort((a,b)=>a[0]-b[0])}}else c.props[p]=v}
function exportFrame(){const c=document.createElement('canvas');c.width=seq.w;c.height=seq.h;renderFrame(c.getContext('2d'),playhead);c.toBlob(b=>download(b,`${seq.name}_${fmtTC(playhead).replace(/:/g,'-')}.png`),'image/png');toast('Frame exportiert')}
