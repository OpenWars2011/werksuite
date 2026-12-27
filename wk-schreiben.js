/* WerkSuite – KI-Schreiben: Text umformulieren, korrigieren, kürzen, übersetzen, weiterschreiben … direkt im Browser.
   Nutzt die eingebaute Browser-KI (falls vorhanden), sonst ein lokales Sprachmodell (Qwen2.5-Instruct, Apache-2.0) über Transformers.js.
   Funktioniert in jedem Textfeld der Apps: Text markieren → ✨ oder Strg+Alt+J. Nichts wird hochgeladen. Braucht wk-ki.js. */
const WerkSchreiben=(()=>{
const APP=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');
const MODELS={klein:{id:'onnx-community/Qwen2.5-0.5B-Instruct',dtype:'q4',device:'wasm',name:'Qwen 2.5 (0,5B)',size:'ca. 500 MB'},gross:{id:'onnx-community/Qwen2.5-1.5B-Instruct',dtype:'q4f16',device:'webgpu',name:'Qwen 2.5 (1,5B)',size:'ca. 1,2 GB'}};
const LS={get:(k,d)=>{try{return localStorage.getItem(k)??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* ---------- Motor ---------- */
let builtin=null,gens={},stopper=null,busy=false;
async function builtinOK(){try{if(!self.LanguageModel)return false;const a=await LanguageModel.availability({expectedInputs:[{type:'text',languages:['de','en']}],expectedOutputs:[{type:'text',languages:['de']}]});return a==='available'}catch(e){return false}}
const SERVER=()=>(window.WKPRO&&WKPRO.config&&WKPRO.config.onlineKi&&WKPRO.config.kiServer||'').replace(/\/$/,'');
async function engine(){const pref=LS.get('wk-ki-modell','auto');if(SERVER()&&(pref==='online'||pref==='auto'&&window.WKPRO&&WKPRO.pro))return{kind:'online',name:'Online-KI (Claude Haiku, Pro)'};if((pref==='auto'||pref==='browser')&&await builtinOK())return{kind:'browser',name:'Browser-KI (eingebaut)'};
  const gpu=await WerkKI.hasGPU();const k=pref==='klein'||pref==='gross'?pref:gpu?'gross':'klein';const M=MODELS[k];if(M.device==='webgpu'&&!gpu)return{kind:'local',key:'klein',...MODELS.klein};return{kind:'local',key:k,...M}}
async function generate(messages,{onToken,maxTokens=600}={}){const E=await engine();busy=true;try{
  if(E.kind==='online'){stopper=new AbortController();const r=await fetch(SERVER()+'/schreiben',{method:'POST',headers:{'Content-Type':'application/json'},signal:stopper.signal,body:JSON.stringify({lizenz:LS.get('werksuite-lizenz',''),system:messages[0].content,prompt:messages.slice(1).map(m=>m.content).join('\n\n')})});let d={};try{d=await r.json()}catch(e){}if(!r.ok||d.fehler)throw new Error(d.fehler||('Server-Fehler '+r.status));onToken&&onToken(d.text,d.text);if(typeof d.rest==='number'&&d.rest<=20)toast2(`Noch ${d.rest} Online-Aufträge diesen Monat`);return d.text}
  if(E.kind==='browser'){if(!builtin)builtin=await LanguageModel.create({initialPrompts:[messages[0]],expectedInputs:[{type:'text',languages:['de','en']}],expectedOutputs:[{type:'text',languages:['de']}]});const s=await builtin.clone();stopper=new AbortController();let out='';
   for await(const ch of s.promptStreaming(messages.slice(1).map(m=>m.content).join('\n\n'),{signal:stopper.signal})){out+=ch;onToken&&onToken(ch,out)}s.destroy();return out}
  const T=await WerkKI.lib();if(!gens[E.key]){WerkKI.show('KI-Schreiben vorbereiten');gens[E.key]=T.pipeline('text-generation',E.id,{device:E.device,dtype:E.dtype,progress_callback:x=>{if(x.status==='progress'&&x.total)WerkKI.msg(`${E.name}: ${(x.loaded/1048576).toFixed(0)} von ${(x.total/1048576).toFixed(0)} MB – ${x.file.split('/').pop()} (nur beim ersten Mal)`,x.loaded/x.total*.95)}}).catch(e=>{delete gens[E.key];throw e}).finally(()=>WerkKI.hide())}
  const gen=await gens[E.key];let out='';stopper=new T.InterruptableStoppingCriteria();const streamer=new T.TextStreamer(gen.tokenizer,{skip_prompt:true,skip_special_tokens:true,callback_function:t=>{out+=t;onToken&&onToken(t,out)}});
  const r=await gen(messages,{max_new_tokens:maxTokens,do_sample:false,repetition_penalty:1.12,streamer,stopping_criteria:stopper});const full=r?.[0]?.generated_text;return typeof full==='string'?out:(full?.at?.(-1)?.content??out)}
  finally{busy=false;stopper=null}}
const stop=()=>{try{stopper?.interrupt?stopper.interrupt():stopper?.abort()}catch(e){}};
/* ---------- Aufträge ---------- */
const SYS='Du bist ein hilfreicher Schreibassistent. Antworte ausschließlich mit dem fertigen Text – ohne Einleitung, ohne Erklärung, ohne Anführungszeichen drumherum.';
const LANGS={Deutsch:'Deutsch',Englisch:'Englisch',Französisch:'Französisch',Italienisch:'Italienisch',Spanisch:'Spanisch',Ungarisch:'Ungarisch'};
const ACTS={
 umformulieren:['🔄','Umformulieren',t=>`Formuliere diesen Text neu. Gleiche Bedeutung, gleiche Sprache, flüssiger Stil:\n\n${t}`],
 korrigieren:['✔️','Korrigieren',t=>`Korrigiere Rechtschreibung, Grammatik und Zeichensetzung in diesem Text. Ändere sonst nichts am Inhalt oder Stil:\n\n${t}`],
 kuerzer:['➖','Kürzer',t=>`Kürze diesen Text auf etwa die Hälfte. Das Wichtigste bleibt erhalten:\n\n${t}`],
 laenger:['➕','Länger',t=>`Erweitere diesen Text mit passenden Details und Beispielen auf etwa die doppelte Länge:\n\n${t}`],
 einfacher:['🙂','Einfacher',t=>`Schreibe diesen Text in einfacher, leicht verständlicher Sprache mit kurzen Sätzen:\n\n${t}`],
 formeller:['👔','Formeller',t=>`Schreibe diesen Text in einem höflichen, formellen Ton (Sie-Form):\n\n${t}`],
 lockerer:['😎','Lockerer',t=>`Schreibe diesen Text in einem lockeren, freundlichen Ton (Du-Form):\n\n${t}`],
 zusammenfassen:['📝','Zusammenfassen',t=>`Fasse diesen Text in 2 bis 4 Sätzen zusammen:\n\n${t}`],
 stichpunkte:['•','Stichpunkte',t=>`Fasse diesen Text als kurze Stichpunkte zusammen. Jede Zeile beginnt mit "- ":\n\n${t}`],
 weiter:['✍️','Weiterschreiben',t=>`Schreibe diesen Text sinnvoll um 2 bis 4 Sätze weiter. Gib NUR die neuen Sätze aus, ohne den bisherigen Text zu wiederholen:\n\n${t}`],
 titel:['🏷️','Titel vorschlagen',t=>`Schlage 5 kurze, treffende Titel für diesen Text vor. Jede Zeile beginnt mit "- ":\n\n${t}`],
 uebersetzen:['🌍','Übersetzen',(t,o)=>`Übersetze diesen Text ins ${o.lang}. Gib nur die Übersetzung aus:\n\n${t}`]};
function clean(s){s=s.trim().replace(/^(hier ist|hier sind|klar|gerne|natürlich)[^\n]*:\s*\n+/i,'').replace(/^["„“»](.*)["“”«]$/s,'$1').trim();return s}
/* ---------- Ziel (markierter Text) merken ---------- */
let target=null;
const editable=n=>{const el=n&&(n.nodeType===1?n:n.parentElement);if(!el||el.closest('#wkS'))return null;if(el.matches('textarea,input[type=text],input:not([type])'))return el;return el.closest('[contenteditable=""],[contenteditable=true]')};
function capture(){const a=document.activeElement;if(a&&a.matches&&a.matches('textarea,input[type=text],input:not([type])')&&!a.closest('#wkS'))return target={kind:'field',el:a,s:a.selectionStart,e:a.selectionEnd,text:a.value.slice(a.selectionStart,a.selectionEnd),before:a.value.slice(0,a.selectionStart)};
  const sel=getSelection();if(!sel.rangeCount)return target;const r=sel.getRangeAt(0),el=editable(r.commonAncestorContainer);if(!el)return target;const pre=document.createRange();pre.selectNodeContents(el);pre.setEnd(r.startContainer,r.startOffset);
  return target={kind:'ce',el,range:r.cloneRange(),text:sel.toString(),before:pre.toString(),id:el.closest('[data-id]')?.dataset.id||null}}
document.addEventListener('selectionchange',()=>{if(document.getElementById('wkS')?.contains(document.activeElement))return;capture();chip()});
/* ---------- Einfügen ---------- */
function toHTML(t){const L=t.split(/\n/);if(L.every(l=>/^\s*[-•*]\s+/.test(l)||!l.trim())&&L.some(l=>l.trim()))return'<ul>'+L.filter(l=>l.trim()).map(l=>`<li>${esc(l.replace(/^\s*[-•*]\s+/,''))}</li>`).join('')+'</ul>';const P=t.split(/\n{2,}/);return P.length>1?P.map(p=>`<p>${esc(p).replace(/\n/g,'<br>')}</p>`).join(''):esc(t).replace(/\n/g,'<br>')}
function apply(text,mode){const T=target;if(!T)return copy(text);
  if(T.kind==='field'&&T.el.isConnected){const el=T.el;el.focus();const s=mode==='after'?T.e:T.s,e=mode==='after'?T.e:T.e,ins=mode==='after'?(T.text?' ':'')+text:text;el.setRangeText(ins,s,e,'end');el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return done()}
  if(T.kind==='ce'&&T.el.isConnected&&T.range.startContainer.isConnected){T.el.focus();const sel=getSelection();sel.removeAllRanges();const r=T.range.cloneRange();if(mode==='after')r.collapse(false);sel.addRange(r);
   const html=(mode==='after'?(T.text?' ':''):'')+toHTML(text);if(!document.execCommand('insertHTML',false,html))document.execCommand('insertText',false,text);T.el.dispatchEvent(new Event('input',{bubbles:true}));return done()}
  const ad=ADAPT[APP];if(ad&&ad(T,text,mode))return done();return copy(text)}
function done(){toast2('✨ Text eingefügt');capture()}
function copy(t){navigator.clipboard?.writeText(t).then(()=>toast2('In die Zwischenablage kopiert – mit Strg+V einfügen'),()=>toast2('Bitte Text im Feld markieren und kopieren'))}
/* Fallback, wenn die App das Textfeld nach dem Bearbeiten neu gezeichnet hat */
const repl=(html,old,neu,mode)=>{const o=esc(old);if(!old||!html.includes(o)){return mode==='after'?html+toHTML(neu):toHTML(neu)}return html.replace(o,mode==='after'?o+' '+esc(neu):esc(neu).replace(/\n/g,'<br>'))};
const ADAPT={
 FolienWerk(T,t,m){if(typeof deck==='undefined'||!T.id)return false;for(const s of deck.slides){const e=s.els.find(x=>x.id===T.id);if(e){H?.push?.('KI-Schreiben');e.html=repl(e.html||'',T.text,t,m);render();return true}}return false},
 LayoutWerk(T,t,m){if(typeof doc==='undefined'||!T.id)return false;const e=[...doc.pages.flatMap(p=>p.els),...doc.master.els].find(x=>x.id===T.id);if(!e?.story)return false;H.push('KI-Schreiben');const st=doc.stories[e.story];st.html=repl(st.html,T.text,t,m);render();return true},
 ProtoWerk(T,t,m){if(typeof nodes==='undefined'||!T.id)return false;const n=nodes.find(x=>x.id===T.id);if(!n||n.type!=='text')return false;H.push('KI-Schreiben');n.text=m==='after'?n.text+' '+t:T.text&&n.text.includes(T.text)?n.text.replace(T.text,t):t;render();return true}};
/* ---------- Oberfläche ---------- */
function toast2(t){const n=document.createElement('div');n.textContent=t;n.style.cssText='position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#7c5cff;color:#fff;padding:9px 16px;border-radius:8px;z-index:9900;font:13px system-ui';document.body.append(n);setTimeout(()=>n.remove(),2600)}
const CSS=`#wkS{position:fixed;top:64px;right:14px;width:380px;max-height:calc(100vh - 80px);background:#24242a;border:1px solid #45454f;border-radius:12px;box-shadow:0 18px 50px #000b;z-index:9700;display:flex;flex-direction:column;font:13px system-ui,"Segoe UI",sans-serif;color:#e8e8ee}
#wkS h3{margin:0;padding:11px 14px;font-size:14px;display:flex;align-items:center;gap:8px;border-bottom:1px solid #3a3a44;cursor:move}#wkS h3 span{flex:1}#wkS .bd{padding:10px 14px;overflow:auto;display:flex;flex-direction:column;gap:8px}#wkS small{color:#9a9aa5}
#wkS textarea{width:100%;box-sizing:border-box;background:#18181c;border:1px solid #3a3a44;border-radius:7px;color:#eee;padding:7px 8px;font:13px/1.45 system-ui;resize:vertical}#wkS .ch{display:flex;flex-wrap:wrap;gap:5px}
#wkS button{background:#34343c;color:#eee;border:1px solid #4a4a55;border-radius:7px;padding:5px 9px;cursor:pointer;font:12.5px system-ui}#wkS button:hover{background:#3f3f48}#wkS button.p{background:linear-gradient(135deg,#7c5cff,#c026d3);border:0;color:#fff}#wkS button:disabled{opacity:.45;cursor:default}
#wkS select,#wkS input{background:#18181c;border:1px solid #3a3a44;border-radius:7px;color:#eee;padding:5px 7px;font:12.5px system-ui}#wkS .row{display:flex;gap:6px;align-items:center}#wkS .row>input{flex:1}#wkS .out{min-height:90px;white-space:pre-wrap}
#wkChip{position:fixed;z-index:9650;background:linear-gradient(135deg,#7c5cff,#c026d3);color:#fff;border:0;border-radius:14px;padding:3px 10px;font:600 12px system-ui;cursor:pointer;box-shadow:0 4px 14px #0007}`;
let panel=null;
function chip(){let c=document.getElementById('wkChip');const T=target,sel=getSelection();if(!T||!T.text||T.text.trim().length<3||panel||(T.kind==='ce'&&sel.isCollapsed)){c&&c.remove();return}
  let r;if(T.kind==='ce'&&sel.rangeCount)r=sel.getRangeAt(0).getBoundingClientRect();else r=T.el.getBoundingClientRect();if(!r||!r.width&&!r.height){c&&c.remove();return}
  if(!c){c=document.createElement('button');c.id='wkChip';c.textContent='✨ KI';c.title='Mit KI umschreiben (Strg+Alt+J)';c.onmousedown=e=>e.preventDefault();c.onclick=()=>open();document.body.append(c)}c.style.left=Math.min(innerWidth-70,r.right+4)+'px';c.style.top=Math.max(4,r.top-28)+'px'}
async function open(preset){if(window.WKPRO&&!WKPRO.need('KI-Schreiben'))return;capture();document.getElementById('wkChip')?.remove();if(!document.getElementById('wkS-css'))document.head.insertAdjacentHTML('beforeend',`<style id="wkS-css">${CSS}</style>`);
  panel?.remove();panel=document.createElement('div');panel.id='wkS';const T=target,has=!!(T&&T.text&&T.text.trim());
  panel.innerHTML=`<h3>✨ <span>KI-Schreiben</span><button data-x title="Schließen">✕</button></h3><div class="bd">
   <small>${has?'Markierter Text':'Kein Text markiert – schreibe einen Auftrag oder lass weiterschreiben'}</small><textarea id="wkSin" rows="4" placeholder="Text hier einfügen oder in der App markieren …">${esc(has?T.text:'')}</textarea>
   <div class="ch">${Object.entries(ACTS).map(([k,[i,l]])=>`<button data-a="${k}">${i} ${l}</button>`).join('')}</div>
   <div class="row"><small>Übersetzen nach</small><select id="wkSl">${Object.keys(LANGS).map(l=>`<option ${l===LS.get('wk-ki-lang','Englisch')?'selected':''}>${l}</option>`).join('')}</select></div>
   <div class="row"><input id="wkSq" placeholder="Eigener Auftrag, z. B. „Schreibe eine Einladung zum Sommerfest“"><button class="p" data-a="frei">Los</button></div>
   ${APP==='FolienWerk'?'<button data-a="deck">🎞 Ganze Präsentation aus Thema erstellen</button>':''}
   <small id="wkSst">Ergebnis</small><textarea id="wkSout" class="out" rows="7" placeholder="Hier erscheint der Text …"></textarea>
   <div class="row"><button class="p" data-ap="replace" disabled>${has?'Ersetzen':'Einfügen'}</button>${has?'<button data-ap="after" disabled>Danach einfügen</button>':''}<button data-cp disabled>Kopieren</button><span style="flex:1"></span><button data-stop disabled>■ Stopp</button></div>
   <div class="row"><small style="flex:1" id="wkSeng">…</small><select id="wkSm" title="Welche KI?"><option value="auto">Automatisch</option>${SERVER()?'<option value="online">Online (Pro, beste Qualität)</option>':''}<option value="browser">Browser-KI</option><option value="klein">Klein (${MODELS.klein.size})</option><option value="gross">Groß (${MODELS.gross.size}, WebGPU)</option></select></div>
   <small id="wkSon" style="display:none;color:#93c5fd">🌐 Online-KI: Dein Text wird verschlüsselt an den WerkSuite-Server und an Anthropic (Claude) geschickt, nur für diesen Auftrag. Für ganz private Texte „Klein“ oder „Groß“ wählen – die laufen nur auf deinem Gerät.</small>
   <small id="wkShint" style="display:none;color:#ffd43b">Das kleine Modell schreibt einfacher und macht öfter Fehler. Bessere Texte gibt es mit dem großen Modell – dafür braucht der Browser WebGPU (aktuelles Edge oder Chrome).</small>
   <small>KI kann Fehler machen – bitte prüfen. 🔒 Die Modelle „Klein“ und „Groß“ laufen nur auf deinem Gerät (beim ersten Mal wird das Modell geladen).</small></div>`;
  document.body.append(panel);const $p=s=>panel.querySelector(s);$p('#wkSm').value=LS.get('wk-ki-modell','auto');const upEng=()=>engine().then(E=>{$p('#wkSeng').textContent='KI: '+E.name+(E.kind==='local'?` · ${E.size} einmalig`:'');$p('#wkSon').style.display=E.kind==='online'?'block':'none';$p('#wkShint').style.display=E.key==='klein'?'block':'none'});upEng();
  $p('#wkSm').onchange=e=>{LS.set('wk-ki-modell',e.target.value);upEng()};$p('#wkSl').onchange=e=>LS.set('wk-ki-lang',e.target.value);
  panel.querySelectorAll('[data-a],[data-ap],[data-cp],[data-stop]').forEach(b=>b.addEventListener('mousedown',e=>e.preventDefault()));
  $p('[data-x]').onclick=()=>{stop();panel.remove();panel=null};
  let dx,dy;$p('h3').onpointerdown=e=>{if(e.target.closest('button'))return;const r=panel.getBoundingClientRect();dx=e.clientX-r.left;dy=e.clientY-r.top;const mv=ev=>{panel.style.left=ev.clientX-dx+'px';panel.style.top=ev.clientY-dy+'px';panel.style.right='auto'};addEventListener('pointermove',mv);addEventListener('pointerup',()=>removeEventListener('pointermove',mv),{once:true})};
  panel.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>run(b.dataset.a));$p('#wkSq').onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')run('frei')};
  panel.querySelectorAll('[data-ap]').forEach(b=>b.onclick=()=>apply($p('#wkSout').value,b.dataset.ap));$p('[data-cp]').onclick=()=>copy($p('#wkSout').value);$p('[data-stop]').onclick=stop;
  ['#wkSin','#wkSout'].forEach(s=>$p(s).addEventListener('keydown',e=>e.stopPropagation()));if(preset)run(preset)}
async function run(a){if(busy)return;const $p=s=>panel.querySelector(s),src=$p('#wkSin').value.trim(),q=$p('#wkSq').value.trim(),lang=$p('#wkSl').value,out=$p('#wkSout'),st=$p('#wkSst');
  if(a==='deck')return makeDeck(q||src);
  let prompt,maxT;if(a==='frei'){if(!q)return $p('#wkSq').focus();prompt=src?`${q}\n\nText:\n${src}`:q;maxT=700}
  else if(a==='weiter'){const ctx=(src||target?.before||'').slice(-1500);if(!ctx.trim())return st.textContent='Zum Weiterschreiben erst etwas schreiben oder markieren.';prompt=ACTS.weiter[2](ctx);maxT=220}
  else{if(!src)return st.textContent='Bitte zuerst Text markieren oder oben einfügen.';prompt=ACTS[a][2](src,{lang});maxT=Math.min(900,Math.round(src.length/2.2)+(a==='laenger'?400:120))}
  out.value='';st.textContent='✨ Schreibe …';panel.querySelectorAll('[data-ap],[data-cp]').forEach(b=>b.disabled=true);$p('[data-stop]').disabled=false;
  try{const r=await generate([{role:'system',content:SYS},{role:'user',content:prompt}],{maxTokens:maxT,onToken:(t,all)=>{out.value=all;out.scrollTop=out.scrollHeight}});out.value=clean(r||out.value);st.textContent='Fertig – du kannst den Text noch anpassen.'}
  catch(e){console.error(e);st.textContent='Fehler: '+e.message}finally{$p('[data-stop]').disabled=true;panel.querySelectorAll('[data-ap],[data-cp]').forEach(b=>b.disabled=!out.value.trim())}}
/* FolienWerk: Präsentation aus einem Thema */
async function makeDeck(topic){const $p=s=>panel.querySelector(s),st=$p('#wkSst'),out=$p('#wkSout');if(!topic)return st.textContent='Thema oben ins Auftragsfeld schreiben, z. B. „Die Alpen“.';
  out.value='';st.textContent='✨ Erstelle Gliederung …';try{const r=await generate([{role:'system',content:'Du erstellst Gliederungen für Präsentationen auf Deutsch. Halte dich genau an das verlangte Format.'},{role:'user',content:`Erstelle eine Präsentation über: ${topic}\nGenau 6 Folien. Format für jede Folie:\n# Folientitel\n- Stichpunkt\n- Stichpunkt\n- Stichpunkt`}],{maxTokens:600,onToken:(t,all)=>out.value=all});
   const slides=[];let sl=null;for(const l of r.split('\n')){const h=/^\s*#+\s*(?:Folie\s*\d+\s*[:.-]\s*)?(.+)/.exec(l),b=/^\s*[-•*]\s+(.+)/.exec(l);if(h){sl={t:h[1].replace(/\*\*/g,'').trim(),b:[]};slides.push(sl)}else if(b&&sl)sl.b.push(b[1].replace(/\*\*/g,'').trim())}
   if(slides.length<2){st.textContent='Die KI hat kein brauchbares Format geliefert – bitte nochmal versuchen.';return}
   if(!await WKFrage([`${slides.length} Folien öffnen?`,`Open ${slides.length} slides?`],['Sie ersetzen die jetzige Präsentation. Diese bleibt im Zeitstrahl.','They replace the current presentation, which stays in the timeline.'],['Folien öffnen','Open slides'],true))return;
   try{const c=await kvGet(KEY);if(c&&window.WerkVersionen)await WerkVersionen.addVersion('werksuite-apps','kv',KEY,c,'Vor KI-Präsentation')}catch(e){}
   H.push('KI-Präsentation');const t=mkSlide('title');t.els[0].html=esc(topic.charAt(0).toUpperCase()+topic.slice(1));if(t.els[1])t.els[1].html='Erstellt mit FolienWerk';
   deck={theme:deck.theme||'Hell',slides:[t,...slides.map(s=>{const x=mkSlide('content');x.els[0].html=esc(s.t);if(x.els[1])x.els[1].html='<ul>'+s.b.map(b=>`<li>${esc(b)}</li>`).join('')+'</ul>';return x})]};cur=0;fileName=topic.slice(0,40);selIds.clear();render();st.textContent='Präsentation erstellt ✔'}
  catch(e){st.textContent='Fehler: '+e.message}}
addEventListener('keydown',e=>{if(e.ctrlKey&&e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='j'){e.preventDefault();e.stopPropagation();open()}},true);
/* Menüpunkt „KI-Schreiben…“ in Bearbeiten (wird auch vom Menüband übernommen) */
function inject(){const m=[...document.querySelectorAll('.menu')].find(x=>/^Bearbeiten/.test((x.querySelector(':scope>button')?.textContent||'').trim()));const dd=m?.querySelector('.dropdown,.dd');if(!dd||dd.querySelector('[data-wks]'))return;
  const b=document.createElement('button');b.dataset.wks=1;b.innerHTML='<span>✨ KI-Schreiben…</span><kbd>Strg+Alt+J</kbd>';b.onmousedown=e=>e.preventDefault();b.onclick=e=>{e.stopPropagation();m.classList.remove('open');open()};dd.prepend(b)}
if(typeof window._buildMenus==='function'){const o=window._buildMenus;window._buildMenus=function(){const r=o.apply(this,arguments);inject();return r}}
addEventListener('DOMContentLoaded',inject);addEventListener('load',()=>{inject();const bar=document.querySelector('.menu')?.parentElement;if(bar)new MutationObserver(inject).observe(bar,{childList:true,subtree:true})});
return{open,generate,engine,run,stop,MODELS};
})();
