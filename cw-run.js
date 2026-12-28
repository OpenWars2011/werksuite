/* CodeWerk – Ausführen: Web-Vorschau und Python laufen in einem abgeschotteten Rahmen (sandbox ohne same-origin).
   Der Code hat dadurch keinen Zugriff auf die WerkSuite, deine Dateien oder deine Lizenz.
   Web: Dateien werden zu einer Seite zusammengesetzt, mit Zeilenkarte für Fehlermeldungen und Schutz vor Endlosschleifen.
   Python: Pyodide in einem Worker, mit input(), turtle und matplotlib. */
const CWRun=(()=>{
const PYV='0.29.0',PYB=`https://cdn.jsdelivr.net/pyodide/v${PYV}/full/`,ACORN='https://cdnjs.cloudflare.com/ajax/libs/acorn/8.14.0/acorn.min.js';
const b64=s=>{const u=new TextEncoder().encode(s);let r='';for(let i=0;i<u.length;i+=32768)r+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(r)};
const MIME={html:'text/html',htm:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',json:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',ico:'image/x-icon',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm',ts:'text/javascript',tsx:'text/javascript',jsx:'text/javascript',txt:'text/plain',md:'text/plain',csv:'text/csv',py:'text/plain',woff2:'font/woff2',ttf:'font/ttf'};
const ext=n=>(/\.([a-z0-9]+)$/i.exec(n)||[])[1]?.toLowerCase()||'',mime=n=>MIME[ext(n)]||'application/octet-stream';
const dataURL=f=>f.b64!=null?`data:${mime(f.n)};base64,${f.b64}`:`data:${mime(f.n)};base64,${b64(f.t)}`;
/* Pfad relativ zur Seite auflösen */
const aufl=(u,von='')=>{u=String(u).split(/[?#]/)[0];if(!u||/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u))return null;const p=u[0]==='/'?[]:von.split('/').slice(0,-1);try{u=decodeURIComponent(u)}catch(e){}for(const t of u.split('/')){if(t==='..')p.pop();else if(t&&t!=='.')p.push(t)}return p.join('/')};
/* ---------- TypeScript und JSX: Babel übersetzt, die Zeilennummern bleiben gleich ---------- */
const BABEL='https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.26.4/babel.min.js',IST_TS=/\.(tsx?|jsx)$/i,BRAUCHT=/type\s*=\s*["']?text\/(babel|typescript|jsx)/i;let kompFehler=[];const KC=new Map();
const braucht=fs=>fs.some(f=>f.t!=null&&(IST_TS.test(f.n)||/\.html?$/i.test(f.n)&&BRAUCHT.test(f.t)));
async function bereite(fs){if(window.Babel||!braucht(fs))return;await loadLib(BABEL)}
function komp(t,n){const k=n+'\0'+t;if(KC.has(k))return KC.get(k);if(!window.Babel){kompFehler.push({n,zeile:0,text:'Der Übersetzer für TypeScript ist nicht geladen (Internet nötig)'});return''}try{const r=Babel.transform(t,{filename:n.replace(/\.html?$/i,'.tsx'),presets:[['react',{runtime:'classic'}],['typescript',{allExtensions:true,isTSX:!/\.ts$/i.test(n)}]],retainLines:true,sourceType:'unambiguous',compact:false,comments:false}).code;if(KC.size>200)KC.clear();KC.set(k,r);return r}catch(e){const m=/\((\d+):(\d+)\)/.exec(e.message);kompFehler.push({n,zeile:e.loc?.line||+(m||[])[1]||1,text:e.message.split('\n')[0].replace(/^[^:]*:\s*/,'').replace(/\s*\(\d+:\d+\)$/,'')});return''}}
/* ---------- Schutz vor Endlosschleifen: in jede Schleife kommt eine Zeitprüfung (gleiche Zeile, damit Zeilennummern stimmen) ---------- */
function schutz(code,modul,ab=0){if(!window.acorn)return code;let A;try{A=acorn.parse(code,{ecmaVersion:'latest',sourceType:modul?'module':'script',allowReturnOutsideFunction:false,locations:true})}catch(e){return code}const ins=[];(function geh(n){if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(geh);return}if(/^(For|While|DoWhile|ForIn|ForOf)Statement$/.test(n.type)){const g=`__wkg(${n.loc.start.line+ab});`;if(n.body.type==='BlockStatement')ins.push([n.body.start+1,g]);else ins.push([n.body.start,'{'+g],[n.body.end,'}'])}for(const k in n)if(k!=='loc'&&k!=='type')geh(n[k])})(A.body);ins.sort((a,b)=>b[0]-a[0]);let s=code;for(const [i,t] of ins)s=s.slice(0,i)+t+s.slice(i);return s}
function pruefeJS(code,modul){if(!window.acorn)return null;try{acorn.parse(code,{ecmaVersion:'latest',sourceType:modul?'module':'script'});return null}catch(e){return{zeile:e.loc?.line||1,sp:e.loc?.column||0,text:e.message.replace(/ \(\d+:\d+\)$/,'')}}}
/* ---------- Laufzeit in der Vorschau (eine Zeile, damit die Zeilenkarte stimmt) ---------- */
function laufzeit(S){const P=window.parent,post=o=>P.postMessage({cw:1,...o},'*');
 const zeig=(v,d=0,seen=[])=>{const t=typeof v;if(v===null)return'null';if(t==='string')return d?JSON.stringify(v.length>400?v.slice(0,400)+'…':v):v;if(t==='function')return'ƒ '+(v.name||'(anonym)')+'()';if(t==='bigint')return v+'n';if(t==='symbol'||t!=='object')return String(v);if(seen.includes(v))return'[Kreis]';try{if(v instanceof Error)return v.stack?String(v).slice(0,600):String(v);if(v instanceof Date)return d?v.toISOString():String(v);if(v instanceof RegExp)return String(v);if(v.nodeType===1){const c=v.cloneNode(false).outerHTML;return c.length>200?c.slice(0,200)+'…':c}if(v.nodeType)return v.nodeName;const s=[...seen,v];if(d>3)return Array.isArray(v)?`Array(${v.length})`:'{…}';if(Array.isArray(v)||ArrayBuffer.isView(v)&&v.length!=null){const a=[...v].slice(0,100).map(x=>zeig(x,d+1,s));return(Array.isArray(v)?'':v.constructor.name)+'['+a.join(', ')+(v.length>100?`, … ${v.length-100} weitere`:'')+']'}if(v instanceof Map)return`Map(${v.size}) {`+[...v].slice(0,50).map(([k,x])=>zeig(k,d+1,s)+' => '+zeig(x,d+1,s)).join(', ')+'}';if(v instanceof Set)return`Set(${v.size}) {`+[...v].slice(0,50).map(x=>zeig(x,d+1,s)).join(', ')+'}';if(v instanceof Promise)return'Promise {}';const k=Object.keys(v),n=v.constructor?.name;return(n&&n!=='Object'?n+' ':'')+'{'+k.slice(0,60).map(q=>(/^[\w$]+$/.test(q)?q:JSON.stringify(q))+': '+zeig(v[q],d+1,s)).join(', ')+(k.length>60?', …':'')+'}'}catch(e){return'[Objekt]'}};
 const ort=()=>{const m=[...String(new Error().stack).matchAll(/about:srcdoc:(\d+):\d+/g)];return m.length?+m[m.length-1>=2?2:m.length-1][1]:0};let n=0;
 for(const l of ['log','info','warn','error','debug']){const o=console[l];console[l]=(...a)=>{o.apply(console,a);if(n++>3000){if(n===3002)post({t:'log',l:'warn',s:'Zu viele Ausgaben – die Konsole pausiert.',z:0});return}let s;if(typeof a[0]==='string'&&/%[sdifoOc]/.test(a[0])){let i=1;s=a[0].replace(/%([sdifoOc%])/g,(m,c)=>c==='%'?'%':c==='c'?(i++,''):i<a.length?zeig(a[i++]):m);s=[s,...a.slice(i).map(x=>zeig(x))].join(' ')}else s=a.map(x=>zeig(x)).join(' ');post({t:'log',l,s:s.slice(0,20000),z:ort()})}}
 setInterval(()=>n=0,1000);console.table=d=>{try{const r=Array.isArray(d)?d:Object.values(d),k=[...new Set(r.flatMap(x=>x&&typeof x==='object'?Object.keys(x):['Wert']))].slice(0,20);post({t:'table',k,r:r.slice(0,200).map(x=>k.map(q=>x&&typeof x==='object'?zeig(x[q]):zeig(x)))})}catch(e){console.log(d)}};console.clear=()=>post({t:'clear'});console.assert=(b,...a)=>{if(!b)console.error('Prüfung fehlgeschlagen:',...a)};const T={};console.time=(k='')=>T[k]=performance.now();console.timeEnd=(k='')=>{if(T[k])console.log(`${k||'Zeit'}: ${(performance.now()-T[k]).toFixed(1)} ms`)};
 addEventListener('error',e=>{if(e.target!==window&&e.target?.tagName){post({t:'log',l:'error',s:`${e.target.tagName.toLowerCase()} konnte nicht geladen werden: ${String(e.target.src||e.target.href||'').slice(0,200)}`,z:0});return}post({t:'err',s:e.message,z:e.filename==='about:srcdoc'?e.lineno:0,f:e.filename==='about:srcdoc'?'':e.filename})},true);
 addEventListener('unhandledrejection',e=>{const m=/about:srcdoc:(\d+)/.exec(e.reason?.stack||'');post({t:'err',s:'Nicht abgefangen (Promise): '+zeig(e.reason).split('\n')[0],z:m?+m[1]:0})});
 let st=0,c=0;window.__wkg=z=>{if(++c%2000&&st)return;const t=performance.now();if(!st){st=t;setTimeout(()=>st=0);return}if(t-st>4000){st=0;throw new Error(`Endlosschleife gestoppt (Schleife in Zeile ${z} lief über 4 Sekunden)`)}};
 if(S.app)window.prompt=(m='',d='')=>{const x=new XMLHttpRequest();x.open('POST','app://werksuite/__frage',false);x.send(JSON.stringify({m:String(m),d:String(d)}));return JSON.parse(x.responseText)};
 for(const f of ['alert','prompt','confirm']){const o=window[f].bind(window);window[f]=(...a)=>{const r=o(...a);st=0;return r}}
 const sp=(name,init,merk)=>{const D=new Map(Object.entries(init||{})),w=()=>merk&&post({t:'speicher',d:Object.fromEntries(D)}),o={getItem:k=>D.has(String(k))?D.get(String(k)):null,setItem:(k,v)=>{D.set(String(k),String(v));w()},removeItem:k=>{D.delete(String(k));w()},clear:()=>{D.clear();w()},key:i=>[...D.keys()][i]??null};const p=new Proxy(o,{get:(t,k)=>k==='length'?D.size:k in t?t[k]:D.get(String(k)),set:(t,k,v)=>{t.setItem(k,v);return true},deleteProperty:(t,k)=>{t.removeItem(k);return true},ownKeys:()=>[...D.keys()],getOwnPropertyDescriptor:(t,k)=>D.has(k)?{value:D.get(k),enumerable:true,configurable:true}:undefined});try{Object.defineProperty(window,name,{value:p,configurable:true})}catch(e){}};sp('localStorage',S.speicher,true);sp('sessionStorage',{},false);
 const F=S.dateien,nm=u=>{u=String(u).split(/[?#]/)[0].replace(/^(about:srcdoc)?\/?/,'').replace(/^\.\//,'');return F[u]?u:null},of=window.fetch;window.fetch=(u,o)=>{const k=typeof u==='string'?nm(u):null;return k?of(F[k]):of(u,o)};
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a)return;const h=a.getAttribute('href');if(h[0]==='#'){e.preventDefault();const z=h.length>1&&document.getElementById(decodeURIComponent(h.slice(1)));z?z.scrollIntoView({behavior:'smooth'}):h==='#'&&scrollTo(0,0);return}if(!/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(h)){e.preventDefault();post({t:'seite',u:h})}else if(/^https?:/i.test(h)&&!a.target)a.target='_blank'});
 addEventListener('message',e=>{if(e.source!==P)return;if(e.data?.cw==='pruef'){let ok=false;try{ok=!!(0,eval)(e.data.code)}catch(x){}post({t:'pruef',ok,i:e.data.i});return}if(e.data?.cw!=='eval')return;try{const r=(0,eval)(e.data.code);if(r instanceof Promise)r.then(x=>post({t:'log',l:'erg',s:zeig(x,1),z:0}),x=>post({t:'err',s:String(x),z:0}));else post({t:'log',l:'erg',s:zeig(r,1),z:0})}catch(x){post({t:'err',s:String(x),z:0})}});addEventListener('DOMContentLoaded',()=>post({t:'bereit',titel:document.title}))}
/* ---------- Dateien zu einer Seite zusammensetzen ---------- */
function bauWeb(files,haupt,{lauf=true,speicher={}}={}){kompFehler=[];const orig=files;files=files.map(f=>f.t!=null&&IST_TS.test(f.n)?{n:f.n,t:komp(f.t,f.n)}:f);const by=n=>n==null?undefined:files.find(f=>f.n===n),byM=n=>{if(n==null)return;for(const e of ['','.ts','.tsx','.js','.jsx','.mjs','/index.ts','/index.tsx','/index.js','/index.jsx']){const f=by(n+e);if(f)return f}const m=/^(.*)\.jsx?$/.exec(n);return m&&(by(m[1]+'.ts')||by(m[1]+'.tsx'))},H=by(haupt);if(!H)throw new Error('Datei fehlt: '+haupt);const st=[],add=(t,f,z)=>st.push({t,f,z}),zu=t=>t.replace(/<\/(script)/gi,'<\\/$1'),fehlt=new Set();
 const cssIn=(t,von)=>t.replace(/@import\s+(?:url\()?["']?([^"')]+)["']?\)?\s*;/gi,(m,u)=>{const f=by(aufl(u,von));return f?cssIn(f.t,f.n).replace(/\n/g,' '):m}).replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi,(m,q,u)=>{const f=by(aufl(u,von));return f?`url("${dataURL(f)}")`:m});
 const mod={};const modURL=(n,seen=[])=>{if(mod[n])return mod[n];if(seen.includes(n))throw new Error('Module rufen sich im Kreis auf: '+[...seen,n].join(' → '));const f=by(n);return mod[n]=`data:text/javascript;base64,${b64(modCode(f.t,n,[...seen,n])+`\n//# sourceURL=${n}`)}`},modCode=(t,von,seen=[])=>t.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"']+)\2/g,(m,a,q,u)=>{const n=/^[.\/]/.test(u)?aufl(u,von):null,f=n&&byM(n);if(f&&/\.css$/i.test(f.n))return a.startsWith('import')?`${a}${q}data:text/javascript,${encodeURIComponent('const s=document.createElement("style");s.textContent='+JSON.stringify(f.t)+';document.head.append(s)').replace(/'/g,'%27')}${q}`:m;if(f&&!/\.(m?js|tsx?|jsx|json)$/i.test(f.n))return a+q+'data:text/javascript;base64,'+b64('export default '+JSON.stringify(dataURL(f)))+q;if(f&&/\.json$/i.test(f.n))return a+q+'data:text/javascript;base64,'+b64('export default '+f.t)+q;return f?a+q+modURL(f.n,seen)+q:m});
 /* HTML in Stücke zerlegen; ausgetauschte Tags behalten ihre Zeilenumbrüche am Ende */
 const T=H.t,re=/<link\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<(?:img|source|video|audio|input|image|use|track|embed)\b[^>]*>|<!--[\s\S]*?-->/gi;let p=0,m,z=1;const attr=(s,a)=>{const r=new RegExp(`\\b${a}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,'i').exec(s);return r?r[1]??r[2]??r[3]:null},nl=s=>(s.match(/\n/g)||[]).length,spaet=[];
 const plain=t=>{add(t,H.n,z);z+=nl(t)};const inl=(t)=>t.replace(/\bstyle\s*=\s*"([^"]*url\([^"]*)"/gi,(q,c)=>`style="${cssIn(c,H.n).replace(/"/g,"'")}"`);
 while(m=re.exec(T)){plain(inl(T.slice(p,m.index)));const s=m[0];p=re.lastIndex;let ers=null;if(/^<link/i.test(s)){const h=attr(s,'href'),f=by(aufl(h||'',H.n)),rel=(attr(s,'rel')||'').toLowerCase();if(f&&rel.includes('stylesheet')){add('<style data-datei="'+f.n.replace(/"/g,'')+'">',H.n,z);add(cssIn(f.t,f.n).replace(/<\/style/gi,'<\\/style'),f.n,1);add('</style>'+'\n'.repeat(0),H.n,z);z+=nl(s);continue}if(f&&/icon/.test(rel))ers=s.replace(h,dataURL(f));else if(!f&&h&&aufl(h,H.n)!=null&&rel.includes('stylesheet'))fehlt.add(h)}
  else if(/^<script/i.test(s)){let kopf=/^<script\b[^>]*>/i.exec(s)[0];const roh=kopf.length,src=attr(kopf,'src'),typ=(attr(kopf,'type')||'').toLowerCase(),babel=/^text\/(babel|typescript|jsx)$/.test(typ),istM=typ==='module'||/data-type\s*=\s*["']module/i.test(kopf),js=!typ||istM||babel||/javascript/.test(typ);if(babel)kopf=kopf.replace(/\stype\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i,istM?' type="module"':'');if(src!=null){const f=byM(aufl(src,H.n));if(f){const rein=kopf.replace(/\s(?:src|defer|async|integrity|crossorigin)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi,''),code=zu(lauf?schutz(istM?modCode(f.t,f.n,[f.n]):f.t,istM):istM?modCode(f.t,f.n,[f.n]):f.t),L=[[rein,H.n,z],[code.endsWith('\n')?code:code+'\n',f.n,1],['</script>',H.n,z]];if(/\s(defer|async)\b/i.test(kopf)&&!istM)spaet.push(...L);else L.forEach(x=>add(...x));z+=nl(s);continue}if(aufl(src,H.n)!=null)fehlt.add(src)}else if(js){let code=s.slice(roh).replace(/<\/script\s*>$/i,'');if(babel){const v=kompFehler.length;code=komp(code,H.n);for(const e of kompFehler.slice(v))e.zeile+=z-1+nl(s.slice(0,roh))}add(kopf,H.n,z);z+=nl(kopf);add(lauf?schutz(istM?modCode(code,H.n):code,istM,z-1):istM?modCode(code,H.n):code,H.n,z);z+=nl(code);add('</script>',H.n,z);continue}}
  else if(/^<style/i.test(s))ers=cssIn(s,H.n);else if(!/^<!--/.test(s)){ers=s;for(const a of ['src','poster','href','xlink:href']){const u=attr(s,a),f=u&&by(aufl(u,H.n));if(f)ers=ers.replace(u,()=>dataURL(f));else if(u&&a==='src'&&aufl(u,H.n)!=null)fehlt.add(u)}ers=inl(ers)}
  if(ers!=null){add(ers,H.n,z);z+=nl(s)}else plain(s)}plain(inl(T.slice(p)));
 if(spaet.length){let i=st.length-1;while(i>=0&&!/<\/body\s*>/i.test(st[i].t))i--;const L=spaet.map(([t,f,q])=>({t,f,z:q}));if(i<0)st.push(...L);else{const x=st[i],k=x.t.search(/<\/body\s*>/i),a=x.t.slice(0,k);st.splice(i,1,{...x,t:a},...L,{...x,t:x.t.slice(k),z:x.z+nl(a)})}}
 if(lauf){const D={};orig.forEach(f=>{if((f.b64||f.t).length<3e6)D[f.n]=dataURL(f)});const S=JSON.stringify({speicher,dateien:D,app:!!window.wkApp}).replace(/</g,'\\u003c').replace(/\u2028|\u2029/g,''),rt=`<script>(${laufzeit.toString().replace(/\n\s*/g,' ').replace(/<\/script/gi,'<\\/script')})(${S})</script>`;const i=st.findIndex(x=>x.f===H.n&&/<head\b[^>]*>/i.test(x.t)),j=i<0?st.findIndex(x=>x.f===H.n&&/<html\b[^>]*>/i.test(x.t)):i,k=j<0?st.findIndex(x=>/<!doctype[^>]*>/i.test(x.t)):j;if(k<0)st.unshift({t:rt,f:H.n,z:1});else{const x=st[k],q=(i>=0?/<head\b[^>]*>/i:j>=0?/<html\b[^>]*>/i:/<!doctype[^>]*>/i).exec(x.t),e=q.index+q[0].length;st.splice(k,1,{...x,t:x.t.slice(0,e)+rt+x.t.slice(e)})}}
 let html='',line=1;const karte=[];for(const x of st){karte.push([line,x.f,x.z]);html+=x.t;line+=nl(x.t)}
 return{html,fehlt:[...fehlt],kompFehler,ort:l=>{let b=null;for(const k of karte){if(k[0]>l)break;b=k}return b?{n:b[1],zeile:l-b[0]+b[2]}:null}}}
/* ---------- Python ---------- */
const TURTLE=String.raw`
import math as _m, js as _js, json as _j, heapq as _h, time as _t
from pyodide.ffi import run_sync as _rs, can_run_sync as _cs
_jB=lambda:_js.__wkBild()
_jS=lambda:_js.__wkBereit()
_jW=lambda w:_js.__wkWarte(w)
_buf=[];_N=[0];_S={'tr':1,'keys':{},'click':None,'timer':[],'n':0,'mode':'standard','cm':1.0,'w':600,'h':600}
def _e(*a):
    _buf.append(a)
    if len(_buf)>=(1 if _S['tr'] else 4000): _flush()
def _flush():
    if _buf: _js.__wkTurtle(_j.dumps(_buf)); _buf.clear()
def _col(a):
    if len(a)==3: a=(a,)
    c=a[0]
    if isinstance(c,(tuple,list)):
        k=255 if _S['cm']==1.0 else 1
        return '#%02x%02x%02x'%tuple(max(0,min(255,int(round(v*k)))) for v in c)
    return str(c)
class Vec2D(tuple):
    def __new__(c,x,y): return tuple.__new__(c,(x,y))
    def __add__(s,o): return Vec2D(s[0]+o[0],s[1]+o[1])
    def __sub__(s,o): return Vec2D(s[0]-o[0],s[1]-o[1])
    def __mul__(s,o): return s[0]*o[0]+s[1]*o[1] if isinstance(o,tuple) else Vec2D(s[0]*o,s[1]*o)
    def __abs__(s): return _m.hypot(*s)
class TurtleGraphicsError(Exception): pass
class Terminator(Exception): pass
class Turtle:
    def __init__(s,shape='classic',undobuffersize=0,visible=True):
        s._id=_N[0];_N[0]+=1;s._x=s._y=0.0;s._a=90.0 if _S['mode']=='logo' else 0.0;s._d=True;s._w=1;s._pc='black';s._fc='black';s._sp=3;s._v=visible;s._sh=shape;s._f=None;s._full=360.0;s._sz=1.0
        s._st()
        if s not in _T: _T.append(s)
    def _st(s): _e('t',s._id,s._x,s._y,s._a,int(s._v),s._sh,s._pc,s._fc,s._sp,s._sz)
    def _go(s,x,y):
        x=float(x);y=float(y);_e('l',s._id,s._x,s._y,x,y,int(s._d),s._pc,s._w,s._sp);s._x=x;s._y=y
        if s._f is not None: s._f.append((x,y))
    def forward(s,d): r=_m.radians(s._a);s._go(s._x+_m.cos(r)*d,s._y+_m.sin(r)*d)
    def backward(s,d): s.forward(-d)
    def right(s,a): s._r(-a)
    def left(s,a): s._r(a)
    def _r(s,a): a=a*360/s._full;b=s._a;s._a=(s._a+a)%360;_e('r',s._id,b,a,s._sp)
    def goto(s,x,y=None):
        if y is None: x,y=x
        s._go(x,y)
    def teleport(s,x=None,y=None,*,fill_gap=False):
        d=s._d;s._d=False;s._go(s._x if x is None else x,s._y if y is None else y);s._d=d
    def setx(s,x): s._go(x,s._y)
    def sety(s,y): s._go(s._x,y)
    def setheading(s,a):
        z=(90-a*360/s._full) if _S['mode']=='logo' else a*360/s._full
        d=(z-s._a+180)%360-180;b=s._a;s._a=z%360;_e('r',s._id,b,d,s._sp)
    def home(s): s._go(0,0);s.setheading(0)
    def circle(s,radius,extent=None,steps=None):
        ext=s._full if extent is None else extent;ext=ext*360/s._full
        if steps is None: steps=int(min(11+abs(radius)/6.0,59.0)*abs(ext)/360)+1
        w=ext/steps;w2=w/2;l=2.0*radius*_m.sin(_m.radians(w2))
        if radius<0: l,w,w2=-l,-w,-w2
        sp=s._sp;s._a+=w2
        for i in range(steps): s.forward(l);s._a+=w
        s._a=(s._a-w2)%360;s._st()
    def dot(s,size=None,*c):
        if size is not None and not isinstance(size,(int,float)): c=(size,)+c;size=None
        _e('d',s._id,s._x,s._y,size or max(s._w+4,2*s._w),_col(c) if c else s._pc)
    def stamp(s): _e('s',s._id);return s._id
    def write(s,arg,move=False,align='left',font=('Arial',8,'normal')): _e('w',s._id,s._x,s._y,str(arg),align,str(font[0]),font[1] if len(font)>1 else 8,' '.join(map(str,font[2:])),s._pc)
    def penup(s): s._d=False
    def pendown(s): s._d=True
    def isdown(s): return s._d
    def pensize(s,w=None):
        if w is None: return s._w
        s._w=w
    def pencolor(s,*c):
        if not c: return s._pc
        s._pc=_col(c);s._st()
    def fillcolor(s,*c):
        if not c: return s._fc
        s._fc=_col(c);s._st()
    def color(s,*c):
        if not c: return (s._pc,s._fc)
        if len(c)==2: s._pc=_col((c[0],));s._fc=_col((c[1],))
        else: s._pc=s._fc=_col(c)
        s._st()
    def begin_fill(s): s._f=[(s._x,s._y)];_e('bf',s._id)
    def end_fill(s):
        if s._f and len(s._f)>2: _e('f',s._id,s._f,s._fc)
        s._f=None
    def filling(s): return s._f is not None
    def speed(s,v=None):
        if v is None: return s._sp
        s._sp={'fastest':0,'fast':10,'normal':6,'slow':3,'slowest':1}.get(v,v)
        if not 0<s._sp<=10: s._sp=0
        s._st()
    def shape(s,n=None):
        if n is None: return s._sh
        s._sh=n;s._st()
    def shapesize(s,a=None,b=None,o=None):
        if a is None: return (s._sz,s._sz,1)
        s._sz=a;s._st()
    def hideturtle(s): s._v=False;s._st()
    def showturtle(s): s._v=True;s._st()
    def isvisible(s): return s._v
    def position(s): return Vec2D(s._x,s._y)
    def xcor(s): return s._x
    def ycor(s): return s._y
    def heading(s): return ((90-s._a)%360 if _S['mode']=='logo' else s._a)*s._full/360
    def distance(s,x,y=None):
        if y is None: x,y=(x._x,x._y) if isinstance(x,Turtle) else x
        return _m.hypot(x-s._x,y-s._y)
    def towards(s,x,y=None):
        if y is None: x,y=(x._x,x._y) if isinstance(x,Turtle) else x
        return _m.degrees(_m.atan2(y-s._y,x-s._x))%360
    def degrees(s,f=360.0): s._full=f
    def radians(s): s._full=2*_m.pi
    def clear(s): _e('c',s._id)
    def reset(s):
        i=s._id;s.clear();s._x=s._y=0.0;s._a=0.0;s._d=True;s._w=1;s._pc=s._fc='black';s._sp=3;s._v=True;s._st()
    def undo(s): pass
    def clone(s):
        o=Turtle.__new__(type(s));o.__dict__.update(s.__dict__);o._id=_N[0];_N[0]+=1;_T.append(o);o._st();return o
    def getscreen(s): return _scr
    def onclick(s,f,btn=1,add=None): _S.setdefault('tc',{})[s._id]=(s,f)
    fd=forward;bk=back=backward;rt=right;lt=left;setpos=setposition=goto;seth=setheading;pu=up=penup;pd=down=pendown;width=pensize;ht=hideturtle;st=showturtle;pos=position;turtlesize=shapesize;screen=property(lambda s:_scr)
class Pen(Turtle): pass
RawTurtle=RawPen=Turtle
class _Screen:
    def bgcolor(s,*c):
        if not c: return _S.get('bg','white')
        _S['bg']=_col(c);_e('bg',_S['bg'])
    def setup(s,width=600,height=600,startx=None,starty=None):
        w=width if width>1 else width*1000;h=height if height>1 else height*800;_S['w']=w;_S['h']=h;_e('size',w,h)
    def screensize(s,canvwidth=None,canvheight=None,bg=None):
        if bg: s.bgcolor(bg)
        return (_S['w'],_S['h'])
    def setworldcoordinates(s,a,b,c,d): _e('world',a,b,c,d)
    def title(s,t): _e('title',str(t))
    def tracer(s,n=None,delay=None):
        if n is None: return _S['tr']
        _S['tr']=int(n);_e('tracer',int(n));_flush() if n else None
    def update(s):
        _e('update');_flush()
        if _cs(): _rs(_jB())
    def delay(s,d=None): return 10
    def colormode(s,c=None):
        if c is None: return _S['cm']
        _S['cm']=1.0 if c==1 or c==1.0 else 255
    def mode(s,m=None):
        if m is None: return _S['mode']
        _S['mode']=m
        for t in _T: t._a=90.0 if m=='logo' else 0.0;t._st()
    def window_width(s): return _S['w']
    def window_height(s): return _S['h']
    def turtles(s): return list(_T)
    def clear(s):
        _e('ca');_S['keys'].clear()
    clearscreen=clear
    def reset(s):
        for t in _T: t.reset()
    def listen(s,x=None,y=None): _S['ev']=True
    def onkey(s,f,k): _S['keys'][('u',k)]=f;_S['ev']=True
    def onkeypress(s,f,k=None): _S['keys'][('d',k)]=f;_S['ev']=True
    onkeyrelease=onkey
    def onclick(s,f,btn=1,add=None): _S['click']=f;_S['ev']=True
    onscreenclick=onclick
    def ontimer(s,f,t=0): _S['n']+=1;_h.heappush(_S['timer'],(_t.time()+t/1000,_S['n'],f));_S['ev']=True
    def textinput(s,title,prompt): return input(f'{prompt} ')
    def numinput(s,title,prompt,default=None,minval=None,maxval=None):
        v=input(f'{prompt} ');return float(v) if v.strip() else default
    def addshape(s,n,shape=None): pass
    register_shape=addshape
    def bgpic(s,p=None): pass
    def getcanvas(s): return s
    def exitonclick(s): _flush()
    def bye(s): _S['aus']=True
    def mainloop(s):
        _flush()
        if not (_S.get('ev') or _S.get('tc')): return
        if not _cs():
            if _S['keys'] or _S['timer'] or _S['click']: print('Hinweis: Tasten, Klicks und Timer brauchen eine neuere Browser-Version (Chrome oder Edge ab 137).')
            return
        _jS()
        while not _S.get('aus'):
            w=min(max(0,(_S['timer'][0][0]-_t.time())*1000),60000) if _S['timer'] else 60000
            ev=_rs(_jW(w))
            if ev:
                a=_j.loads(ev)
                if a[0]=='c':
                    for t,f in list(_S.get('tc',{}).values()):
                        if _m.hypot(t._x-a[1],t._y-a[2])<14*max(1,t._sz): f(a[1],a[2]);break
                    else:
                        if _S['click']: _S['click'](a[1],a[2])
                else:
                    f=_S['keys'].get((a[0],a[1])) or (_S['keys'].get((a[0],None)) if a[0]=='d' else None)
                    if f: f()
            while _S['timer'] and _S['timer'][0][0]<=_t.time(): _h.heappop(_S['timer'])[2]()
            _flush()
    done=mainloop
_T=[];_scr=_Screen();_e('start')
def Screen(): return _scr
def _std():
    if not _S.get('std'): _S['std']=Turtle()
    return _S['std']
def _mk(n): return lambda *a,**k:getattr(_std(),n)(*a,**k)
for _n in [x for x in dir(Turtle) if x[0]!='_' and x not in('screen','clear','reset')]: globals()[_n]=_mk(_n)
clear=_mk('clear');reset=_mk('reset')
for _n in [x for x in dir(_Screen) if x[0]!='_' and x not in('clear','reset','onclick')]: globals()[_n]=getattr(_scr,_n)
onclick=onscreenclick=_scr.onclick
def getturtle(): return _std()
getpen=getturtle
__all__=[x for x in globals() if x[0]!='_']
`;
const PYINIT=String.raw`
import sys, builtins, types, js, ast
from pyodide.ffi import run_sync, can_run_sync
class _Eingabe(BaseException): pass
def _wk_input(prompt=''):
    p=str(prompt)
    if p: sys.stdout.write(p)
    sys.stdout.flush()
    if can_run_sync(): v=run_sync(js.__wkInput(p))
    else:
        v=js.__wkVor()
        if v is None: raise _Eingabe(p)
        js.__wkEcho(v)
    if v is None: raise EOFError('Eingabe abgebrochen')
    return str(v)
builtins.input=_wk_input
def _wk_sleep(s):
    import time as t
    sys.stdout.flush()
    m=sys.modules.get('turtle')
    if m: m._flush()
    if can_run_sync(): run_sync(js.__wkSchlaf(max(0,float(s))*1000))
    else:
        e=t.perf_counter()+float(s)
        while t.perf_counter()<e: pass
import time; time.sleep=_wk_sleep
def _wk_turtle(src):
    m=types.ModuleType('turtle'); m.__file__='turtle.py'; sys.modules['turtle']=m; exec(compile(src,'<turtle>','exec'),m.__dict__)
def _wk_plot():
    if 'matplotlib' not in sys.modules: return
    import matplotlib; 
    import matplotlib.pyplot as p, io, base64
    def show(*a,**k):
        for n in p.get_fignums():
            b=io.BytesIO(); p.figure(n).savefig(b,format='png',dpi=120,bbox_inches='tight'); js.__wkBildPNG(base64.b64encode(b.getvalue()).decode())
        p.close('all')
    p.show=show
_wk_n={'__name__':'__main__'}
async def _wk_zelle(src):
    import inspect
    n='<Eingabe>'
    try:
        b=ast.parse(src,n); letzt=None
        if b.body and isinstance(b.body[-1],ast.Expr) and not src.rstrip().endswith(';'): letzt=ast.Expression(b.body.pop().value)
        fl=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT
        r=eval(compile(b,n,'exec',flags=fl),_wk_n)
        if inspect.iscoroutine(r): await r
        erg=None
        if letzt is not None:
            v=eval(compile(letzt,n,'eval',flags=fl),_wk_n)
            if inspect.iscoroutine(v): v=await v
            if v is not None:
                _wk_n['_']=v; erg={'s':repr(v)[:20000]}
                h=getattr(v,'_repr_html_',None)
                if h and not isinstance(v,type):
                    try: erg['html']=str(h())[:400000]
                    except Exception: pass
        if 'matplotlib.pyplot' in sys.modules:
            p=sys.modules['matplotlib.pyplot']
            if p.get_fignums(): p.show()
        sys.stdout.flush(); return None,erg
    except _Eingabe: return {'art':'EOFError','text':'input() geht in diesem Browser in Zellen nicht','zeile':0,'datei':'','spur':'input() geht in diesem Browser in Zellen nicht'},None
    except SystemExit: return None,None
    except BaseException as e:
        import traceback
        if isinstance(e,SyntaxError): return _wk_fehler(e,n),None
        L=[f for f in traceback.extract_tb(e.__traceback__) if f.filename==n or f.filename.startswith('/home/')]
        z=[f.lineno for f in L if f.filename==n]
        Z=src.split('\n')
        s=''.join('  Zeile %d%s: %s\n'%(f.lineno,'' if f.name=='<module>' else ' in '+f.name,(Z[f.lineno-1].strip() if f.filename==n and 0<f.lineno<=len(Z) else f.line or '')) for f in L)
        return {'art':type(e).__name__,'text':str(e),'zeile':z[-1] if z else 0,'datei':'','spur':s+type(e).__name__+': '+str(e)},None
def _wk_fehler(e,main):
    import traceback
    tb=e.__traceback__; L=[]
    if isinstance(e,SyntaxError):
        return {'art':type(e).__name__,'text':e.msg,'zeile':e.lineno or 0,'datei':(e.filename or main).replace('/home/pyodide/',''),'spur':''.join(traceback.format_exception_only(type(e),e))}
    fr=[f for f in traceback.extract_tb(tb) if not (f.filename.startswith('/lib') or f.filename.startswith('<') or '_pyodide' in f.filename)]
    s='Traceback (most recent call last):\n'+''.join(traceback.format_list(fr))+''.join(traceback.format_exception_only(type(e),e))
    z=fr[-1] if fr else None
    return {'art':type(e).__name__,'text':str(e),'zeile':z.lineno if z else 0,'datei':(z.filename if z else main).replace('/home/pyodide/',''),'spur':s.replace('/home/pyodide/','')}
`;
/* läuft im Worker; holt Dateien von Pyodide über die App (dort bleiben sie im Cache) */
function pyWorker(CFG){let holN=0;const H=new Map(),post=(m,t)=>self.postMessage(m,t||[]);const hol=u=>new Promise((r,j)=>{const i=++holN;H.set(i,[r,j]);post({t:'hol',i,u})});const of=self.fetch.bind(self);self.fetch=async(u,o)=>{u=String(u.url||u);if(!u.startsWith(CFG.B))return of(u,o);const b=await hol(u.slice(CFG.B.length));return new Response(b,{headers:{'Content-Type':/\.wasm$/.test(u)?'application/wasm':/json$/.test(u)?'application/json':'application/octet-stream'}})};
 const imp=self.importScripts.bind(self),vor={};self.importScripts=(...l)=>imp(...l.map(u=>{const n=String(u).split('/').pop();return vor[n]||u}));let py=null,ein=null,vorrat=[],warte=null,Q=[],out='',ot=0;
 const flush=()=>{if(out){post({t:'out',s:out});out=''}ot=0},schreib=(s,err)=>{if(err){flush();post({t:'out',s,err:1});return}out+=s;if(out.length>8000)flush();else if(!ot)ot=setTimeout(flush,16)};
 self.__wkInput=p=>{flush();return new Promise(r=>{ein=r;post({t:'input',p})})};self.__wkVor=()=>vorrat.length?vorrat.shift():null;self.__wkEcho=v=>schreib(v+'\n');self.__wkSchlaf=ms=>{flush();return new Promise(r=>setTimeout(r,ms))};self.__wkBild=()=>new Promise(r=>setTimeout(r,16));self.__wkTurtle=s=>post({t:'turtle',c:s});self.__wkBereit=()=>{flush();post({t:'schleife'})};self.__wkBildPNG=b=>{flush();post({t:'png',b})};self.__wkSchritte=s=>{flush();post({t:'schritte',s})};
 self.__wkWarte=ms=>{flush();if(Q.length)return Promise.resolve(Q.shift());return new Promise(r=>{const t=setTimeout(()=>{warte=null;r(null)},Math.max(1,ms));warte=v=>{clearTimeout(t);warte=null;r(v)}})};
 async function init(){if(!py){post({t:'laden',s:'Python wird geladen …'});for(const n of ['pyodide.js','pyodide.asm.js']){vor[n]=URL.createObjectURL(new Blob([await hol(n)],{type:'text/javascript'}))}self.importScripts(CFG.B+'pyodide.js');py=await self.loadPyodide({indexURL:CFG.B});const dec=new TextDecoder();py.setStdout({write:b=>{schreib(dec.decode(b,{stream:true}));return b.length}});const de=new TextDecoder();py.setStderr({write:b=>{schreib(de.decode(b,{stream:true}),1);return b.length}});py.runPython(CFG.I);py.runPython('_wk_std=set(__import__("sys").modules)')}}
 async function pakete(alle,extra){try{await py.loadPackagesFromImports(alle,{messageCallback:m=>{const n=/^Loading (.*)/.exec(m);if(n)post({t:'laden',s:'Pakete werden geladen: '+n[1].slice(0,120)})},errorCallback:()=>{}})}catch(e){}if(extra?.length){await py.loadPackage('micropip',{messageCallback:()=>{}});for(const p of extra){post({t:'laden',s:'Paket wird geladen: '+p});py.globals.set('_wk_p',p);await py.runPythonAsync('import micropip\nif _wk_p not in globals().setdefault("_wk_pak",set()):\n    await micropip.install(_wk_p)\n    _wk_pak.add(_wk_p)')}}if(/matplotlib/.test(alle)||extra?.some(p=>/seaborn|matplotlib/.test(p)))py.runPython('import matplotlib; matplotlib.use("Agg")\nimport matplotlib.pyplot\n_wk_plot()')}
 /* Eine Zelle: die Variablen bleiben bis zum Neustart erhalten, der letzte Ausdruck wird angezeigt */
 async function zelle(d){try{await init();const FS=py.FS;for(const f of d.dateien||[]){const p='/home/pyodide/'+f.n;FS.mkdirTree(p.split('/').slice(0,-1).join('/'));FS.writeFile(p,f.b64!=null?Uint8Array.from(atob(f.b64),c=>c.charCodeAt(0)):new TextEncoder().encode(f.t))}await pakete(d.code,d.pakete);post({t:'start'});py.globals.set('_wk_src',d.code);await py.runPythonAsync('_wk_err,_wk_erg=await _wk_zelle(_wk_src)',{filename:'<wk>'});flush();const J=n=>{const E=py.globals.get(n),e=E?.toJs?E.toJs({dict_converter:Object.fromEntries}):E;E?.destroy?.();return e},e=J('_wk_err'),r=J('_wk_erg');if(r)post({t:'erg',...r});if(e)post({t:'fehler',e});post({t:'ende',neu:[]})}catch(e){flush();post({t:'kaputt',s:String(e?.message||e).slice(-1500)});post({t:'ende',neu:[]})}}
 async function los(d){try{await init();
   const FS=py.FS;for(const f of FS.readdir('/home/pyodide'))if(f!=='.'&&f!=='..')try{FS.unlink('/home/pyodide/'+f)}catch(e){}const alt=new Map();for(const f of d.dateien){const p='/home/pyodide/'+f.n,dir=p.split('/').slice(0,-1).join('/');FS.mkdirTree(dir);const b=f.b64!=null?Uint8Array.from(atob(f.b64),c=>c.charCodeAt(0)):new TextEncoder().encode(f.t);FS.writeFile(p,b);alt.set(f.n,b.length+':'+(f.t||f.b64))}
   const main=d.dateien.find(f=>f.n===d.haupt).t,alle=d.dateien.filter(f=>/\.py$/.test(f.n)).map(f=>f.t).join('\n');await pakete(alle,d.pakete);
   py.runPython('import sys,importlib\nfor _k in [k for k in sys.modules if k not in _wk_std and (getattr(sys.modules[k],"__file__",None) or "").startswith("/home/pyodide")]: del sys.modules[_k]\nimportlib.invalidate_caches()\nimport linecache; linecache.clearcache()');if(/\bturtle\b/.test(alle)){py.globals.get('_wk_turtle')(CFG.T)}if(/matplotlib/.test(alle))py.runPython('import matplotlib; matplotlib.use("Agg")\nimport matplotlib.pyplot\n_wk_plot()');
   post({t:'start'});let R=[];for(;;){vorrat=[...R];Q=[];const g=py.runPython('{"__name__":"__main__","__file__":"'+d.haupt.replace(/["\\]/g,'')+'"}');let nochmal=false;try{py.globals.set('_wk_src',main);py.globals.set('_wk_g',g);await py.runPythonAsync(`
_wk_err=None
try:
    exec(compile(_wk_src,${JSON.stringify('/home/pyodide/'+d.haupt)},'exec'),_wk_g)
    sys.stdout.flush()
    if 'turtle' in sys.modules: sys.modules['turtle']._flush()
except _Eingabe as e: _wk_err={'eingabe':str(e)}
except SystemExit: pass
except BaseException as e: _wk_err=_wk_fehler(e,${JSON.stringify(d.haupt)})
`,{filename:'<wk>'});py.runPython('_wk_n.clear(); _wk_n.update(_wk_g)')}finally{g.destroy()}const E=py.globals.get('_wk_err'),e=E?.toJs?E.toJs({dict_converter:Object.fromEntries}):E;E?.destroy?.();flush();if(e&&e.eingabe!=null){const v=await self.__wkInput(e.eingabe);if(v===null)break;R.push(v);post({t:'neustart'});nochmal=true}else if(e)post({t:'fehler',e});if(!nochmal)break}
   const neu=[];const lies=(dir,vorne)=>{for(const f of FS.readdir(dir)){if(f==='.'||f==='..'||f==='__pycache__')continue;const p=dir+'/'+f,st=FS.stat(p);if(FS.isDir(st.mode)){lies(p,vorne+f+'/');continue}if(st.size>2e6)continue;const b=FS.readFile(p);let t=null;try{t=new TextDecoder('utf-8',{fatal:true}).decode(b)}catch(e){}if(t!=null&&alt.get(vorne+f)===b.length+':'+t)continue;if(t==null){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));const x=btoa(s);if(alt.get(vorne+f)===b.length+':'+x)continue;neu.push({n:vorne+f,b64:x})}else neu.push({n:vorne+f,t})}};try{lies('/home/pyodide','')}catch(e){}post({t:'ende',neu})}catch(e){flush();post({t:'kaputt',s:String(e?.message||e).slice(0,1500)});post({t:'ende',neu:[]})}}
 self.onmessage=e=>{const d=e.data;if(d.t==='hol'){const h=H.get(d.i);H.delete(d.i);d.b?h[0](d.b):h[1](new Error(d.f||'Laden fehlgeschlagen'))}else if(d.t==='lauf')los(d);else if(d.t==='zelle')zelle(d);else if(d.t==='input'){ein?.(d.v);ein=null}else if(d.t==='ev'){if(warte)warte(d.v);else if(Q.length<50)Q.push(d.v)}}}
let rahmen=null,bereit=null,cb=null,lief=false;
const hostHTML=()=>`<!doctype html><script>let W=null;const code=${JSON.stringify(`(${pyWorker.toString()})(${JSON.stringify({B:PYB,I:PYINIT,T:TURTLE})})`).replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--')};const neu=()=>{W?.terminate();W=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));W.onmessage=e=>parent.postMessage({py:1,...e.data},'*');W.onerror=e=>parent.postMessage({py:1,t:'kaputt',s:e.message||'Python konnte nicht starten'},'*')};addEventListener('message',e=>{if(e.source!==parent)return;const d=e.data;if(d.t==='stopp'){W?.terminate();W=null;return}if(!W)neu();W.postMessage(d)});parent.postMessage({py:1,t:'host'},'*')</script>`;
function host(){if(rahmen)return bereit;rahmen=document.createElement('iframe');rahmen.setAttribute('sandbox','allow-scripts');rahmen.style.cssText='position:absolute;width:1px;height:1px;border:0;opacity:0;pointer-events:none';rahmen.title='Python';rahmen.srcdoc=hostHTML();bereit=new Promise(r=>{const h=e=>{if(e.source===rahmen.contentWindow&&e.data?.t==='host'){removeEventListener('message',h);r()}};addEventListener('message',h)});document.body.append(rahmen);return bereit}
async function holen(n){if(!/^[\w.+-]{1,120}$/.test(n))throw new Error('Unerlaubte Datei');const u=PYB+n;let c=null;try{c=await caches.open('codewerk-python');const h=await c.match(u);if(h)return h.arrayBuffer()}catch(e){}const r=await fetch(u);if(!r.ok)throw new Error('Laden fehlgeschlagen: '+n);try{await c?.put(u,r.clone())}catch(e){}return r.arrayBuffer()}
addEventListener('message',async e=>{if(!rahmen||e.source!==rahmen.contentWindow||!e.data?.py)return;const d=e.data;if(d.t==='hol'){try{const b=await holen(d.u);rahmen?.contentWindow.postMessage({t:'hol',i:d.i,b},'*',[b])}catch(x){rahmen?.contentWindow.postMessage({t:'hol',i:d.i,f:navigator.onLine===false?'Kein Internet. Python muss beim ersten Mal geladen werden.':x.message},'*')}return}if(d.t==='ende')lief=false;cb?.(d)});
async function zelle(dateien,code,f,pakete){if(lief)throw new Error('Es läuft schon ein Programm');cb=f;lief=true;await host();rahmen.contentWindow.postMessage({t:'zelle',dateien:dateien.map(({n,t,b64})=>({n,t,b64})),code,pakete},'*')}
async function python(dateien,haupt,f,pakete){if(lief)stopp();cb=f;lief=true;await host();rahmen.contentWindow.postMessage({t:'lauf',dateien:dateien.map(({n,t,b64})=>({n,t,b64})),haupt,pakete},'*')}
const senden=m=>rahmen?.contentWindow.postMessage(m,'*');function stopp(ganz){if(lief||ganz)senden({t:'stopp'});lief=false}
return{bauWeb,bereite,komp,zelle,IST_TS,pruefeJS,schutz,python,stopp,senden,ACORN,ext,mime,dataURL,b64,aufl,get laeuft(){return lief}};
})();
