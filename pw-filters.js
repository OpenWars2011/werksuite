/* PixelWerk – zusätzliche Filter & Korrekturen */
function bil(sd,w,h,fx,fy,d,k){if(fx<0||fy<0||fx>w-1||fy>h-1)return;const x0=fx|0,y0=fy|0,x1=Math.min(x0+1,w-1),y1=Math.min(y0+1,h-1),ax=fx-x0,ay=fy-y0,a=(y0*w+x0)*4,b=(y0*w+x1)*4,c=(y1*w+x0)*4,e=(y1*w+x1)*4;
  for(let i=0;i<4;i++)d[k+i]=(sd[a+i]*(1-ax)+sd[b+i]*ax)*(1-ay)+(sd[c+i]*(1-ax)+sd[e+i]*ax)*ay}
function displace(src,fn){const w=src.width,h=src.height,sd=src.getContext('2d').getImageData(0,0,w,h).data,c=mk(w,h),x=c.getContext('2d'),img=x.createImageData(w,h),d=img.data;
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){const r=fn(xx,y);if(r)bil(sd,w,h,r[0],r[1],d,(y*w+xx)*4)}x.putImageData(img,0,0);return c}
const lumA=(d,i)=>.299*d[i]+.587*d[i+1]+.114*d[i+2];
function rgb2hsl(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h/=6}return[h,s,l]}
function hsl2rgb(h,s,l){if(!s)return[l*255,l*255,l*255];const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q,f=t=>{t=(t%1+1)%1;return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p};return[f(h+1/3)*255,f(h)*255,f(h-1/3)*255]}
const CX=()=>W/2,CY=()=>H/2,RAD=()=>Math.min(W,H)/2;

/* ---------- Verzerrungsfilter ---------- */
const fSpherize=()=>liveDialog('Wölben…',[S('a','Stärke',-100,100,50)],(s,v)=>{const R=RAD(),k=v.a/100;return displace(s,(x,y)=>{const dx=x-CX(),dy=y-CY(),r=Math.hypot(dx,dy)/R;if(r>=1||r===0)return[x,y];const rs=Math.pow(r,1+k*.8)/r;return[CX()+dx*rs,CY()+dy*rs]})});
const fTwirl=()=>liveDialog('Strudel…',[S('a','Winkel',-720,720,90)],(s,v)=>{const R=RAD(),A=v.a*Math.PI/180;return displace(s,(x,y)=>{const dx=x-CX(),dy=y-CY(),r=Math.hypot(dx,dy)/R;if(r>=1)return[x,y];const a=-A*(1-r)*(1-r),c=Math.cos(a),n=Math.sin(a);return[CX()+dx*c-dy*n,CY()+dx*n+dy*c]})});
const fWave=()=>liveDialog('Wellen…',[S('a','Amplitude',0,100,10),S('l','Wellenlänge',4,400,80)],(s,v)=>displace(s,(x,y)=>[x+v.a*Math.sin(2*Math.PI*y/v.l),y+v.a*Math.sin(2*Math.PI*x/v.l)]));
const fRipple=()=>liveDialog('Kräuseln…',[S('a','Stärke',0,60,8),S('l','Abstand',4,200,30)],(s,v)=>displace(s,(x,y)=>{const dx=x-CX(),dy=y-CY(),r=Math.hypot(dx,dy)||1,o=v.a*Math.sin(2*Math.PI*r/v.l);return[x+dx/r*o,y+dy/r*o]}));
const fPolar=()=>liveDialog('Polarkoordinaten…',[{id:'m',type:'select',label:'Richtung',opts:[['p','Rechteckig → polar'],['r','Polar → rechteckig']]}],(s,v)=>{const R=RAD();
  return v.m==='p'?displace(s,(x,y)=>{const dx=x-CX(),dy=y-CY(),r=Math.hypot(dx,dy);if(r>R)return null;const a=Math.atan2(dx,-dy);return[((a+Math.PI)/(2*Math.PI))*(W-1),(r/R)*(H-1)]})
  :displace(s,(x,y)=>{const a=x/(W-1)*2*Math.PI-Math.PI,r=y/(H-1)*R;return[CX()+Math.sin(a)*r,CY()-Math.cos(a)*r]})});
const fLens=()=>liveDialog('Objektivkorrektur…',[S('k','Verzerrung entfernen',-100,100,0),S('r','Drehen (°)',-20,20,0,.1),S('v','Vignette',-100,100,0)],(s,v)=>{const R=Math.hypot(W,H)/2,k=-v.k/100*.5,a=v.r*Math.PI/180,c=Math.cos(a),n=Math.sin(a);
  const out=displace(s,(x,y)=>{let dx=x-CX(),dy=y-CY();const rx=dx*c-dy*n,ry=dx*n+dy*c,r=Math.hypot(rx,ry)/R,f=1+k*r*r;return[CX()+rx*f,CY()+ry*f]});
  if(v.v){const x=out.getContext('2d'),g=x.createRadialGradient(CX(),CY(),R*.4,CX(),CY(),R),col=v.v>0?'255,255,255':'0,0,0';g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(1,`rgba(${col},${Math.abs(v.v)/100})`);x.globalCompositeOperation='source-atop';x.fillStyle=g;x.fillRect(0,0,W,H)}return out});

/* ---------- Rauschen ---------- */
function medianCanvas(s,r){const w=s.width,h=s.height,sd=s.getContext('2d').getImageData(0,0,w,h).data,c=copyCanvas(s),x=c.getContext('2d'),img=x.getImageData(0,0,w,h),d=img.data,buf=[];
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){const k=(y*w+xx)*4;for(let ch=0;ch<3;ch++){buf.length=0;for(let dy=-r;dy<=r;dy++){const yy=Math.min(h-1,Math.max(0,y+dy));for(let dx=-r;dx<=r;dx++){const xq=Math.min(w-1,Math.max(0,xx+dx));buf.push(sd[(yy*w+xq)*4+ch])}}buf.sort((a,b)=>a-b);d[k+ch]=buf[buf.length>>1]}}
  x.putImageData(img,0,0);return c}
const fMedian=()=>liveDialog('Median…',[S('r','Radius',1,4,1)],(s,v)=>medianCanvas(s,v.r));
function fDenoise(){quick('Rauschen entfernen',s=>medianCanvas(s,1))}

/* ---------- Renderfilter ---------- */
function cloudsCanvas(c1,c2){const c=mk(),x=c.getContext('2d');x.imageSmoothingQuality='high';let tw=0;
  for(let o=0;o<8;o++){const n=2<<o,sw=Math.max(2,Math.round(n*W/Math.max(W,H)))+1,sh=Math.max(2,Math.round(n*H/Math.max(W,H)))+1,t=mk(sw,sh),tx=t.getContext('2d'),img=tx.createImageData(sw,sh);
    for(let i=0;i<img.data.length;i+=4){const v=Math.random()*255;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255}tx.putImageData(img,0,0);
    const w0=Math.pow(.55,o);tw+=w0;x.globalAlpha=w0/tw;x.drawImage(t,0,0,sw-1,sh-1,0,0,W,H)}
  x.globalAlpha=1;const d0=x.getImageData(0,0,W,H).data;let lo=255,hi=0;for(let i=0;i<d0.length;i+=4){if(d0[i]<lo)lo=d0[i];if(d0[i]>hi)hi=d0[i]}
  const A=hex2rgb(c1),B=hex2rgb(c2);return pixelMap(c,(d,i)=>{const t=(d[i]-lo)/Math.max(1,hi-lo);for(let k=0;k<3;k++)d[i+k]=A[k]+(B[k]-A[k])*t})}
function fClouds(){quick('Wolken',()=>cloudsCanvas(fg(),bgc()))}
function fDiffClouds(){quick('Differenz-Wolken',s=>{const c=copyCanvas(s),x=c.getContext('2d');x.globalCompositeOperation='difference';x.drawImage(cloudsCanvas(fg(),bgc()),0,0);return c})}
const fFlare=()=>liveDialog('Blendenflecke…',[S('x','Position X (%)',0,100,30),S('y','Position Y (%)',0,100,30),S('b','Helligkeit',10,300,100)],(s,v)=>{const c=copyCanvas(s),x=c.getContext('2d'),px=W*v.x/100,py=H*v.y/100,R=Math.min(W,H)*.22*v.b/100;
  x.globalCompositeOperation='screen';const glow=(cx,cy,r,col,a)=>{const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,`rgba(${col},${a})`);g.addColorStop(1,`rgba(${col},0)`);x.fillStyle=g;x.fillRect(cx-r,cy-r,r*2,r*2)};
  glow(px,py,R,'255,250,235',1);glow(px,py,R*.25,'255,255,255',1);x.save();x.translate(px,py);x.scale(4,.06);glow(0,0,R,'255,240,220',.8);x.restore();
  x.strokeStyle=`rgba(255,200,150,.25)`;x.lineWidth=R*.04;x.beginPath();x.arc(px,py,R*.7,0,7);x.stroke();
  const dx=CX()-px,dy=CY()-py;[[.5,.08,'120,180,255',.35],[.9,.05,'180,255,180',.3],[1.3,.14,'255,160,120',.25],[1.7,.06,'200,150,255',.35],[2,.2,'120,200,255',.15]].forEach(([t,r,col,a])=>glow(px+dx*t,py+dy*t,R*r*3,col,a));return c});

/* ---------- Stilisieren ---------- */
function fGlowEdges(){quick('Leuchtende Konturen',s=>{const w=W,sd=s.getContext('2d').getImageData(0,0,W,H).data;return pixelMap(s,(d,i)=>{const p=i/4,x=p%w,y=(p/w)|0;if(x<1||y<1||x>=w-1||y>=H-1){d[i]=d[i+1]=d[i+2]=0;return}
  for(let c=0;c<3;c++){const at=(dx,dy)=>sd[i+(dy*w+dx)*4+c];const gx=-at(-1,-1)-2*at(-1,0)-at(-1,1)+at(1,-1)+2*at(1,0)+at(1,1),gy=-at(-1,-1)-2*at(0,-1)-at(1,-1)+at(-1,1)+2*at(0,1)+at(1,1);d[i+c]=Math.hypot(gx,gy)*.8}})})}
function fSolarize(){quick('Solarisation',s=>pixelMap(s,(d,i)=>{for(let c=0;c<3;c++)if(d[i+c]>128)d[i+c]=255-d[i+c]}))}
const fWind=()=>liveDialog('Windeffekt…',[S('s','Stärke',50,99,92),{id:'r',type:'select',label:'Richtung',opts:[['l','Von links'],['r','Von rechts']]}],(s,v)=>{const c=copyCanvas(s),x=c.getContext('2d'),img=x.getImageData(0,0,W,H),d=img.data,k=v.s/100;
  for(let y=0;y<H;y++){if(v.r==='l')for(let xx=1;xx<W;xx++){const i=(y*W+xx)*4;for(let ch=0;ch<3;ch++)d[i+ch]=Math.max(d[i+ch],d[i-4+ch]*k)}else for(let xx=W-2;xx>=0;xx--){const i=(y*W+xx)*4;for(let ch=0;ch<3;ch++)d[i+ch]=Math.max(d[i+ch],d[i+4+ch]*k)}}
  x.putImageData(img,0,0);return c});

/* ---------- Vergröberung ---------- */
const fHalftone=()=>liveDialog('Farbraster…',[S('s','Rastergröße',3,60,10)],(s,v)=>{const sd=s.getContext('2d').getImageData(0,0,W,H).data,c=mk(),x=c.getContext('2d'),n=v.s;x.fillStyle='#fff';x.fillRect(0,0,W,H);
  for(let y=0;y<H;y+=n)for(let xx=0;xx<W;xx+=n){let r=0,g=0,b=0,k=0;for(let yy=y;yy<Math.min(H,y+n);yy+=2)for(let xq=xx;xq<Math.min(W,xx+n);xq+=2){const i=(yy*W+xq)*4;r+=sd[i];g+=sd[i+1];b+=sd[i+2];k++}
    r/=k;g/=k;b/=k;const L=(.299*r+.587*g+.114*b)/255,rad=n*.72*Math.sqrt(1-L);if(rad<.3)continue;x.fillStyle=`rgb(${r*.7|0},${g*.7|0},${b*.7|0})`;x.beginPath();x.arc(xx+n/2,y+n/2,rad,0,7);x.fill()}return c});
const fCrystal=()=>liveDialog('Kristallisieren…',[S('s','Zellengröße',3,150,20)],(s,v)=>{const n=v.s,gw=Math.ceil(W/n)+1,gh=Math.ceil(H/n)+1,px=new Float32Array(gw*gh),py=new Float32Array(gw*gh);
  for(let i=0;i<gw*gh;i++){px[i]=(i%gw+Math.random())*n;py[i]=(((i/gw)|0)+Math.random())*n}const sd=s.getContext('2d').getImageData(0,0,W,H).data;
  return pixelMap(s,(d,i)=>{const p=i/4,x=p%W,y=(p/W)|0,cx=(x/n)|0,cy=(y/n)|0;let best=1e9,bi=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const gx=cx+a,gy=cy+b;if(gx<0||gy<0||gx>=gw||gy>=gh)continue;const j=gy*gw+gx,dd=(px[j]-x)**2+(py[j]-y)**2;if(dd<best){best=dd;bi=j}}
    const sx=Math.min(W-1,px[bi]|0),sy=Math.min(H-1,py[bi]|0),k=(sy*W+sx)*4;d[i]=sd[k];d[i+1]=sd[k+1];d[i+2]=sd[k+2]})});
const fPointillize=()=>liveDialog('Punktieren…',[S('s','Zellengröße',3,60,8)],(s,v)=>{const sd=s.getContext('2d').getImageData(0,0,W,H).data,c=mk(),x=c.getContext('2d'),n=v.s,cnt=W*H/(n*n)*2.2;x.fillStyle=bgc();x.fillRect(0,0,W,H);
  for(let k=0;k<cnt;k++){const px=Math.random()*W|0,py=Math.random()*H|0,i=(py*W+px)*4;x.fillStyle=`rgb(${sd[i]},${sd[i+1]},${sd[i+2]})`;x.beginPath();x.arc(px,py,n*(.4+Math.random()*.3),0,7);x.fill()}return c});

/* ---------- Weichzeichnung & Sonstige ---------- */
function fAverage(){quick('Durchschnitt berechnen',s=>{const d0=s.getContext('2d').getImageData(0,0,W,H).data,m=sel?sel.mask.getContext('2d').getImageData(0,0,W,H).data:null;let r=0,g=0,b=0,n=0;
  for(let i=0;i<d0.length;i+=4){if(!d0[i+3]||(m&&m[i+3]<128))continue;r+=d0[i];g+=d0[i+1];b+=d0[i+2];n++}n=n||1;const c=copyCanvas(s),x=c.getContext('2d');x.globalCompositeOperation='source-atop';x.fillStyle=`rgb(${r/n|0},${g/n|0},${b/n|0})`;x.fillRect(0,0,W,H);return c})}
function fBlurLight(){quick('Weichzeichnen',s=>filterCanvas(s,'blur(1px)'))}
function fBlurMore(){quick('Stark weichzeichnen',s=>filterCanvas(s,'blur(3px)'))}
function fSharpenMore(){quick('Stärker scharfzeichnen',s=>convolve(s,[-1,-1,-1,-1,9,-1,-1,-1,-1]))}
const fTilt=()=>liveDialog('Tilt-Shift…',[S('y','Schärfe-Mitte Y (%)',0,100,55),S('b','Schärfebereich (%)',2,80,18),S('r','Unschärfe',1,40,12)],(s,v)=>{const bl=filterCanvas(s,`blur(${v.r}px)`),bx=bl.getContext('2d'),cy=H*v.y/100,hb=H*v.b/200,f=H*.18,g=bx.createLinearGradient(0,0,0,H);
  const st=(y,a)=>g.addColorStop(Math.min(1,Math.max(0,y/H)),`rgba(0,0,0,${a})`);st(cy-hb-f,1);st(cy-hb,0);st(cy+hb,0);st(cy+hb+f,1);bx.globalCompositeOperation='destination-in';bx.fillStyle=g;bx.fillRect(0,0,W,H);
  const c=copyCanvas(s);c.getContext('2d').drawImage(bl,0,0);return c});
const fHighPass=()=>liveDialog('Hochpass…',[S('r','Radius',.5,60,4,.5)],(s,v)=>{const b=filterCanvas(s,`blur(${v.r}px)`).getContext('2d').getImageData(0,0,W,H).data;return pixelMap(s,(d,i)=>{for(let c=0;c<3;c++)d[i+c]=128+d[i+c]-b[i+c]})});
const fOffset=()=>liveDialog('Verschiebungseffekt…',[S('x','Horizontal',-W,W,Math.round(W/2)),S('y','Vertikal',-H,H,Math.round(H/2))],(s,v)=>{const c=mk(),x=c.getContext('2d'),ox=((v.x%W)+W)%W,oy=((v.y%H)+H)%H;for(const a of[0,-W])for(const b of[0,-H])x.drawImage(s,ox+a,oy+b);return c});
function morph(s,r,max){const w=W,h=H,src=s.getContext('2d').getImageData(0,0,w,h).data,tmpA=new Uint8ClampedArray(src),c=copyCanvas(s),x=c.getContext('2d'),img=x.getImageData(0,0,w,h),d=img.data,f=max?Math.max:Math.min;
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){const k=(y*w+xx)*4;for(let ch=0;ch<3;ch++){let v=src[k+ch];for(let dx=-r;dx<=r;dx++){const xq=Math.min(w-1,Math.max(0,xx+dx));v=f(v,src[(y*w+xq)*4+ch])}tmpA[k+ch]=v}}
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){const k=(y*w+xx)*4;for(let ch=0;ch<3;ch++){let v=tmpA[k+ch];for(let dy=-r;dy<=r;dy++){const yy=Math.min(h-1,Math.max(0,y+dy));v=f(v,tmpA[(yy*w+xx)*4+ch])}d[k+ch]=v}}
  x.putImageData(img,0,0);return c}
const fMin=()=>liveDialog('Minimum…',[S('r','Radius',1,20,2)],(s,v)=>morph(s,v.r,false));
const fMax=()=>liveDialog('Maximum…',[S('r','Radius',1,20,2)],(s,v)=>morph(s,v.r,true));

/* ---------- Foto-Entwicklung (Raw-artig) ---------- */
const fRaw=()=>liveDialog('Foto-Entwicklung…',[S('t','Temperatur',-100,100,0),S('ti','Tönung',-100,100,0),S('e','Belichtung',-3,3,0,.05),S('c','Kontrast',-100,100,0),S('hi','Lichter',-100,100,0),S('sh','Tiefen',-100,100,0),S('wh','Weiß',-100,100,0),S('bk','Schwarz',-100,100,0),S('cl','Klarheit',-100,100,0),S('vi','Dynamik',-100,100,0),S('sa','Sättigung',-100,100,0)],(s,v)=>{
  const bl=v.cl?filterCanvas(s,'blur(18px)').getContext('2d').getImageData(0,0,W,H).data:null,ex=Math.pow(2,v.e),ct=1+v.c/100;
  return pixelMap(s,(d,i)=>{let r=d[i]*ex+v.t*.6,g=d[i+1]*ex-v.ti*.5,b=d[i+2]*ex-v.t*.6;const L=Math.min(1,Math.max(0,(.299*r+.587*g+.114*b)/255));
    const add=v.sh*1.2*(1-L)*(1-L)+v.hi*1.2*L*L+v.wh*.8*L*L*L*L+v.bk*.8*(1-L)**4;r+=add;g+=add;b+=add;
    r=(r-128)*ct+128;g=(g-128)*ct+128;b=(b-128)*ct+128;
    if(bl){const k=v.cl/100*.8;r+=(r-bl[i])*k;g+=(g-bl[i+1])*k;b+=(b-bl[i+2])*k}
    const avg=(r+g+b)/3,mx=Math.max(r,g,b),amt=Math.min(1,Math.abs(mx-avg)/127),kk=v.sa/100+v.vi/100*(1-amt)*1.4;
    d[i]=r+(r-avg)*kk;d[i+1]=g+(g-avg)*kk;d[i+2]=b+(b-avg)*kk})});

/* ---------- Zusätzliche Korrekturen ---------- */
const adjShadowsHi=()=>liveDialog('Tiefen/Lichter…',[S('s','Tiefen aufhellen',0,100,35),S('h','Lichter abdunkeln',0,100,0)],(s,v)=>pixelMap(s,(d,i)=>{const L=lumA(d,i)/255,ws=(1-L)**2,wh=L*L;for(let c=0;c<3;c++)d[i+c]=d[i+c]+(255-d[i+c])*v.s/100*ws*.9-d[i+c]*v.h/100*wh*.6}));
const adjMixer=()=>liveDialog('Kanalmixer…',[S('rr','Rot ← Rot',-200,200,100),S('rg','Rot ← Grün',-200,200,0),S('rb','Rot ← Blau',-200,200,0),S('gr','Grün ← Rot',-200,200,0),S('gg','Grün ← Grün',-200,200,100),S('gb','Grün ← Blau',-200,200,0),S('br','Blau ← Rot',-200,200,0),S('bg','Blau ← Grün',-200,200,0),S('bb','Blau ← Blau',-200,200,100),{id:'m',type:'check',label:'Monochrom (nur Rot-Zeile)',val:false}],(s,v)=>pixelMap(s,(d,i)=>{const r=d[i],g=d[i+1],b=d[i+2];
  const R=(r*v.rr+g*v.rg+b*v.rb)/100;if(v.m){d[i]=d[i+1]=d[i+2]=R;return}d[i]=R;d[i+1]=(r*v.gr+g*v.gg+b*v.gb)/100;d[i+2]=(r*v.br+g*v.bg+b*v.bb)/100}));
const adjGradMap=()=>liveDialog('Verlaufsumsetzung…',[{id:'a',type:'color',label:'Tiefen-Farbe',val:fg()},{id:'b',type:'color',label:'Lichter-Farbe',val:bgc()},{id:'r',type:'check',label:'Umkehren',val:false}],(s,v)=>{let A=hex2rgb(v.a),B=hex2rgb(v.b);if(v.r)[A,B]=[B,A];return pixelMap(s,(d,i)=>{const t=lumA(d,i)/255;for(let c=0;c<3;c++)d[i+c]=A[c]+(B[c]-A[c])*t})});
const adjReplace=()=>liveDialog('Farbe ersetzen…',[{id:'c',type:'color',label:'Zu ersetzende Farbe',val:fg()},S('t','Toleranz',1,100,30),S('h','Farbton',-180,180,60),S('s','Sättigung',-100,100,0),S('l','Helligkeit',-100,100,0)],(s,v)=>{const [th]=rgb2hsl(...hex2rgb(v.c));
  return pixelMap(s,(d,i)=>{let [h,sa,l]=rgb2hsl(d[i],d[i+1],d[i+2]);let dh=Math.abs(h-th);dh=Math.min(dh,1-dh);const w=Math.max(0,1-dh*360/(v.t*1.8))*Math.min(1,sa*3);if(w<=0)return;
    h+=v.h/360*w;sa=Math.min(1,Math.max(0,sa*(1+v.s/100*w)));l=Math.min(1,Math.max(0,l+v.l/200*w));const o=hsl2rgb(h,sa,l);d[i]=o[0];d[i+1]=o[1];d[i+2]=o[2]})});
function adjEqualize(){quick('Tonwertangleichung',s=>{const d0=s.getContext('2d').getImageData(0,0,W,H).data,hs=[0,1,2].map(()=>new Float64Array(256));let n=0;for(let i=0;i<d0.length;i+=4){if(!d0[i+3])continue;n++;for(let c=0;c<3;c++)hs[c][d0[i+c]]++}
  const lut=hs.map(h=>{const l=new Uint8ClampedArray(256);let acc=0;for(let k=0;k<256;k++){acc+=h[k];l[k]=acc/Math.max(1,n)*255}return l});return pixelMap(s,(d,i)=>{for(let c=0;c<3;c++)d[i+c]=lut[c][d[i+c]]})})}
function autoContrastGlobal(){quick('Auto-Kontrast',s=>{const d0=s.getContext('2d').getImageData(0,0,W,H).data;let lo=255,hi=0;for(let i=0;i<d0.length;i+=4){if(!d0[i+3])continue;for(let c=0;c<3;c++){lo=Math.min(lo,d0[i+c]);hi=Math.max(hi,d0[i+c])}}return pixelMap(s,(d,i)=>{for(let c=0;c<3;c++)d[i+c]=(d[i+c]-lo)*255/Math.max(1,hi-lo)})})}
function autoColor(){quick('Auto-Farbe',s=>{const d0=s.getContext('2d').getImageData(0,0,W,H).data,sum=[0,0,0];let n=0;for(let i=0;i<d0.length;i+=4){if(!d0[i+3])continue;n++;for(let c=0;c<3;c++)sum[c]+=d0[i+c]}const avg=sum.map(v=>v/Math.max(1,n)),g=(avg[0]+avg[1]+avg[2])/3;
  return pixelMap(s,(d,i)=>{for(let c=0;c<3;c++)d[i+c]=d[i+c]*g/Math.max(1,avg[c])})})}
