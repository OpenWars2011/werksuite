/* VideoWerk – Zeitleiste: Spuren, Clips, Werkzeuge, Bearbeitungsbefehle */
const RH=52,rows=$('#rows'),scr=$('#trkScroll');
const trackOrder=()=>[...seq.v.slice().reverse(),...seq.a];
const tX=t=>t*pps,xT=x=>x/pps;
function setZoomVal(v){$('#zoomR').value=v;pps=2*Math.pow(300,v/100);buildTimeline()}
$('#zoomR').oninput=e=>{const mid=(scr.scrollLeft+scr.clientWidth/2)/pps;pps=2*Math.pow(300,e.target.value/100);buildTimeline();scr.scrollLeft=mid*pps-scr.clientWidth/2};
function zoomBy(f){const v=+$('#zoomR').value+Math.log(f)/Math.log(300)*100;setZoomVal(clamp(v,0,100));scr.scrollLeft=playhead*pps-scr.clientWidth/2}
function zoomFit(){const d=Math.max(seqDur(),5),w=scr.clientWidth-40;setZoomVal(clamp(Math.log(w/d/2)/Math.log(300)*100,0,100));scr.scrollLeft=0}

/* ---------- Aufbau ---------- */
function buildTimeline(){const order=trackOrder(),W=Math.max(seqDur()+30,playhead+10,scr.clientWidth/pps+5)*pps;
  const heads=$('#trkHeads');heads.innerHTML='<div class="th0"></div>';rows.innerHTML='';rows.style.width=W+'px';$('#rulerC').width=W;$('#ruler').style.width=W+'px';
  order.forEach((tr,i)=>{const v=isV(tr.id),last=tr.id==='v1',h=document.createElement('div');h.className='thd'+(last?' sep':'');h.style.height=RH+(last?3:0)+'px';
    const tgt=targets[v?'v':'a']===tr.id;h.innerHTML=`<button class="tgt ${tgt?'on':''}" title="Zielspur">${tr.name}</button><span class="nm" title="Doppelklick: umbenennen">${tr.label||''}</span>`+
      (v?`<button class="tb ${tr.hide?'on':''}" data-a="hide" title="Ausgabe ein/aus">${tr.hide?'⊘':'👁'}</button>`:`<button class="tb m ${tr.mute?'on':''}" data-a="mute" title="Stumm">M</button><button class="tb s ${tr.solo?'on':''}" data-a="solo" title="Solo">S</button>`)+`<button class="tb ${tr.lock?'on':''}" data-a="lock" title="Sperren">${tr.lock?'🔒':'🔓'}</button>`;
    h.querySelector('.tgt').onclick=()=>{targets[v?'v':'a']=tr.id;buildTimeline()};h.querySelector('.nm').ondblclick=()=>{const n=prompt('Spurname:',tr.label||tr.name);if(n!=null){tr.label=n;buildTimeline()}};
    h.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{tr[b.dataset.a]=!tr[b.dataset.a];buildTimeline();requestDraw();scheduleSave()});heads.append(h);
    const r=document.createElement('div');r.className='trow '+(v?'v':'a')+(last?' sep':'');r.dataset.track=tr.id;r.style.height=RH+(last?3:0)+'px';if(tr.lock)r.style.backgroundImage='repeating-linear-gradient(135deg,#0000 0 10px,#ffffff08 10px 20px)';
    clipsOn(tr.id).forEach(c=>r.append(clipEl(c)));rows.append(r)});
  heads.scrollTop=scr.scrollTop;buildRuler();updatePlayheadUI();status()}
function clipEl(c){const m=mediaById(c.mid),v=isV(c.track),d=document.createElement('div');const cls=c.kind==='title'?'t':c.kind==='adjust'?'adj':m&&['color','bars','countdown','black'].includes(m.type)?'g':v?'v':'a';
  d.className=`clip ${cls}${sel.has(c.id)?' sel':''}${c.off?' off':''}`;d.dataset.id=c.id;d.style.left=tX(c.start)+'px';d.style.width=Math.max(2,tX(c.dur))+'px';
  const name=c.kind==='title'?'T  '+c.text.text.split('\n')[0]:(m?m.name:'Offline')+(c.speed!==1?` [${Math.round(c.speed*100)}%]`:'');
  d.innerHTML=`<div class="lb">${c.link?'🔗 ':''}${esc(name)}</div>${c.fx.length?'<span class="fx">fx</span>':''}`;
  if(v&&m&&m.thumb&&cls==='v'||cls==='g')d.style.backgroundImage=`url('${m.thumb}')`;
  if(c.trIn){const e=document.createElement('div');e.className='tr';e.style.left=(adjPrev(c)?0:0)+'px';e.style.width=tX(adjPrev(c)?c.trIn.dur/2:c.trIn.dur)+'px';e.title=(TRANS[c.trIn.t]||ATRANS[c.trIn.t])+' '+c.trIn.dur+'s';d.append(e)}
  if(c.trOut){const e=document.createElement('div');e.className='tr';e.style.right='0';e.style.width=tX(c.trOut.dur)+'px';d.append(e)}
  if(!v&&m&&m.peaks){const cv=document.createElement('canvas'),w=Math.min(4000,Math.max(2,Math.round(tX(c.dur)))),h=RH-18;cv.width=w;cv.height=h;const x=cv.getContext('2d'),g=dbToG(c.props.volume)*(c.gain||1);x.fillStyle='#bff5dd';
    for(let i=0;i<w;i++){const st=c.in+(i/w)*c.dur*c.speed,pk=m.peaks[Math.floor(st*100)]||0,a=Math.min(1,pk*g)*h/2;x.fillRect(i,h/2-a,1,a*2||1)}d.append(cv)}
  if(Object.keys(c.kf||{}).some(k=>c.kf[k].length)){const kd=document.createElement('div');kd.style.cssText='position:absolute;bottom:2px;left:0;right:0;height:8px;pointer-events:none';Object.values(c.kf).flat().forEach(([t])=>{const s=document.createElement('span');s.style.cssText=`position:absolute;left:${tX(t)-3}px;width:6px;height:6px;background:#fff;transform:rotate(45deg)`;kd.append(s)});d.append(kd)}
  return d}
function buildRuler(){const c=$('#rulerC'),x=c.getContext('2d'),W=c.width;x.clearRect(0,0,W,26);x.fillStyle='#8a8c93';x.strokeStyle='#55575d';x.font='10px system-ui';
  const steps=[1/seq.fps,2/seq.fps,5/seq.fps,.5,1,2,5,10,15,30,60,120,300,600,1800],st=steps.find(s=>s*pps>=70)||3600;x.beginPath();
  for(let t=0;t*pps<W;t+=st){const px=Math.round(t*pps)+.5;x.moveTo(px,12);x.lineTo(px,26);x.fillText(fmtTC(t),px+3,10);for(let k=1;k<5;k++){const q=Math.round((t+st*k/5)*pps)+.5;x.moveTo(q,20);x.lineTo(q,26)}}x.stroke();
  if(seq.inPt!=null||seq.outPt!=null){const a=(seq.inPt??0)*pps,b=(seq.outPt??seqDur())*pps;x.fillStyle='#7c5cff55';x.fillRect(a,0,b-a,26)}
  seq.markers.forEach(m=>{const px=m.t*pps;x.fillStyle=m.color||'#3fd18f';x.beginPath();x.moveTo(px,14);x.lineTo(px+5,19);x.lineTo(px,24);x.lineTo(px-5,19);x.fill();if(m.dur){x.fillRect(px,22,m.dur*pps,3)}})}
function updatePlayheadUI(follow){const px=tX(playhead);$('#playhead').style.left=px+'px';const tc=fmtTC(playhead);$('#progTc').textContent=tc;if(document.activeElement!==$('#tlTc'))$('#tlTc').textContent=tc;
  const d=Math.max(seqDur(),1);$('#progScrub .ph').style.left=clamp(playhead/d*100,0,100)+'%';const a=(seq.inPt??0)/d*100,b=(seq.outPt??d)/d*100;$('#progScrub .io').style.cssText=`left:${a}%;width:${b-a}%;${seq.inPt==null&&seq.outPt==null?'display:none':''}`;$('#progDur').textContent=fmtTC(seqDur());
  if(follow){const l=scr.scrollLeft,w=scr.clientWidth;if(px<l||px>l+w-40)scr.scrollLeft=playing?px-40:px-w/2}if(px>rows.offsetWidth-200&&!playing)buildTimeline()}
scr.addEventListener('scroll',()=>$('#trkHeads').scrollTop=scr.scrollTop);
function refreshAll(){cleanupPool();buildTimeline();requestDraw();window.buildEC&&buildEC();window.buildMarkers&&buildMarkers();$('#seqName').textContent=$('#tlName').textContent=seq.name}
function status(){$('#sSeq').textContent=`${seq.name} · ${seq.w}×${seq.h} · ${seq.fps} fps · Dauer ${fmtTC(seqDur())}`;$('#sSel').textContent=sel.size?sel.size+' Clip(s) ausgewählt':''}

/* ---------- Werkzeuge ---------- */
const TOOLS=[['select','Auswahl (V)','➤'],['trackfw','Spurauswahl vorwärts (A)','⇉'],['ripple','Löschen und Lücke schließen – Welle (B)','⟺'],['rate','Rate ausdehnen (R)','⇿'],['razor','Rasierklinge (C)','✂'],['slip','Unterfahren (Y)','↔'],['hand','Hand (H)','✋'],['zoom','Zoom (Z)','🔍'],['text','Text (T)','T']];
const TOOLHINT={select:'Clips auswählen, verschieben und an den Rändern trimmen · Strg beim Ablegen = einfügen',trackfw:'Alle Clips ab Klickposition auf der Spur auswählen (Umschalt: alle Spuren)',ripple:'Ränder trimmen und nachfolgende Clips mitverschieben',rate:'Rand ziehen ändert die Geschwindigkeit statt der Länge',razor:'Clip an der Klickstelle teilen (Umschalt: alle Spuren)',slip:'Ausschnitt im Clip verschieben, ohne Position oder Länge zu ändern',hand:'Zeitleiste verschieben',zoom:'Klick = einzoomen · Alt+Klick = auszoomen',text:'Auf eine Videospur klicken, um einen Titel einzufügen'};
$('#tools').innerHTML=TOOLS.map(([id,t,i])=>`<button class="ib" data-tool="${id}" title="${t}">${i}</button>`).join('');$$('#tools [data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
function setTool(t){tool=t;$$('#tools [data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===t));rows.style.cursor={razor:'crosshair',hand:'grab',zoom:'zoom-in',text:'text',slip:'ew-resize'}[t]||'default';$('#sHint').textContent=TOOLHINT[t]}
$('#snapBtn').onclick=()=>{snapOn=!snapOn;$('#snapBtn').classList.toggle('on',snapOn);toast(snapOn?'Ausrichten an':'Ausrichten aus',900)};$('#linkBtn').onclick=()=>{linkedSel=!linkedSel;$('#linkBtn').classList.toggle('on',linkedSel)};

/* ---------- Ausrichten ---------- */
function snapTargets(excl){const s=[0,playhead];if(seq.inPt!=null)s.push(seq.inPt);if(seq.outPt!=null)s.push(seq.outPt);seq.markers.forEach(m=>s.push(m.t));seq.clips.forEach(c=>{if(!excl.has(c.id))s.push(c.start,cEnd(c))});return s}
function snap(ts,excl){if(!snapOn){$('#snapLine').classList.add('hidden');return 0}const tg=snapTargets(excl),th=8/pps;let best=null;for(const t of ts)for(const g of tg){const d=g-t;if(Math.abs(d)<th&&(!best||Math.abs(d)<Math.abs(best.d)))best={d,g}}
  const sl=$('#snapLine');if(best){sl.style.left=tX(best.g)+'px';sl.classList.remove('hidden');return best.d}sl.classList.add('hidden');return 0}

/* ---------- Bearbeitungsgrundlagen ---------- */
function clearRange(tid,s,e,excl=[]){if(!tid||e-s<1e-6)return;for(const c of clipsOn(tid)){if(excl.includes(c.id))continue;const ce=cEnd(c);if(ce<=s+1e-6||c.start>=e-1e-6)continue;
  if(c.start>=s-1e-6&&ce<=e+1e-6){seq.clips.splice(seq.clips.indexOf(c),1);sel.delete(c.id)}
  else if(c.start<s&&ce>e){const r=splitClip(c,e);c.dur=s-c.start;c.trOut=null;r&&(r.trIn=null)}
  else if(c.start<s){c.dur=s-c.start;c.trOut=null}else{const d=e-c.start;c.in+=d*c.speed;c.start=e;c.dur-=d;c.trIn=null}}}
function splitClip(c,t,linkMap){if(t<=c.start+1e-4||t>=cEnd(c)-1e-4)return null;const r=JSON.parse(JSON.stringify(c));r.id=uid();const d=t-c.start;r.start=t;r.in=c.in+d*c.speed;r.dur=c.dur-d;r.trIn=null;c.trOut=null;c.dur=d;
  if(c.link&&linkMap){linkMap[c.link]=linkMap[c.link]||uid();r.link=linkMap[c.link]}else r.link=null;r.kf={};for(const k in c.kf){r.kf[k]=c.kf[k].filter(q=>q[0]>=d).map(q=>[q[0]-d,q[1]]);c.kf[k]=c.kf[k].filter(q=>q[0]<=d)}
  seq.clips.push(r);return r}
function rippleInsert(tids,t,len){const lm={};for(const tid of tids){if(!tid||trackById(tid)?.lock)continue;clipsOn(tid).forEach(c=>{if(c.start<t&&cEnd(c)>t)splitClip(c,t,lm)});clipsOn(tid).forEach(c=>{if(c.start>=t-1e-6)c.start+=len})}}
const unlocked=c=>!trackById(c.track)?.lock;
function withLinks(ids){const s=new Set(ids);if(linkedSel)[...s].forEach(id=>{const c=clipById(id);c&&linked(c).forEach(l=>s.add(l.id))});return s}

/* ---------- Maus auf Spuren ---------- */
let drag=null;
const rowAt=y=>{const r=[...rows.children].find(r=>{const b=r.getBoundingClientRect();return y>=b.top&&y<b.bottom});return r?.dataset.track};
const xOf=e=>e.clientX-rows.getBoundingClientRect().left;
rows.addEventListener('pointerdown',e=>{if(e.button!==0)return;closeCtx();const x=xOf(e),t=xT(x),cd=e.target.closest('.clip'),c=cd&&clipById(cd.dataset.id),tid=e.target.closest('.trow')?.dataset.track;
  if(tool==='hand'){drag={k:'hand',sx:e.clientX,sy:e.clientY,l:scr.scrollLeft,tp:scr.scrollTop}}
  else if(tool==='zoom'){const old=t;zoomBy(e.altKey?1/1.6:1.6);scr.scrollLeft=old*pps-x+scr.scrollLeft-scr.scrollLeft;return}
  else if(tool==='text'){if(!tid||!isV(tid))return toast('Titel nur auf Videospuren.');pushHist('Titel');const st=snapT(t);clearRange(tid,st,st+5);const n=mkClip({kind:'title',track:tid,start:st,dur:5,text:defText()});seq.clips.push(n);sel=new Set([n.id]);setTool('select');refreshAll();showTab('ecP');return}
  else if(!c){if(tid&&tool==='trackfw'){selForward(tid,t,e.shiftKey);return}if(!e.shiftKey&&!e.ctrlKey)sel.clear();drag={k:'marq',x0:x,y0:e.clientY,base:new Set(sel)};buildTimeline();requestDraw();window.buildEC&&buildEC()}
  else{if(!unlocked(c))return toast('Spur ist gesperrt.');
    if(tool==='razor'){pushHist('Schnitt');const st=snapT(t+snap([t],new Set())),lm={};(e.shiftKey?seq.clips.filter(k=>unlocked(k)):linkedSel&&!e.altKey?linked(c):[c]).forEach(k=>splitClip(k,st,lm));refreshAll();return}
    if(tool==='trackfw'){selForward(c.track,t,e.shiftKey);return}
    if(!sel.has(c.id)||e.shiftKey||e.ctrlKey){if(e.shiftKey||e.ctrlKey){const g=e.altKey?[c]:linkedSel?linked(c):[c];const on=sel.has(c.id);g.forEach(k=>on?sel.delete(k.id):sel.add(k.id))}else sel=e.altKey?new Set([c.id]):withLinks([c.id])}
    const ex=x-tX(c.start),edge=ex<7?'L':tX(c.dur)-ex<7?'R':null;pushHist(edge?'Trimmen':tool==='slip'?'Unterfahren':'Verschieben');
    if(tool==='slip')drag={k:'slip',c,x0:x,in0:c.in,grp:(linkedSel&&!e.altKey?linked(c):[c]).map(k=>({k,in0:k.in}))};
    else if(edge)drag={k:'trim',edge,c,grp:(linkedSel&&!e.altKey?linked(c):[c]).map(k=>({k,s:k.start,d:k.dur,i:k.in,sp:k.speed})),x0:x,mode:tool};
    else drag={k:'move',x0:x,y0:e.clientY,row0:trackOrder().findIndex(tr=>tr.id===c.track),orig:[...sel].map(id=>{const k=clipById(id);return{k,s:k.start,tr:k.track}})};
    buildTimeline();requestDraw();window.buildEC&&buildEC()}
  rows.setPointerCapture(e.pointerId)});
rows.addEventListener('pointermove',e=>{if(!drag){const cd=e.target.closest('.clip');if(cd&&['select','ripple','rate'].includes(tool)){const c=clipById(cd.dataset.id),ex=xOf(e)-tX(c.start);rows.style.cursor=ex<7||tX(c.dur)-ex<7?(tool==='rate'?'col-resize':'ew-resize'):'default'}return}
  const x=xOf(e),dt=xT(x-drag.x0);
  if(drag.k==='hand'){scr.scrollLeft=drag.l-(e.clientX-drag.sx);scr.scrollTop=drag.tp-(e.clientY-drag.sy);return}
  if(drag.k==='marq'){let m=$('#marquee');if(!m){m=document.createElement('div');m.id='marquee';rows.append(m)}const rr=rows.getBoundingClientRect(),y0=drag.y0-rr.top,y1=e.clientY-rr.top,a=Math.min(drag.x0,x),b=Math.max(drag.x0,x),t0=Math.min(y0,y1),t1=Math.max(y0,y1);
    m.style.cssText=`left:${a}px;top:${t0}px;width:${b-a}px;height:${t1-t0}px`;sel=new Set(drag.base);$$('.clip').forEach(cd=>{const r=cd.getBoundingClientRect(),cx0=r.left-rr.left,cy0=r.top-rr.top;if(cx0<b&&cx0+r.width>a&&cy0<t1&&cy0+r.height>t0)sel.add(cd.dataset.id)});$$('.clip').forEach(cd=>cd.classList.toggle('sel',sel.has(cd.dataset.id)));return}
  if(drag.k==='move'){const o=drag.orig;let d=dt;const mn=Math.min(...o.map(q=>q.s));if(mn+d<0)d=-mn;const ex=new Set(o.map(q=>q.k.id));d+=snap([...o.map(q=>q.s+d),...o.map(q=>q.s+d+q.k.dur)],ex);
    const order=trackOrder(),row=order.findIndex(tr=>tr.id===rowAt(e.clientY)),dr=row<0?0:row-drag.row0;
    o.forEach(q=>{q.k.start=snapT(Math.max(0,q.s+d));if(dr){const i0=order.findIndex(tr=>tr.id===q.tr),nt=order[clamp(i0+dr,0,order.length-1)];if(nt&&isV(nt.id)===isV(q.tr)&&!nt.lock&&!(o.some(z=>z.k.link&&z.k.link===q.k.link&&z.k!==q.k)&&isV(q.tr)!==isV(order[drag.row0].id)))q.k.track=nt.id}else q.k.track=q.tr});drag.moved=true;tlRaf();return}
  if(drag.k==='slip'){drag.grp.forEach(g=>{g.k.in=clamp(g.in0-dt*g.k.speed,0,Math.max(0,srcLen(g.k)-g.k.dur*g.k.speed))});drag.moved=true;tlRaf();setPlayhead(drag.c.start);return}
  if(drag.k==='trim'){drag.moved=true;const ex=new Set(drag.grp.map(g=>g.k.id));
    for(const g of drag.grp){const c=g.k,len=srcLen(c),inf=len>1e8;
      if(drag.edge==='R'){let nd=g.d+dt;if(drag===drag&&g===drag.grp[0])nd+=snap([g.s+nd],ex);nd=Math.max(1/seq.fps,nd);
        if(drag.mode==='rate'){c.speed=clamp(g.sp*g.d/nd,.1,16);c.dur=snapT(nd)||1/seq.fps}else{if(!inf)nd=Math.min(nd,(len-g.i)/c.speed);if(drag.mode!=='ripple'){const nx=clipsOn(c.track).find(k=>k!==c&&k.start>=g.s+g.d-1e-6&&!ex.has(k.id));if(nx)nd=Math.min(nd,nx.start-g.s)}
          const old=c.dur;c.dur=Math.max(1/seq.fps,snapT(nd));if(drag.mode==='ripple')shiftAfter(c.track,g.s+g.d,c.dur-g.d,g,ex)}}
      else{let ns=g.s+dt;if(g===drag.grp[0])ns+=snap([ns],ex);ns=snapT(ns);if(!inf)ns=Math.max(ns,g.s-g.i/c.speed);ns=Math.min(ns,g.s+g.d-1/seq.fps);if(drag.mode!=='ripple'){const pv_=clipsOn(c.track).filter(k=>k!==c&&cEnd(k)<=g.s+1e-6&&!ex.has(k.id)).pop();if(pv_)ns=Math.max(ns,cEnd(pv_))}ns=Math.max(0,ns);
        const d=ns-g.s;if(drag.mode==='rate'){const nd=g.d-d;c.speed=clamp(g.sp*g.d/nd,.1,16);c.start=ns;c.dur=nd}else if(drag.mode==='ripple'){c.in=g.i+d*c.speed;c.dur=g.d-d;c.start=g.s;shiftAfter(c.track,g.s+g.d,-d,g,ex)}else{c.start=ns;c.in=g.i+d*c.speed;c.dur=g.d-d}}}
    tlRaf();setPlayhead(drag.edge==='R'?cEnd(drag.c)-1/seq.fps:drag.c.start)}});
function shiftAfter(tid,from,delta,g,ex){g.after=g.after||clipsOn(tid).filter(k=>k.start>=from-1e-6&&!ex.has(k.id)).map(k=>({k,s:k.start}));g.after.forEach(q=>q.k.start=Math.max(0,q.s+delta))}
let tlr=false;const tlRaf=()=>{if(tlr)return;tlr=true;requestAnimationFrame(()=>{tlr=false;buildTimeline();requestDraw()})};
rows.addEventListener('pointerup',e=>{if(!drag)return;const d=drag;drag=null;$('#snapLine').classList.add('hidden');$('#marquee')?.remove();
  if(d.k==='move'){if(!d.moved){hist.pop();if(!e.shiftKey&&!e.ctrlKey){}buildTimeline();return}const ids=d.orig.map(q=>q.k.id);
    if(e.ctrlKey){const tids=[...new Set(d.orig.map(q=>q.k.track))],mn=Math.min(...d.orig.map(q=>q.k.start)),mx=Math.max(...d.orig.map(q=>cEnd(q.k)));d.orig.forEach(q=>{q.k._t=q.k.track;q.k.track='__'});rippleInsert(tids,mn,mx-mn);d.orig.forEach(q=>{q.k.track=q.k._t;delete q.k._t})}
    d.orig.forEach(q=>{if(q.k.track!=='__')clearRange(q.k.track,q.k.start,cEnd(q.k),ids)})}
  else if((d.k==='trim'||d.k==='slip')&&!d.moved)hist.pop();
  if(d.k!=='hand')refreshAll()});
function selForward(tid,t,all){sel=new Set(seq.clips.filter(c=>(all||c.track===tid)&&cEnd(c)>t).map(c=>c.id));if(!all)sel=withLinks([...sel]);buildTimeline();requestDraw()}
rows.addEventListener('dblclick',e=>{const cd=e.target.closest('.clip');if(!cd)return;const c=clipById(cd.dataset.id);if(c.kind==='title'||c.kind==='adjust'||!c.mid){showTab('ecP');return}const m=mediaById(c.mid);if(m){openSource(m);srcSeek(srcT(c,clamp(playhead,c.start,cEnd(c))))}});
rows.addEventListener('contextmenu',e=>{e.preventDefault();const cd=e.target.closest('.clip');if(!cd){ctxMenu(e,[['Einfügen (Strg+V)',paste],['Lücke schließen',closeGaps],['Marke hinzufügen',addMarker]]);return}const c=clipById(cd.dataset.id);if(!sel.has(c.id)){sel=withLinks([c.id]);buildTimeline()}
  ctxMenu(e,[['Ausschneiden',()=>{copySel();deleteSel(false)}],['Kopieren',copySel],['Attribute einfügen',pasteAttrs],['Attribute entfernen',removeAttrs],'-',['Aktivieren / Deaktivieren',toggleEnable],['Verknüpfen / Verknüpfung aufheben',toggleLink],['Geschwindigkeit/Dauer…',speedDialog],['Löschen',()=>deleteSel(false)],['Löschen und Lücke schließen',()=>deleteSel(true)],'-',['Schnitte finden…',()=>sceneDetect(c)],['Audio-Gain normalisieren',normalizeSel],['Standbild exportieren',exportFrame],['Umbenennen…',()=>{if(c.kind==='title'){showTab('ecP');return}const m=mediaById(c.mid),n=prompt('Name:',m.name);if(n){m.name=n;refreshAll();buildBin()}}]])});

/* ---------- Ablegen aus Projekt/Effekten ---------- */
let ghost=null;function clearGhost(){ghost?.remove();ghost=null}
rows.addEventListener('dragover',e=>{const ty=e.dataTransfer.types;if(ty.includes('vw/media')&&dragMedia){e.preventDefault();const tid=rowAt(e.clientY),t=snapT(Math.max(0,xT(xOf(e))));if(!ghost){ghost=document.createElement('div');ghost.className='ghost';rows.append(ghost)}
    const row=[...rows.children].find(r=>r.dataset.track===tid);if(row){ghost.style.cssText=`left:${tX(t)}px;top:${row.offsetTop+2}px;width:${tX(dragMedia.dur)}px;height:${RH-4}px`}}
  else if(ty.includes('vw/fx')||ty.includes('vw/tr')){if(e.target.closest('.clip'))e.preventDefault()}});
rows.addEventListener('dragleave',e=>{if(!rows.contains(e.relatedTarget))clearGhost()});
rows.addEventListener('drop',e=>{const ty=e.dataTransfer.types;clearGhost();
  if(ty.includes('vw/media')){e.preventDefault();e.stopPropagation();const m=mediaById(e.dataTransfer.getData('vw/media'));if(!m)return;const tid=rowAt(e.clientY),t=snapT(Math.max(0,xT(xOf(e))));pushHist('Clip einfügen');
    const tg={v:tid&&isV(tid)?tid:targets.v,a:tid&&!isV(tid)?tid:targets.a};const len=m.dur;if(e.ctrlKey)rippleInsert([tg.v,tg.a],t,len);const made=addMediaClips(m,t,tg);sel=new Set(made.map(c=>c.id));refreshAll();return}
  const cd=e.target.closest('.clip');if(!cd)return;e.preventDefault();e.stopPropagation();const c=clipById(cd.dataset.id);
  if(ty.includes('vw/fx')){const t=e.dataTransfer.getData('vw/fx');pushHist('Effekt');addFx(c,t);sel=new Set([c.id]);refreshAll();showTab('ecP')}
  else{const t=e.dataTransfer.getData('vw/tr'),right=xOf(e)-tX(c.start)>tX(c.dur)/2;pushHist('Überblendung');const aud=t in ATRANS;if(aud===isV(c.track))return toast(aud?'Audioblende nur auf Audioclips.':'Videoblende nur auf Videoclips.');
    if(right){const n=adjNext(c);if(n)n.trIn={t,dur:Math.min(1,n.dur,c.dur)};else c.trOut={t,dur:Math.min(1,c.dur)}}else c.trIn={t,dur:Math.min(1,c.dur)};refreshAll()}});
function addFx(c,t){const p={};for(const [k,v] of Object.entries(FX[t].p))p[k]=v[0];c.fx.push({t,p,id:uid()})}

/* ---------- Befehle ---------- */
function selected(){return[...sel].map(clipById).filter(Boolean)}
function deleteSel(ripple){const cs=selected().filter(unlocked);if(!cs.length)return;pushHist(ripple?'Löschen und Lücke schließen':'Löschen');
  cs.forEach(c=>{seq.clips.splice(seq.clips.indexOf(c),1)});if(ripple){const byT={};cs.forEach(c=>(byT[c.track]=byT[c.track]||[]).push(c));
    for(const [tid,L] of Object.entries(byT))L.sort((a,b)=>b.start-a.start).forEach(c=>clipsOn(tid).forEach(k=>{if(k.start>=c.start-1e-6)k.start=Math.max(0,k.start-c.dur)}))}sel.clear();refreshAll()}
function splitAtPlayhead(all){const t=snapT(playhead),lm={};let L=all?seq.clips:selected();if(!all&&!L.length)L=seq.clips.filter(c=>c.track===targets.v||c.track===targets.a);L=L.filter(c=>unlocked(c)&&c.start<t&&cEnd(c)>t);if(!L.length)return toast('Kein Clip am Abspielkopf.');pushHist('Schnitt hinzufügen');
  const set=new Set(L);if(linkedSel)L.forEach(c=>linked(c).forEach(k=>set.add(k)));[...set].forEach(c=>splitClip(c,t,lm));refreshAll()}
function toggleEnable(){const cs=selected();if(!cs.length)return;pushHist('Aktivieren');const on=cs.some(c=>c.off);cs.forEach(c=>c.off=!on);refreshAll()}
function toggleLink(){const cs=selected();if(!cs.length)return;pushHist('Verknüpfen');if(cs.some(c=>c.link)&&cs.every(c=>c.link===cs[0].link))cs.forEach(c=>c.link=null);else{const l=uid();cs.forEach(c=>c.link=l)}refreshAll()}
function nudge(fr){const cs=selected().filter(unlocked);if(!cs.length)return;pushHist('Verschieben');const d=fr/seq.fps;if(Math.min(...cs.map(c=>c.start))+d<0)return;cs.forEach(c=>c.start=snapT(c.start+d));const ids=cs.map(c=>c.id);cs.forEach(c=>clearRange(c.track,c.start,cEnd(c),ids));refreshAll()}
function copySel(){const cs=selected();if(!cs.length)return;const mn=Math.min(...cs.map(c=>c.start));clipboard=cs.map(c=>({...JSON.parse(JSON.stringify(c)),start:c.start-mn}));toast(cs.length+' Clip(s) kopiert',1000)}
function paste(){if(!clipboard)return;pushHist('Einfügen');const lm={},made=[];clipboard.forEach(c0=>{const c=JSON.parse(JSON.stringify(c0));c.id=uid();if(c.link){lm[c.link]=lm[c.link]||uid();c.link=lm[c.link]}c.start=snapT(playhead+c.start);clearRange(c.track,c.start,cEnd(c));seq.clips.push(c);made.push(c)});sel=new Set(made.map(c=>c.id));setPlayhead(Math.max(...made.map(cEnd)));refreshAll()}
function pasteInsert(){if(!clipboard)return;const len=Math.max(...clipboard.map(c=>c.start+c.dur));pushHist('Ergänzen');rippleInsert([...new Set(clipboard.map(c=>c.track))],playhead,len);hist.pop();paste()}
function pasteAttrs(){if(!clipboard||!clipboard[0])return toast('Zuerst einen Clip kopieren.');const s=clipboard[0],cs=selected();if(!cs.length)return;pushHist('Attribute einfügen');cs.forEach(c=>{if(isV(c.track)===isV(s.track)){c.props={...s.props};c.fx=JSON.parse(JSON.stringify(s.fx));c.kf=JSON.parse(JSON.stringify(s.kf||{}))}});refreshAll()}
function removeAttrs(){const cs=selected();if(!cs.length)return;pushHist('Attribute entfernen');cs.forEach(c=>{c.props=defProps();c.fx=[];c.kf={};c.speed=1;c.trIn=c.trOut=null});refreshAll()}
function selectAll(){sel=new Set(seq.clips.map(c=>c.id));buildTimeline()}function deselectAll(){sel.clear();buildTimeline();window.buildEC&&buildEC()}
function liftExtract(extract){const a=seq.inPt,b=seq.outPt;if(a==null||b==null)return toast('Zuerst In- und Out-Point setzen (I / O).');pushHist(extract?'Extrahieren':'Herausnehmen');
  [...seq.v,...seq.a].filter(t=>!t.lock).forEach(tr=>{clearRange(tr.id,a,b);if(extract)clipsOn(tr.id).forEach(c=>{if(c.start>=b-1e-6)c.start-=b-a})});if(extract){seq.markers.forEach(m=>{if(m.t>=b)m.t-=b-a});seq.outPt=null}setPlayhead(a);refreshAll()}
function closeGaps(){pushHist('Lücke schließen');const tracks=sel.size?[...new Set(selected().map(c=>c.track))]:[...seq.v,...seq.a].filter(t=>!t.lock).map(t=>t.id);
  for(const tid of tracks){let t=0;clipsOn(tid).forEach(c=>{if(c.start>t+1e-6){const d=c.start-t;linked(c).forEach(k=>{if(!tracks.includes(k.track)||k===c)k.start-=d})}t=cEnd(c)})}refreshAll()}
function gotoGap(dir){const tid=targets.v,L=clipsOn(tid);const gaps=[];let t=0;L.forEach(c=>{if(c.start>t+1e-6)gaps.push(t);t=cEnd(c)});const g=dir>0?gaps.find(x=>x>playhead+1e-4):gaps.reverse().find(x=>x<playhead-1e-4);g!=null?setPlayhead(g,true):toast('Keine weitere Lücke auf '+trackById(tid).name)}
function gotoEdit(dir){const pts=[...new Set(seq.clips.flatMap(c=>[c.start,cEnd(c)]))].sort((a,b)=>a-b);const p=dir>0?pts.find(x=>x>playhead+1e-4):pts.reverse().find(x=>x<playhead-1e-4);if(p!=null)setPlayhead(p,true)}
function extendToPlayhead(){const c=selected()[0];if(!c)return;pushHist('Erweitern');const g=linkedSel?linked(c):[c];g.forEach(k=>{if(playhead>cEnd(k)){const mx=srcLen(k)>1e8?1e9:(srcLen(k)-k.in)/k.speed;k.dur=Math.min(playhead-k.start,mx)}else if(playhead<k.start||playhead<cEnd(k)){if(playhead>k.start){const d=playhead-k.start;k.in+=d*k.speed;k.start=playhead;k.dur-=d}else{const d=k.start-playhead,mx=srcLen(k)>1e8?d:Math.min(d,k.in/k.speed);k.start-=mx;k.in-=mx*k.speed;k.dur+=mx}}});refreshAll()}
function matchFrame(){let c=selected().find(k=>isV(k.track)&&k.mid);if(!c)c=seq.v.slice().reverse().map(tr=>clipsOn(tr.id).find(k=>playhead>=k.start&&playhead<cEnd(k)&&k.mid)).find(Boolean);if(!c)return toast('Kein Clip am Abspielkopf.');openSource(mediaById(c.mid));setTimeout(()=>srcSeek(srcT(c,clamp(playhead,c.start,cEnd(c)))),200)}
function defaultTransition(kind){const tid=kind==='a'?targets.a:targets.v,L=clipsOn(tid);let best=null;L.forEach(c=>{const d=Math.abs(c.start-playhead);if(c.start>0&&(!best||d<Math.abs(best.start-playhead)))best=c});if(kind==='sel'){const cs=selected();if(!cs.length)return;pushHist('Standardüberblendung');cs.forEach(c=>{c.trIn={t:isV(c.track)?'dissolve':'cf',dur:Math.min(1,c.dur)}});refreshAll();return}
  if(!best)return toast('Kein Schnitt in der Nähe.');pushHist('Überblendung');best.trIn={t:kind==='a'?'cf':'dissolve',dur:Math.min(1,best.dur)};refreshAll()}
function addMarker(){const ex=seq.markers.find(m=>Math.abs(m.t-playhead)<.5/seq.fps);if(ex){markerEdit(ex);return}seq.markers.push({t:snapT(playhead),name:'',color:'#3fd18f'});seq.markers.sort((a,b)=>a.t-b.t);buildRuler();window.buildMarkers&&buildMarkers();scheduleSave()}
function gotoMarker(dir){const m=dir>0?seq.markers.find(m=>m.t>playhead+1e-4):[...seq.markers].reverse().find(m=>m.t<playhead-1e-4);m?setPlayhead(m.t,true):toast('Keine weitere Marke')}
function removeMarker(all){if(all)seq.markers=[];else seq.markers=seq.markers.filter(m=>Math.abs(m.t-playhead)>.5/seq.fps);buildRuler();window.buildMarkers&&buildMarkers()}
$('#ruler').addEventListener('pointerdown',e=>{if(playing)pause();const r=$('#ruler'),f=ev=>setPlayhead(snapT(Math.max(0,xT(ev.clientX-rows.getBoundingClientRect().left))));f(e);r.setPointerCapture(e.pointerId);r.onpointermove=f;r.onpointerup=()=>r.onpointermove=null});
$('#ruler').addEventListener('dblclick',e=>{const t=xT(e.clientX-rows.getBoundingClientRect().left),m=seq.markers.find(m=>Math.abs(m.t-t)*pps<7);if(m)markerEdit(m)});
$('#tlTc').contentEditable=true;$('#tlTc').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const t=parseTC(e.target.textContent);if(t!=null)setPlayhead(t,true);e.target.blur()}if(e.key==='Escape')e.target.blur();e.stopPropagation()};
