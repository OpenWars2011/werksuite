/* PixelWerk – Ebenenmasken, Schnittmasken, Fixieren, Textebenen, Stile, Ausrichten */
document.body.insertAdjacentHTML('beforeend','<svg width="0" height="0" style="position:absolute"><filter id="pwLumA" color-interpolation-filters="sRGB"><feColorMatrix type="luminanceToAlpha"/></filter></svg><div id="toast" class="hidden" style="position:fixed;bottom:40px;left:50%;transform:translateX(-50%);background:#111;border:1px solid var(--line);padding:8px 14px;border-radius:8px;z-index:200;box-shadow:0 6px 20px #000a"></div>');
let toastT;function toast(m){const t=$('#toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.add('hidden'),2600)}
const mAc=mk(),mActx=mAc.getContext('2d'),lbuf=mk(),lbctx=lbuf.getContext('2d'),gbuf=mk(),gctx=gbuf.getContext('2d');
const _setSize=window.setSize;window.setSize=function(w,h){_setSize(w,h);for(const c of[mAc,lbuf,gbuf]){c.width=w;c.height=h}};

/* ---------- Ebenen-Modell ---------- */
const _newLayer=window.newLayer;
window.newLayer=n=>Object.assign(_newLayer(n),{mask:null,maskOn:true,editMask:false,content:null,clip:false,locked:false,text:null});
const contentOf=l=>l.editMask?l.content:l.canvas;
function setMaskEdit(l,on){if(on&&l.mask&&!l.editMask){l.content=l.canvas;l.canvas=l.mask;l.ctx=l.mask.getContext('2d');l.editMask=true}
  else if(!on&&l.editMask){l.canvas=l.content;l.ctx=l.canvas.getContext('2d');l.content=null;l.editMask=false}}
function normalize(){layers.forEach(l=>setMaskEdit(l,false))}
window.snap=function(){return{W,H,active,sel,layers:layers.map(l=>({name:l.name,visible:l.visible,opacity:l.opacity,blend:l.blend,clip:l.clip,locked:l.locked,maskOn:l.maskOn,editMask:l.editMask,text:l.text&&{...l.text},canvas:copyCanvas(contentOf(l)),mask:l.mask&&copyCanvas(l.mask)}))}};
window.restore=function(s){const resized=s.W!==W||s.H!==H;setSize(s.W,s.H);
  layers=s.layers.map(o=>{const c=copyCanvas(o.canvas),m=o.mask&&copyCanvas(o.mask),l={...o,canvas:c,ctx:c.getContext('2d'),mask:m,content:null,editMask:false,text:o.text&&{...o.text}};if(o.editMask&&m)setMaskEdit(l,true);return l});
  active=Math.min(s.active,layers.length-1);sel=s.sel;if(resized)fit();refresh()};

/* ---------- Zusammensetzen (Masken + Schnittmasken) ---------- */
function layerImage(l,i){const live=i===active&&(stroking||floatS||xf);let content,mask;
  if(l.editMask){content=l.content;mask=l.maskOn?(live?activeComposite(l):l.canvas):null}else{content=live?activeComposite(l):l.canvas;mask=l.mask&&l.maskOn?l.mask:null}
  if(!mask)return content;
  mActx.clearRect(0,0,W,H);mActx.filter='url(#pwLumA)';mActx.drawImage(mask,0,0);mActx.filter='none';
  lbctx.globalCompositeOperation='copy';lbctx.drawImage(content,0,0);lbctx.globalCompositeOperation='destination-in';lbctx.drawImage(mAc,0,0);lbctx.globalCompositeOperation='source-over';return lbuf}
function drawL(x,img,l){x.globalAlpha=l.opacity;x.globalCompositeOperation=l.blend;x.drawImage(img,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over'}
function compositeAll(x){let i=0;const n=layers.length;
  while(i<n){const base=layers[i];let j=i+1;while(j<n&&layers[j].clip)j++;
    if(base.visible){if(j===i+1)drawL(x,layerImage(base,i),base);
      else{gctx.globalCompositeOperation='copy';gctx.globalAlpha=1;gctx.drawImage(layerImage(base,i),0,0);gctx.globalCompositeOperation='source-atop';
        for(let k=i+1;k<j;k++){const l=layers[k];if(!l.visible)continue;gctx.globalAlpha=l.opacity;gctx.drawImage(layerImage(l,k),0,0)}
        gctx.globalAlpha=1;gctx.globalCompositeOperation='source-over';drawL(x,gbuf,base)}}
    i=j}}
window.render=function(){vctx.clearRect(0,0,W,H);compositeAll(vctx);drawOverlay();if(window.panelsDirty)panelsDirty()};
window.compositeTo=x=>compositeAll(x);
function bakeMask(l){if(!l.mask)return;setMaskEdit(l,false);if(l.maskOn){const img=layerImage(l,-1);const c=copyCanvas(img);l.ctx.clearRect(0,0,W,H);l.ctx.drawImage(c,0,0)}l.mask=null}

/* ---------- Ebenen-Operationen (maskenfest) ---------- */
window.transformAll=function(name,nw,nh,draw){normalize();pushHistory(name);const tf=c=>{const n=mk(nw,nh),x=n.getContext('2d');x.imageSmoothingQuality='high';draw(x,c);return n};
  layers.forEach(l=>{l.canvas=tf(l.canvas);l.ctx=l.canvas.getContext('2d');if(l.mask){const m=mk(nw,nh),mx=m.getContext('2d');mx.fillStyle='#fff';mx.fillRect(0,0,nw,nh);mx.drawImage(tf(l.mask),0,0);l.mask=m}l.text=null});
  setSize(nw,nh);sel=null;cropRect=null;fit();refresh()};
window.mergeDown=function(){if(active===0)return;normalize();pushHistory('Zusammenfügen');const top=layers[active],bot=layers[active-1];bakeMask(bot);bot.text=null;
  if(top.visible)drawL(bot.ctx,layerImage(top,-1),top);layers.splice(active,1);active--;refresh()};
window.dupLayer=function(){const s=L();if(sel){pushHistory('Ebene aus Auswahl');const l=newLayer(s.name+' (Auswahl)');l.ctx.drawImage(contentOf(s),0,0);maskCtx(l.ctx);layers.splice(active+1,0,l);active++;refresh();return}
  pushHistory('Ebene duplizieren');const l=newLayer(s.name+' Kopie');l.ctx.drawImage(contentOf(s),0,0);Object.assign(l,{opacity:s.opacity,blend:s.blend,visible:s.visible,clip:s.clip,text:s.text&&{...s.text},mask:s.mask&&copyCanvas(s.mask),maskOn:s.maskOn});
  layers.splice(active+1,0,l);active++;refresh()};
function mergeVisible(){normalize();pushHistory('Sichtbare reduzieren');const l=newLayer('Zusammengefügt');compositeAll(l.ctx);layers=layers.filter(x=>!x.visible);layers.push(l);active=layers.length-1;refresh()}
function cutToLayer(){if(!sel){toast('Keine Auswahl vorhanden.');return}const s=L();pushHistory('Ebene durch Ausschneiden');const l=newLayer(s.name+' (ausgeschnitten)');l.ctx.drawImage(contentOf(s),0,0);maskCtx(l.ctx);
  const c=contentOf(s).getContext('2d');c.save();c.globalCompositeOperation='destination-out';c.drawImage(sel.mask,0,0);c.restore();layers.splice(active+1,0,l);active++;refresh()}
function renameLayer(){const l=L(),n=prompt('Ebenenname:',l.name);if(n){l.name=n;buildLayers()}}
function toggleHide(){const l=L();l.visible=!l.visible;refresh()}
function toggleLock(){const l=L();l.locked=!l.locked;toast(l.locked?'Ebene fixiert':'Fixierung aufgehoben');buildLayers()}
function toggleClip(){if(active===0){toast('Die unterste Ebene kann keine Schnittmaske sein.');return}pushHistory('Schnittmaske');L().clip=!L().clip;refresh()}
function arrange(k){const n=layers.length,from=active,to={front:n-1,back:0,fwd:Math.min(n-1,active+1),bwd:Math.max(0,active-1)}[k];if(to===from)return;pushHistory('Anordnen');const [l]=layers.splice(from,1);layers.splice(to,0,l);active=to;refresh()}

/* ---------- Ebenenmasken ---------- */
function addMask(kind){const l=L();if(l.mask){toast('Die Ebene hat bereits eine Maske.');return}if((kind==='revealSel'||kind==='hideSel')&&!sel){toast('Keine Auswahl vorhanden.');return}
  pushHistory('Ebenenmaske');const m=mk(),x=m.getContext('2d'),hide=kind==='hide'||kind==='revealSel';x.fillStyle=hide?'#000':'#fff';x.fillRect(0,0,W,H);
  if(kind==='revealSel'||kind==='hideSel'){const s=copyCanvas(sel.mask),sx=s.getContext('2d');sx.globalCompositeOperation='source-in';sx.fillStyle=kind==='revealSel'?'#fff':'#000';sx.fillRect(0,0,W,H);x.drawImage(s,0,0)}
  l.mask=m;l.maskOn=true;setMaskEdit(l,true);sel=kind.endsWith('Sel')?null:sel;toast('Maske aktiv: Schwarz malen = ausblenden, Weiß = einblenden');refresh()}
function applyMask(){const l=L();if(!l.mask)return;pushHistory('Maske anwenden');bakeMask(l);refresh()}
function deleteMask(){const l=L();if(!l.mask)return;pushHistory('Maske löschen');setMaskEdit(l,false);l.mask=null;refresh()}
function toggleMaskOn(){const l=L();if(!l.mask)return;l.maskOn=!l.maskOn;refresh()}

/* ---------- Textebenen ---------- */
function renderText(l){const t=l.text,c=contentOf(l),x=c.getContext('2d');x.clearRect(0,0,W,H);x.save();x.fillStyle=t.color;x.textBaseline='top';x.textAlign=t.align;
  x.font=`${t.italic?'italic ':''}${t.bold?'bold ':''}${t.size}px "${t.family}"`;if('letterSpacing' in x)x.letterSpacing=t.spacing+'px';
  const lines=t.text.split('\n');let mw=0;lines.forEach((s,i)=>{x.fillText(s,t.x,t.y+i*t.size*t.lh);mw=Math.max(mw,x.measureText(s).width)});x.restore();
  t.bounds={x:t.align==='center'?t.x-mw/2:t.align==='right'?t.x-mw:t.x,y:t.y,w:mw,h:lines.length*t.size*t.lh};l.name=(lines[0]||'Text').slice(0,28)}
const FONTS=['Arial','Segoe UI','Georgia','Impact','Verdana','Tahoma','Trebuchet MS','Courier New','Comic Sans MS','Times New Roman','Palatino Linotype','Garamond','Consolas','Lucida Console','Bahnschrift'];
function textDialog(l,isNew){const t=l.text,old={...t};
  dialog(isNew?'Text einfügen':'Text bearbeiten',`<textarea id="tx" rows="4" style="width:100%;resize:vertical;font:15px system-ui">${t.text.replace(/</g,'&lt;')}</textarea>
   <div class="f">Schrift<select id="tf">${FONTS.map(f=>`<option ${f===t.family?'selected':''}>${f}</option>`).join('')}</select></div>
   <div class="f">Größe<input type="number" id="ts" value="${t.size}" min="4" max="2000"></div><div class="f">Farbe<input type="color" id="tc" value="${t.color}"></div>
   <div class="f">Ausrichtung<select id="ta"><option value="left">Links</option><option value="center">Zentriert</option><option value="right">Rechts</option></select></div>
   <label class="sl"><span>Zeilenabstand</span><input type="range" id="tl" min="0.6" max="3" step="0.05" value="${t.lh}"><output>${t.lh}</output></label>
   <label class="sl"><span>Laufweite</span><input type="range" id="tp" min="-20" max="100" value="${t.spacing}"><output>${t.spacing}</output></label>
   <div class="f"><span><input type="checkbox" id="tb" ${t.bold?'checked':''}> Fett &nbsp; <input type="checkbox" id="ti" ${t.italic?'checked':''}> Kursiv</span></div>`,{
    onInput:e=>{if(e.target.type==='range')e.target.nextElementSibling.value=e.target.value;Object.assign(t,{text:$('#tx').value||' ',family:$('#tf').value,size:+$('#ts').value||48,color:$('#tc').value,align:$('#ta').value,lh:+$('#tl').value,spacing:+$('#tp').value,bold:$('#tb').checked,italic:$('#ti').checked});renderText(l);render()},
    onOk:()=>{if(!$('#tx').value.trim()){if(isNew){layers.splice(layers.indexOf(l),1);active=Math.max(0,active-1);hist.pop()}refresh();return}refresh()},
    onCancel:()=>{if(isNew){layers.splice(layers.indexOf(l),1);active=Math.max(0,active-1);hist.pop()}else{Object.assign(t,old);renderText(l)}refresh()}});
  $('#ta').value=t.align;$('#mBody').onchange=$('#mBody').oninput;setTimeout(()=>$('#tx').focus(),0)}
window.addText=function(p){const l=L(),b=l.text&&l.text.bounds;
  if(b&&p.x>=b.x-6&&p.x<=b.x+b.w+6&&p.y>=b.y-6&&p.y<=b.y+b.h+6){pushHistory('Text bearbeiten');textDialog(l,false);return}
  pushHistory('Text');const n=newLayer('Text');n.text={text:'',x:p.x,y:p.y,size:opt.font,family:opt.family,color:fg(),bold:opt.bold,italic:opt.italic,align:'left',lh:1.2,spacing:0};layers.splice(active+1,0,n);active++;useColor();textDialog(n,true)};
function editText(){const l=L();if(!l.text){toast('Die aktive Ebene ist keine Textebene.');return}pushHistory('Text bearbeiten');textDialog(l,false)}
function rasterizeText(){const l=L();if(!l.text)return;pushHistory('Text rastern');l.text=null;refresh()}
const _endMove=window.endMove;window.endMove=function(){const l=L(),dx=Math.round(floatS?floatS.dx:0),dy=Math.round(floatS?floatS.dy:0),wasText=l.text&&!sel&&!l.editMask;_endMove();if(wasText&&l.text){l.text.x+=dx;l.text.y+=dy;renderText(l);refresh()}};

/* ---------- Schutz: fixierte Ebenen & automatisches Rastern ---------- */
const EDIT_TOOLS=new Set(['brush','clone','eraser','fill','gradient','smudge','blurT','sharpT','dodge','burn','sponge','line','rect','ellipse','poly','heal','liquify']);
function guardEdit(){const l=L();if(l.locked){toast('Die Ebene ist fixiert (Ebene › Ebenen fixieren).');return false}if(l.text&&!l.editMask){l.text=null;buildLayers()}return true}
stage.addEventListener('pointerdown',e=>{if(e.button!==0||spaceDown||xf||tool==='hand')return;const l=L();
  if((EDIT_TOOLS.has(tool)||tool==='move')&&l.locked){e.stopImmediatePropagation();toast('Die Ebene ist fixiert.');return}
  if(EDIT_TOOLS.has(tool)&&!(tool==='clone'&&e.altKey)&&l.text&&!l.editMask){l.text=null;toast('Textebene wurde gerastert.')}},true);

/* ---------- Füllebenen ---------- */
let pattern=null;
function defaultPattern(){const c=mk(16,16),x=c.getContext('2d');x.fillStyle=bgc();x.fillRect(0,0,16,16);x.fillStyle=fg();x.fillRect(0,0,8,8);x.fillRect(8,8,8,8);return c}
function definePattern(){const l=L(),r=sel?{x:sel.x,y:sel.y,w:sel.w,h:sel.h}:{x:0,y:0,w:W,h:H};if(r.w>1024||r.h>1024){toast('Muster max. 1024×1024 px – bitte kleiner auswählen.');return}
  const c=mk(r.w,r.h);c.getContext('2d').drawImage(flatCanvas(),-r.x,-r.y);pattern=c;toast('Muster festgelegt ('+r.w+'×'+r.h+')')}
function fillLayer(kind){const fields=kind==='color'?[{id:'c',type:'color',label:'Farbe',val:fg()}]:kind==='grad'?[{id:'a',type:'color',label:'Farbe 1',val:fg()},{id:'b',type:'color',label:'Farbe 2',val:bgc()},S('w','Winkel',-180,180,90),{id:'t',type:'select',label:'Art',opts:[['linear','Linear'],['radial','Radial']]}]:[S('s','Skalierung (%)',10,400,100)];
  pushHistory('Füllebene');const l=newLayer({color:'Farbfläche',grad:'Verlaufsfläche',pat:'Musterfläche'}[kind]);layers.splice(active+1,0,l);active++;
  const draw=v=>{const x=l.ctx;x.clearRect(0,0,W,H);if(kind==='color'){x.fillStyle=v.c}else if(kind==='grad'){const a=v.w*Math.PI/180,R=Math.hypot(W,H)/2,g=v.t==='radial'?x.createRadialGradient(W/2,H/2,0,W/2,H/2,R):x.createLinearGradient(W/2-Math.cos(a)*R,H/2+Math.sin(a)*R,W/2+Math.cos(a)*R,H/2-Math.sin(a)*R);g.addColorStop(0,v.a);g.addColorStop(1,v.b);x.fillStyle=g}
    else{const p=x.createPattern(pattern||defaultPattern(),'repeat');p.setTransform(new DOMMatrix().scale(v.s/100));x.fillStyle=p}x.fillRect(0,0,W,H);render()};
  const html=fields.map(f=>f.type==='color'?`<label class="f">${f.label}<input type="color" id="${f.id}" value="${f.val}"></label>`:f.type==='select'?`<label class="f">${f.label}<select id="${f.id}">${f.opts.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('')}</select></label>`:`<label class="sl"><span>${f.label}</span><input type="range" id="${f.id}" min="${f.min}" max="${f.max}" value="${f.val}"><output>${f.val}</output></label>`).join('');
  const vals=()=>Object.fromEntries(fields.map(f=>[f.id,$('#'+f.id).type==='range'?+$('#'+f.id).value:$('#'+f.id).value]));
  dialog('Neue Füllebene',html,{onInput:e=>{if(e.target.type==='range')e.target.nextElementSibling.value=e.target.value;draw(vals())},onOk:()=>refresh(),onCancel:()=>{layers.splice(active,1);active--;hist.pop();refresh()}});$('#mBody').onchange=$('#mBody').oninput;draw(vals())}

/* ---------- Weitere Ebenenstile ---------- */
function styleInnerGlow(){liveDialog('Schein nach innen…',[{id:'c',type:'color',label:'Farbe',val:'#fff3a0'},S('o','Deckkraft',0,100,75),S('s','Größe',1,100,18)],(s,v)=>{const inv=mk(),ix=inv.getContext('2d');ix.fillStyle=v.c;ix.fillRect(0,0,W,H);ix.globalCompositeOperation='destination-out';ix.drawImage(s,0,0);
  const c=copyCanvas(s),x=c.getContext('2d');x.globalCompositeOperation='source-atop';x.globalAlpha=v.o/100;x.filter=`blur(${v.s/2}px)`;x.drawImage(inv,0,0);x.drawImage(inv,0,0);return c})}
function styleColorOverlay(){liveDialog('Farbüberlagerung…',[{id:'c',type:'color',label:'Farbe',val:fg()},S('o','Deckkraft',0,100,100),{id:'m',type:'select',label:'Modus',opts:[['source-atop','Normal'],['multiply','Multiplizieren'],['screen','Negativ multiplizieren'],['overlay','Ineinanderkopieren'],['color','Farbe']]}],(s,v)=>{
  const ov=copyCanvas(s),ox=ov.getContext('2d');ox.globalCompositeOperation='source-in';ox.fillStyle=v.c;ox.fillRect(0,0,W,H);const c=copyCanvas(s),x=c.getContext('2d');x.globalAlpha=v.o/100;x.globalCompositeOperation=v.m;x.drawImage(ov,0,0);
  x.globalAlpha=1;x.globalCompositeOperation='destination-in';x.drawImage(s,0,0);return c})}
function styleGradOverlay(){liveDialog('Verlaufsüberlagerung…',[{id:'a',type:'color',label:'Farbe 1',val:fg()},{id:'b',type:'color',label:'Farbe 2',val:bgc()},S('w','Winkel',-180,180,90),S('o','Deckkraft',0,100,100)],(s,v)=>{const b=contentBounds(s)||{x:0,y:0,w:W,h:H},cx=b.x+b.w/2,cy=b.y+b.h/2,R=Math.hypot(b.w,b.h)/2,a=v.w*Math.PI/180;
  const c=copyCanvas(s),x=c.getContext('2d'),g=x.createLinearGradient(cx-Math.cos(a)*R,cy+Math.sin(a)*R,cx+Math.cos(a)*R,cy-Math.sin(a)*R);g.addColorStop(0,v.a);g.addColorStop(1,v.b);x.globalCompositeOperation='source-atop';x.globalAlpha=v.o/100;x.fillStyle=g;x.fillRect(0,0,W,H);return c})}
function styleBevel(){liveDialog('Abgeflachte Kante und Relief…',[S('d','Tiefe',0,300,100),S('s','Größe',1,40,8),S('a','Lichtwinkel',-180,180,120)],(s,v)=>{const al=mk(),ax=al.getContext('2d');ax.fillStyle='#000';ax.fillRect(0,0,W,H);const sil=copyCanvas(s),sx=sil.getContext('2d');sx.globalCompositeOperation='source-in';sx.fillStyle='#fff';sx.fillRect(0,0,W,H);ax.filter=`blur(${v.s/2}px)`;ax.drawImage(sil,0,0);
  const e=al.getContext('2d').getImageData(0,0,W,H).data,rad=v.a*Math.PI/180,lx=Math.cos(rad),ly=-Math.sin(rad),k=v.d/100*1.6;
  return pixelMap(s,(d,i)=>{const p=i/4,x=p%W,y=(p/W)|0;if(x<1||y<1||x>=W-1||y>=H-1)return;const gx=e[i+4]-e[i-4],gy=e[i+W*4]-e[i-W*4],sh=-(gx*lx+gy*ly)*k;for(let c=0;c<3;c++)d[i+c]+=sh})})}

/* ---------- Ausrichten ---------- */
function alignLayer(where){const l=L(),c=contentOf(l),b=contentBounds(c);if(!b)return;const t=sel?{x:sel.x,y:sel.y,w:sel.w,h:sel.h}:{x:0,y:0,w:W,h:H};
  const dx=where==='l'?t.x-b.x:where==='r'?t.x+t.w-b.x-b.w:where==='ch'?Math.round(t.x+t.w/2-b.x-b.w/2):0,dy=where==='t'?t.y-b.y:where==='b'?t.y+t.h-b.y-b.h:where==='cv'?Math.round(t.y+t.h/2-b.y-b.h/2):0;
  if(!dx&&!dy)return;pushHistory('Ausrichten');const cp=copyCanvas(c),x=c.getContext('2d');x.clearRect(0,0,W,H);x.drawImage(cp,dx,dy);if(l.text){l.text.x+=dx;l.text.y+=dy;renderText(l)}refresh()}

/* ---------- Ebenenbedienfeld ---------- */
window.buildLayers=function(){const box=$('#layerList');box.innerHTML='';
  for(let i=layers.length-1;i>=0;i--){const l=layers[i],row=document.createElement('div');row.className='layer'+(i===active?' active':'');if(l.clip)row.style.paddingLeft='18px';
    const eye=document.createElement('button');eye.className='eye';eye.textContent=l.visible?'●':'○';eye.title='Ein-/Ausblenden';eye.onclick=ev=>{ev.stopPropagation();l.visible=!l.visible;refresh()};
    const thumb=(src,on,title)=>{const th=document.createElement('canvas');th.width=48;th.height=36;th.title=title;const s=Math.min(48/W,36/H),x=th.getContext('2d');x.drawImage(src,(48-W*s)/2,(36-H*s)/2,W*s,H*s);if(on)th.style.outline='2px solid #fff';return th};
    const ct=thumb(contentOf(l),i===active&&l.mask&&!l.editMask,'Ebeneninhalt');ct.onclick=ev=>{ev.stopPropagation();if(xf)applyTransform();active=i;setMaskEdit(l,false);buildLayers()};
    row.append(eye);if(l.clip)row.insertAdjacentHTML('beforeend','<span title="Schnittmaske" style="color:var(--muted)">↳</span>');row.append(ct);
    if(l.mask){const mt=thumb(l.mask,i===active&&l.editMask,'Ebenenmaske – Klick: bearbeiten · Umschalt+Klick: aus/ein');if(!l.maskOn)mt.style.opacity=.35;mt.style.background='#000';mt.onclick=ev=>{ev.stopPropagation();if(ev.shiftKey){l.maskOn=!l.maskOn;refresh();return}active=i;setMaskEdit(l,true);buildLayers()};row.append(mt)}
    const nm=document.createElement('span');nm.className='name';nm.textContent=(l.text?'T  ':'')+l.name+(l.locked?'  🔒':'');nm.ondblclick=()=>{active=i;l.text?editText():renameLayer()};
    row.append(nm);row.onclick=()=>{if(xf)applyTransform();active=i;buildLayers()};box.append(row)}
  const l=L();$('#lOp').value=Math.round(l.opacity*100);$('#lOpV').textContent=Math.round(l.opacity*100)+'%';$('#lBlend').value=l.blend};
