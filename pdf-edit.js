/* PDFWerk – Bearbeiten: Objekte auf Seiten, Werkzeuge, Unterschrift, Einbrennen */
let tool='select',selObj=null,pending=null,clipObj=null;
const def={color:'#e5484d',fill:'',lw:2,size:14,font:'Helvetica',bold:false,italic:false,op:1,hl:'#ffd400',text:'#111111'};
const BOX=new Set(['rect','ellipse','image','hl','white','redact','field','stamp']),LINE=new Set(['line','arrow','measure']);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const FAM={Helvetica:'Helvetica,Arial,sans-serif',Times:'"Times New Roman",Times,serif',Courier:'"Courier New",Courier,monospace'};
const mctx=document.createElement('canvas').getContext('2d');
function textBox(o){mctx.font=`${o.italic?'italic ':''}${o.bold?'bold ':''}${o.size}px ${FAM[o.font]}`;const ls=o.text.split('\n');return{x:o.x,y:o.y,w:Math.max(8,...ls.map(l=>mctx.measureText(l).width)),h:ls.length*o.size*1.2}}
function bbox(o){if(o.t==='text')return textBox(o);if(o.t==='note')return{x:o.x,y:o.y,w:22,h:22};if(LINE.has(o.t))return{x:Math.min(o.x1,o.x2),y:Math.min(o.y1,o.y2),w:Math.abs(o.x2-o.x1),h:Math.abs(o.y2-o.y1)};
  if(o.t==='ink'){const xs=o.pts.map(p=>p[0]),ys=o.pts.map(p=>p[1]);return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}}return{x:o.x,y:o.y,w:o.w,h:o.h}}
const mm=pt=>(pt*25.4/72);

/* ---------- Darstellung ---------- */
function objSvg(o){const c=o.color||def.color,op=o.op??1;
  switch(o.t){
  case'text':{const lines=o.text.split('\n');return`<text x="${o.x}" y="${o.y+o.size*.8}" font-size="${o.size}" fill="${o.color}" font-family='${FAM[o.font]}' font-weight="${o.bold?'bold':'normal'}" font-style="${o.italic?'italic':'normal'}" opacity="${op}" xml:space="preserve">${lines.map((l,k)=>`<tspan x="${o.x}" dy="${k?o.size*1.2:0}">${esc(l)||' '}</tspan>`).join('')}</text>`}
  case'rect':return`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="${o.fill||'none'}" stroke="${o.lw?c:'none'}" stroke-width="${o.lw}" opacity="${op}"/>`;
  case'ellipse':return`<ellipse cx="${o.x+o.w/2}" cy="${o.y+o.h/2}" rx="${o.w/2}" ry="${o.h/2}" fill="${o.fill||'none'}" stroke="${o.lw?c:'none'}" stroke-width="${o.lw}" opacity="${op}"/>`;
  case'line':case'arrow':case'measure':{let s=`<line x1="${o.x1}" y1="${o.y1}" x2="${o.x2}" y2="${o.y2}" stroke="${c}" stroke-width="${o.lw}" stroke-linecap="round" opacity="${op}"/>`;
    if(o.t!=='line')arrowHeads(o).forEach(h=>s+=`<polyline points="${h.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${o.lw}" stroke-linecap="round" stroke-linejoin="round"/>`);
    if(o.t==='measure'){const mx=(o.x1+o.x2)/2,my=(o.y1+o.y2)/2;s+=`<text x="${mx}" y="${my-6}" font-size="11" text-anchor="middle" fill="${c}" font-family="Arial" paint-order="stroke" stroke="#fff" stroke-width="3">${measureLabel(o)}</text>`}return s}
  case'ink':return`<path d="${inkPath(o.pts)}" fill="none" stroke="${c}" stroke-width="${o.lw}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
  case'hl':return`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="${o.color}" opacity=".4" style="mix-blend-mode:multiply"/>`;
  case'white':return`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="${o.fill||'#ffffff'}"/>`;
  case'redact':return`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="#000" fill-opacity=".55" stroke="#e5484d" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  case'image':return`<image href="${o.src}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" preserveAspectRatio="none" opacity="${op}"/>`;
  case'stamp':return`<g opacity="${op}"><rect x="${o.x+1}" y="${o.y+1}" width="${o.w-2}" height="${o.h-2}" rx="6" fill="none" stroke="${c}" stroke-width="2.5"/><text x="${o.x+o.w/2}" y="${o.y+o.h*.52}" text-anchor="middle" font-size="${o.h*.38}" font-weight="bold" font-family="Arial" fill="${c}">${esc(o.label)}</text><text x="${o.x+o.w/2}" y="${o.y+o.h*.82}" text-anchor="middle" font-size="${o.h*.17}" font-family="Arial" fill="${c}">${esc(o.sub||'')}</text></g>`;
  case'note':return`<g><rect x="${o.x}" y="${o.y}" width="22" height="22" rx="3" fill="${o.color||'#ffd400'}" stroke="#7a6400"/><path d="M${o.x+5} ${o.y+7}h12M${o.x+5} ${o.y+11}h12M${o.x+5} ${o.y+15}h8" stroke="#5a4a00" stroke-width="1.4"/><title>${esc(o.text)}</title></g>`;
  case'field':return`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="#4f8cff22" stroke="#4f8cff" stroke-width="1"/><text x="${o.x+3}" y="${o.y+Math.min(o.h-3,12)}" font-size="10" fill="#2a5cc8" font-family="Arial">${o.kind==='check'?'☐':'▭'} ${esc(o.name)}</text>`}return''}
function arrowHeads(o){const a=Math.atan2(o.y2-o.y1,o.x2-o.x1),L=6+o.lw*2.5,h=(x,y,ang)=>[[x+Math.cos(ang+2.6)*L,y+Math.sin(ang+2.6)*L],[x,y],[x+Math.cos(ang-2.6)*L,y+Math.sin(ang-2.6)*L]];return o.t==='arrow'?[h(o.x2,o.y2,a)]:[h(o.x2,o.y2,a),h(o.x1,o.y1,a+Math.PI)]}
const measureLabel=o=>(mm(Math.hypot(o.x2-o.x1,o.y2-o.y1))*(o.scale||1)).toFixed(1).replace('.',',')+' mm';
const inkPath=pts=>pts.map((p,k)=>(k?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
function drawObjs(i){const d=pageEl(i);if(!d)return;const svg=d.querySelector('svg.ov');let s=(objs[i]||[]).map(objSvg).join('');
  if(selObj&&selObj.i===i){const b=bbox(selObj.o),z=1/zoom;s+=`<rect x="${b.x-3*z}" y="${b.y-3*z}" width="${b.w+6*z}" height="${b.h+6*z}" fill="none" stroke="#4f8cff" stroke-width="${1.5*z}" stroke-dasharray="${4*z} ${3*z}"/>`;
    if(BOX.has(selObj.o.t)||selObj.o.t==='text')s+=`<rect x="${b.x+b.w-4*z}" y="${b.y+b.h-4*z}" width="${8*z}" height="${8*z}" fill="#fff" stroke="#4f8cff" stroke-width="${1.5*z}"/>`}
  if(drag&&drag.i===i&&drag.preview)s+=objSvg(drag.preview);svg.innerHTML=s}

/* ---------- Werkzeuge ---------- */
const TOOLDEF={select:'Auswählen',hand:'Hand',edittext:'Text bearbeiten',text:'Text hinzufügen',image:'Bild',sig:'Unterschrift',stamp:'Stempel',hl:'Markieren',ink:'Zeichnen',rect:'Rechteck',ellipse:'Ellipse',line:'Linie',arrow:'Pfeil',white:'Abdecken',note:'Kommentar',measure:'Messen',redact:'Schwärzen',field:'Formularfeld'};
const HINTS={select:'Objekte anklicken, verschieben, Größe ändern · Entf löscht',hand:'Seiten verschieben',edittext:'Vorhandenen Text anklicken, um ihn zu ändern',text:'Klicken, um Text einzufügen',hl:'Bereich aufziehen, um ihn zu markieren',ink:'Freihand zeichnen',white:'Bereich mit Weiß abdecken (nicht sicher – dafür Schwärzen verwenden)',redact:'Bereiche markieren, dann „Schwärzungen anwenden“',note:'Klicken, um einen Kommentar anzuheften',measure:'Strecke ziehen, um sie zu messen',field:'Rechteck für ein Formularfeld aufziehen',image:'Klicken, um das Bild zu platzieren',sig:'Klicken, um die Unterschrift zu platzieren',stamp:'Klicken, um den Stempel zu platzieren'};
function setTool(t){if(t==='edittext'&&!needDoc())return;tool=t;if(t!=='image'&&t!=='sig'&&t!=='stamp')pending=null;document.body.classList.toggle('editmode',t==='edittext');
  if(t==='edittext')$$('.page').forEach(d=>{if(pages[+d.dataset.i].rz)buildTextLayer(+d.dataset.i)});
  $$('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===t));$('#pages').style.cursor=t==='hand'?'grab':t==='select'?'default':t==='edittext'?'text':'crosshair';
  $('#sHint').textContent=HINTS[t]||'';$$('.tl').forEach(tl=>tl.style.pointerEvents=t==='edittext'?'auto':'none');selObj=null;pages.forEach((_,i)=>drawObjs(i));buildProps()}
function ptOf(e,d){const r=d.getBoundingClientRect();return{x:(e.clientX-r.left)/zoom,y:(e.clientY-r.top)/zoom}}
function hitTest(i,p){const L=objs[i]||[],t=6/zoom;for(let k=L.length-1;k>=0;k--){const o=L[k];
  if(LINE.has(o.t)){const dx=o.x2-o.x1,dy=o.y2-o.y1,l2=dx*dx+dy*dy||1,u=Math.max(0,Math.min(1,((p.x-o.x1)*dx+(p.y-o.y1)*dy)/l2));if(Math.hypot(o.x1+u*dx-p.x,o.y1+u*dy-p.y)<t+o.lw)return o;continue}
  if(o.t==='ink'){if(o.pts.some(q=>Math.hypot(q[0]-p.x,q[1]-p.y)<t+o.lw))return o;continue}
  const b=bbox(o);if(p.x>=b.x-t&&p.x<=b.x+b.w+t&&p.y>=b.y-t&&p.y<=b.y+b.h+t)return o}return null}
let drag=null;
$('#pages').addEventListener('pointerdown',async e=>{const d=e.target.closest('.page');if(!d||e.button!==0)return;const i=+d.dataset.i,p=ptOf(e,d);cur=i;updCur();
  if(tool==='hand'){drag={hand:true,sx:e.clientX,sy:e.clientY,st:$('#viewer').scrollTop,sl:$('#viewer').scrollLeft};$('#pages').setPointerCapture(e.pointerId);return}
  if(tool==='edittext')return;
  if(tool==='select'){const o=hitTest(i,p);if(!o){selObj=null;pages.forEach((_,k)=>drawObjs(k));buildProps();return}const b=bbox(o),z=8/zoom;
    selObj={i,o};pushHist('Objekt bearbeiten');drag={i,mode:(BOX.has(o.t)||o.t==='text')&&p.x>b.x+b.w-z&&p.y>b.y+b.h-z?'resize':'move',p0:p,o0:JSON.parse(JSON.stringify(o))};$('#pages').setPointerCapture(e.pointerId);drawObjs(i);buildProps();return}
  if(tool==='text'){pushHist('Text');const o={t:'text',x:p.x,y:p.y-def.size*.5,text:'',size:def.size,color:def.text,font:def.font,bold:def.bold,italic:def.italic,op:1};objs[i].push(o);textEditDialog(i,o,true);return}
  if(tool==='note'){dialog('Kommentar',`<textarea id="nt" rows="5" style="width:100%" placeholder="Dein Kommentar…"></textarea>`,{onOk:()=>{const t=$('#nt').value.trim();if(!t)return;pushHist('Kommentar');objs[i].push({t:'note',x:p.x-11,y:p.y-11,text:t,color:'#ffd400'});drawObjs(i)}});setTimeout(()=>$('#nt').focus(),0);return}
  if(pending&&(tool==='image'||tool==='sig'||tool==='stamp')){pushHist(TOOLDEF[tool]);const o={...pending,x:p.x-pending.w/2,y:p.y-pending.h/2};objs[i].push(o);selObj={i,o};if(tool!=='stamp'){setTool('select');selObj={i,o}}drawObjs(i);buildProps();return}
  if(tool==='image'||tool==='sig'||tool==='stamp'){toast('Zuerst Inhalt auswählen.');return}
  if(tool==='ink'){drag={i,preview:{t:'ink',pts:[[p.x,p.y]],color:def.color,lw:def.lw,op:def.op}}}
  else if(LINE.has(tool))drag={i,p0:p,preview:{t:tool,x1:p.x,y1:p.y,x2:p.x,y2:p.y,color:def.color,lw:tool==='measure'?1:def.lw,op:def.op}};
  else drag={i,p0:p,preview:{t:tool,x:p.x,y:p.y,w:0,h:0,color:tool==='hl'?def.hl:def.color,fill:tool==='white'?'#ffffff':def.fill,lw:def.lw,op:def.op,...(tool==='field'?{kind:'text',name:'Feld'+(Date.now()%10000)}:{})}};
  $('#pages').setPointerCapture(e.pointerId)});
$('#pages').addEventListener('pointermove',e=>{if(!drag)return;if(drag.hand){const v=$('#viewer');v.scrollTop=drag.st-(e.clientY-drag.sy);v.scrollLeft=drag.sl-(e.clientX-drag.sx);return}
  const d=pageEl(drag.i),p=ptOf(e,d);
  if(drag.mode){const o=selObj.o,o0=drag.o0,dx=p.x-drag.p0.x,dy=p.y-drag.p0.y;
    if(drag.mode==='move'){if(LINE.has(o.t)){o.x1=o0.x1+dx;o.y1=o0.y1+dy;o.x2=o0.x2+dx;o.y2=o0.y2+dy}else if(o.t==='ink')o.pts=o0.pts.map(q=>[q[0]+dx,q[1]+dy]);else{o.x=o0.x+dx;o.y=o0.y+dy}}
    else if(o.t==='text'){const b=textBox(o0);o.size=Math.max(4,o0.size*(b.w+dx)/b.w)}
    else{o.w=Math.max(4,o0.w+dx);o.h=e.shiftKey||o.t==='image'||o.t==='stamp'?o.w*o0.h/o0.w:Math.max(4,o0.h+dy)}drawObjs(drag.i);return}
  const pv=drag.preview;if(pv.t==='ink'){pv.pts.push([p.x,p.y])}else if(LINE.has(pv.t)){let x=p.x,y=p.y;if(e.shiftKey){const a=Math.round(Math.atan2(y-pv.y1,x-pv.x1)/(Math.PI/4))*(Math.PI/4),l=Math.hypot(x-pv.x1,y-pv.y1);x=pv.x1+Math.cos(a)*l;y=pv.y1+Math.sin(a)*l}pv.x2=x;pv.y2=y}
  else{pv.x=Math.min(p.x,drag.p0.x);pv.y=Math.min(p.y,drag.p0.y);pv.w=Math.abs(p.x-drag.p0.x);pv.h=e.shiftKey?pv.w:Math.abs(p.y-drag.p0.y)}drawObjs(drag.i)});
$('#pages').addEventListener('pointerup',()=>{if(!drag)return;const d=drag;drag=null;if(d.hand||d.mode){if(d.mode){const a=JSON.stringify(d.o0),b=JSON.stringify(selObj.o);if(a===b)hist.pop()}buildProps();return}
  const pv=d.preview,b=bbox(pv);if(pv.t!=='ink'&&b.w<3&&b.h<3){drawObjs(d.i);return}if(pv.t==='ink'&&pv.pts.length<2){drawObjs(d.i);return}
  if(pv.t==='ink')pv.pts=simplify(pv.pts,.6/zoom);pushHist(TOOLDEF[pv.t]);objs[d.i].push(pv);if(pv.t==='field'){fieldDialog(d.i,pv)}drawObjs(d.i);status()});
function simplify(pts,eps){if(pts.length<3)return pts;const out=[pts[0]];for(const p of pts){const l=out[out.length-1];if(Math.hypot(p[0]-l[0],p[1]-l[1])>=eps*3)out.push(p)}out.push(pts[pts.length-1]);return out}
$('#pages').addEventListener('dblclick',e=>{if(tool!=='select'||!selObj)return;const o=selObj.o;if(o.t==='text'){pushHist('Text bearbeiten');textEditDialog(selObj.i,o,false)}else if(o.t==='note')noteEdit(selObj);else if(o.t==='field')fieldDialog(selObj.i,o)});

/* ---------- Dialoge für Objekte ---------- */
function textEditDialog(i,o,isNew){const old={...o};
  dialog(isNew?'Text hinzufügen':'Text bearbeiten',`<textarea id="tx" rows="4" style="width:100%">${esc(o.text)}</textarea>
   <div class="f">Schrift<select id="tf"><option>Helvetica</option><option>Times</option><option>Courier</option></select></div><div class="f">Größe (pt)<input type="number" id="ts" value="${o.size}" min="4" max="300" step="0.5"></div>
   <div class="f">Farbe<input type="color" id="tc" value="${o.color}"></div><div class="f"><span><label style="display:inline-flex;gap:5px;align-items:center;margin-right:14px"><input type="checkbox" id="tb" ${o.bold?'checked':''}> Fett</label><label style="display:inline-flex;gap:5px;align-items:center"><input type="checkbox" id="ti" ${o.italic?'checked':''}> Kursiv</label></span></div>`,{
   onInput:()=>{Object.assign(o,{text:$('#tx').value,font:$('#tf').value,size:+$('#ts').value||12,color:$('#tc').value,bold:$('#tb').checked,italic:$('#ti').checked});drawObjs(i)},
   onOk:()=>{if(!o.text.trim()){objs[i].splice(objs[i].indexOf(o),1);drawObjs(i)}if(isNew){def.size=o.size;def.text=o.color;def.font=o.font;def.bold=o.bold}},
   onCancel:()=>{if(isNew){objs[i].splice(objs[i].indexOf(o),1);hist.pop()}else Object.assign(o,old);drawObjs(i)}});$('#tf').value=o.font;setTimeout(()=>$('#tx').focus(),0)}
function noteEdit(s){dialog('Kommentar bearbeiten',`<textarea id="nt" rows="5" style="width:100%">${esc(s.o.text)}</textarea>`,{onOk:()=>{pushHist('Kommentar');s.o.text=$('#nt').value;drawObjs(s.i)}})}
function fieldDialog(i,o){dialog('Formularfeld',`<div class="f">Name<input id="fn" value="${esc(o.name)}"></div><div class="f">Typ<select id="fk"><option value="text">Textfeld</option><option value="multi">Mehrzeiliges Textfeld</option><option value="check">Kontrollkästchen</option><option value="combo">Dropdown</option></select></div><div class="f">Optionen (Dropdown, mit Komma)<input id="fo" value="${esc(o.opts||'')}"></div>`,{onOk:()=>{o.name=$('#fn').value.trim()||o.name;o.kind=$('#fk').value;o.opts=$('#fo').value;drawObjs(i)}});$('#fk').value=o.kind}

/* ---------- Text bearbeiten (vorhandener Text) ---------- */
function sampleColors(i,it){const c=pageEl(i).querySelector('canvas'),s=c.width/pages[i].w,x=c.getContext('2d');try{const d=x.getImageData(Math.max(0,it.x*s),Math.max(0,it.y*s),Math.max(1,it.w*s),Math.max(1,it.h*1.1*s)).data;let dk=765,dc=[0,0,0],lt=-1,lc=[255,255,255];
  for(let k=0;k<d.length;k+=4){const v=d[k]+d[k+1]+d[k+2];if(v<dk){dk=v;dc=[d[k],d[k+1],d[k+2]]}if(v>lt){lt=v;lc=[d[k],d[k+1],d[k+2]]}}const h=a=>'#'+a.map(v=>v.toString(16).padStart(2,'0')).join('');return{fg:h(dc),bg:h(lc)}}catch(e){return{fg:'#000000',bg:'#ffffff'}}}
function bindTextEdit(i){pageEl(i).querySelectorAll('.tl span').forEach(s=>s.onclick=async()=>{if(tool!=='edittext')return;const it=(await getText(i))[+s.dataset.k],col=sampleColors(i,it),fam=/times|serif/i.test(it.font)&&!/sans/i.test(it.font)?'Times':/courier|mono/i.test(it.font)?'Courier':'Helvetica';
  pushHist('Text bearbeiten');const w={t:'white',x:it.x-1,y:it.y-it.h*.05,w:it.w+2,h:it.h*1.3,fill:col.bg},o={t:'text',x:it.x,y:it.y+it.h*.2,text:it.str,size:+it.h.toFixed(1),color:col.fg,font:fam,bold:false,italic:false,op:1};
  objs[i].push(w,o);s.style.display='none';drawObjs(i);
  textEditDialog(i,o,false);const cancel=$('#mCancel').onclick;$('#mCancel').onclick=()=>{objs[i]=objs[i].filter(x=>x!==w&&x!==o);hist.pop();s.style.display='';drawObjs(i);modal.classList.add('hidden')}})}

/* ---------- Unterschrift, Bild, Stempel ---------- */
function loadSigs(){try{return JSON.parse(localStorage.getItem('pdfwerk-sigs')||'[]')}catch(e){return[]}}
function saveSigs(a){try{localStorage.setItem('pdfwerk-sigs',JSON.stringify(a.slice(0,6)))}catch(e){}}
function trimCanvas(c){const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;for(let y=0;y<c.height;y++)for(let xx=0;xx<c.width;xx++)if(d[(y*c.width+xx)*4+3]>10){x0=Math.min(x0,xx);x1=Math.max(x1,xx);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  if(x1<x0)return null;const o=document.createElement('canvas');o.width=x1-x0+8;o.height=y1-y0+8;o.getContext('2d').drawImage(c,-x0+4,-y0+4);return o}
function placePending(src,w,h,t){const s=Math.min(1,200/w);pending={t:'image',src,w:w*s,h:h*s,op:1};setTool(t);toast('Jetzt auf die Seite klicken, um zu platzieren.')}
function sigDialog(){if(!needDoc())return;const saved=loadSigs();
  dialog('Unterschrift',`<div class="row" style="margin-top:0"><button class="btn" data-m="draw">✍ Zeichnen</button><button class="btn" data-m="type">Aa Tippen</button><button class="btn" data-m="img">🖼 Bild laden</button></div>
   <div id="sgDraw"><canvas id="sg" width="560" height="180" style="background:#fff;border-radius:6px;margin-top:10px;width:100%;touch-action:none;cursor:crosshair"></canvas><div class="row"><span class="hint">Farbe</span><input type="color" id="sgc" value="#1a237e"><button class="btn" id="sgClear">Leeren</button></div></div>
   <div id="sgType" class="hidden"><input id="sgt" placeholder="Dein Name" style="width:100%;margin-top:10px;font-size:18px"><div class="row"><select id="sgf"><option value="'Segoe Script','Brush Script MT',cursive">Schreibschrift 1</option><option value="'Lucida Handwriting','Comic Sans MS',cursive">Schreibschrift 2</option><option value="'Ink Free','Segoe Print',cursive">Handschrift</option></select></div></div>
   ${saved.length?`<div class="hint" style="margin-top:12px">Gespeicherte Unterschriften (anklicken)</div><div class="row">${saved.map((s,k)=>`<img src="${s}" data-s="${k}" style="height:44px;background:#fff;border-radius:4px;cursor:pointer;padding:3px">`).join('')}</div>`:''}
   <label class="f" style="justify-content:flex-start;gap:6px"><input type="checkbox" id="sgSave" checked> Unterschrift für später merken</label>`,{okText:'Platzieren',onOk:()=>{
    let c;if(!$('#sgType').classList.contains('hidden')){const t=$('#sgt').value.trim();if(!t)return false;c=document.createElement('canvas');c.width=900;c.height=220;const x=c.getContext('2d');x.font=`86px ${$('#sgf').value}`;x.fillStyle=$('#sgc').value;x.textBaseline='middle';x.fillText(t,20,110)}else c=$('#sg');
    const tc=trimCanvas(c);if(!tc){toast('Bitte zuerst unterschreiben.');return false}const src=tc.toDataURL('image/png');if($('#sgSave').checked)saveSigs([src,...saved.filter(x=>x!==src)]);placePending(src,tc.width/3,tc.height/3,'sig')}});
  const cv=$('#sg'),x=cv.getContext('2d');let dn=false,last=null;x.lineCap=x.lineJoin='round';
  const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
  cv.onpointerdown=e=>{dn=true;last=pt(e);cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(!dn)return;const p=pt(e);x.strokeStyle=$('#sgc').value;x.lineWidth=2.2+(e.pressure&&e.pointerType==='pen'?e.pressure*3:1.3);x.beginPath();x.moveTo(...last);x.lineTo(...p);x.stroke();last=p};cv.onpointerup=()=>dn=false;
  $('#sgClear').onclick=()=>x.clearRect(0,0,cv.width,cv.height);
  $$('#mBody [data-m]').forEach(b=>b.onclick=async()=>{const m=b.dataset.m;if(m==='img'){const [f]=await pickFiles('image/*');if(!f)return;const src=await fileToDataUrl(f),im=await loadImg(src);modal.classList.add('hidden');placePending(src,im.width/3,im.height/3,'sig');return}
    $('#sgDraw').classList.toggle('hidden',m!=='draw');$('#sgType').classList.toggle('hidden',m!=='type')});
  $$('#mBody [data-s]').forEach(im=>im.onclick=()=>{modal.classList.add('hidden');placePending(im.src,im.naturalWidth/3,im.naturalHeight/3,'sig')})}
const fileToDataUrl=f=>new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f)});
const loadImg=src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=src});
async function imageTool(){if(!needDoc())return;const [f]=await pickFiles('image/png,image/jpeg,image/webp,image/gif');if(!f)return;let src=await fileToDataUrl(f);const im=await loadImg(src);
  if(!/^data:image\/(png|jpeg)/.test(src)){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);src=c.toDataURL('image/png')}
  const s=Math.min(1,300/im.width);pending={t:'image',src,w:im.width*s,h:im.height*s,op:1};setTool('image');toast('Klicke auf die Seite, um das Bild zu platzieren.')}
const STAMPS=[['GENEHMIGT','#1f9d55'],['ENTWURF','#6b7280'],['VERTRAULICH','#e5484d'],['ABGELEHNT','#c62828'],['ERHALTEN','#2563eb'],['GEPRÜFT','#7c3aed'],['BEZAHLT','#0f766e'],['KOPIE','#6b7280']];
function stampDialog(){if(!needDoc())return;const today=new Date().toLocaleDateString('de-CH');
  dialog('Stempel',`<div class="row" style="margin-top:0">${STAMPS.map(([l,c],k)=>`<button class="btn" data-k="${k}" style="color:${c};border:2px solid ${c};background:none;font-weight:bold">${l}</button>`).join('')}</div>
   <div class="f">Eigener Text<input id="stT" placeholder="z. B. ERLEDIGT"></div><div class="f">Farbe<input type="color" id="stC" value="#e5484d"></div><div class="f">Unterzeile<input id="stS" value="${today}"></div>`,{okText:'Platzieren',onOk:()=>{const l=$('#stT').value.trim();if(!l)return false;mkStamp(l,$('#stC').value,$('#stS').value)}});
  $$('#mBody [data-k]').forEach(b=>b.onclick=()=>{const [l,c]=STAMPS[+b.dataset.k];modal.classList.add('hidden');mkStamp(l,c,$('#stS').value)})}
function mkStamp(label,color,sub){mctx.font='bold 30px Arial';const w=Math.max(110,mctx.measureText(label).width+30);pending={t:'stamp',label,sub,color,w,h:54,op:.9};setTool('stamp');toast('Klicke auf die Seite, um den Stempel zu setzen.')}

/* ---------- Eigenschaften-Bedienfeld ---------- */
function buildProps(){const box=$('#props'),o=selObj?.o,tgt=o||def,t=o?o.t:tool;let h='';
  const colorKey=t==='hl'?'hl':t==='text'&&!o?'text':'color';
  if(['rect','ellipse','line','arrow','measure','ink','hl','text','stamp','note'].includes(t))h+=`<div class="prop">Farbe<input type="color" data-k="${o?'color':colorKey}" value="${o?o.color:def[colorKey]}"></div>`;
  if(['rect','ellipse'].includes(t))h+=`<div class="prop">Füllung<span><input type="checkbox" data-fillon ${tgt.fill?'checked':''}> <input type="color" data-k="fill" value="${tgt.fill||'#ffffff'}"></span></div>`;
  if(t==='white'&&o)h+=`<div class="prop">Farbe<input type="color" data-k="fill" value="${o.fill||'#ffffff'}"></div>`;
  if(['rect','ellipse','line','arrow','measure','ink'].includes(t))h+=`<div class="prop">Linienstärke<input type="number" data-k="lw" value="${tgt.lw}" min="0" max="40" step="0.5"></div>`;
  if(['rect','ellipse','line','arrow','ink','image','stamp','text'].includes(t))h+=`<div class="prop">Deckkraft<input type="range" data-k="op" min="0.05" max="1" step="0.05" value="${tgt.op??1}"></div>`;
  if(t==='text')h+=`<div class="prop">Größe (pt)<input type="number" data-k="size" value="${tgt.size}" min="4" max="300"></div><div class="prop">Schrift<select data-k="font">${['Helvetica','Times','Courier'].map(f=>`<option ${f===tgt.font?'selected':''}>${f}</option>`).join('')}</select></div><div class="prop">Fett<input type="checkbox" data-k="bold" ${tgt.bold?'checked':''}></div>`;
  if(t==='measure'&&o)h+=`<div class="prop">Maßstab 1 :<input type="number" data-k="scale" value="${o.scale||1}" min="0.001" step="any"></div><div class="hint">Länge: ${measureLabel(o)}</div>`;
  if(o){h+=`<div class="row"><button class="btn" onclick="objOrder(1)">Nach vorne</button><button class="btn" onclick="objOrder(-1)">Nach hinten</button><button class="btn" onclick="dupObj()">Duplizieren</button><button class="btn red" onclick="delObj()">Löschen</button></div>`;if(o.t==='text')h+=`<div class="hint" style="margin-top:6px">Doppelklick zum Bearbeiten des Texts</div>`}
  if(!h)h=`<span class="hint">${pdf?(TOOLDEF[tool]+': '+(HINTS[tool]||'')):'Öffne ein PDF, um zu beginnen.'}</span>`;
  if(t==='redact')h+=`<div class="row"><button class="btn red" onclick="applyRedactions()">Schwärzungen anwenden</button></div>`;
  box.innerHTML=h;
  box.querySelectorAll('[data-k]').forEach(el=>el.oninput=()=>{const k=el.dataset.k,v=el.type==='checkbox'?el.checked:el.type==='number'||el.type==='range'?+el.value:el.value;if(o){if(!el.dataset.h){pushHist('Eigenschaft');el.dataset.h=1}o[k]=v;drawObjs(selObj.i);if(k==='scale')buildProps()}else def[k]=v});
  const fo=box.querySelector('[data-fillon]');if(fo)fo.onchange=()=>{const v=fo.checked?box.querySelector('[data-k="fill"]').value:'';if(o){pushHist('Füllung');o.fill=v;drawObjs(selObj.i)}else def.fill=v}}
function delObj(){if(!selObj)return;pushHist('Löschen');const L=objs[selObj.i];L.splice(L.indexOf(selObj.o),1);const i=selObj.i;selObj=null;drawObjs(i);buildProps()}
function dupObj(){if(!selObj)return;pushHist('Duplizieren');const c=JSON.parse(JSON.stringify(selObj.o));moveObj(c,12,12);objs[selObj.i].push(c);selObj={i:selObj.i,o:c};drawObjs(selObj.i);buildProps()}
function objOrder(d){if(!selObj)return;const L=objs[selObj.i],k=L.indexOf(selObj.o),j=Math.max(0,Math.min(L.length-1,k+d));L.splice(k,1);L.splice(j,0,selObj.o);drawObjs(selObj.i)}
function moveObj(o,dx,dy){if(LINE.has(o.t)){o.x1+=dx;o.y1+=dy;o.x2+=dx;o.y2+=dy}else if(o.t==='ink')o.pts=o.pts.map(q=>[q[0]+dx,q[1]+dy]);else{o.x+=dx;o.y+=dy}}
document.addEventListener('keydown',e=>{if(!modal.classList.contains('hidden')||e.target.matches('input,textarea,select'))return;
  if(selObj&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();delObj();return}
  if(selObj&&e.key.startsWith('Arrow')){e.preventDefault();if(!e.repeat)pushHist('Verschieben');const s=e.shiftKey?10:1;moveObj(selObj.o,e.key==='ArrowLeft'?-s:e.key==='ArrowRight'?s:0,e.key==='ArrowUp'?-s:e.key==='ArrowDown'?s:0);drawObjs(selObj.i);return}
  if(e.key==='Escape'){selObj=null;pending=null;setTool('select')}
  if((e.ctrlKey||e.metaKey)&&e.key==='c'&&selObj){clipObj=JSON.parse(JSON.stringify(selObj.o));toast('Objekt kopiert',1000)}
  if((e.ctrlKey||e.metaKey)&&e.key==='v'&&clipObj&&pdf){e.preventDefault();pushHist('Einfügen');const c=JSON.parse(JSON.stringify(clipObj));moveObj(c,15,15);clipObj=JSON.parse(JSON.stringify(c));objs[cur].push(c);selObj={i:cur,o:c};drawObjs(cur);buildProps()}});

/* ---------- In PDF einbrennen ---------- */
function invM(m){const[a,b,c,d,e,f]=m,det=a*d-b*c;return[d/det,-b/det,-c/det,a/det,(c*f-d*e)/det,(b*e-a*f)/det]}
function mulM(m1,m2){return[m1[0]*m2[0]+m1[1]*m2[2],m1[0]*m2[1]+m1[1]*m2[3],m1[2]*m2[0]+m1[3]*m2[2],m1[2]*m2[1]+m1[3]*m2[3],m1[4]*m2[0]+m1[5]*m2[2]+m2[4],m1[4]*m2[1]+m1[5]*m2[3]+m2[5]]}
function safeText(font,s){try{font.encodeText(s);return s}catch(e){return[...s].map(ch=>{try{font.encodeText(ch);return ch}catch(_){return'?'}}).join('')}}
const dataBytes=src=>Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0));
async function burnInto(doc,list=objs){const fonts={},F=async(n,b,it)=>{const key=n+(b?'B':'')+(it?'I':'');if(fonts[key])return fonts[key];const map={Helvetica:['Helvetica','HelveticaBold','HelveticaOblique','HelveticaBoldOblique'],Times:['TimesRoman','TimesRomanBold','TimesRomanItalic','TimesRomanBoldItalic'],Courier:['Courier','CourierBold','CourierOblique','CourierBoldOblique']}[n];return fonts[key]=await doc.embedFont(StandardFonts[map[(b?1:0)+(it?2:0)]])};
  const imgs={};const form=list.some(L=>L.some(o=>o.t==='field'))?doc.getForm():null;
  for(let i=0;i<list.length;i++){const L=list[i].filter(o=>o.t!=='redact');if(!L.length)continue;const page=doc.getPage(i),p=pages[i],Hv=p.h,M=mulM([1,0,0,-1,0,Hv],invM(p.vp.transform));
    page.pushOperators(pushGraphicsState(),concatTransformationMatrix(...M));const Y=(y,h=0)=>Hv-y-h;
    for(const o of L){const col=o.color?hexRgb(o.color):rgb(0,0,0),op=o.op??1;
      if(o.t==='text'){const f=await F(o.font,o.bold,o.italic);o.text.split('\n').forEach((l,k)=>{if(l)page.drawText(safeText(f,l),{x:o.x,y:Hv-(o.y+o.size*.8+k*o.size*1.2),size:o.size,font:f,color:col,opacity:op})})}
      else if(o.t==='rect')page.drawRectangle({x:o.x,y:Y(o.y,o.h),width:o.w,height:o.h,borderColor:o.lw?col:undefined,borderWidth:o.lw,color:o.fill?hexRgb(o.fill):undefined,opacity:op,borderOpacity:op});
      else if(o.t==='ellipse')page.drawEllipse({x:o.x+o.w/2,y:Y(o.y+o.h/2),xScale:o.w/2,yScale:o.h/2,borderColor:o.lw?col:undefined,borderWidth:o.lw,color:o.fill?hexRgb(o.fill):undefined,opacity:op,borderOpacity:op});
      else if(LINE.has(o.t)){page.drawLine({start:{x:o.x1,y:Y(o.y1)},end:{x:o.x2,y:Y(o.y2)},thickness:o.lw,color:col,opacity:op,lineCap:1});
        if(o.t!=='line')arrowHeads(o).forEach(h=>{page.drawLine({start:{x:h[0][0],y:Y(h[0][1])},end:{x:h[1][0],y:Y(h[1][1])},thickness:o.lw,color:col,lineCap:1});page.drawLine({start:{x:h[1][0],y:Y(h[1][1])},end:{x:h[2][0],y:Y(h[2][1])},thickness:o.lw,color:col,lineCap:1})});
        if(o.t==='measure'){const f=await F('Helvetica'),t=measureLabel(o),w=f.widthOfTextAtSize(t,10);page.drawRectangle({x:(o.x1+o.x2)/2-w/2-2,y:Y((o.y1+o.y2)/2-6)-2,width:w+4,height:12,color:rgb(1,1,1)});page.drawText(t,{x:(o.x1+o.x2)/2-w/2,y:Y((o.y1+o.y2)/2-6)+1,size:10,font:f,color:col})}}
      else if(o.t==='ink')page.drawSvgPath(inkPath(o.pts),{x:0,y:Hv,borderColor:col,borderWidth:o.lw,borderOpacity:op,borderLineCap:1});
      else if(o.t==='hl')page.drawRectangle({x:o.x,y:Y(o.y,o.h),width:o.w,height:o.h,color:col,opacity:.4,blendMode:BlendMode.Multiply});
      else if(o.t==='white')page.drawRectangle({x:o.x,y:Y(o.y,o.h),width:o.w,height:o.h,color:hexRgb(o.fill||'#ffffff')});
      else if(o.t==='image'){const im=imgs[o.src]||(imgs[o.src]=o.src.startsWith('data:image/png')?await doc.embedPng(dataBytes(o.src)):await doc.embedJpg(dataBytes(o.src)));page.drawImage(im,{x:o.x,y:Y(o.y,o.h),width:o.w,height:o.h,opacity:op})}
      else if(o.t==='stamp'){const f=await F('Helvetica',true),f2=await F('Helvetica'),s1=o.h*.38,s2=o.h*.17;page.drawRectangle({x:o.x+1,y:Y(o.y+1,o.h-2),width:o.w-2,height:o.h-2,borderColor:col,borderWidth:2.5,borderOpacity:op});
        const l=safeText(f,o.label);page.drawText(l,{x:o.x+o.w/2-f.widthOfTextAtSize(l,s1)/2,y:Y(o.y+o.h*.52)+0,size:s1,font:f,color:col,opacity:op});if(o.sub){const s=safeText(f2,o.sub);page.drawText(s,{x:o.x+o.w/2-f2.widthOfTextAtSize(s,s2)/2,y:Y(o.y+o.h*.82),size:s2,font:f2,color:col,opacity:op})}}}
    page.pushOperators(popGraphicsState());
    for(const o of L){if(o.t==='note'){const [x1,y1]=p.vp.convertToPdfPoint(o.x,o.y+22),[x2,y2]=p.vp.convertToPdfPoint(o.x+22,o.y);
        const a=doc.context.obj({Type:'Annot',Subtype:'Text',Rect:[Math.min(x1,x2),Math.min(y1,y2),Math.max(x1,x2),Math.max(y1,y2)],Contents:PDFLib.PDFHexString.fromText(o.text),T:PDFLib.PDFHexString.fromText('PDFWerk'),Name:'Comment',C:[1,.83,0],F:4,M:PDFString.fromDate(new Date())});page.node.addAnnot(doc.context.register(a))}
      if(o.t==='field'&&form){const [x1,y1]=p.vp.convertToPdfPoint(o.x,o.y+o.h),[x2,y2]=p.vp.convertToPdfPoint(o.x+o.w,o.y),r={x:Math.min(x1,x2),y:Math.min(y1,y2),width:Math.abs(x2-x1),height:Math.abs(y2-y1)};let nm=o.name,n=1;while(form.getFieldMaybe(nm))nm=o.name+'_'+(n++);
        if(o.kind==='check')form.createCheckBox(nm).addToPage(page,r);else if(o.kind==='combo'){const d=form.createDropdown(nm);d.addOptions((o.opts||'').split(',').map(s=>s.trim()).filter(Boolean));d.addToPage(page,r)}else{const tf=form.createTextField(nm);if(o.kind==='multi')tf.enableMultiline();tf.addToPage(page,r)}}}}}
const hasObjs=()=>objs.some(L=>L.length);
async function exportBytes(){let doc=await PDFDocument.load(bytes,{ignoreEncryption:true});await burnInto(doc);let out=await doc.save();if(objs.some(L=>L.some(o=>o.t==='redact')))out=await redactBytes(out,objs.map(L=>L.filter(o=>o.t==='redact')));return out}
async function commitAll(reason){if(!hasObjs())return;busy(true,'Übernehme Änderungen…');try{const out=await exportBytes();pushHist(reason||'Änderungen übernehmen');selObj=null;await loadBytes(out,null,{keepHist:true})}finally{busy(false)}}
