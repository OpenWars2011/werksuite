/* KlangWerk – Spektralfrequenzanzeige, Rauschminderung (Rauschprofil), Marker */
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
  for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<len/2;k++){const ur=re[i+k],ui=im[i+k],vr=re[i+k+len/2]*cr-im[i+k+len/2]*ci,vi=re[i+k+len/2]*ci+im[i+k+len/2]*cr;re[i+k]=ur+vr;im[i+k]=ui+vi;re[i+k+len/2]=ur-vr;im[i+k+len/2]=ui-vi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}}
const hann=n=>Float32Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/n));
/* Spektralanzeige */
let specMode=false;const specCache=new WeakMap(),HANN512=hann(512);
const heat=v=>{v=clamp(v,0,1);const s=[[0,0,0,4],[.25,40,10,110],[.5,180,30,90],[.75,250,140,20],[1,255,250,200]];for(let i=1;i<s.length;i++)if(v<=s[i][0]){const a=s[i-1],b=s[i],t=(v-a[0])/(b[0]-a[0]);return[a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t]}return[255,250,200]};
function drawSpec(cv,buf,w){const W=Math.min(4000,Math.max(2,Math.round(w))),Hh=100;cv.width=W;cv.height=Hh;const key=W;let cache=specCache.get(buf);if(cache&&cache.W===key){cv.getContext('2d').putImageData(cache.img,0,0);return}
  const x=cv.getContext('2d'),img=x.createImageData(W,Hh),d=buf.getChannelData(0),N=512,re=new Float32Array(N),im=new Float32Array(N),fmax=SR/2,fmin=40,lmin=Math.log(fmin),lmax=Math.log(fmax);
  for(let px=0;px<W;px++){const s0=Math.floor(px/W*(d.length-N));for(let i=0;i<N;i++){re[i]=(d[s0+i]||0)*HANN512[i];im[i]=0}fft(re,im);const mags=new Float32Array(N/2);for(let k=0;k<N/2;k++)mags[k]=Math.hypot(re[k],im[k]);
    for(let y=0;y<Hh;y++){const f=Math.exp(lmax-(y/(Hh-1))*(lmax-lmin)),k=Math.min(N/2-1,Math.max(1,Math.round(f/fmax*(N/2))));const db=20*Math.log10(mags[k]/N*4+1e-9),v=(db+90)/80;const [r,g,b]=heat(v),i=(y*W+px)*4;img.data[i]=r;img.data[i+1]=g;img.data[i+2]=b;img.data[i+3]=255}}
  x.putImageData(img,0,0);specCache.set(buf,{W:key,img})}
const _drawWaveKW=drawWave;drawWave=function(cv,buf,col,w){if(specMode)return drawSpec(cv,buf,w);return _drawWaveKW(cv,buf,col,w)};
function toggleSpec(){specMode=!specMode;build();toast(specMode?'Spektralanzeige: Frequenzen von unten (tief, 40 Hz) nach oben (hoch); hell = laut':'Wellenformanzeige',2500)}
/* Rauschminderung (spektrale Subtraktion mit Rauschprofil) */
let noiseProfile=null;const NFFT=2048,HOP=512,HANN=hann(NFFT);
function captureNoise(){const trk=TR();if(!trk)return;const a=sel.b-sel.a>.05?sel.a:null;if(a==null)return toast('Zuerst einen Bereich mit reinem Rauschen markieren (z. B. Stille am Anfang).',3500);const b=mixRange(trk,sel.a,sel.b),d=b.getChannelData(0),acc=new Float32Array(NFFT/2+1),re=new Float32Array(NFFT),im=new Float32Array(NFFT);let n=0;
  for(let s=0;s+NFFT<=d.length;s+=HOP){for(let i=0;i<NFFT;i++){re[i]=d[s+i]*HANN[i];im[i]=0}fft(re,im);for(let k=0;k<=NFFT/2;k++)acc[k]+=Math.hypot(re[k],im[k]);n++}if(!n)return toast('Bereich zu kurz (mind. 0,05 s).');for(let k=0;k<acc.length;k++)acc[k]/=n;noiseProfile=acc;toast(`Rauschprofil erfasst (${(sel.b-sel.a).toFixed(2)} s). Jetzt Effekte › Rauschminderung anwenden.`,3500)}
function denoiseBuf(b,amount,floorDb,smooth){const out=newBuf(b.numberOfChannels,b.length),re=new Float32Array(NFFT),im=new Float32Array(NFFT),floor=10**(floorDb/20),G=new Float32Array(NFFT/2+1);
  for(let c=0;c<b.numberOfChannels;c++){const x=b.getChannelData(c),y=out.getChannelData(c),norm=new Float32Array(x.length+NFFT);const prev=new Float32Array(NFFT/2+1).fill(1);
    for(let s=-NFFT+HOP;s<x.length;s+=HOP){for(let i=0;i<NFFT;i++){const j=s+i;re[i]=(j>=0&&j<x.length?x[j]:0)*HANN[i];im[i]=0}fft(re,im);
      for(let k=0;k<=NFFT/2;k++){const m=Math.hypot(re[k],im[k])+1e-12;let g=Math.max(floor,1-amount*noiseProfile[k]/m);g=prev[k]*smooth+g*(1-smooth);prev[k]=g;G[k]=g}
      for(let k=0;k<=NFFT/2;k++){re[k]*=G[k];im[k]*=G[k];if(k>0&&k<NFFT/2){re[NFFT-k]=re[k];im[NFFT-k]=-im[k]}}for(let i=0;i<NFFT;i++)im[i]=-im[i];fft(re,im);
      for(let i=0;i<NFFT;i++){const j=s+i;if(j<0||j>=x.length)continue;y[j]+=re[i]/NFFT*HANN[i];norm[j]+=HANN[i]*HANN[i]}}for(let j=0;j<x.length;j++)if(norm[j]>1e-6)y[j]/=norm[j]}return out}
function denoiseDlg(){if(window.WKPRO&&!WKPRO.need('Rauschminderung'))return;if(!noiseProfile)return toast('Zuerst Rauschprofil erfassen: Rauschen markieren › Effekte › Rauschprofil erfassen.',4000);param('Rauschminderung',[['amt','Stärke (Reduktion)',2,.5,4],['fl','Untergrenze (dB)',-24,-60,-3],['sm','Glättung',.5,0,.95]],p=>applyFx('Rauschminderung',async b=>{toast('Rauschminderung läuft …');await new Promise(r=>setTimeout(r,20));return denoiseBuf(b,p.amt,p.fl,p.sm)}))}
/* Marker */
let markers=[];function addMarker(){const n=prompt('Marker-Name:','Marker '+(markers.length+1));if(n==null)return;markers.push({t:T,n});markers.sort((a,b)=>a.t-b.t);drawRuler()}
const _drawRulerKW=drawRuler;drawRuler=function(){_drawRulerKW();const c=$('#rulerC'),x=c.getContext('2d'),sl=$('#tracksWrap').scrollLeft;markers.forEach(m=>{const px=m.t*pps-sl;x.fillStyle='#ff6b6b';x.beginPath();x.moveTo(px-5,0);x.lineTo(px+5,0);x.lineTo(px,8);x.fill();x.fillStyle='#ffb3b3';x.font='10px system-ui';x.fillText(m.n,px+6,22)})};
function jumpMarker(d){const t=d>0?markers.find(m=>m.t>T+1e-3):[...markers].reverse().find(m=>m.t<T-1e-3);if(t)seek(t.t)}
/* Effektliste & Menüs erweitern */
FXL.push(['Rauschen','Rauschprofil erfassen (Auswahl)',captureNoise],['Rauschen','Rauschminderung…',denoiseDlg],['Rauschen','Brummen entfernen (50 Hz)',()=>applyFx('Brummfilter',b=>processBuf(b,(oc,s)=>{let n=s;[50,100,150,200].forEach(f=>{const q=oc.createBiquadFilter();q.type='notch';q.frequency.value=f;q.Q.value=30;n.connect(q);n=q});return n}))]);renderFx();
const _mKW=_menusFn;_menusFn=()=>{const M=_mKW(),f=n=>M.find(m=>m[0]===n)[1];f('Ansicht').push('-',[(specMode?'✓ ':'')+'Spektralfrequenzanzeige',toggleSpec,'Umschalt+D']);f('Transport').push('-',['Marker hinzufügen',addMarker,'M'],['Nächster Marker',()=>jumpMarker(1),'Strg+Rechts'],['Vorheriger Marker',()=>jumpMarker(-1),'Strg+Links']);return M};_buildMenus();
