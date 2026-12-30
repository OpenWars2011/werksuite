/* VektorWerk – Kern: Dokument, Ebenen, Verlauf, Werkzeuge, Auswahl, Ansicht */
const P=paper;P.setup('cv');
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
let toastT;function toast(m,ms=2400){const t=$('#toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.add('hidden'),ms)}
const modal=$('#modal');function dialog(title,html,{onOk,onCancel,onInput,okText='OK',noCancel}={}){$('#mTitle').textContent=title;$('#mBody').innerHTML=html;modal.classList.remove('hidden');const close=()=>modal.classList.add('hidden');
  $('#mOk').textContent=okText;$('#mOk').classList.toggle('hidden',okText==='');$('#mCancel').textContent=noCancel?'Schließen':'Abbrechen';$('#mOk').onclick=async()=>{if(onOk&&(await onOk())===false)return;close()};$('#mCancel').onclick=()=>{onCancel&&onCancel();close()};$('#mBody').oninput=onInput||null}
function download(data,name,type){const b=data instanceof Blob?data:new Blob([data],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),8000)}
let tool='select',sel=[],hist=[],fut=[],docInfo={w:1200,h:800,name:'Unbenannt'},artLayer=null,uiLayer=null,spaceDown=false,dirty=false;
const style={fill:'#ff9a00',stroke:'#1d1d20',sw:2,fillOn:true,strokeOn:true,op:100,dash:'',cap:'round',join:'round',font:'Arial',fsize:48,weight:'normal',radius:0,sides:6,points:5,inner:50};
const isMeta=l=>l&&l.name&&l.name.startsWith('__'),userLayers=()=>P.project.layers.filter(l=>!isMeta(l));
const topOf=it=>{while(it.parent&&!(it.parent instanceof P.Layer))it=it.parent;return it};

/* ---------- Dokument & Ebenen ---------- */
function setupMeta(){artLayer=P.project.layers.find(l=>l.name==='__art');uiLayer=P.project.layers.find(l=>l.name==='__ui');
  if(!artLayer){artLayer=new P.Layer({name:'__art',insert:false});P.project.insertLayer(0,artLayer);const ab=new P.Path.Rectangle({point:[0,0],size:[docInfo.w,docInfo.h],fillColor:'white',name:'__artboard',insert:false});ab.shadowColor=new P.Color(0,0,0,.35);ab.shadowBlur=18;artLayer.addChild(ab)}
  artLayer.locked=true;if(!uiLayer){uiLayer=new P.Layer({name:'__ui',insert:false});P.project.addLayer(uiLayer)}else uiLayer.bringToFront();if(!userLayers().length)addLayer('Ebene 1',true);act()}
function act(){let l=P.project.activeLayer;if(!l||isMeta(l)){l=userLayers().pop()||addLayer('Ebene 1',true);l.activate()}return l}
function addLayer(name,silent){let n=userLayers().length+1;while(!name&&userLayers().some(l=>l.name==='Ebene '+n))n++;const l=new P.Layer({name:name||'Ebene '+n,insert:false});P.project.insertLayer(P.project.layers.indexOf(uiLayer)>=0?P.project.layers.indexOf(uiLayer):P.project.layers.length,l);l.activate();if(!silent)refresh();return l}
function newDoc(w,h,name){P.project.clear();docInfo={w,h,name:name||'Unbenannt'};artLayer=uiLayer=null;setupMeta();sel=[];hist=[];fut=[];fitView();refresh()}
function artboard(){return artLayer.children['__artboard']}
function resizeArtboard(w,h){pushHist('Zeichenfläche');docInfo.w=w;docInfo.h=h;artboard().remove();const ab=new P.Path.Rectangle({point:[0,0],size:[w,h],fillColor:docInfo.bg||'white',name:'__artboard',insert:false});ab.shadowColor=new P.Color(0,0,0,.35);ab.shadowBlur=18;artLayer.addChild(ab);fitView();refresh()}

/* ---------- Verlauf ---------- */
function snapshot(){const al=P.project.activeLayer,ui=uiLayer;ui&&ui.remove();const j=P.project.exportJSON({asString:true});ui&&P.project.addLayer(ui);if(al&&!isMeta(al))al.activate();return JSON.stringify({j,d:docInfo,a:userLayers().indexOf(al)})}
function restoreSnap(s){const o=JSON.parse(s);P.project.clear();P.project.importJSON(o.j);docInfo=o.d;artLayer=uiLayer=null;setupMeta();const L=userLayers();(L[o.a]||L[L.length-1]).activate();sel=[];refresh()}
function pushHist(){hist.push(snapshot());if(hist.length>60)hist.shift();fut=[];dirty=true;scheduleSave()}
function undo(){if(!hist.length)return toast('Nichts zum Rückgängigmachen');fut.push(snapshot());restoreSnap(hist.pop())}
function redo(){if(!fut.length)return;hist.push(snapshot());restoreSnap(fut.pop())}

/* ---------- Stil ---------- */
const col=(c,on)=>on&&c?new P.Color(c):null;
function applyStyle(it,isLine){it.fillColor=isLine?null:col(style.fill,style.fillOn);it.strokeColor=col(style.stroke,style.strokeOn||isLine);it.strokeWidth=style.sw;it.strokeCap=style.cap;it.strokeJoin=style.join;it.dashArray=style.dash?style.dash.split(/[ ,]+/).map(Number).filter(n=>n>0):[];it.opacity=style.op/100;return it}
const hexOf=c=>c&&c.toCSS?c.toCSS(true):null;

/* ---------- Ansicht ---------- */
function fitView(){const v=P.view,vs=v.viewSize;v.zoom=Math.min((vs.width-80)/docInfo.w,(vs.height-80)/docInfo.h);v.center=new P.Point(docInfo.w/2,docInfo.h/2);drawUI();status()}
function zoomAt(f,pt){const v=P.view,old=v.zoom,nz=clamp(old*f,.02,64);const c=v.center;v.zoom=nz;v.center=pt.add(c.subtract(pt).multiply(old/nz));drawUI();status()}
$('#cv').addEventListener('wheel',e=>{e.preventDefault();const v=P.view,pt=v.viewToProject(new P.Point(e.offsetX,e.offsetY));if(e.ctrlKey||e.altKey)zoomAt(Math.exp(-e.deltaY*(e.ctrlKey?.01:.002)),pt);else{v.center=v.center.add(new P.Point(e.shiftKey?e.deltaY:e.deltaX,e.shiftKey?0:e.deltaY).divide(v.zoom));drawUI()}},{passive:false});
P.view.onResize=()=>drawUI();

/* ---------- Auswahl & Griffe ---------- */
function selBounds(){if(!sel.length)return null;let b=sel[0].bounds;sel.slice(1).forEach(i=>b=b.unite(i.bounds));return b}
function drawUI(){if(!uiLayer)return;uiLayer.removeChildren();P.project.getItems({selected:true}).forEach(i=>{if(!(tool==='direct'))i.selected=false});
  const z=1/P.view.zoom;if(tool==='direct'){sel.forEach(i=>i.fullySelected=true)}else{const b=selBounds();if(b){const r=new P.Path.Rectangle({rectangle:b,strokeColor:'#1e90ff',strokeWidth:z,insert:false});uiLayer.addChild(r);handlePts(b).forEach(p=>uiLayer.addChild(new P.Path.Rectangle({point:p.subtract(4*z),size:[8*z,8*z],fillColor:'white',strokeColor:'#1e90ff',strokeWidth:z,insert:false})))}}
  if(marq)uiLayer.addChild(new P.Path.Rectangle({rectangle:marq,strokeColor:'#1e90ff',dashArray:[4*z,3*z],strokeWidth:z,fillColor:new P.Color(.12,.56,1,.08),insert:false}));
  if(guidesOn&&smart)uiLayer.addChild(smart);uiLayer.bringToFront();if(window.updCtrl)updCtrl()}
const handlePts=b=>[b.topLeft,b.topCenter,b.topRight,b.rightCenter,b.bottomRight,b.bottomCenter,b.bottomLeft,b.leftCenter];
function setSel(items){P.project.deselectAll();sel=items.filter(Boolean);drawUI();window.buildPanels&&buildPanels();status()}
function selectAll(){setSel(userLayers().filter(l=>!l.locked&&l.visible).flatMap(l=>l.children.slice()))}

/* ---------- Werkzeuge ---------- */
let drag=null,marq=null,penPath=null,preview=null,guidesOn=true,smart=null;
const T=new P.Tool();T.minDistance=0;
const hitOpts=(extra={})=>({fill:true,stroke:true,tolerance:5/P.view.zoom,match:h=>!isMeta(h.item.layer)&&!h.item.layer.locked&&h.item.visible&&!h.item.locked,...extra});
T.onMouseDown=e=>{const pt=e.point,z=1/P.view.zoom;if(e.event.button===1||spaceDown||tool==='hand'){drag={k:'pan',last:e.event};return}
  if(tool==='zoom'){zoomAt(e.modifiers.alt?1/1.6:1.6,pt);return}
  if(tool==='select'){const b=selBounds();if(b){const hp=handlePts(b),hi=hp.findIndex(p=>p.getDistance(pt)<7*z);if(hi>=0){pushHist();drag={k:'scale',hi,b0:b.clone(),last:b.clone()};return}
      const corners=[b.topLeft,b.topRight,b.bottomRight,b.bottomLeft];if(corners.some(p=>{const d=p.getDistance(pt);return d>=7*z&&d<22*z})&&!b.contains(pt)){pushHist();drag={k:'rot',c:b.center,a0:pt.subtract(b.center).angle,acc:0};return}}
    const h=P.project.hitTest(pt,hitOpts());if(h){const it=topOf(h.item);if(e.modifiers.shift){sel.includes(it)?sel.splice(sel.indexOf(it),1):sel.push(it);setSel(sel.slice())}else if(!sel.includes(it))setSel([it]);
      pushHist();if(e.modifiers.alt){const cl=sel.map(i=>i.clone());setSel(cl)}drag={k:'move',start:pt,tot:new P.Point(0,0)};return}
    if(!e.modifiers.shift)setSel([]);drag={k:'marq',start:pt,add:e.modifiers.shift};return}
  if(tool==='direct'){const h=P.project.hitTest(pt,hitOpts({segments:true,handles:true}));if(!h){setSel([]);return}const path=h.item;if(!sel.includes(path))setSel([path]);pushHist();
    if(h.type==='segment'){if(e.modifiers.alt){const s=h.segment;s.hasHandles()?s.clearHandles():s.smooth();drawUI();return}drag={k:'seg',seg:h.segment}}else if(h.type==='handle-in'||h.type==='handle-out')drag={k:'hdl',seg:h.segment,which:h.type==='handle-in'?'handleIn':'handleOut',alt:e.modifiers.alt};else drag={k:'move',start:pt,tot:new P.Point(0,0)};return}
  if(tool==='pen'){act();if(!penPath){pushHist();penPath=applyStyle(new P.Path({segments:[pt]}));penPath.fillColor=null;penPath.fullySelected=true}else{const f=penPath.firstSegment.point;if(penPath.segments.length>2&&f.getDistance(pt)<8*z){penPath.closed=true;penPath.fillColor=col(style.fill,style.fillOn);finishPen();return}penPath.add(pt);penPath.fullySelected=true}drag={k:'pen',seg:penPath.lastSegment};return}
  if(tool==='pencil'){pushHist();act();drag={k:'pencil',path:applyStyle(new P.Path({segments:[pt]}),true)};drag.path.strokeColor=col(style.stroke,true);return}
  if(['rect','ellipse','line','poly','star'].includes(tool)){pushHist();act();drag={k:'shape',start:pt};return}
  if(tool==='text'){const h=P.project.hitTest(pt,hitOpts());if(h&&h.item instanceof P.PointText){textDialog(h.item);return}textDialog(null,pt);return}
  if(tool==='eyedrop'){const h=P.project.hitTest(pt,hitOpts());if(!h)return;const s=h.item;if(sel.length){pushHist();sel.forEach(i=>{i.fillColor=s.fillColor&&s.fillColor.clone();i.strokeColor=s.strokeColor&&s.strokeColor.clone();i.strokeWidth=s.strokeWidth;i.opacity=s.opacity})}style.fill=hexOf(s.fillColor)||style.fill;style.fillOn=!!s.fillColor;style.stroke=hexOf(s.strokeColor)||style.stroke;style.strokeOn=!!s.strokeColor;style.sw=s.strokeWidth;refresh();return}
  if(tool==='scissors'){const h=P.project.hitTest(pt,hitOpts({fill:false,segments:true}));if(!h||!(h.item instanceof P.Path))return toast('Auf eine Kontur klicken.');pushHist();const loc=h.location||h.item.getNearestLocation(pt);const np=h.item.splitAt(loc);setSel([h.item,np].filter(Boolean));refresh();return}};
T.onMouseDrag=e=>{if(!drag)return;const pt=e.point,z=1/P.view.zoom;
  if(drag.k==='pan'){const v=P.view,d=new P.Point(e.event.clientX-drag.last.clientX,e.event.clientY-drag.last.clientY);v.center=v.center.subtract(d.divide(v.zoom));drag.last=e.event;drawUI();return}
  if(drag.k==='move'){let d=e.delta;if(e.modifiers.shift){const t=drag.tot.add(d);const want=Math.abs(t.x)>Math.abs(t.y)?new P.Point(t.x,0):new P.Point(0,t.y);d=want.subtract(drag.cons||new P.Point(0,0));drag.cons=want}drag.tot=drag.tot.add(e.delta);(sel.length?sel:[]).forEach(i=>i.position=i.position.add(d));drawUI();return}
  if(drag.k==='scale'){const b=drag.last,hi=drag.hi,anchor=handlePts(b)[(hi+4)%8];const p=pt;let l=b.left,r=b.right,t=b.top,bo=b.bottom;
    if([0,6,7].includes(hi))l=Math.min(p.x,b.right-1);if([2,3,4].includes(hi))r=Math.max(p.x,b.left+1);if([0,1,2].includes(hi))t=Math.min(p.y,b.bottom-1);if([4,5,6].includes(hi))bo=Math.max(p.y,b.top+1);
    let sx=(r-l)/b.width,sy=(bo-t)/b.height;if(hi%2===1){if(hi===1||hi===5)sx=1;else sy=1}if(e.modifiers.shift&&hi%2===0){const s=Math.max(sx,sy);sx=sy=s}
    sel.forEach(i=>i.scale(sx,sy,anchor));drag.last=selBounds();drawUI();return}
  if(drag.k==='rot'){let a=pt.subtract(drag.c).angle-drag.a0;if(e.modifiers.shift)a=Math.round(a/15)*15;const d=a-drag.acc;sel.forEach(i=>i.rotate(d,drag.c));drag.acc=a;drawUI();return}
  if(drag.k==='marq'){marq=new P.Rectangle(drag.start,pt);drawUI();return}
  if(drag.k==='seg'){drag.seg.point=drag.seg.point.add(e.delta);return}
  if(drag.k==='hdl'){const s=drag.seg;s[drag.which]=s[drag.which].add(e.delta);if(!drag.alt&&!e.modifiers.alt){const o=drag.which==='handleIn'?'handleOut':'handleIn';s[o]=s[drag.which].multiply(-1)}return}
  if(drag.k==='pen'){const s=drag.seg,d=pt.subtract(s.point);s.handleOut=d;s.handleIn=d.multiply(-1);return}
  if(drag.k==='pencil'){drag.path.add(pt);return}
  if(drag.k==='shape'){preview&&preview.remove();let a=drag.start,b=pt;if(e.modifiers.shift&&tool!=='line'){const d=b.subtract(a),m=Math.max(Math.abs(d.x),Math.abs(d.y));b=a.add(new P.Point(Math.sign(d.x||1)*m,Math.sign(d.y||1)*m))}
    if(e.modifiers.shift&&tool==='line'){const d=b.subtract(a);d.angle=Math.round(d.angle/45)*45;b=a.add(d)}let r=new P.Rectangle(a,b);if(e.modifiers.alt){r=new P.Rectangle(a.subtract(b.subtract(a)),b)}
    const R=Math.hypot(b.x-a.x,b.y-a.y);preview=tool==='rect'?new P.Path.Rectangle({rectangle:r,radius:style.radius}):tool==='ellipse'?new P.Path.Ellipse(r):tool==='line'?new P.Path.Line(a,b):tool==='poly'?new P.Path.RegularPolygon(a,style.sides,R):new P.Path.Star(a,style.points,R*style.inner/100,R);
    if(tool==='poly'||tool==='star')preview.rotate(b.subtract(a).angle+90,a);applyStyle(preview,tool==='line');return}};
T.onMouseUp=e=>{const d=drag;drag=null;if(!d)return;
  if(d.k==='move'&&d.tot.length<.01&&!e.modifiers.alt)hist.pop();
  if(d.k==='marq'){const r=marq;marq=null;if(r&&r.width+r.height>2){const items=userLayers().filter(l=>!l.locked&&l.visible).flatMap(l=>l.children.filter(c=>c.visible&&!c.locked&&r.intersects(c.bounds)));setSel(d.add?[...new Set([...sel,...items])]:items)}else drawUI();return}
  if(d.k==='pencil'){if(d.path.segments.length<3){d.path.remove();hist.pop();return}d.path.simplify(2.5);if(d.path.firstSegment.point.getDistance(d.path.lastSegment.point)<10/P.view.zoom&&style.fillOn){d.path.closed=true;d.path.fillColor=col(style.fill,true)}setSel([d.path]);return}
  if(d.k==='shape'){if(!preview||preview.bounds.width+preview.bounds.height<2){preview&&preview.remove();preview=null;hist.pop();return}const it=preview;preview=null;it.name={rect:'Rechteck',ellipse:'Ellipse',line:'Linie',poly:'Polygon',star:'Stern'}[tool];setSel([it]);refresh();return}
  if(d.k==='pen')return;refresh()};
T.onMouseMove=e=>{$('#sPos').textContent=`X ${Math.round(e.point.x)}  Y ${Math.round(e.point.y)}`;if(tool==='select'){const b=selBounds(),z=1/P.view.zoom;let cur='default';if(b){const hi=handlePts(b).findIndex(p=>p.getDistance(e.point)<7*z);if(hi>=0)cur=['nwse','ns','nesw','ew'][hi%4]+'-resize';else if([b.topLeft,b.topRight,b.bottomRight,b.bottomLeft].some(p=>{const d=p.getDistance(e.point);return d>=7*z&&d<22*z})&&!b.contains(e.point))cur='crosshair'}$('#cv').style.cursor=spaceDown?'grab':cur}};
function finishPen(){if(!penPath)return;const p=penPath;penPath=null;p.fullySelected=false;if(p.segments.length<2){p.remove();hist.pop()}else{p.name='Pfad';setSel([p])}refresh()}
const TOOLS=[['select','Auswahl (V)','<path d="M5 3l10 6-4.5 1.2L13 16l-2 1-2.6-5.6L5 14z" fill="currentColor"/>'],['direct','Direktauswahl (A)','<path d="M5 3l10 6-4.5 1.2L13 16l-2 1-2.6-5.6L5 14z"/>'],['pen','Zeichenstift (P)','<path d="M10 2l5 9-5 7-5-7zM10 11v-2"/>'],['pencil','Buntstift (N)','<path d="M3 17l2-6 9-9 4 4-9 9zM13 3l4 4"/>'],
 ['rect','Rechteck (M)','<rect x="3" y="5" width="14" height="10"/>'],['ellipse','Ellipse (L)','<ellipse cx="10" cy="10" rx="7" ry="5"/>'],['poly','Polygon','<path d="M10 3l7 5-3 8H6L3 8z"/>'],['star','Stern','<path d="M10 2.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 7.8l5-.7z"/>'],
 ['line','Liniensegment (\\)','<path d="M4 16L16 4"/>'],['text','Text (T)','<path d="M4 4h12M10 4v13M7.5 17h5"/>'],['scissors','Schere (C)','<circle cx="6" cy="14" r="2.5"/><circle cx="14" cy="14" r="2.5"/><path d="M7.5 12 15 3M12.5 12 5 3"/>'],['eyedrop','Pipette (I)','<path d="M12.5 4.5l3 3-8.5 8.5H4v-3z"/>'],['hand','Hand (H)','<path d="M7 10V5a1 1 0 0 1 2 0v4V3.5a1 1 0 0 1 2 0V9V4.5a1 1 0 0 1 2 0V10V6.5a1 1 0 0 1 2 0V12c0 3.5-2 6-5.5 6-2 0-3.2-1-4.3-2.5L3.6 12a1.1 1.1 0 0 1 1.8-1.3L7 12.5"/>'],['zoom','Zoom (Z)','<circle cx="8.5" cy="8.5" r="5"/><path d="M12.5 12.5 17 17"/>']];
function setTool(t){if(penPath&&t!=='pen')finishPen();tool=t;$$('.tool').forEach(b=>b.classList.toggle('on',b.dataset.t===t));$('#cv').style.cursor={hand:'grab',zoom:'zoom-in',text:'text',pen:'crosshair',pencil:'crosshair',eyedrop:'crosshair',scissors:'crosshair'}[t]||(['rect','ellipse','line','poly','star'].includes(t)?'crosshair':'default');
  P.project.deselectAll();drawUI();$('#sHint').textContent={select:'Klicken/ziehen zum Auswählen · Griffe skalieren · außerhalb der Ecken drehen · Alt+Ziehen dupliziert',direct:'Ankerpunkte und Griffe bearbeiten · Alt+Klick auf Punkt: Ecke/Kurve',pen:'Klicken = Ecke · Ziehen = Kurve · auf Startpunkt = schließen · Enter = fertig',pencil:'Freihand zeichnen',scissors:'Auf Kontur klicken, um sie zu teilen',eyedrop:'Stil eines Objekts übernehmen',text:'Klicken, um Text zu setzen'}[t]||'Umschalt = gleichmäßig · Alt = von der Mitte';if(window.updCtrl)updCtrl()}
function textDialog(it,pt){dialog(it?'Text bearbeiten':'Text',`<textarea id="tt" rows="3" style="width:100%">${esc(it?it.content:'')}</textarea><div class="f">Schrift<select id="tf">${['Arial','Helvetica','Georgia','Times New Roman','Verdana','Trebuchet MS','Impact','Courier New','Segoe UI','Comic Sans MS'].map(f=>`<option ${f===(it?it.fontFamily:style.font)?'selected':''}>${f}</option>`).join('')}</select></div><div class="f">Größe<input type="number" id="ts" value="${it?it.fontSize:style.fsize}"></div><div class="f">Schnitt<select id="tw"><option value="normal">Normal</option><option value="bold">Fett</option><option value="italic">Kursiv</option><option value="bold italic">Fett kursiv</option></select></div><div class="f">Ausrichtung<select id="tj"><option value="left">Links</option><option value="center">Mitte</option><option value="right">Rechts</option></select></div>`,{
  onOk:()=>{const c=$('#tt').value;if(!c.trim())return;pushHist();act();const t=it||applyStyle(new P.PointText({point:pt}),false);if(!it){t.fillColor=col(style.fill,true)||new P.Color('black');t.strokeColor=null}t.content=c;t.fontFamily=$('#tf').value;t.fontSize=+$('#ts').value||48;t.fontWeight=$('#tw').value;t.justification=$('#tj').value;t.name='Text';style.font=t.fontFamily;style.fsize=t.fontSize;setSel([t]);refresh()}});if(it){$('#tw').value=it.fontWeight||'normal';$('#tj').value=it.justification||'left'}setTimeout(()=>$('#tt').focus(),0)}
function status(){$('#sDoc').textContent=`${docInfo.name} · ${docInfo.w}×${docInfo.h} px · ${Math.round(P.view.zoom*100)} %`;$('#sSel').textContent=sel.length?sel.length+' Objekt(e)':''}
function refresh(){drawUI();window.buildPanels&&buildPanels();status();scheduleSave()}
let saveT;function scheduleSave(){window.WKAbs?.merke();clearTimeout(saveT);saveT=setTimeout(async()=>{try{const db=await idb();db.transaction('d','readwrite').objectStore('d').put(snapshot(),'auto')}catch(e){}},1200)}
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('vektorwerk',1);r.onupgradeneeded=()=>r.result.createObjectStore('d');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function loadAuto(){try{const db=await idb(),s=await window.WKAbs?.hol()||await new Promise(r=>{const q=db.transaction('d').objectStore('d').get('auto');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)});if(s){restoreSnap(s);fitView();toast('Letztes Dokument wiederhergestellt');return true}}catch(e){}return false}
