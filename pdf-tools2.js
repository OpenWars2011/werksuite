/* PDFWerk – Wasserzeichen, Kopf-/Fußzeile, Eigenschaften, Schutz, Formulare, OCR, Vergleich, Druck, Komprimieren */
function drawInView(doc,i,fn){const page=doc.getPage(i),p=pages[i],M=mulM([1,0,0,-1,0,p.h],invM(p.vp.transform));page.pushOperators(pushGraphicsState(),concatTransformationMatrix(...M));fn(page,p.w,p.h);page.pushOperators(popGraphicsState())}
const pageChoice=()=>`<div class="f">Seiten<select id="pgW"><option value="all">Alle Seiten</option><option value="sel">Ausgewählte / aktuelle</option><option value="odd">Ungerade</option><option value="even">Gerade</option></select></div>`;
const chosenPages=()=>{const v=$('#pgW').value,all=[...pages.keys()];return v==='sel'?targetPages():v==='odd'?all.filter(i=>i%2===0):v==='even'?all.filter(i=>i%2===1):all};

/* ---------- Wasserzeichen ---------- */
function watermarkDialog(){if(!needDoc())return;dialog('Wasserzeichen hinzufügen',`<div class="f">Text<input id="wt" value="VERTRAULICH" style="width:240px"></div><div class="f">Schriftgröße<input type="number" id="ws" value="64" min="6" max="300"></div><div class="f">Farbe<input type="color" id="wc" value="#e5484d"></div>
  <div class="f">Deckkraft (%)<input type="number" id="wo" value="20" min="1" max="100"></div><div class="f">Drehung (°)<input type="number" id="wr" value="45" min="-180" max="180"></div><div class="f">Position<select id="wp"><option value="c">Mitte</option><option value="t">Oben</option><option value="b">Unten</option></select></div>${pageChoice()}`,{okText:'Hinzufügen',onOk:async()=>{
  const txt=$('#wt').value,size=+$('#ws').value,col=hexRgb($('#wc').value),op=+$('#wo').value/100,rot=+$('#wr').value,pos=$('#wp').value,t=chosenPages();if(!txt)return false;
  await withDoc('Wasserzeichen',async doc=>{const f=await doc.embedFont(StandardFonts.HelveticaBold),s=safeText(f,txt),w=f.widthOfTextAtSize(s,size),a=rot*Math.PI/180;
    t.forEach(i=>drawInView(doc,i,(pg,W,H)=>{const cx=W/2,cy=pos==='c'?H/2:pos==='t'?H-size*1.2:size*1.2,x=cx-(w/2*Math.cos(a)-size*.35*Math.sin(a)),y=cy-(w/2*Math.sin(a)+size*.35*Math.cos(a));pg.drawText(s,{x,y,size,font:f,color:col,opacity:op,rotate:degrees(rot)})}))})}})}

/* ---------- Kopf- und Fußzeile / Seitenzahlen ---------- */
function headerFooterDialog(preset){if(!needDoc())return;const slot=(id,l,v='')=>`<div class="f">${l}<input id="${id}" value="${v}" style="width:200px"></div>`;
  dialog('Kopf- und Fußzeile',`<p class="hint">Platzhalter: {n} Seitenzahl · {N} Seitenanzahl · {datum} · {datei}</p>${slot('hl','Kopf links')}${slot('hc','Kopf Mitte')}${slot('hr','Kopf rechts')}${slot('fl','Fuß links')}${slot('fc','Fuß Mitte',preset==='num'?'Seite {n} von {N}':'')}${slot('fr','Fuß rechts')}
  <div class="f">Schriftgröße<input type="number" id="hz" value="9" min="5" max="40"></div><div class="f">Farbe<input type="color" id="hcol" value="#333333"></div><div class="f">Abstand vom Rand (mm)<input type="number" id="hm" value="10" min="2" max="60"></div><div class="f">Erste Seitenzahl<input type="number" id="hs" value="1"></div>${pageChoice()}`,{okText:'Hinzufügen',onOk:async()=>{
  const v=id=>$('#'+id).value,size=+v('hz'),m=+v('hm')*72/25.4,col=hexRgb(v('hcol')),start=+v('hs'),t=chosenPages(),N=pages.length,date=new Date().toLocaleDateString('de-CH');
  await withDoc('Kopf- und Fußzeile',async doc=>{const f=await doc.embedFont(StandardFonts.Helvetica);t.forEach(i=>drawInView(doc,i,(pg,W,H)=>{
    [['hl','l',H-m-size],['hc','c',H-m-size],['hr','r',H-m-size],['fl','l',m],['fc','c',m],['fr','r',m]].forEach(([id,al,y])=>{let s=v(id);if(!s)return;s=safeText(f,s.replace(/\{n\}/g,i+start).replace(/\{N\}/g,N+start-1).replace(/\{datum\}/g,date).replace(/\{datei\}/g,fileName));const w=f.widthOfTextAtSize(s,size);
      pg.drawText(s,{x:al==='l'?m:al==='c'?(W-w)/2:W-m-w,y,size,font:f,color:col})})}))})}})}

/* ---------- Dokumenteigenschaften ---------- */
async function propsDialog(){if(!needDoc())return;const doc=await PDFDocument.load(bytes,{ignoreEncryption:true,updateMetadata:false}),meta=await pdf.getMetadata().catch(()=>({info:{}})),info=meta.info||{};
  const fld=(id,l,v)=>`<div class="f">${l}<input id="${id}" value="${esc(v||'')}" style="width:300px"></div>`,p=pages[cur];
  dialog('Dokumenteigenschaften',`${fld('dt','Titel',doc.getTitle())}${fld('da','Autor',doc.getAuthor())}${fld('ds','Thema',doc.getSubject())}${fld('dk','Stichwörter',(doc.getKeywords()||''))}${fld('dc','Anwendung',doc.getCreator())}${fld('dl','Sprache',doc.catalog.get(PDFName.of('Lang'))?.decodeText?.()||'')}
   <p class="hint">Datei: ${esc(fileName)} · ${fmtSize(bytes.length)} · PDF ${info.PDFFormatVersion||'?'} · ${pages.length} Seiten · Seite ${cur+1}: ${mm(p.w).toFixed(0)} × ${mm(p.h).toFixed(0)} mm<br>Erstellt: ${doc.getCreationDate()?.toLocaleString('de-CH')||'–'} · Geändert: ${doc.getModificationDate()?.toLocaleString('de-CH')||'–'} · Erzeugt mit: ${esc(doc.getProducer()||'–')}<br>Formularfelder: ${doc.getForm().getFields().length} · Getaggt: ${info.IsMarked?'ja':'nein'}</p>`,{okText:'Übernehmen',onOk:()=>withDoc('Eigenschaften',d=>{d.setTitle($('#dt').value,{showInWindowTitleBar:true});d.setAuthor($('#da').value);d.setSubject($('#ds').value);d.setKeywords($('#dk').value.split(/[,;]/).map(s=>s.trim()).filter(Boolean));d.setCreator($('#dc').value);if($('#dl').value)d.catalog.set(PDFName.of('Lang'),PDFString.of($('#dl').value))})})}

/* ---------- Schützen (Passwort) ---------- */
function protectDialog(){if(!needDoc())return;dialog('PDF-Datei schützen',`<div class="f">Passwort zum Öffnen<input type="password" id="pu"></div><div class="f">Passwort wiederholen<input type="password" id="pu2"></div><div class="f">Berechtigungs-Passwort (optional)<input type="password" id="po"></div>
  <label class="f" style="justify-content:flex-start;gap:6px"><input type="checkbox" id="pp" checked> Drucken erlauben</label><label class="f" style="justify-content:flex-start;gap:6px"><input type="checkbox" id="pc"> Kopieren von Text erlauben</label><label class="f" style="justify-content:flex-start;gap:6px"><input type="checkbox" id="pe"> Bearbeiten erlauben</label>
  <p class="hint">Es wird eine geschützte Kopie (AES-Verschlüsselung) heruntergeladen. Merke dir das Passwort gut – es lässt sich nicht wiederherstellen.</p>`,{okText:'Geschützt speichern',onOk:async()=>{const up=$('#pu').value;if(!up||up!==$('#pu2').value){toast('Passwörter fehlen oder stimmen nicht überein.');return false}
  busy(true,'Verschlüssle…');try{const m=await import('https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.9.2/+esm'),d=await m.PDFDocument.load(await exportBytes(),{ignoreEncryption:true}),ed=$('#pe').checked;
    d.encrypt({userPassword:up,ownerPassword:$('#po').value||up+'#owner',permissions:{printing:$('#pp').checked?'highResolution':false,modifying:ed,copying:$('#pc').checked,annotating:ed,fillingForms:true,contentAccessibility:true,documentAssembly:ed}});
    download(await d.save(),baseName()+'_geschützt.pdf');toast('Geschützte Datei gespeichert.')}catch(e){toast('Verschlüsseln fehlgeschlagen: '+e.message,5000);return false}finally{busy(false)}}})}

/* ---------- Formulare ---------- */
async function formsDialog(){if(!needDoc())return;const doc=await PDFDocument.load(await exportBytes(),{ignoreEncryption:true}),form=doc.getForm(),fields=form.getFields();
  if(!fields.length){dialog('Formular ausfüllen','<p>Dieses PDF enthält keine Formularfelder.</p><p class="hint">Mit „Formular vorbereiten“ kannst du selbst Felder anlegen.</p>',{okText:'Formular vorbereiten',onOk:()=>prepareForm()});return}
  const html=fields.map((f,k)=>{const n=esc(f.getName()),T=f.constructor.name;
    if(f instanceof PDFLib.PDFTextField)return`<div class="f">${n}${f.isMultiline()?`<textarea data-k="${k}" rows="3" style="width:280px">${esc(f.getText()||'')}</textarea>`:`<input data-k="${k}" value="${esc(f.getText()||'')}" style="width:280px">`}</div>`;
    if(f instanceof PDFLib.PDFCheckBox)return`<label class="f">${n}<input type="checkbox" data-k="${k}" ${f.isChecked()?'checked':''}></label>`;
    if(f instanceof PDFLib.PDFDropdown||f instanceof PDFLib.PDFOptionList){const sel=f.getSelected()[0];return`<div class="f">${n}<select data-k="${k}"><option></option>${f.getOptions().map(o=>`<option ${o===sel?'selected':''}>${esc(o)}</option>`).join('')}</select></div>`}
    if(f instanceof PDFLib.PDFRadioGroup){const sel=f.getSelected();return`<div class="f">${n}<select data-k="${k}"><option></option>${f.getOptions().map(o=>`<option ${o===sel?'selected':''}>${esc(o)}</option>`).join('')}</select></div>`}
    return`<div class="f">${n}<span class="hint">${T} (nicht unterstützt)</span></div>`}).join('');
  dialog('Formular ausfüllen',html+`<label class="f" style="justify-content:flex-start;gap:6px"><input type="checkbox" id="ffl"> Formular reduzieren (Felder fest einbrennen)</label>`,{okText:'Übernehmen',onOk:async()=>{busy(true);try{
    $$('#mBody [data-k]').forEach(el=>{const f=fields[+el.dataset.k];try{if(f instanceof PDFLib.PDFTextField)f.setText(el.value);else if(f instanceof PDFLib.PDFCheckBox)el.checked?f.check():f.uncheck();else if(el.value)f.select(el.value);else if(f.clear)f.clear()}catch(e){console.warn(e)}});
    const hb=await doc.embedFont(StandardFonts.Helvetica);form.updateFieldAppearances(hb);if($('#ffl').checked)form.flatten();pushHist('Formular ausfüllen');objs=pages.map(()=>[]);await loadBytes(await doc.save(),null,{keepHist:true});toast('Formular aktualisiert')}finally{busy(false)}}})}
function prepareForm(){if(!needDoc())return;setTool('field');toast('Rechtecke für Formularfelder aufziehen. Doppelklick auf ein Feld ändert Name und Typ. Beim Speichern werden echte Felder erzeugt.',5000)}

/* ---------- Texterkennung (OCR) ---------- */
function ocrDialog(){if(!needDoc())return;dialog('Scan & OCR (Texterkennung)',`<p class="hint">Erkennt Text in gescannten Seiten und legt eine unsichtbare Textebene darüber – danach ist das PDF durchsuchbar und Text lässt sich kopieren. Beim ersten Mal werden ca. 15 MB Sprachdaten geladen.</p>
  <div class="f">Sprache<select id="ol"><option value="deu+eng">Deutsch + Englisch</option><option value="deu">Deutsch</option><option value="eng">Englisch</option><option value="fra">Französisch</option><option value="ita">Italienisch</option></select></div>${pageChoice()}`,{okText:'Text erkennen',onOk:async()=>{const t=chosenPages(),lang=$('#ol').value;
  busy(true,'Lade Texterkennung…');let worker;try{await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');let cp=0;worker=await Tesseract.createWorker(lang,1,{logger:m=>busy(true,`Texterkennung Seite ${cp+1}: ${m.status} ${m.progress?Math.round(m.progress*100)+'%':''}`)});
    const doc=await PDFDocument.load(bytes,{ignoreEncryption:true}),f=await doc.embedFont(StandardFonts.Helvetica);let words=0;
    for(const i of t){cp=i;const s=2,{c}=await renderToCanvas(pdf,i,s),{data}=await worker.recognize(c);
      drawInView(doc,i,(pg,W,H)=>{pg.pushOperators(setTextRenderingMode(TextRenderingMode.Invisible));(data.words||[]).forEach(wd=>{const txt=safeText(f,wd.text.trim());if(!txt)return;const b=wd.bbox,x=b.x0/s,y1=b.y1/s,bw=(b.x1-b.x0)/s,bh=(b.y1-b.y0)/s,u=f.widthOfTextAtSize(txt,1)||1,size=Math.max(2,Math.min(200,bw/u));
        pg.drawText(txt,{x,y:H-y1+bh*.18,size,font:f});words++})})}
    pushHist('Texterkennung');await loadBytes(await doc.save(),null,{keepObjs:true,keepHist:true});toast(`Texterkennung fertig: ${words} Wörter erkannt.`,4000)}catch(e){toast('OCR fehlgeschlagen: '+e.message,5000)}finally{worker&&worker.terminate();busy(false)}}})}

/* ---------- Dateien vergleichen ---------- */
async function docLines(d){const out=[];for(let i=0;i<d.numPages;i++){const pg=await d.getPage(i+1),tc=await pg.getTextContent();let line='',lastY=null;tc.items.forEach(it=>{const y=Math.round(it.transform[5]);if(lastY!==null&&Math.abs(y-lastY)>2){if(line.trim())out.push(line.trim());line=''}line+=it.str+(it.hasEOL?'':'');lastY=y});if(line.trim())out.push(line.trim())}return out}
async function compareDialog(){if(!needDoc())return;const [f]=await pickFiles('application/pdf');if(!f)return;busy(true,'Vergleiche…');try{
  const other=await pdfjsLib.getDocument({data:await readBuf(f)}).promise,A=await docLines(pdf),B=await docLines(other);let ops=[];
  if(A.length*B.length<9e6){const n=A.length,m=B.length,dp=Array.from({length:n+1},()=>new Uint32Array(m+1));for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=A[i]===B[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
    let i=0,j=0;while(i<n&&j<m){if(A[i]===B[j]){ops.push(['=',A[i]]);i++;j++}else if(dp[i+1][j]>=dp[i][j+1])ops.push(['-',A[i++]]);else ops.push(['+',B[j++]])}while(i<n)ops.push(['-',A[i++]]);while(j<m)ops.push(['+',B[j++]])}
  else{const sa=new Set(A),sb=new Set(B);ops=[...A.filter(l=>!sb.has(l)).map(l=>['-',l]),...B.filter(l=>!sa.has(l)).map(l=>['+',l])]}
  const add=ops.filter(o=>o[0]==='+').length,del=ops.filter(o=>o[0]==='-').length,changed=ops.filter(o=>o[0]!=='=');
  dialog('Dateien vergleichen',`<p><b>${esc(fileName)}</b> (${pdf.numPages} S.) ↔ <b>${esc(f.name)}</b> (${other.numPages} S.)</p><p>${add} Zeilen hinzugefügt · ${del} Zeilen entfernt${!add&&!del?' – <b>Der Text ist identisch.</b>':''}</p>
   <label class="f" style="justify-content:flex-start;gap:6px"><input type="checkbox" id="cmpAll"> Auch unveränderte Zeilen zeigen</label><div class="diff" id="cmpOut"></div>`,{okText:'',noCancel:true});
  const show=()=>{$('#cmpOut').innerHTML=($('#cmpAll').checked?ops:changed).slice(0,4000).map(([t,l])=>`<div class="${t==='+'?'a':t==='-'?'d':''}">${t==='='?'  ':t+' '}${esc(l)}</div>`).join('')||'Keine Unterschiede.'};$('#cmpAll').onchange=show;show()}finally{busy(false)}}

/* ---------- Drucken ---------- */
async function printDoc(){if(!needDoc())return;busy(true,'Bereite Druck vor…');try{const out=await exportBytes(),d=await pdfjsLib.getDocument({data:out}).promise;let html='';
  for(let i=0;i<d.numPages;i++){busy(true,`Seite ${i+1} von ${d.numPages}…`);const {c,w,h}=await renderToCanvas(d,i,2);html+=`<img src="${c.toDataURL('image/jpeg',.92)}" style="width:100%;display:block;page-break-after:always">`}
  const f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0;right:0;bottom:0';document.body.append(f);f.contentDocument.write(`<title>${esc(fileName)}</title><style>@page{margin:0}body{margin:0}img:last-child{page-break-after:auto}</style>${html}`);f.contentDocument.close();
  await Promise.all([...f.contentDocument.images].map(im=>im.complete?0:new Promise(r=>im.onload=r)));busy(false);f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),60000)}finally{busy(false)}}

/* ---------- Komprimieren & Graustufen ---------- */
function compressDialog(){if(!needDoc())return;dialog('PDF komprimieren',`<p>Aktuelle Größe: <b>${fmtSize(bytes.length)}</b></p>
  <label class="f" style="justify-content:flex-start;gap:8px"><input type="radio" name="cq" value="l" checked> Verlustfrei – Struktur optimieren (Text bleibt erhalten)</label>
  <label class="f" style="justify-content:flex-start;gap:8px"><input type="radio" name="cq" value="m"> Mittel – 150 dpi, gute Qualität</label><label class="f" style="justify-content:flex-start;gap:8px"><input type="radio" name="cq" value="s"> Stark – 100 dpi, kleinste Datei</label>
  <p class="hint">„Mittel“ und „Stark“ wandeln Seiten in Bilder um – danach ist der Text nur nach „Scan &amp; OCR“ wieder durchsuchbar.</p>`,{okText:'Komprimieren',onOk:async()=>{const q=$('input[name="cq"]:checked').value;busy(true,'Komprimiere…');try{const src=await exportBytes();let out;
  if(q==='l'){const d=await PDFDocument.load(src,{ignoreEncryption:true});out=await d.save({useObjectStreams:true})}else{const d=await pdfjsLib.getDocument({data:src.slice()}).promise;out=await rasterizeDoc(d,(q==='m'?150:100)/72,'jpg',q==='m'?.72:.55)}
  if(out.length>=bytes.length){toast(`Keine Verkleinerung möglich (${fmtSize(out.length)}). Original bleibt.`,4000);return}pushHist('Komprimieren');objs=pages.map(()=>[]);await loadBytes(out,null,{keepHist:true});toast(`Komprimiert: ${fmtSize(src.length)} → ${fmtSize(out.length)}`,5000)}finally{busy(false)}}})}
async function grayscaleDoc(){if(!needDoc())return;busy(true);try{const src=await exportBytes(),d=await pdfjsLib.getDocument({data:src.slice()}).promise,out=await PDFDocument.create();
  for(let i=0;i<d.numPages;i++){busy(true,`Seite ${i+1}…`);const {c,w,h}=await renderToCanvas(d,i,200/72),g=document.createElement('canvas');g.width=c.width;g.height=c.height;const x=g.getContext('2d');x.filter='grayscale(1)';x.drawImage(c,0,0);const im=await out.embedJpg(await canvasBytes(g,'jpg',.85)),pg=out.addPage([w,h]);pg.drawImage(im,{x:0,y:0,width:w,height:h})}
  pushHist('Graustufen');objs=pages.map(()=>[]);await loadBytes(await out.save(),null,{keepHist:true});toast('In Graustufen umgewandelt')}finally{busy(false)}}

/* ---------- Barrierefreiheit & Kommentare ---------- */
async function accessCheck(){if(!needDoc())return;const doc=await PDFDocument.load(bytes,{ignoreEncryption:true}),meta=await pdf.getMetadata().catch(()=>({info:{}}));let textPages=0;for(let i=0;i<pages.length;i++)if((await getText(i)).length)textPages++;
  const ok=(b,t,fix='')=>`<div class="f"><span>${b?'✅':'⚠️'} ${t}</span>${!b&&fix?fix:''}</div>`;
  dialog('Barrierefreiheit prüfen',ok(textPages===pages.length,`Text vorhanden auf ${textPages} von ${pages.length} Seiten`,'<button class="btn" onclick="modal.classList.add(\'hidden\');ocrDialog()">OCR</button>')+ok(!!doc.getTitle(),'Dokumenttitel gesetzt','<button class="btn" onclick="modal.classList.add(\'hidden\');propsDialog()">Titel setzen</button>')+
   ok(!!doc.catalog.get(PDFName.of('Lang')),'Dokumentsprache festgelegt','<button class="btn" onclick="modal.classList.add(\'hidden\');propsDialog()">Sprache setzen</button>')+ok(!!meta.info?.IsMarked,'Getaggtes PDF (Struktur für Screenreader)')+ok(!!(await pdf.getOutline())?.length||pages.length<10,'Lesezeichen für lange Dokumente')+
   '<p class="hint">Vereinfachte Schnellprüfung – ersetzt keine vollständige Prüfung nach PDF/UA.</p>',{okText:'',noCancel:true})}
function commentsList(){if(!needDoc())return;const L=[];objs.forEach((a,i)=>a.forEach(o=>{if(o.t==='note')L.push([i,o])}));
  dialog('Kommentare',L.length?L.map(([i,o],k)=>`<div class="f" style="cursor:pointer" data-c="${k}"><span>💬 ${esc(o.text).slice(0,80)}</span><span class="hint">S. ${i+1}</span></div>`).join(''):'<p class="hint">Noch keine Kommentare. Mit dem Werkzeug „Kommentar“ hinzufügen.</p>',{okText:'',noCancel:true});
  $$('#mBody [data-c]').forEach(d=>d.onclick=()=>{const [i,o]=L[+d.dataset.c];modal.classList.add('hidden');gotoPage(i);selObj={i,o};setTool('select');selObj={i,o};drawObjs(i);buildProps()})}
