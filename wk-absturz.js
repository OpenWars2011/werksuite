/* WerkSuite – Absturzsicherung: Nach einem Absturz ist alles bis zum letzten Klick wieder da, auch der Rückgängig-Verlauf.
   Kurz nach jeder Änderung werden der aktuelle Stand und die NEUEN Schritte des Verlaufs in eine eigene Browser-Datenbank geschrieben („werksuite-absturz“).
   Grosse Teile (Ebenen, Bilder, Ton, PDF) liegen dort nur einmal, auch wenn viele Schritte sie benutzen. Gerechnet wird in einem Hintergrund-Thread.
   Speicher: kopf = Sitzung mit aktuellem Stand und Liste der Schritte, schritt = ein Schritt, teil = grosse Teile, auf = laufende Aufnahmen.
   Jedes Fenster ist eine Sitzung und hält eine Sperre (Web Locks). Fehlt die Sperre und wurde nicht sauber geschlossen, war es ein Absturz. */
(()=>{
const APP=(location.pathname.split('/').pop()||'').replace(/\.html$/,'')||'App',EN=(()=>{try{return localStorage.getItem('wk-lang')==='en'}catch(e){return false}})(),T=(d,e)=>EN?e:d;
const LS={g:k=>{try{return localStorage.getItem('wk-abs-'+k)}catch(e){return null}},s:(k,v)=>{try{localStorage.setItem('wk-abs-'+k,v)}catch(e){}},w:k=>{try{localStorage.removeItem('wk-abs-'+k)}catch(e){}}};
const TAG=864e5,req=q=>new Promise((r,j)=>{q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)}),neuId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
/* ---------- Datenbank ---------- */
let dbP=null;const auf1=()=>new Promise((r,j)=>{const q=(window.WKIDB||indexedDB.open.bind(indexedDB))('werksuite-absturz',1);q.onupgradeneeded=()=>{const d=q.result;d.createObjectStore('kopf',{keyPath:'id'});d.createObjectStore('schritt');d.createObjectStore('teil');d.createObjectStore('auf')};q.onsuccess=()=>{q.result.onversionchange=()=>{q.result.close();dbP=null};q.result.onclose=()=>{dbP=null};r(q.result)};q.onerror=()=>j(q.error)});
/* Direkt nach einem harten Ende sind die Dateien der Datenbank manchmal noch einige Sekunden gesperrt: mehrmals versuchen */
const db=()=>dbP||(dbP=(async()=>{for(let i=0;;i++){try{return await auf1()}catch(e){if(i>9||/Security|InvalidState|Version/.test(e?.name)){dbP=null;throw e}await new Promise(r=>setTimeout(r,200+i*200))}}})());
const tx=async(S,mode,fn,opt)=>{const d=await db();return new Promise((r,j)=>{let t,o;try{t=d.transaction(S,mode,opt)}catch(e){dbP=null;return j(e)}t.oncomplete=()=>r(o);t.onabort=t.onerror=()=>j(t.error||Error('Speicher'));Promise.resolve(fn(n=>t.objectStore(n))).then(x=>o=x,e=>{try{t.abort()}catch(_){}j(e)})})};
const bereich=id=>IDBKeyRange.bound([id],[id,[]]);
/* ---------- Rechnen im Hintergrund (derselbe Code läuft notfalls auch hier) ---------- */
function rechner(){const kennt=new Set();
 const hash=async b=>{if(globalThis.crypto?.subtle)return[...new Uint8Array(await crypto.subtle.digest('SHA-1',b))].map(x=>x.toString(16).padStart(2,'0')).join('');const u=new Uint8Array(b.buffer||b);let h=0xdeadbeef,g=0x41c6ce57;for(let i=0;i<u.length;i++){h=Math.imul(h^u[i],2654435761);g=Math.imul(g^u[i],1597334677)}return(h>>>0).toString(16).padStart(8,'0')+(g>>>0).toString(16).padStart(8,'0')+u.length.toString(16)};
 const eng=async u=>{if(typeof CompressionStream==='undefined')return{d:new Blob([u]),z:0};return{d:await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('gzip'))).blob(),z:1}};
 const roh=async(u,neu,f,art='')=>{const h=art+await hash(u);if(!kennt.has(h)){const x=await(f?f():eng(u));neu.push({h,...x,n:x.d.size});kennt.add(h)}return h};
 return async a=>{const neu=[];if(a.weg){a.weg.forEach(h=>kennt.delete(h));return{}}if(a.kennt){a.kennt.forEach(h=>kennt.add(h));return{}}
  if(a.k==='s'){const E=new TextEncoder(),p=[],L=[];let t=a.v;const re=/data:[\w.+\/-]+;base64,[A-Za-z0-9+\/=]{3000,}/g;for(const m of t.match(re)||[])if(!L.includes(m))L.push(m);const M=new Map();for(const m of L){const h=await roh(E.encode(m),neu);M.set(m,h);p.push(h)}if(L.length)t=t.replace(re,m=>'\u0001'+M.get(m)+'\u0002');const h=await roh(E.encode(t),neu);p.push(h);return{ref:{__a:h,k:'s'},p,neu}}
  /* Ebene (Canvas) und Bilddaten: gleicher Inhalt = gleiches Teil, als PNG */
  if(a.k==='c'||a.k==='i'){const w=a.w||a.bm.width,h=a.h||a.bm.height,off=typeof OffscreenCanvas!=='undefined',lw=()=>{const c=off?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h});return[c,c.getContext('2d',{willReadFrequently:true})]};let c,x,d=a.d;if(a.bm){[c,x]=lw();x.drawImage(a.bm,0,0);a.bm.close?.();d=x.getImageData(0,0,w,h).data}
   const H=await roh(d,neu,async()=>{if(!c){[c,x]=lw();x.putImageData(new ImageData(d,w,h),0,0)}return{d:off?await c.convertToBlob({type:'image/png'}):await new Promise(r=>c.toBlob(r)),z:0}},'p'+w+'x');return{ref:{__a:H,k:a.k,w,h},p:[H],neu}}
  if(a.k==='a'){const p=[];for(const c of a.ch)p.push(await roh(c,neu,async()=>({d:new Blob([c]),z:0})));return{ref:{__a:p[0],k:'a',ch:p,sr:a.sr,n:a.n},p,neu}}
  const H=await roh(a.d,neu);return{ref:{__a:H,k:'b',t:a.t},p:[H],neu}}}
let wk=null,hier=null,wn=0;const W=new Map();
const frag=(a,tr)=>{if(!wk&&!hier){try{wk=new Worker(URL.createObjectURL(new Blob([`const f=(${rechner})();let k=Promise.resolve();onmessage=e=>{const{i,a}=e.data;k=k.then(async()=>{try{postMessage({i,r:await f(a)})}catch(x){postMessage({i,e:String(x)})}})}`],{type:'text/javascript'})));wk.onmessage=e=>{const w=W.get(e.data.i);W.delete(e.data.i);e.data.e?w?.[1](Error(e.data.e)):w?.[0](e.data.r)};wk.onerror=()=>{for(const w of W.values())w[1](Error('Hintergrund'));W.clear()}}catch(e){hier=rechner()}}
 if(hier)return hier(a);return new Promise((r,j)=>{W.set(++wn,[r,j]);try{wk.postMessage({i:wn,a},tr||[])}catch(e){W.delete(wn);j(e)}})};
/* ---------- Einpacken: Baum mit Verweisen auf grosse Teile ---------- */
const teile=new Map(),merk=new WeakMap(),neuT=new Map(); /* teile: h → Grösse, liegt in der Datenbank · merk: unveränderliche Objekte, schon gepackt */
const SPERR=/^(HTML|SVG|CSS|Canvas|Path2D|WebGL|Audio(?!Buffer)|Media|Window|Event)/;
function packe(v,frisch){const P=[],seen=new Set(),art=o=>Object.prototype.toString.call(o).slice(8,-1);
 const teil=(o,mach)=>{const box={};const lebt=frisch&&o instanceof HTMLCanvasElement,da=!lebt&&merk.get(o);if(da&&da.p.every(h=>teile.has(h)||neuT.has(h))){P.push(Promise.resolve({box,...da}));return box}const pr=mach();P.push(pr.then(r=>{for(const x of r.neu||[])neuT.set(x.h,x);if(!lebt)merk.set(o,{ref:r.ref,p:r.p});return{box,ref:r.ref,p:r.p}}));return box};
 const geh=x=>{if(typeof x==='string'){if(x.length<=4096)return x;const box={};P.push(frag({k:'s',v:x}).then(r=>{for(const n of r.neu)neuT.set(n.h,n);return{box,ref:r.ref,p:r.p}}));return box}
  if(x==null||typeof x!=='object')return typeof x==='function'||typeof x==='symbol'?undefined:x;const a=art(x);
  if(a==='HTMLCanvasElement'||a==='OffscreenCanvas'||a==='ImageBitmap'){if(!x.width||!x.height)return null;return teil(x,()=>{const b=createImageBitmap(x);return b.then(bm=>frag({k:'c',bm},[bm]))})}
  if(a==='ImageData')return teil(x,()=>frag({k:'i',d:x.data,w:x.width,h:x.height}));
  if(a==='AudioBuffer')return teil(x,()=>frag({k:'a',ch:[...Array(x.numberOfChannels)].map((_,c)=>x.getChannelData(c)),sr:x.sampleRate,n:x.length}));
  if(ArrayBuffer.isView(x))return x.byteLength<4096?x:teil(x,()=>frag({k:'b',d:x,t:a}));if(a==='ArrayBuffer')return x.byteLength<4096?x:teil(x,()=>frag({k:'b',d:new Uint8Array(x),t:'AB'}));
  if(a==='Array'){if(seen.has(x))return null;seen.add(x);const o=x.map(geh);seen.delete(x);return o}
  if(a==='Object'){if(seen.has(x))return null;seen.add(x);const o={};for(const k of Object.keys(x)){const y=geh(x[k]);if(y!==undefined)o[k]=y}seen.delete(x);return o}
  if(SPERR.test(a))return undefined;return x};
 const baum=geh(v);return{fertig:async()=>{const p=new Set();for(const r of await Promise.all(P)){Object.assign(r.box,r.ref);r.p.forEach(h=>p.add(h))}return{v:baum,p:[...p]}}}}
/* ---------- Auspacken ---------- */
function auspacker(sid){const M=new Map(),TT=new Map(),text=h=>TT.get(h)||(TT.set(h,hol(h).then(b=>b.text())),TT.get(h)),hol=async h=>{const x=await tx(['teil'],'readonly',s=>req(s('teil').get([sid,h])));if(!x)throw Error('Teil fehlt');return x.z?new Response(x.d.stream().pipeThrough(new DecompressionStream('gzip'))).blob():x.d};
 const eins=r=>{const id=r.k+r.t+(r.ch||r.__a);if(!M.has(id))M.set(id,(async()=>{
  if(r.k==='s'){let t=await text(r.__a);const L=[...new Set(t.match(/\u0001[0-9a-f]+\u0002/g)||[])],B=new Map();for(const m of L)B.set(m,await text(m.slice(1,-1)));return L.length?t.replace(/\u0001[0-9a-f]+\u0002/g,m=>B.get(m)):t}
  if(r.k==='c'||r.k==='i'){const im=await createImageBitmap(await hol(r.__a)),c=document.createElement('canvas');c.width=r.w;c.height=r.h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);im.close?.();return r.k==='i'?x.getImageData(0,0,r.w,r.h):c}
  if(r.k==='a'){const b=new AudioBuffer({length:r.n,numberOfChannels:r.ch.length,sampleRate:r.sr});for(let i=0;i<r.ch.length;i++)b.copyToChannel(new Float32Array(await(await hol(r.ch[i])).arrayBuffer()),i);return b}
  const b=await(await hol(r.__a)).arrayBuffer();return r.t==='AB'?b:new globalThis[r.t](b)})().then(o=>{if(o&&typeof o==='object')merk.set(o,{ref:r,p:r.ch||[r.__a]});return o}));return M.get(id)};
 const geh=async x=>{if(x==null||typeof x!=='object')return x;if(x.__a)return eins(x);if(Array.isArray(x)){const o=[];for(const y of x)o.push(y&&typeof y==='object'?await geh(y):y);return o}if(Object.prototype.toString.call(x)==='[object Object]'){const o={};for(const k of Object.keys(x)){const y=x[k];o[k]=y&&typeof y==='object'?await geh(y):y}return o}return x};return geh}
/* ---------- Anbindung der Programme (Namen wie H, hist, layers gehören dem jeweiligen Programm) ---------- */
let letzteFn=null;const hatH=()=>typeof H!=='undefined'&&Array.isArray(H?.u);
/* Stand, solange das Programm selbst noch nichts gemeldet hat (nach dem Start, nach Rückgängig) */
const FN={TextWerk:()=>({html:P.innerHTML,name:docName,m:margins}),TabellenWerk:()=>({book,fileName}),FolienWerk:()=>({deck,fileName}),LayoutWerk:()=>({doc,fileName}),TrickWerk:()=>({doc,fileName}),ProtoWerk:()=>({nodes,startFrame,fileName}),MaterialWerk:()=>({G,fileName,N}),CADWerk:()=>({D,fileName}),KartenWerk:()=>({doc:plain(doc),name:docName}),SpielWerk:()=>({doc,name:docName}),CodeWerk:()=>stand()};
const hf={stapel:()=>[hist,fut],setz(u,r){hist=u;fut=r}};
const STD={cur:()=>{const f=letzteFn||FN[APP];return f?f():null},stapel:()=>hatH()?[H.u,H.r]:[[],[]],setz(u,r){if(hatH()){H.u=u;H.r=r}}};
let leerE=null;
const AD={
 CodeWerk:{...STD,extra(){const o={};if(typeof docs!=='undefined')for(const[n,d]of docs){const g=d.historySize();if(g.undo||g.redo)o[n]={h:d.getHistory(),t:kurz(d.getValue())}}return o}},
 KlangWerk:{...STD,cur:()=>({roh:1,tracks,files,projName})},
 TexturWerk:{cur(){const o={L:layers.map(l=>{const x={id:l.id,type:l.type,name:l.name,visible:l.visible,op:l.op,mat:l.mat};if(l.type==='fill')x.mask=l.mask;else x.cv={...l.cv};return x}),act,model,fileName,brush};const g=WKAbs.geo?.();if(g&&g.k===model)o.geo=g;return o},stapel:()=>[undoSt,redoSt],setz(u,r){undoSt=u;redoSt=r}},
 VektorWerk:{...hf,cur:()=>snapshot(),setz(u,r){hist=u;fut=r}},
 VideoWerk:{...hf,cur:()=>({seq,media:media.map(metaOf),date:Date.now()})},
 MotionWerk:{...hf,cur:()=>({s:snap(),assets:assets.map(a=>({id:a.id,name:a.name,type:a.type,w:a.w,h:a.h,dur:a.dur}))})},
 FotoWerk:{cur:()=>({P:WKAbs.fotos?.()||[]}),stapel:()=>[[],[]],setz(){}},
 PixelWerk:{...hf,selbst:1,leer:()=>!hist.length&&!fut.length&&layers[0]===leerE,start(){leerE=layers[0]},pause:()=>!!(stroking||floatS||xf),
  cur(){const c=window.copyCanvas;let s;try{window.copyCanvas=x=>x;s=snap()}finally{window.copyCanvas=c}return AD.PixelWerk.vor(s)},vor:s=>({...s,sel:s.sel?.mask||null}),
  nach(s){const m=s.sel;let o=null,da=false;Object.defineProperty(s,'sel',{configurable:true,enumerable:true,get(){if(!da){da=true;o=m?makeSel(m,null):null}return o},set(v){da=true;o=v}});return s},
  async zurueck(s){restore(AD.PixelWerk.nach(s));fit();refresh()}},
 PDFWerk:{...hf,selbst:1,leer:()=>!pdf,cur:()=>({bytes,objs,fileName,seite:cur}),async zurueck(s){await loadBytes(s.bytes,s.fileName);objs=JSON.parse(JSON.stringify(s.objs));pages.forEach((_,i)=>drawObjs(i));dirty=true;if(s.seite)gotoPage(Math.min(s.seite,pages.length-1),true);status()}}};
const A=AD[APP]||STD,kurz=t=>{let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))|0;return t.length+':'+h};
/* ---------- Mitschreiben ---------- */
let phase='',phT=0,sid=null,sperre=null,zaehl=0,offen=false,halt=false,laeuft=false,uhr=0,ende=0,luecke=150,nr=0,xAlt=null,letzter='',kappe=25e7,streng=0,kopfDa=false,warnt=false;
const recO=new WeakMap(),recS=new Map(),rec=e=>typeof e==='object'?recO.get(e):recS.get(e),setRec=(e,r)=>typeof e==='object'?recO.set(e,r):recS.set(e,r),alle=new Map();
const leere=()=>{const w=[...teile.keys(),...neuT.keys()];teile.clear();alle.clear();neuT.clear();if(w.length)frag({weg:w}).catch(()=>{})};
const merke=()=>{if(halt)return;zaehl++;plan()};
const plan=()=>{if(uhr||laeuft||!offen||halt)return;uhr=setTimeout(lauf,Math.max(60,ende+luecke-Date.now()))};
const sperren=id=>navigator.locks?new Promise(r=>{navigator.locks.request('wk-abs-'+id,{ifAvailable:true},l=>{if(!l)return r(null);return new Promise(frei=>r(frei))}).catch(()=>r(null))}):Promise.resolve(()=>{});
const sig=()=>{try{const[u,r]=A.stapel();return u.length+'/'+r.length+'/'+(rec(u.at(-1))?.id||'n')+'/'+(rec(r.at(-1))?.id||'n')}catch(e){return''}};
async function lauf(){clearTimeout(uhr);uhr=0;if(laeuft||!offen||halt)return;if(A.pause?.()){ende=Date.now();luecke=250;return plan()}/* solange nur angeboten wird und hier noch nichts getan wurde: keine eigene Sicherung, sie würde die angebotene verdecken */if(angebot&&!kopfDa&&!A.stapel()[0].length)return;laeuft=true;const s0=zaehl,t0=performance.now();let mehr=false;
 try{let leer=false;try{leer=!!A.leer?.()}catch(e){}const roh=leer?null:A.cur();phase='packen';
  if(roh==null){if(kopfDa&&(leer||A.selbst)){await loesche(sid);kopfDa=false;leere()}}
  else{if(!sid){sid=neuId();sperre=await sperren(sid)}
   const st=A.stapel(),u=[...st[0]],r=[...st[1]],pc=packe(roh,true),px=A.extra?packe(A.extra(),true):null,sync=performance.now()-t0,c=await pc.fertig(),x=px&&await px.fertig(),neu=[];
   /* neueste Schritte zuerst; wenn es lange dauert, folgt der Rest im nächsten Durchgang */
   const reihe=[],bis=L=>{const i=L.findLastIndex?L.findLastIndex(e=>rec(e)?.raus):-1;return L.length-1-i},bu=bis(u),br=bis(r);for(let i=1;i<=Math.max(bu,br);i++){if(i<=bu)reihe.push(u[u.length-i]);if(i<=br)reihe.push(r[r.length-i])}
   for(const e of reihe){const q=rec(e);if(q&&(q.raus||alle.has(q.id)))continue;if(neu.length&&performance.now()-t0>sync+250){mehr=true;break}const g=await packe(A.vor?A.vor(e):e).fertig(),z={id:++nr,p:g.p};setRec(e,z);neu.push({...z,v:g.v})}
   /* Platz: der Stand immer, dann so viele Schritte wie passen */
   const gr=h=>teile.get(h)??neuT.get(h)?.n??0,drin=new Set([...c.p,...(x?.p||[])]);let summe=[...drin].reduce((a,h)=>a+gr(h),0);const gut=new Set(),frisch=new Set(neu.map(n=>n.id));let zuU=false,zuR=false;
   for(let i=1;i<=Math.max(u.length,r.length);i++)for(const[L,w]of[[u,0],[r,1]]){if(i>L.length||(w?zuR:zuU))continue;const e=L[L.length-i],q=rec(e);if(!q||q.raus||!(alle.has(q.id)||frisch.has(q.id))){w?zuR=true:zuU=true;continue}const dazu=q.p.filter(h=>!drin.has(h)).reduce((a,h)=>a+gr(h),0);if(summe+dazu>kappe){q.raus=true;w?zuR=true:zuU=true;continue}summe+=dazu;q.p.forEach(h=>drin.add(h));gut.add(q.id)}
   const ids=L=>L.map(e=>rec(e)?.id).filter(i=>gut.has(i)),wegS=[...alle.keys()].filter(i=>!gut.has(i)),wegT=[...teile.keys()].filter(h=>!drin.has(h)),neuP=[...neuT.values()].filter(n=>drin.has(n.h)&&!teile.has(n.h));
   const kopf={id:sid,app:APP,t:Date.now(),seq:s0,name:titel(),u:ids(u),r:ids(r),cur:c.v,x:x?.v||null,nr,p:[...drin]};
   phase='schreiben';phT=Date.now();const dauerhaft=Date.now()-streng>3000;await tx(['kopf','schritt','teil'],'readwrite',s=>{for(const n of neuP)s('teil').put({d:n.d,z:n.z,n:n.n},[sid,n.h]);for(const n of neu)if(gut.has(n.id))s('schritt').put({v:n.v,p:n.p},[sid,n.id]);wegS.forEach(i=>s('schritt').delete([sid,i]));wegT.forEach(h=>s('teil').delete([sid,h]));s('kopf').put(kopf)},{durability:dauerhaft?'strict':'relaxed'});if(dauerhaft)streng=Date.now();
   phase='fertig '+(Date.now()-phT);kopfDa=true;for(const n of neuP)teile.set(n.h,n.n);for(const n of neu)if(gut.has(n.id))alle.set(n.id,1);wegS.forEach(i=>alle.delete(i));wegT.forEach(h=>teile.delete(h));const vergiss=[...wegT,...[...neuT.keys()].filter(h=>!teile.has(h))];neuT.clear();if(vergiss.length)frag({weg:vergiss}).catch(()=>{});
   if(recS.size>200){const L=new Set([...u,...r]);for(const k of recS.keys())if(!L.has(k))recS.delete(k)}
   const ges=performance.now()-t0;luecke=Math.min(5000,Math.max(150,sync*4,ges*.3))}
  letzter=sig()}
 catch(e){for(const h of neuT.keys())frag({weg:[h]}).catch(()=>{});neuT.clear();
  if(/Quota/i.test(e?.name+e?.message)&&kappe>5e6){kappe/=3;mehr=true;luecke=1000}else{console.warn('Absturzsicherung',e);luecke=5000;WKAbs.fehler=String(e?.stack||e);if(!warnt&&/Quota/i.test(e?.name+e?.message)){warnt=true;LS.s('f-'+APP,Date.now());zettel(T('Der Speicher ist voll. Der Rückgängig-Verlauf wird gerade nicht gesichert. Speichere deine Arbeit als Datei.','Storage is full. Undo history is not being saved right now. Save your work as a file.'))}mehr=true}}
 laeuft=false;ende=Date.now();if(mehr||zaehl!==s0)plan()}
const titel=()=>{for(const f of[()=>typeof A.name==='function'&&A.name(),()=>docInfo.name,()=>fileName,()=>docName,()=>projName])try{const n=f();if(typeof n==='string'&&n)return n.slice(0,80)}catch(e){}return''};
const loesche=id=>tx(['kopf','schritt','teil'],'readwrite',s=>{s('kopf').delete(id);s('schritt').delete(bereich(id));s('teil').delete(bereich(id))}).then(()=>{LS.w('z-'+id);LS.w('k-'+id)});
/* ---------- Beim Start: Welche Sitzung gehört hierher? ---------- */
let geholt=false,angebot=null,weitere=0;const funk=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('wk-abs-'+APP):null;funk?.addEventListener('message',e=>{if(e.data?.da&&sid)funk.postMessage({ja:sid})});
async function suche(){let K=await tx(['kopf'],'readonly',s=>req(s('kopf').getAll()));K=K.filter(k=>k.app===APP);const f=+LS.g('f-'+APP)||0,held=async()=>{try{return new Set((await navigator.locks.query()).held.map(l=>l.name))}catch(e){return new Set()}};let G=await held();
 /* Nach einem Neuladen oder Absturz gibt der Browser die alte Sperre manchmal erst später frei. Offene Fenster antworten auf „da?“, alte nicht: auf die wird gewartet */
 let stumm=K.filter(k=>G.has('wk-abs-'+k.id));if(stumm.length&&funk){const da=new Set(),h=e=>{if(e.data?.ja)da.add(e.data.ja)};funk.addEventListener('message',h);funk.postMessage({da:1});await new Promise(r=>setTimeout(r,180));
  for(let i=0;i<60;i++){stumm=stumm.filter(k=>!da.has(k.id)&&G.has('wk-abs-'+k.id));if(!stumm.length)break;await new Promise(r=>setTimeout(r,70));G=await held()}funk.removeEventListener('message',h)}
 const frei=[];for(const k of K){if(G.has('wk-abs-'+k.id))continue;/* eine Notiz von vor der letzten Änderung ist veraltet (localStorage kann nach einem harten Ende einige Sekunden zurückliegen) */k.zu=k.t<=(+LS.g('z-'+k.id)||0)+2000||!navigator.locks;if(k.t<f||Date.now()-k.t>14*TAG)loesche(k.id).catch(()=>{});else frei.push(k)}
 return{frei:frei.sort((a,b)=>b.t-a.t),live:Math.max(0,...K.filter(k=>G.has('wk-abs-'+k.id)).map(k=>k.t))}}
/* Sitzung wieder loslassen, ohne sie zu löschen */
let zuspaet=false;const lass=()=>{const id=sid;sperre?.();sid=sperre=null;kopfDa=false;leere();nr=0;WKAbs.x=null;return id};
async function nimm(k){const l=await sperren(k.id);if(!l)return false;/* nochmals lesen: ein anderes Fenster könnte schneller gewesen sein */let j;try{j=await tx(['kopf'],'readonly',s=>req(s('kopf').get(k.id)))}catch(e){l();throw e}if(!j||zuspaet){l();return false}Object.assign(k,j);sid=k.id;sperre=l;zaehl=(k.seq||0)+(zaehl?1:0);nr=k.nr||0;kopfDa=true;LS.w('z-'+sid);
 const K=await tx(['teil'],'readonly',s=>req(s('teil').getAllKeys(bereich(sid))));for(const[,h]of K)teile.set(h,0);tx(['teil'],'readonly',s=>new Promise(r=>{const q=s('teil').openCursor(bereich(sid));q.onsuccess=()=>{const c=q.result;if(!c)return r();if(teile.has(c.key[1]))teile.set(c.key[1],c.value.n||0);c.continue()}})).catch(()=>{});frag({kennt:[...teile.keys()]}).catch(()=>{});return true}
/* Verlauf im Hintergrund laden, neueste Schritte zuerst; was inzwischen dazukam, bleibt oben */
async function verlauf(k,aus){const U=[],R=[],lies=async(L,Z)=>{for(let i=L.length-1;i>=0;i--){try{const x=await tx(['schritt'],'readonly',s=>req(s('schritt').get([sid,L[i]])));if(!x)break;let e=await aus(x.v);if(A.nach)e=A.nach(e);setRec(e,{id:L[i],p:x.p});alle.set(L[i],1);Z.unshift(e)}catch(e){console.warn('Verlauf',e);break}}};
 await lies(k.u,U);await lies(k.r,R);const[u,r]=A.stapel();A.setz([...U,...u],u.length?r:[...R,...r]);k.schritte=U.length;k.vor=R.length;WKAbs.schritte=U.length}
const versuch=()=>{let v={};try{v=JSON.parse(LS.g('v-'+APP)||'{}')}catch(e){}return Date.now()-(v.t||0)<6e5?v.n||0:0};
const eintritt=/^#(oeffnen|uebergabe|erweiterung)\b/.test(location.hash)||/[?&](kopie|vorlage)=/.test(location.search);
const jetzt=(()=>{try{const j=sessionStorage.getItem('wk-abs-jetzt');sessionStorage.removeItem('wk-abs-jetzt');return j}catch(e){return null}})();
async function hole(){if(geholt)return;geholt=true;let aus,k,cur;const wart=setTimeout(()=>{if(document.body)zettel(T('Deine Arbeit wird geladen …','Loading your work …'),[],30000)},2500);
 try{const{frei,live}=await suche(),ab=frei.filter(q=>!q.zu),wegen=document.wasDiscarded;let w=jetzt?frei.find(q=>q.id===jetzt):null;
  if(!w){if(A.selbst){if(!eintritt)w=ab[0]||(wegen&&frei[0])||null;if(!w&&frei[0])angebot=frei[0]}else w=frei.find(q=>!q.zu||q.t>live)||null}
  if(w&&!w.zu&&!jetzt&&versuch()>=2){angebot=w;w=null}
  for(const q of frei)if(q!==w&&q!==angebot&&q.zu)loesche(q.id).catch(()=>{});
  weitere=ab.filter(q=>q!==w&&q!==angebot).length;
  if(w&&zuspaet){angebot=w;w=null}
  if(w){if(!w.zu){LS.s('v-'+APP,JSON.stringify({n:versuch()+1,t:Date.now()}));setTimeout(()=>LS.w('v-'+APP),8000)}if(!await nimm(w)){if(zuspaet)angebot=w}else{k=w;const id=sid;aus=auspacker(id);WKAbs.x=k.x?await aus(k.x):null;if(+LS.g('k-'+id)>(k.seq||0))cur=undefined;else cur=await aus(k.cur)}}}
 catch(e){console.warn('Absturzsicherung: Laden',e);WKAbs.fehler=String(e?.stack||e);/* nur löschen, was sicher unvollständig ist. Bei einer Störung bleibt alles liegen und wird angeboten */
  const kaputt=/Teil fehlt/.test(WKAbs.fehler);if(k){if(sid===k.id)lass();if(kaputt)loesche(k.id).catch(()=>{});else angebot=k}else if(!kaputt)spaeter();k=null;cur=undefined}
 clearTimeout(wart);document.getElementById('wk-abs')?.remove();return{k,cur,aus}}
/* Datenbank war beim Start gesperrt: später nochmals nachsehen und anbieten */
async function spaeter(){for(let i=0;i<10;i++){await new Promise(r=>setTimeout(r,6000));if(halt||angebot)return;try{const{frei}=await suche(),q=frei.find(x=>!x.zu)||frei[0];if(q){angebot=q;melde(null)}return}catch(e){}}}
const nachher=async({k,aus})=>{if(k)await verlauf(k,aus).catch(e=>console.warn('Verlauf',e));offen=true;letzter=sig();if(zaehl>(k?.seq||0))plan();melde(k)};
/* Programme mit eigenem automatischem Speichern fragen beim Start hier nach dem letzten Stand */
let holP=null;const hol=()=>holP||(holP=(async()=>{const p=hole(),e=await Promise.race([p,new Promise(r=>setTimeout(r,25000))]);
 /* zu spät: Das Programm startet ohne die Sicherung. Sie darf dann nicht überschrieben werden, nur angeboten */
 if(!e){zuspaet=true;if(sid)lass();offen=true;p.then(x=>{if(x?.k)angebot=x.k;melde(null)});return}setTimeout(()=>nachher(e),0);return e.cur??undefined})()).finally(()=>{const p=holP;holP=Promise.resolve(undefined);return p});
addEventListener('load',()=>{if(A.selbst)setTimeout(async()=>{A.start?.();const w=window.render;if(APP==='PixelWerk'&&typeof w==='function')window.render=function(){const r=w.apply(this,arguments);merke();return r};
   const e=await hole();
   /* dauerte das Laden lange und hier wurde schon gearbeitet: nichts überschreiben, nur anbieten */
   if(e?.k&&!A.leer()){angebot=e.k;e.k=null;if(lass())LS.w('v-'+APP);offen=true;merke()}
   if(e?.k&&e.cur)try{await A.zurueck(e.cur)}catch(x){console.warn('Absturzsicherung: Zurückholen',x);WKAbs.fehler=String(x?.stack||x)}if(e)nachher(e)},60);
  else setTimeout(()=>{if(!geholt){geholt=true;offen=true}},8000);
  /* Fangnetz: Änderungen am Verlauf, die niemand gemeldet hat */
  setInterval(()=>{if(offen&&!laeuft&&!uhr&&sig()!==letzter)merke()},1000);
  if(APP==='PDFWerk')for(const t of['pointerup','keyup','change','drop'])addEventListener(t,()=>setTimeout(()=>{if(pdf)merke()},30),true);
  navigator.storage?.estimate?.().then(e=>{if(e?.quota)kappe=Math.max(2e7,Math.min(4e8,(e.quota-e.usage)*.25))}).catch(()=>{})});
/* Sauber geschlossen? Diese Notiz muss sofort geschrieben sein, darum localStorage */
addEventListener('beforeunload',()=>{if(uhr)lauf()});addEventListener('pagehide',()=>{if(sid&&!halt)LS.s('z-'+sid,Date.now());if(uhr)lauf()});addEventListener('pageshow',e=>{if(e.persisted&&sid)LS.w('z-'+sid)});document.addEventListener('visibilitychange',()=>{if(document.hidden&&uhr)lauf()});
/* ---------- Meldungen ---------- */
function zettel(text,knoepfe=[],ms=12000){document.getElementById('wk-abs')?.remove();const d=document.createElement('div');d.id='wk-abs';d.className='ws-noi18n';d.setAttribute('role','status');d.style.cssText='position:fixed;left:50%;bottom:calc(26px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9400;max-width:min(620px,calc(100vw - 24px));width:max-content;box-sizing:border-box;background:#1f1d27;color:#f3f1f8;border:1px solid #57506b;border-radius:12px;padding:11px 12px 11px 16px;box-shadow:0 12px 40px #000a;font:14px/1.45 system-ui,"Segoe UI",sans-serif;display:flex;gap:10px;align-items:center;flex-wrap:wrap;text-align:left';
 const s=document.createElement('span');s.style.cssText='flex:1 1 240px';s.textContent=text;d.append(s);const kn=(t,f,p)=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.style.cssText=`font:600 14px system-ui,"Segoe UI",sans-serif;color:#fff;background:${p?'#7c5cff':'transparent'};border:1px solid ${p?'#7c5cff':'#57506b'};border-radius:8px;padding:7px 13px;min-height:36px;width:auto;height:auto;margin:0;cursor:pointer`;b.onclick=()=>{d.remove();f?.()};d.append(b);return b};
 knoepfe.forEach(([t,f],i)=>kn(t,f,!i));kn('✕').setAttribute('aria-label',T('Schliessen','Close'));document.body.append(d);if(ms)setTimeout(()=>d.remove(),ms);return d}
const wieder=id=>{try{sessionStorage.setItem('wk-abs-jetzt',id)}catch(e){}halt=true;location.reload()},wann=t=>{const m=Math.round((Date.now()-t)/6e4);return m<2?T('gerade eben','just now'):m<60?T(`vor ${m} Minuten`,`${m} minutes ago`):m<1440?T(`vor ${Math.round(m/60)} Std.`,`${Math.round(m/60)} h ago`):new Date(t).toLocaleDateString(EN?'en-GB':'de-CH')};
function melde(k){const mehr=weitere?[[weitere>1?T(`${weitere} weitere Fenster öffnen`,`Open ${weitere} more windows`):T('Zweites Fenster öffnen','Open the second window'),()=>{for(let i=0;i<weitere;i++)window.open(location.pathname,'_blank')}]]:[],n=k?.schritte||0;
 if(k&&!k.zu&&!document.wasDiscarded){zettel(n?T(`Das Programm wurde unerwartet beendet. Deine Arbeit ist wieder da, auch ${n===1?'ein Schritt':n+' Schritte'} zum Rückgängigmachen.`,`The app closed unexpectedly. Your work is back, including ${n===1?'one undo step':n+' undo steps'}.`):T('Das Programm wurde unerwartet beendet. Deine Arbeit ist wieder da.','The app closed unexpectedly. Your work is back.'),mehr);return}
 if(angebot){const a=angebot,s=a.u.length,nm=a.name?(EN?`“${a.name}”`:`„${a.name}“`):T('der letzten Arbeit','your last work');const d=zettel(a.zu?T(`Weiter an ${nm}? Zuletzt bearbeitet ${wann(a.t)}${s?`, mit ${s===1?'einem Schritt':s+' Schritten'} zum Rückgängigmachen`:''}.`,`Continue with ${nm}? Last edited ${wann(a.t)}${s?`, with ${s===1?'one undo step':s+' undo steps'}`:''}.`):T(`${a.name?nm:'Deine letzte Arbeit'} wurde nach einem Absturz gesichert.`,`${a.name?nm:'Your last work'} was saved after a crash.`),[[a.zu?T('Weiterarbeiten','Continue'):T('Zurückholen','Bring back'),()=>eintritt?(()=>{try{sessionStorage.setItem('wk-abs-jetzt',a.id)}catch(e){}window.open(location.pathname,'_blank');try{sessionStorage.removeItem('wk-abs-jetzt')}catch(e){}})():wieder(a.id)]],30000);
  /* wer schon losarbeitet, braucht das Angebot nicht mehr */const anf=A.stapel()[0].length;const i=setInterval(()=>{if(!d.isConnected)return clearInterval(i);if(A.stapel()[0].length>anf){d.remove();clearInterval(i)}},700);return}
 if(mehr.length)zettel(T('Von einem Absturz ist noch ein weiteres Fenster gesichert.','Another window is still saved from a crash.'),mehr,20000)}
/* ---------- Laufende Aufnahmen: jede Sekunde auf die Platte ---------- */
const auf={neu(typ){const id=neuId();let n=0,frei=null,kette=Promise.resolve();sperren('a'+id).then(f=>frei=f);const w=f=>kette=kette.then(f).catch(e=>console.warn('Aufnahme sichern',e));w(()=>tx(['auf'],'readwrite',s=>s('auf').put({app:APP,typ,t:Date.now()},[id])));return{id,teil(b){const i=n++;w(()=>tx(['auf'],'readwrite',s=>s('auf').put({b,t:Date.now()},[id,i])))},weg(){w(()=>tx(['auf'],'readwrite',s=>s('auf').delete(bereich(id))));w(()=>frei?.())}}},
 async reste(){const R=[];try{const K=await tx(['auf'],'readonly',s=>req(s('auf').getAllKeys())),G=new Set(navigator.locks?(await navigator.locks.query()).held.map(l=>l.name):[]);for(const k of K){if(k.length!==1||G.has('wk-abs-a'+k[0]))continue;const id=k[0],m=await tx(['auf'],'readonly',s=>req(s('auf').get(k)));if(m.app!==APP)continue;const weg=()=>tx(['auf'],'readwrite',s=>s('auf').delete(bereich(id)));const B=[];for(let i=0;;i++){const b=await tx(['auf'],'readonly',s=>req(s('auf').get([id,i])));if(!b)break;B.push(b.b);m.bis=b.t}if(!B.length||Date.now()-m.t>14*TAG){weg();continue}R.push({b:new Blob(B,{type:m.typ}),typ:m.typ,t:m.t,sek:Math.round((m.bis-m.t)/1000),weg})}}catch(e){console.warn('Aufnahmen',e)}return R}};
/* ---------- Schnittstelle ---------- */
window.WKAbs={merke,hol,auf,zettel,
 nachRueck(){const f=letzteFn||FN[APP];if(f&&typeof autosave==='function'&&typeof KEY!=='undefined')autosave(KEY,f);else merke()},
 x:null,schritte:0,
 auto(fn){letzteFn=fn;merke()},
 kv(){if(sid)LS.s('k-'+sid,zaehl)},
 /* ein anderer Teil der WerkSuite hat den gespeicherten Stand ersetzt: dann gilt dieser */
 fremd(app=APP){LS.s('f-'+app,Date.now()+1);if(app===APP)halt=true},
 cm(n,d){const x=WKAbs.x?.[n];if(!x)return;delete WKAbs.x[n];try{if(x.t===kurz(d.getValue()))d.setHistory(x.h)}catch(e){}},
 _:{lauf,kappe:n=>{kappe=n},cur:()=>JSON.stringify(A.cur(),(k,v)=>k==='date'?undefined:v instanceof HTMLCanvasElement?v.width+'x'+v.toDataURL().length+kurz(v.toDataURL()):v instanceof AudioBuffer?'ton'+v.length+kurz(Array.from(v.getChannelData(0).slice(0,2000),x=>x.toFixed(4)).join()):v instanceof Uint8Array?'u8'+v.length:v),stapel:()=>A.stapel().map(l=>l.length),stand:()=>({phase,sid,seq:zaehl,offen,laeuft,uhr:!!uhr,schritte:alle.size,teile:teile.size,bytes:[...teile.values()].reduce((a,b)=>a+b,0),luecke,kopfDa,kappe}),ruhig:async()=>{for(let i=0;i<400&&(uhr||laeuft||!offen);i++)await new Promise(r=>setTimeout(r,25));return!uhr&&!laeuft}}};
})();
