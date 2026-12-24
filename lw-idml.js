/* LayoutWerk – InDesign-Dateien im Austauschformat IDML öffnen (InDesign: Datei › Exportieren › InDesign Markup (IDML)).
   Übernimmt Seitenformat, Seiten, Textrahmen mit verketteten Texten (Absatzformate → Überschrift/Grundtext/Zitat/Bildunterschrift, fett/kursiv),
   Rechtecke/Ellipsen/Linien mit Farben und Bildrahmen (verknüpfte Bilder sind nicht in der IDML enthalten → leere Bildrahmen zum Neu-Platzieren). Nutzt JSZip (MIT). */
const IDML_PT=25.4/72;
async function openIDML(f){busy(true,'Öffne InDesign-Datei (IDML) …');try{await loadLib('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');const z=await JSZip.loadAsync(await f.arrayBuffer());
  const xml=async p=>{const e=z.file(p);return e?new DOMParser().parseFromString(await e.async('string'),'application/xml'):null};
  const all=(d,name)=>d?[...d.getElementsByTagName('*')].filter(e=>e.localName===name):[];
  const dm=await xml('designmap.xml');if(!dm)throw new Error('Das ist keine IDML-Datei (designmap.xml fehlt). INDD-Dateien bitte in InDesign als IDML exportieren.');
  const spreads=all(dm,'Spread').map(s=>s.getAttribute('src')).filter(Boolean);
  /* Farben */const colors={'Color/Black':'#000000','Color/Paper':'#ffffff','Color/Registration':'#000000'};const gr=await xml('Resources/Graphic.xml');
  all(gr,'Color').forEach(c=>{const v=(c.getAttribute('ColorValue')||'').split(/\s+/).map(Number),sp=c.getAttribute('Space'),h=n=>Math.round(Math.max(0,Math.min(255,n))).toString(16).padStart(2,'0');let hex=null;
   if(sp==='RGB'&&v.length>=3)hex='#'+h(v[0])+h(v[1])+h(v[2]);else if(sp==='CMYK'&&v.length>=4){const [C,M,Y,K]=v.map(x=>x/100);hex='#'+h(255*(1-C)*(1-K))+h(255*(1-M)*(1-K))+h(255*(1-Y)*(1-K))}if(hex)colors[c.getAttribute('Self')]=hex});
  const col=id=>!id||/None$/.test(id)?'':colors[id]||'';
  /* Seitenformat */const pref=await xml('Resources/Preferences.xml'),dp=all(pref,'DocumentPreference')[0];let PW=+(dp?.getAttribute('PageWidth')||595.276),PH=+(dp?.getAttribute('PageHeight')||841.89);
  /* Geschichten */const stories={};for(const sx of all(dm,'Story').map(s=>s.getAttribute('src')).filter(Boolean)){const d=await xml(sx);for(const st of all(d,'Story').filter(e=>e.getAttribute('Self'))){stories[st.getAttribute('Self')]=storyHTML(st)}}
  function storyHTML(st){const out=[];for(const psr of [...st.children].filter(c=>c.localName==='ParagraphStyleRange'||c.localName==='CharacterStyleRange')){const ps=(psr.getAttribute('AppliedParagraphStyle')||'').replace(/^ParagraphStyle\//,'').replace(/%3a/gi,':');
    const cls=/zitat|quote/i.test(ps)?'Zitat':/bildunter|caption/i.test(ps)?'Bildunterschrift':/(überschrift|heading|head|titel|title)\s*2|subhead|zwischen/i.test(ps)?'Überschrift2':/überschrift|heading|head|titel|title|h1/i.test(ps)?'Überschrift1':'Grundtext';
    let cur='';const flush=()=>{out.push(`<p class="ps-${cls}">${cur||'<br>'}</p>`);cur=''};
    const csrs=psr.localName==='CharacterStyleRange'?[psr]:[...psr.children].filter(c=>c.localName==='CharacterStyleRange');
    for(const cs of csrs){const fs=cs.getAttribute('FontStyle')||'',b=/bold|fett|black|heavy/i.test(fs),it=/italic|kursiv|oblique/i.test(fs);for(const n of cs.children){if(n.localName==='Br'){flush();continue}if(n.localName==='Content'){let t=n.textContent.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])).replace(/\u2028/g,'<br>');if(b)t=`<b>${t}</b>`;if(it)t=`<i>${t}</i>`;cur+=t}}}
    if(cur)flush()}return out.join('')||'<p class="ps-Grundtext"><br></p>'}
  /* Matrizen */const M=s=>{const v=(s||'1 0 0 1 0 0').split(/\s+/).map(Number);return v.length===6?v:[1,0,0,1,0,0]};const mul=(A,B)=>[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]];
  const ap=(T,x,y)=>[T[0]*x+T[2]*y+T[4],T[1]*x+T[3]*y+T[5]];const inv=T=>{const d=T[0]*T[3]-T[1]*T[2]||1;return[T[3]/d,-T[1]/d,-T[2]/d,T[0]/d,(T[2]*T[5]-T[3]*T[4])/d,(T[1]*T[4]-T[0]*T[5])/d]};
  const d=blankDoc('A4');d.pages=[];d.stories={};d.master.on=false;d.size='IDML';const frames=[];let firstPage=true;
  for(const sp of spreads){const sd=await xml(sp),spr=all(sd,'Spread').find(e=>[...e.children].some(c=>c.localName==='Page'));if(!spr)continue;const ST=M(spr.getAttribute('ItemTransform'));
   const pages=[...spr.children].filter(c=>c.localName==='Page').map(p=>{const gb=(p.getAttribute('GeometricBounds')||`0 0 ${PH} ${PW}`).split(/\s+/).map(Number),T=mul(ST,M(p.getAttribute('ItemTransform'))),page={id:uid(),els:[]};d.pages.push(page);if(firstPage){PW=gb[3]-gb[1];PH=gb[2]-gb[0];firstPage=false}return{page,gb,inv:inv(T)}});
   const items=(el,T)=>{for(const c of [...el.children]){const n=c.localName;if(!/^(TextFrame|Rectangle|Oval|GraphicLine|Polygon|Group)$/.test(n))continue;const IT=mul(T,M(c.getAttribute('ItemTransform')));if(n==='Group'){items(c,IT);continue}
     const pts=all(c,'PathPointType').map(p=>(p.getAttribute('Anchor')||'0 0').split(/\s+/).map(Number));if(!pts.length)continue;const sp2=pts.map(([x,y])=>ap(IT,x,y));const cx=sp2.reduce((s,p)=>s+p[0],0)/sp2.length,cy=sp2.reduce((s,p)=>s+p[1],0)/sp2.length;
     let best=pages[0],bd=1e18;for(const P of pages){const [px,py]=ap(P.inv,cx,cy),dx=px<P.gb[1]?P.gb[1]-px:px>P.gb[3]?px-P.gb[3]:0,dy=py<P.gb[0]?P.gb[0]-py:py>P.gb[2]?py-P.gb[2]:0,dd=dx+dy;if(dd<bd){bd=dd;best=P}}if(!best)continue;
     const pp=sp2.map(([x,y])=>ap(best.inv,x,y)),xs=pp.map(p=>p[0]-best.gb[1]),ys=pp.map(p=>p[1]-best.gb[0]);const x=Math.min(...xs)*IDML_PT,y=Math.min(...ys)*IDML_PT,w=Math.max(1,(Math.max(...xs)-Math.min(...xs))*IDML_PT),h=Math.max(.5,(Math.max(...ys)-Math.min(...ys))*IDML_PT);
     const base={id:uid(),x:+x.toFixed(2),y:+y.toFixed(2),w:+w.toFixed(2),h:+h.toFixed(2),fill:col(c.getAttribute('FillColor')),stroke:col(c.getAttribute('StrokeColor')),sw:+(c.getAttribute('StrokeWeight')||0)*IDML_PT,op:100,rot:0};if(!base.stroke)base.sw=0;
     if(n==='TextFrame'){const pref2=all(c,'TextFramePreference')[0];const el2={...base,t:'text',story:c.getAttribute('ParentStory'),seq:0,cols:+(pref2?.getAttribute('TextColumnCount')||1),gut:+(pref2?.getAttribute('TextColumnGutter')||12)*IDML_PT,pad:1,_self:c.getAttribute('Self'),_prev:c.getAttribute('PreviousTextFrame')};best.page.els.push(el2);frames.push(el2)}
     else if(n==='Rectangle'&&all(c,'Image').concat(all(c,'PDF'),all(c,'EPS')).length)best.page.els.push({...base,t:'img',fit:'cover'});
     else if(n==='GraphicLine')best.page.els.push({...base,t:'shape',kind:'line',stroke:base.stroke||'#000000',sw:base.sw||.5});
     else best.page.els.push({...base,t:'shape',kind:n==='Oval'?'ellipse':'rect'})}};
   items(spr,ST)}
  /* Verkettung: Reihenfolge der Rahmen pro Geschichte */const bySelf=Object.fromEntries(frames.map(f2=>[f2._self,f2]));for(const f2 of frames){let s=0,p=f2;const seen=new Set();while(p&&p._prev&&p._prev!=='n'&&bySelf[p._prev]&&!seen.has(p._prev)){seen.add(p._prev);p=bySelf[p._prev];s++}f2.seq=s}
  frames.forEach(f2=>{d.stories[f2.story]={html:stories[f2.story]||'<p class="ps-Grundtext"><br></p>'};delete f2._self;delete f2._prev});
  if(!d.pages.length)throw new Error('Keine Seiten gefunden.');d.w=+(PW*IDML_PT).toFixed(1);d.h=+(PH*IDML_PT).toFixed(1);
  try{const c=await kvGet(KEY);if(c&&window.WerkVersionen)await WerkVersionen.addVersion('werksuite-apps','kv',KEY,c,'Vor InDesign-Import')}catch(e){}
  H.push('IDML öffnen');doc=d;fileName=f.name.replace(/\.idml$/i,'');selIds.clear();typeof curPage!=='undefined'&&(curPage=0);render();const imgs=d.pages.reduce((s,p)=>s+p.els.filter(e=>e.t==='img').length,0);
  toast(`${f.name}: ${d.pages.length} Seite(n), ${frames.length} Textrahmen${imgs?`, ${imgs} Bildrahmen (Bilder neu platzieren)`:''}`)}
 catch(e){console.error(e);alert('Die IDML-Datei konnte nicht geöffnet werden: '+e.message)}finally{busy(false)}}
(()=>{const pick=async()=>{const [f]=await pickFile('.idml');if(f)openIDML(f)};
  addEventListener('drop',e=>{const f=[...(e.dataTransfer?.files||[])][0];if(f&&/\.idml$/i.test(f.name)){e.preventDefault();e.stopImmediatePropagation();openIDML(f)}},true);
  const inject=()=>{const m=[...document.querySelectorAll('.menu')].find(x=>/^Datei/.test(x.querySelector(':scope>button')?.textContent.trim()||''));const dd=m?.querySelector('.dropdown,.dd');if(!dd||dd.querySelector('[data-idml]'))return;
   const b=document.createElement('button');b.dataset.idml=1;b.innerHTML='<span>InDesign-Datei öffnen (.idml)…</span><kbd></kbd>';b.onclick=e=>{e.stopPropagation();m.classList.remove('open');pick()};const ref=dd.querySelectorAll('button')[1];ref?ref.after(b):dd.append(b)};
  if(typeof window._buildMenus==='function'){const o=window._buildMenus;window._buildMenus=function(){const r=o.apply(this,arguments);inject();return r}}
  addEventListener('load',()=>{inject();const bar=document.querySelector('.menu')?.parentElement;if(bar)new MutationObserver(inject).observe(bar,{childList:true,subtree:true})})})();
