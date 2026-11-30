/* PDFWerk – Text unter Abdeckungen wirklich aus dem PDF entfernen (Content-Stream-Bearbeitung) */
const {decodePDFRawStream,PDFRawStream,PDFArray,PDFDict,PDFRef}=PDFLib;
const latin1=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return s};
const toBytes=s=>{const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;return b};

/* ---------- Zerlegen ---------- */
const WS=c=>c===' '||c==='\n'||c==='\r'||c==='\t'||c==='\f'||c==='\0',DL=c=>'()<>[]{}/%'.includes(c);
function tokenize(s){const T=[],n=s.length;let i=0;
  while(i<n){const c=s[i];if(WS(c)){i++;continue}if(c==='%'){while(i<n&&s[i]!=='\n'&&s[i]!=='\r')i++;continue}const st=i;
    if(c==='('){let d=1;i++;while(i<n&&d){const ch=s[i];if(ch==='\\'){i+=2;continue}if(ch==='(')d++;else if(ch===')')d--;i++}T.push({t:'str',st,en:i,raw:s.slice(st,i)});continue}
    if(c==='<'&&s[i+1]==='<'){i+=2;T.push({t:'<<',st,en:i});continue}if(c==='>'&&s[i+1]==='>'){i+=2;T.push({t:'>>',st,en:i});continue}
    if(c==='<'){const e=s.indexOf('>',i);i=e<0?n:e+1;T.push({t:'hex',st,en:i,raw:s.slice(st,i)});continue}
    if('[]{}'.includes(c)){i++;T.push({t:c,st,en:i});continue}
    if(c==='/'){i++;while(i<n&&!WS(s[i])&&!DL(s[i]))i++;T.push({t:'name',st,en:i,v:s.slice(st+1,i)});continue}
    while(i<n&&!WS(s[i])&&!DL(s[i]))i++;if(i===st){i++;continue}const w=s.slice(st,i);
    if(/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w))T.push({t:'num',st,en:i,v:parseFloat(w)});
    else{T.push({t:'op',st,en:i,v:w});if(w==='ID'){let j=i+1;while(j<n-1&&!(s[j]==='E'&&s[j+1]==='I'&&WS(s[j-1])&&(j+2>=n||WS(s[j+2])||DL(s[j+2]))))j++;i=j}}}
  return T}
function parseOps(T){const ops=[];let st=[],start=null;
  for(let k=0;k<T.length;k++){const t=T[k];if(start===null)start=t.st;
    if(t.t==='op'&&!['true','false','null'].includes(t.v)){ops.push({op:t.v,args:st,st:start,en:t.en});st=[];start=null;continue}
    if(t.t==='['){const arr=[];let j=k+1;for(;j<T.length&&T[j].t!==']';j++){const u=T[j];if(u.t==='num')arr.push(u.v);else if(u.t==='str'||u.t==='hex')arr.push(u)}st.push({arr});k=j;continue}
    if(t.t==='<<'){let d=1,j=k+1;for(;j<T.length&&d;j++){if(T[j].t==='<<')d++;else if(T[j].t==='>>')d--}st.push({dict:1});k=j-1;continue}
    st.push(t.t==='num'?t.v:t.t==='name'?{name:t.v}:t)}
  return ops}
function strBytes(tok){const r=tok.raw;if(tok.t==='hex'){let h=r.slice(1,-1).replace(/[^0-9a-fA-F]/g,'');if(h.length%2)h+='0';const b=[];for(let i=0;i<h.length;i+=2)b.push(parseInt(h.substr(i,2),16));return b}
  const b=[],s=r.slice(1,-1);for(let i=0;i<s.length;i++){let c=s[i];if(c!=='\\'){b.push(c.charCodeAt(0)&255);continue}c=s[++i];
    const m={n:10,r:13,t:9,b:8,f:12,'(':40,')':41,'\\':92};if(c in m)b.push(m[c]);else if(c==='\r'){if(s[i+1]==='\n')i++}else if(c==='\n'){}else if(/[0-7]/.test(c)){let o=c;while(o.length<3&&/[0-7]/.test(s[i+1]||''))o+=s[++i];b.push(parseInt(o,8)&255)}else b.push(c.charCodeAt(0))}return b}
const hexOf=b=>'<'+b.map(x=>x.toString(16).padStart(2,'0')).join('')+'>';

/* ---------- Schriftbreiten ---------- */
const STD14=['Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique','Times-Roman','Times-Bold','Times-Italic','Times-BoldItalic','Courier','Courier-Bold','Courier-Oblique','Courier-BoldOblique','Symbol','ZapfDingbats'];
const ALIAS={Arial:'Helvetica','Arial,Bold':'Helvetica-Bold','Arial-BoldMT':'Helvetica-Bold',ArialMT:'Helvetica',TimesNewRoman:'Times-Roman',TimesNewRomanPSMT:'Times-Roman','TimesNewRoman,Bold':'Times-Bold',CourierNew:'Courier',CourierNewPSMT:'Courier'};
const cp1252=new TextDecoder('windows-1252');let metricsDoc=null;const stdCache={};
async function stdFont(base){base=base.replace(/^[A-Z]{6}\+/,'');base=ALIAS[base]||base;if(!STD14.includes(base))return null;if(stdCache[base])return stdCache[base];metricsDoc=metricsDoc||await PDFDocument.create();
  const f=await metricsDoc.embedFont(base),cache={};return stdCache[base]=c=>cache[c]??(cache[c]=(()=>{try{return f.widthOfTextAtSize(cp1252.decode(new Uint8Array([c])),1000)}catch(e){return 500}})())}
const N=(doc,v)=>{v=v instanceof PDFRef?doc.context.lookup(v):v;return v&&v.asNumber?v.asNumber():0};
async function fontTable(doc,res){const out={};const fd=res&&doc.context.lookup(res.get(PDFName.of('Font')));if(!(fd instanceof PDFDict))return out;
  for(const [k,v] of fd.entries()){const f=doc.context.lookup(v);if(!(f instanceof PDFDict))continue;const name=k.decodeText?k.decodeText():k.toString().slice(1),sub=String(f.get(PDFName.of('Subtype'))||'');
    if(sub==='/Type0'){const da=doc.context.lookup(f.get(PDFName.of('DescendantFonts'))),desc=da instanceof PDFArray?doc.context.lookup(da.get(0)):null,dw=desc?N(doc,desc.get(PDFName.of('DW')))||1000:1000,W=desc&&doc.context.lookup(desc.get(PDFName.of('W'))),map=new Map();
      if(W instanceof PDFArray){const a=W.asArray();let k2=0;while(k2<a.length){const c=N(doc,a[k2]),nx=doc.context.lookup(a[k2+1]);if(nx instanceof PDFArray){nx.asArray().forEach((x,j)=>map.set(c+j,N(doc,x)));k2+=2}else{const c2=N(doc,nx),w=N(doc,a[k2+2]);for(let q=c;q<=c2;q++)map.set(q,w);k2+=3}}}
      out[name]={two:true,w:c=>map.get(c)??dw};continue}
    const fc=f.get(PDFName.of('FirstChar')),Wd=doc.context.lookup(f.get(PDFName.of('Widths'))),fdesc=doc.context.lookup(f.get(PDFName.of('FontDescriptor'))),mw=fdesc instanceof PDFDict?N(doc,fdesc.get(PDFName.of('MissingWidth'))):0;
    let fm=1;if(sub==='/Type3'){const m=doc.context.lookup(f.get(PDFName.of('FontMatrix')));if(m instanceof PDFArray)fm=N(doc,m.get(0))*1000}
    if(Wd instanceof PDFArray&&fc){const first=N(doc,fc),ws=Wd.asArray().map(x=>N(doc,x)*fm);out[name]={two:false,w:c=>ws[c-first]??mw};continue}
    const sf=await stdFont(String(f.get(PDFName.of('BaseFont'))||'/Helvetica').slice(1));out[name]={two:false,w:sf||(()=>500)}}
  return out}

/* ---------- Seiteninhalt bearbeiten ---------- */
function contentRefs(doc,page){const c=page.node.get(PDFName.of('Contents'));if(!c)return[];const v=doc.context.lookup(c);return v instanceof PDFArray?v.asArray():[c]}
function streamData(doc,r){const s=r instanceof PDFRef?doc.context.lookup(r):r;if(s instanceof PDFRawStream)return decodePDFRawStream(s).decode();if(s&&s.getUnencodedContents)return s.getUnencodedContents();if(s&&s.getContents)return s.getContents();return new Uint8Array()}
async function eraseTextInPage(doc,i,rects){const page=doc.getPage(i),vp=pages[i].vp,res=page.node.Resources(),fonts=await fontTable(doc,res);
  const s=contentRefs(doc,page).map(r=>latin1(streamData(doc,r))).join('\n'),ops=parseOps(tokenize(s)),inside=(x,y)=>rects.some(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h);
  let ctm=[1,0,0,1,0,0],Tm=[1,0,0,1,0,0],Tlm=[1,0,0,1,0,0],ts={Tfs:0,Tc:0,Tw:0,Th:1,TL:0,Ts:0,font:null};const gs=[],reps=[];let removed=0;
  const td=(x,y)=>{Tlm=mulM([1,0,0,1,x,y],Tlm);Tm=Tlm.slice()};
  const show=items=>{const f=fonts[ts.font]||{two:false,w:()=>500},M=mulM(Tm,ctm),out=[];let run=[],pend=0,x=0,changed=false;
    const flushRun=()=>{if(run.length){out.push(run);run=[]}},flushPend=()=>{if(pend){out.push(+pend.toFixed(3));pend=0}};
    for(const it of items){if(typeof it==='number'){x-=it/1000*ts.Tfs*ts.Th;flushRun();pend+=it;continue}
      const b=strBytes(it);for(let k=0;k<b.length;k+=f.two?2:1){const code=f.two?(b[k]<<8)|(b[k+1]||0):b[k],w=f.w(code)||0,tx=(w/1000*ts.Tfs+ts.Tc+(!f.two&&code===32?ts.Tw:0))*ts.Th;
        const cx=x+tx/2,cy=ts.Ts+ts.Tfs*.35,ux=cx*M[0]+cy*M[2]+M[4],uy=cx*M[1]+cy*M[3]+M[5],[vx,vy]=vp.convertToViewportPoint(ux,uy);
        if(inside(vx,vy)){changed=true;removed++;flushRun();if(ts.Tfs&&ts.Th)pend-=tx/ts.Th/ts.Tfs*1000}else{flushPend();run.push(...(f.two?[b[k],b[k+1]||0]:[b[k]]))}x+=tx}}
    flushRun();flushPend();Tm=mulM([1,0,0,1,x,0],Tm);return changed?'['+out.map(e=>typeof e==='number'?e:hexOf(e)).join(' ')+'] TJ':null};
  for(const o of ops){const a=o.args;switch(o.op){
    case'q':gs.push({ctm:ctm.slice(),ts:{...ts}});break;case'Q':{const g=gs.pop();if(g){ctm=g.ctm;ts=g.ts}break}
    case'cm':if(a.length===6)ctm=mulM(a,ctm);break;case'BT':Tm=[1,0,0,1,0,0];Tlm=[1,0,0,1,0,0];break;
    case'Tf':ts.font=a[0]?.name;ts.Tfs=a[1]||0;break;case'Tc':ts.Tc=a[0];break;case'Tw':ts.Tw=a[0];break;case'Tz':ts.Th=a[0]/100;break;case'TL':ts.TL=a[0];break;case'Ts':ts.Ts=a[0];break;
    case'Td':td(a[0],a[1]);break;case'TD':ts.TL=-a[1];td(a[0],a[1]);break;case'Tm':Tm=a.slice(0,6);Tlm=Tm.slice();break;case'T*':td(0,-ts.TL);break;
    case'Tj':{const r=show([a[0]]);if(r)reps.push([o.st,o.en,r]);break}
    case'TJ':{const r=show(a[0]?.arr||[]);if(r)reps.push([o.st,o.en,r]);break}
    case"'":{td(0,-ts.TL);const r=show([a[0]]);if(r)reps.push([o.st,o.en,'T* '+r]);break}
    case'"':{ts.Tw=a[0];ts.Tc=a[1];td(0,-ts.TL);const r=show([a[2]]);if(r)reps.push([o.st,o.en,`${a[0]} Tw ${a[1]} Tc T* ${r}`]);break}}}
  if(!reps.length)return 0;let out='',p=0;for(const [a,b,r] of reps){out+=s.slice(p,a)+r;p=b}out+=s.slice(p);
  page.node.set(PDFName.of('Contents'),doc.context.register(doc.context.flateStream(toBytes(out))));return removed}
async function eraseTextUnder(doc){let n=0;for(let i=0;i<objs.length;i++){const rects=(objs[i]||[]).filter(o=>o.t==='white'&&o.erase!==false);if(rects.length)try{n+=await eraseTextInPage(doc,i,rects)}catch(e){console.warn('Text entfernen fehlgeschlagen auf Seite',i+1,e)}}return n}

/* ---------- Einhängen ---------- */
window.exportBytes=async function(){let doc=await PDFDocument.load(bytes,{ignoreEncryption:true});await eraseTextUnder(doc);await burnInto(doc);let out=await doc.save();
  if(objs.some(L=>L.some(o=>o.t==='redact')))out=await redactBytes(out,objs.map(L=>L.filter(o=>o.t==='redact')));return out};
const _buildProps=window.buildProps;window.buildProps=function(){_buildProps();const o=selObj?.o;if(!(o&&o.t==='white'))return;
  $('#props').insertAdjacentHTML('afterbegin',`<label class="prop"><span>Text darunter entfernen</span><input type="checkbox" id="eraseChk" ${o.erase!==false?'checked':''}></label><div class="hint" style="margin-bottom:6px">Entfernt beim Speichern den überdeckten Text aus der Datei (nicht nur optisch).</div>`);
  $('#eraseChk').onchange=e=>{pushHist('Abdeckung');o.erase=e.target.checked}};
