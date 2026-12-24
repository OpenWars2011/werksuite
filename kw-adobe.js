/* KlangWerk – weitere Funktionen wie in Audition: Lautheit (LUFS) messen und angleichen, Parametrischer EQ, Hard Limiter,
   Tonhöhe ändern, Chorus, Flanger, Tremolo, De-Esser, Stille entfernen */
/* ---------- Lautheit nach ITU-R BS.1770 (vereinfacht) ---------- */
async function kwLufs(b){const k=await processBuf(b,(oc,s)=>{const hs=oc.createBiquadFilter();hs.type='highshelf';hs.frequency.value=1681;hs.gain.value=4;const hp=oc.createBiquadFilter();hp.type='highpass';hp.frequency.value=38;hp.Q.value=.5;s.connect(hs).connect(hp);return hp});
  const blk=Math.round(.4*SR),hop=Math.round(.1*SR),L=[];for(let s=0;s+blk<=k.length;s+=hop){let z=0;for(let c=0;c<k.numberOfChannels;c++){const d=k.getChannelData(c);let m=0;for(let i=s;i<s+blk;i++)m+=d[i]*d[i];z+=m/blk}L.push(z)}
  if(!L.length){let z=0;for(let c=0;c<k.numberOfChannels;c++){const d=k.getChannelData(c);let m=0;for(let i=0;i<d.length;i++)m+=d[i]*d[i];z+=m/(d.length||1)}L.push(z)}
  const lu=z=>-.691+10*Math.log10(z+1e-12);let g=L.filter(z=>lu(z)>-70);if(!g.length)return-70;const rel=lu(g.reduce((a,z)=>a+z,0)/g.length)-10;g=g.filter(z=>lu(z)>rel);return g.length?lu(g.reduce((a,z)=>a+z,0)/g.length):-70}
function kwTruePeak(b){let m=0;for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=1;i<d.length;i++){const a=Math.abs(d[i]),h=Math.abs((d[i]+d[i-1])/2*1.0);if(a>m)m=a;if(h>m)m=h}}return 20*Math.log10(m+1e-12)}
async function kwMeasure(){if(!tracks.some(t=>t.clips.length))return toast('Keine Audiodaten.');busy(true,'Lautheit wird gemessen …');try{const mix=await mixdown(),l=await kwLufs(mix),tp=kwTruePeak(mix);
  const ziel=[['Spotify, YouTube, Apple Music',-14],['Podcast',-16],['Rundfunk (EBU R128)',-23]];
  dialog('Lautheit (Abmischung)',`<div class="f">Integrierte Lautheit<b style="font-size:18px">${l.toFixed(1)} LUFS</b></div><div class="f">Spitzenpegel<b>${tp.toFixed(1)} dBTP</b></div><div class="f">Dauer<span>${fmt(mix.duration)}</span></div><h5>Vergleich mit Zielwerten</h5>${ziel.map(([n,v])=>`<div class="f">${n} (${v} LUFS)<span style="color:${Math.abs(l-v)<1?'#4ade80':'#fbbf24'}">${l>v?'+':''}${(l-v).toFixed(1)} LU</span></div>`).join('')}<p class="hint">Angleichen: Effekte › Lautheit angleichen…</p>`,{noCancel:true})}finally{busy(false)}}
function kwMatch(){param('Lautheit angleichen',[['t','Ziel (LUFS)',-14,-30,-6],['c','Höchster Spitzenpegel (dBTP)',-1,-6,0]],p=>applyFx('Lautheit angleichen',async b=>{const l=await kwLufs(b),g=10**((p.t-l)/20);let o=mapBuf(b,(i,d)=>{for(let k=0;k<i.length;k++)d[k]=i[k]*g});if(kwTruePeak(o)>p.c)o=kwLimit(o,p.c,50);toast(`${l.toFixed(1)} → ${p.t} LUFS`);return o}))}
/* ---------- Hard Limiter (5 ms Vorausschau) ---------- */
function kwLimit(b,ceilDb,relMs){const ceil=10**(ceilDb/20),la=Math.round(.005*SR),rel=1-Math.exp(-1/(relMs/1000*SR)),n=b.length,need=new Float32Array(n).fill(1);
  for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++){const a=Math.abs(d[i]);if(a>ceil)need[i]=Math.min(need[i],ceil/a)}}
  const mins=new Float32Array(n),q=[];for(let i=0;i<n+la;i++){if(i<n){while(q.length&&need[q[q.length-1]]>=need[i])q.pop();q.push(i)}const j=i-la;if(j<0)continue;while(q[0]<j)q.shift();mins[j]=need[q[0]]}
  const gain=new Float32Array(n);let g=1;for(let i=0;i<n;i++){g=mins[i]<g?mins[i]:Math.min(mins[i],g+(1-g)*rel);gain[i]=g}
  return mapBuf(b,(i,d)=>{for(let k=0;k<i.length;k++)d[k]=clamp(i[k]*gain[k],-ceil,ceil)})}
/* ---------- Parametrischer EQ ---------- */
const EQB=[[60,'Tiefen 60 Hz','lowshelf'],[250,'250 Hz','peaking'],[1000,'1 kHz','peaking'],[3500,'3,5 kHz','peaking'],[10000,'Höhen 10 kHz','highshelf']];
function kwEQ(){param('Parametrischer Equalizer',[...EQB.map(([f,n],i)=>['b'+i,n+' (dB)',0,-18,18]),['q','Güte (Q) der Mitten',1,.3,6],['hp','Hochpass (Hz, 0 = aus)',0,0,400]],p=>applyFx('Parametrischer EQ',b=>processBuf(b,(oc,s)=>{let n=s;if(p.hp>0){const h=oc.createBiquadFilter();h.type='highpass';h.frequency.value=p.hp;n.connect(h);n=h}
  EQB.forEach(([f,,t],i)=>{if(!p['b'+i])return;const q=oc.createBiquadFilter();q.type=t;q.frequency.value=f;q.gain.value=p['b'+i];if(t==='peaking')q.Q.value=p.q;n.connect(q);n=q});return n===s?null:n})))}
/* ---------- Tonhöhe ändern (Tempo bleibt): Zeitdehnung per Overlap-Add, dann Neuabtastung ---------- */
function kwStretch(d,r){const N=2048,Ha=512,Hs=Math.round(Ha*r),win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N)),out=new Float32Array(Math.ceil(d.length*r)+N),nrm=new Float32Array(out.length);let prev=0;
  for(let a=0,s=0;a+N<d.length;a+=Ha,s+=Hs){let best=0,bc=-Infinity;if(s>0){for(let o=-256;o<=256;o+=8){const p=a+o;if(p<0||p+N>=d.length)continue;let c=0;for(let i=0;i<N;i+=16)c+=d[p+i]*(out[s+i]/(nrm[s+i]||1));if(c>bc){bc=c;best=o}}}const p=a+best;for(let i=0;i<N;i++){out[s+i]+=d[p+i]*win[i];nrm[s+i]+=win[i]}prev=p}
  for(let i=0;i<out.length;i++)if(nrm[i]>1e-3)out[i]/=nrm[i];return out}
function kwPitch(){param('Tonhöhe ändern',[['st','Halbtöne',3,-12,12],['ct','Cent (fein)',0,-100,100]],p=>applyFx('Tonhöhe ändern',async b=>{const r=2**((p.st+p.ct/100)/12);await new Promise(z=>setTimeout(z,20));
  return mapBuf(b,(i,d)=>{const st=kwStretch(i,r);for(let k=0;k<d.length;k++){const x=k*r,j=Math.floor(x),f=x-j;d[k]=(st[j]||0)*(1-f)+(st[j+1]||0)*f}})}))}
/* ---------- Modulationseffekte ---------- */
function kwMod(name,defs,fn){param(name,defs,p=>applyFx(name,b=>mapBuf(b,(i,d,c)=>fn(i,d,c,p))))}
const kwDelayLine=(i,d,c,p,base,depth,mix,fb)=>{const n=i.length,buf=new Float32Array(n);for(let k=0;k<n;k++){const lfo=Math.sin(2*Math.PI*p.rate*k/SR+(c?Math.PI/2:0)),dl=(base+depth*(1+lfo)/2)*SR/1000,x=k-dl,j=Math.floor(x),f=x-j,del=j>=1?buf[j]*(1-f)+buf[j+1]*f:0;buf[k]=i[k]+del*fb;d[k]=i[k]*(1-mix/2)+del*mix}};
function kwChorus(){kwMod('Chorus',[['rate','Geschwindigkeit (Hz)',1.2,.1,5],['dep','Tiefe (ms)',8,1,20],['mix','Mischung (%)',50,0,100]],(i,d,c,p)=>kwDelayLine(i,d,c,p,15,p.dep,p.mix/100,0))}
function kwFlanger(){kwMod('Flanger',[['rate','Geschwindigkeit (Hz)',.3,.05,3],['dep','Tiefe (ms)',4,.5,10],['fb','Rückkopplung (%)',50,0,90],['mix','Mischung (%)',50,0,100]],(i,d,c,p)=>kwDelayLine(i,d,c,p,1,p.dep,p.mix/100,p.fb/100))}
function kwTremolo(){kwMod('Tremolo',[['rate','Geschwindigkeit (Hz)',5,.5,20],['dep','Tiefe (%)',60,0,100]],(i,d,c,p)=>{for(let k=0;k<i.length;k++)d[k]=i[k]*(1-p.dep/100*(.5+.5*Math.sin(2*Math.PI*p.rate*k/SR)))})}
/* ---------- De-Esser ---------- */
function kwDeEss(){param('De-Esser',[['f','Frequenz ab (Hz)',5500,3000,10000],['th','Schwelle (dB)',-30,-60,0],['r','Reduktion (dB)',-10,-30,0]],p=>applyFx('De-Esser',async b=>{const hi=await processBuf(b,(oc,s)=>{const h=oc.createBiquadFilter();h.type='highpass';h.frequency.value=p.f;h.Q.value=.7;s.connect(h);return h}),th=10**(p.th/20),red=10**(p.r/20),att=Math.exp(-1/(.001*SR)),rl=Math.exp(-1/(.05*SR));
  return mapBuf(b,(i,d,c)=>{const h=hi.getChannelData(c);let env=0;for(let k=0;k<i.length;k++){const a=Math.abs(h[k]);env=a>env?a+(env-a)*att:a+(env-a)*rl;const g=env>th?red:1;d[k]=i[k]-h[k]*(1-g)}})}))}
/* ---------- Stille entfernen ---------- */
function kwStrip(){param('Stille entfernen',[['th','Schwelle (dB)',-45,-80,-10],['min','Stille länger als (s)',.6,.1,5],['keep','Rest stehen lassen (s)',.2,0,1]],p=>applyFx('Stille entfernen',b=>{const th=10**(p.th/20),win=Math.round(.02*SR),n=b.length,loud=new Uint8Array(Math.ceil(n/win));
  for(let w=0;w<loud.length;w++){let m=0;for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let k=w*win;k<Math.min(n,(w+1)*win);k++){const a=Math.abs(d[k]);if(a>m)m=a}}loud[w]=m>th}
  const keepW=Math.round(p.keep*SR/win),minW=Math.round(p.min*SR/win),cut=new Uint8Array(loud.length);let s=-1;for(let w=0;w<=loud.length;w++){if(w<loud.length&&!loud[w]){if(s<0)s=w}else if(s>=0){if(w-s>=minW){const a=s===0?0:s+keepW,e=w===loud.length?w:w-keepW;for(let x=a;x<e;x++)cut[x]=1}s=-1}}
  const keepIdx=[];for(let w=0;w<loud.length;w++)if(!cut[w])keepIdx.push(w);const o=newBuf(b.numberOfChannels,Math.min(n,keepIdx.length*win));let removed=(loud.length-keepIdx.length)*win/SR;
  for(let c=0;c<b.numberOfChannels;c++){const src=b.getChannelData(c),dst=o.getChannelData(c);let pos=0;keepIdx.forEach(w=>{const a=w*win,e=Math.min(n,a+win);dst.set(src.subarray(a,e),pos);pos+=e-a})}toast(`${removed.toFixed(1)} s Stille entfernt`);return o}))}
/* ---------- Effektliste + Menüs ---------- */
FXL.push(['Amplitude','Lautheit angleichen (LUFS)…',kwMatch],['Amplitude','Hard Limiter…',()=>param('Hard Limiter',[['c','Höchster Pegel (dB)',-1,-20,0],['r','Freigabe (ms)',50,5,500]],p=>applyFx('Hard Limiter',b=>kwLimit(b,p.c,p.r)))],
  ['Filter & EQ','Parametrischer EQ…',kwEQ],['Filter & EQ','De-Esser…',kwDeEss],['Modulation','Chorus…',kwChorus],['Modulation','Flanger…',kwFlanger],['Modulation','Tremolo…',kwTremolo],['Zeit & Tonhöhe','Tonhöhe ändern…',kwPitch],['Zeit & Tonhöhe','Stille entfernen…',kwStrip]);
FXL.sort((a,b)=>{const o=['Amplitude','Filter & EQ','Modulation','Verzögerung & Hall','Zeit & Tonhöhe','Rauschen','Spezial'];const ia=o.indexOf(a[0]),ib=o.indexOf(b[0]);return(ia<0?50:ia)-(ib<0?50:ib)});renderFx();
(()=>{const orig=_menusFn;_menusFn=()=>{const M=orig(),f=n=>M.find(m=>m[0]===n)?.[1];const a=f('Ansicht');if(a)a.push('-',['Lautheit messen (LUFS)…',kwMeasure,'Strg+Alt+L']);return M};_buildMenus()})();
