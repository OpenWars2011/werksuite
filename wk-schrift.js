/* WerkSuite – Schriften mit stufenloser Dicke, Breite und Schräge (variable Schriften).
   Freie Schriften unter der SIL Open Font License, Umrisse mit opentype.js (MIT), Entpacker wawoff2 (MIT). */
(()=>{
const{T,E,datei}=WKMehr;
const F={
 'Roboto Flex':{a:{wght:[100,1000,400],wdth:[25,151,100],slnt:[-10,0,0]},u:'https://cdn.jsdelivr.net/npm/@fontsource-variable/roboto-flex@6.0.1/files/roboto-flex-latin-standard-normal.woff2'},
 'Archivo':{a:{wght:[100,900,400],wdth:[62,125,100]},u:'https://cdn.jsdelivr.net/npm/@fontsource-variable/archivo@6.0.1/files/archivo-latin-standard-normal.woff2'},
 'Mona Sans':{a:{wght:[200,900,400],wdth:[75,125,100]},u:'https://cdn.jsdelivr.net/npm/@fontsource-variable/mona-sans@6.0.1/files/mona-sans-latin-standard-normal.woff2'},
 'Anybody':{a:{wght:[100,900,400],wdth:[50,150,100]},u:'https://cdn.jsdelivr.net/npm/@fontsource-variable/anybody@6.0.1/files/anybody-latin-standard-normal.woff2'},
 'Inter':{a:{wght:[100,900,400]},u:'https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@6.0.1/files/inter-latin-standard-normal.woff2'},
 'Fraunces':{a:{wght:[100,900,400]},u:'https://cdn.jsdelivr.net/npm/@fontsource-variable/fraunces@6.0.2/files/fraunces-latin-standard-normal.woff2'},
 'Recursive':{a:{wght:[300,1000,400],slnt:[-15,0,0]},u:'https://cdn.jsdelivr.net/npm/@fontsource-variable/recursive@6.0.1/files/recursive-latin-standard-normal.woff2'},
 'Grandstander':{a:{wght:[100,900,400]},u:'https://cdn.jsdelivr.net/npm/@fontsource-variable/grandstander@6.0.1/files/grandstander-latin-wght-normal.woff2'},
 'League Gothic':{a:{wdth:[75,100,100]},u:'https://cdn.jsdelivr.net/npm/@fontsource-variable/league-gothic@6.0.1/files/league-gothic-latin-wdth-normal.woff2'}};
const LIB={ot:'https://cdn.jsdelivr.net/npm/opentype.js@2.0.2/dist/opentype.min.mjs',wo:'https://cdn.jsdelivr.net/npm/wawoff2@2.0.1/build/decompress_binding.js'};
const st=document.createElement('style');document.head.append(st);
const css=()=>{st.textContent=Object.entries(F).map(([n,f])=>{const w=f.a.wght,b=f.a.wdth,s=f.a.slnt;return`@font-face{font-family:'${n}';src:url('${f.u}')${f.eigen?'':" format('woff2')"};font-weight:${w?w[0]+' '+w[1]:'1 1000'};${b?`font-stretch:${b[0]}% ${b[1]}%;`:''}font-style:${s?`oblique ${-s[1]}deg ${-s[0]}deg`:'normal'};font-display:swap}`}).join('\n')};css();
/* eigene Schriftdateien bleiben auf dem Gerät */
const db=()=>new Promise((r,j)=>{const q=indexedDB.open('wk-schriften',1);q.onupgradeneeded=()=>q.result.createObjectStore('f');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const horch=[],melde=()=>horch.forEach(f=>f());
const bereit=(async()=>{try{const d=await db();await new Promise(r=>{const q=d.transaction('f').objectStore('f').openCursor();q.onsuccess=()=>{const c=q.result;if(!c)return r();F[c.key]={a:c.value.a,u:URL.createObjectURL(c.value.b),eigen:1};c.continue()};q.onerror=r});css();melde()}catch(e){}})();
let otP=null;const ot=()=>otP||(otP=import(LIB.ot).then(m=>m.default?.parse?m.default:m).catch(e=>{otP=null;throw e}));
let woP=null;/* der Entpacker bekommt sein eigenes „Module“, damit er anderen Bibliotheken nicht in die Quere kommt */
const wo=()=>woP||(woP=(async()=>{const r=await fetch(LIB.wo);if(!r.ok)throw Error('woff2 '+r.status);const q=await r.text();return new Promise((ja,nein)=>{setTimeout(()=>nein(Error('woff2')),20000);const M={onRuntimeInitialized(){ja(b=>{const o=M.decompress(b);if(!o)throw Error('woff2');return o})}};new Function('Module','module','exports','require',q)(M)})})().catch(e=>{woP=null;throw e}));
const auf=new Map();
async function offen(buf){const O=await ot();let u=new Uint8Array(buf);if(u[0]===0x77&&u[3]===0x32){const d=await wo();u=new Uint8Array(d(u))}return O.parse(u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength))}
function font(n){if(!auf.has(n))auf.set(n,(async()=>{await bereit;const r=await fetch(F[n].u).catch(()=>new Promise(r=>setTimeout(r,900)).then(()=>fetch(F[n].u)));if(!r.ok)throw Error('Font '+r.status);return offen(await r.arrayBuffer())})().catch(e=>{auf.delete(n);throw e}));return auf.get(n)}
async function eigene(){const f=await datei('.ttf,.otf,.woff,.woff2');if(!f)return null;const o=await offen(await f.arrayBuffer()),X=o.tables.fvar?.axes||[],a={};for(const x of X)if(['wght','wdth','slnt'].includes(x.tag))a[x.tag]=[x.minValue,x.maxValue,x.defaultValue];const L=o.names||{},nm=[L.fontFamily,L.windows?.fontFamily,L.macintosh?.fontFamily,L.preferredFamily].find(Boolean),n=(nm&&(nm.en||Object.values(nm)[0])||f.name.replace(/\.[^.]+$/,'')).replace(/[^\p{L}\p{N} -]/gu,'');F[n]={a,u:URL.createObjectURL(f),eigen:1};auf.set(n,Promise.resolve(o));css();try{(await db()).transaction('f','readwrite').objectStore('f').put({a,b:f},n)}catch(e){}melde();return n}
/* Text → SVG-Pfad mit genau diesen Achsenwerten */
async function pfad(text,n,achsen,size,zeile=1.2,art='left'){const f=await font(n),A={};for(const[k,v]of Object.entries(F[n].a))A[k]=Math.min(v[1],Math.max(v[0],achsen[k]??v[2]));f.variation?.set?.(A);const Z=text.split('\n'),B=Z.map(t=>{const p=f.getPath(t,0,0,size),b=p.getBoundingBox();return{p,w:t.trim()?b.x2:0}}),m=Math.max(...B.map(b=>b.w));let d='';B.forEach((b,i)=>{const x=art==='center'?(m-b.w)/2:art==='right'?m-b.w:0,y=i*size*zeile;for(const c of b.p.commands){const q=(a,e)=>(c[a]+x).toFixed(2)+' '+(c[e]+y).toFixed(2);d+=c.type==='Z'?'Z':c.type==='C'?`C${q('x1','y1')} ${q('x2','y2')} ${q('x','y')}`:c.type==='Q'?`Q${q('x1','y1')} ${q('x','y')}`:c.type+q('x','y')}});return d}
const NAME={wght:T('Dicke','Weight'),wdth:T('Breite','Width'),slnt:T('Schräge','Slant')};
window.WKVar={F,NAME,bereit,font,pfad,eigene,namen:()=>Object.keys(F),ist:n=>!!F[n],bei:f=>horch.push(f),wahl:(w,alt=[])=>`<optgroup label="${T('Stufenlos','Variable')}">${Object.keys(F).map(n=>`<option ${n===w?'selected':''}>${E(n)}</option>`).join('')}</optgroup>`+(alt.length?`<optgroup label="${T('Fest','Fixed')}">${alt.map(n=>`<option ${n===w?'selected':''}>${E(n)}</option>`).join('')}</optgroup>`:'')};
})();
