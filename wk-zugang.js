/* WerkSuite Zugang – Barrierefreiheit in allen Apps:
   Vorlesen, Diktieren (Browser oder lokal mit Whisper), Legasthenie-Schrift, hoher Kontrast,
   deutlicher Fokus, ruhige Darstellung (keine Animationen) und Leselineal. Gratis für alle. */
(()=>{
if(window.WKZugang)return;
const KEY='wk-zugang';
const S=Object.assign({hc:false,fokus:false,dys:false,ruhig:false,lineal:false,rate:1,stimme:'',diktat:'auto'},(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}})());
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const isEN=()=>!!(window.WerkI18n&&WerkI18n.lang&&WerkI18n.lang()==='en');const T=(d,e)=>isEN()?e:d;
const Q=(s,r=document)=>r.querySelector(s),E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=(m,ms=2600)=>{let t=Q('#wkz-toast');if(!t){t=document.createElement('div');t.id='wkz-toast';document.body.append(t)}t.textContent=m;t.style.display='block';clearTimeout(t._t);t._t=setTimeout(()=>t.style.display='none',ms)};
const FONT='https://cdn.jsdelivr.net/npm/@fontsource/opendyslexic@5.3.1/files/opendyslexic-latin-';
document.head.insertAdjacentHTML('beforeend',`<style id="wkz-css">
@font-face{font-family:'WK OpenDyslexic';src:url(${FONT}400-normal.woff2) format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:'WK OpenDyslexic';src:url(${FONT}700-normal.woff2) format('woff2');font-weight:700;font-display:swap}
html.wkz-dys body,html.wkz-dys body *:not(canvas):not(svg):not(svg *){font-family:'WK OpenDyslexic',Verdana,sans-serif!important;letter-spacing:.02em;word-spacing:.1em}
html.wkz-fokus :focus-visible,html.wkz-hc :focus-visible{outline:3px solid #ffd43b!important;outline-offset:2px!important;box-shadow:0 0 0 6px #000!important}
html.wkz-hc :is(button,input,select,textarea):not(#page *):not([contenteditable] *){border-color:currentColor!important}
html.wkz-ruhig *,html.wkz-ruhig *::before,html.wkz-ruhig *::after{animation-duration:0s!important;animation-iteration-count:1!important;transition:none!important;scroll-behavior:auto!important}
#wkz-lineal{position:fixed;left:0;right:0;height:2.6em;pointer-events:none;z-index:9400;box-shadow:0 0 0 100vmax #000a;border-top:2px solid #ffd43b;border-bottom:2px solid #ffd43b;display:none}
#wkz-p{position:fixed;top:36px;right:8px;z-index:9600;width:min(360px,94vw);max-height:calc(100vh - 50px);overflow:auto;background:#24242a;color:#e6e6ea;border:1px solid #4a4a55;border-radius:12px;box-shadow:0 16px 50px #000b;font:13.5px system-ui,"Segoe UI",sans-serif}
#wkz-p h3{margin:0;padding:12px 14px;font-size:15px;display:flex;align-items:center;gap:8px;border-bottom:1px solid #3a3a44}#wkz-p h3 span{flex:1}
#wkz-p section{padding:10px 14px;border-bottom:1px solid #33333b}#wkz-p h4{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#9a9aa5}
#wkz-p button{background:#34343c;border:1px solid #4a4a55;color:#e6e6ea;border-radius:7px;padding:6px 10px;cursor:pointer;font:13px system-ui}#wkz-p button:hover{background:#40404a}#wkz-p button.pri{background:#7c5cff;border-color:#7c5cff;color:#fff}#wkz-p button.rec{background:#c92a2a;border-color:#e03131;color:#fff}
#wkz-p .row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0}#wkz-p label.t{display:flex;gap:8px;align-items:center;padding:4px 0;cursor:pointer}#wkz-p small{color:#9a9aa5}
#wkz-p select{background:#18181b;color:#eee;border:1px solid #3a3a42;border-radius:6px;padding:4px;max-width:100%}#wkz-live{min-height:1.2em;color:#b9a8ff;font-style:italic}
#wkz-toast{position:fixed;bottom:60px;left:50%;transform:translateX(-50%);background:#7c5cff;color:#fff;padding:8px 14px;border-radius:8px;z-index:9800;display:none;font:13px system-ui;max-width:80vw}
</style>`);

/* ---------- Darstellung ---------- */
let lineal=null;
function apply(){const h=document.documentElement;['hc','fokus','dys','ruhig'].forEach(k=>h.classList.toggle('wkz-'+k,!!S[k]));
  if(S.lineal&&!lineal){lineal=document.createElement('div');lineal.id='wkz-lineal';document.body.append(lineal);addEventListener('pointermove',moveLineal,{passive:true})}
  if(!S.lineal&&lineal){lineal.remove();lineal=null;removeEventListener('pointermove',moveLineal)}
  if(S.hc)contrastSoon();else undoContrast()}
function moveLineal(e){if(!lineal)return;lineal.style.display='block';lineal.style.top=(e.clientY-lineal.offsetHeight/2)+'px'}

/* Hoher Kontrast: Schrift der Bedienelemente auf Schwarz/Weiss setzen, wo der Kontrast unter 7:1 liegt (Dokumentinhalt bleibt unverändert) */
const SKIP='#page,.page,#stage,#thumbs,#pages,#gridWrap,#canvas,#viewer,#view,[contenteditable="true"],canvas,svg,video,#wkz-p,#wkb';
const rgb=s=>{const m=String(s).match(/[\d.]+/g);return m?m.map(Number):null};
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
function bgOf(el,cache){for(let e=el;e;e=e.parentElement){if(cache.has(e))return cache.get(e);const cs=getComputedStyle(e);if(cs.backgroundImage&&cs.backgroundImage!=='none'){cache.set(e,null);return null}const v=rgb(cs.backgroundColor);if(v&&(v.length<4||v[3]>.5)){cache.set(e,v);return v}}return[255,255,255]}
let cTimer=0,mo=null;
function contrastSoon(){clearTimeout(cTimer);cTimer=setTimeout(fixContrast,250);if(!mo){mo=new MutationObserver(()=>{if(S.hc){clearTimeout(cTimer);cTimer=setTimeout(fixContrast,600)}});mo.observe(document.body,{childList:true,subtree:true})}}
function fixContrast(){if(!S.hc||!document.body)return;const cache=new Map();let n=0;
  for(const el of document.body.querySelectorAll('*')){if(n>5000)break;
    const own=el.matches('button,input,select,textarea,option')||[...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim());if(!own||el.closest(SKIP))continue;n++;
    const fg=rgb(getComputedStyle(el).color),bg=bgOf(el,cache);if(!fg||!bg)continue;const a=lum(fg),b=lum(bg),cr=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    if(cr<7){if(!el.hasAttribute('data-wkz'))el.setAttribute('data-wkz',el.style.color||'');el.style.setProperty('color',b>.35?'#000':'#fff','important')}}}
function undoContrast(){document.querySelectorAll('[data-wkz]').forEach(el=>{const p=el.getAttribute('data-wkz');el.style.removeProperty('color');if(p)el.style.color=p;el.removeAttribute('data-wkz')})}

/* ---------- letztes Textfeld merken (Ziel fürs Diktieren, Quelle fürs Vorlesen) ---------- */
let lastEdit=null,lastRange=null;
const editable=el=>el&&!el.closest?.('#wkz-p,#wkp-pal,#wkp-shelf,#wkb')&&(el.matches?.('textarea,input:not([type]),input[type=text],input[type=search],input[type=email]')||el.isContentEditable);
const norm=el=>el.isContentEditable?el.closest('[contenteditable="true"]')||el:el;
const track=e=>{if(editable(e.target))lastEdit=norm(e.target)};document.addEventListener('focusin',track,true);document.addEventListener('pointerdown',track,true);
const target=()=>{const a=document.activeElement;if(a&&editable(a))return lastEdit=norm(a);return lastEdit&&document.contains(lastEdit)?lastEdit:null};
document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&lastEdit?.isContentEditable&&lastEdit.contains(s.anchorNode))lastRange=s.getRangeAt(0).cloneRange()});

/* ---------- Vorlesen ---------- */
const TTS=window.speechSynthesis;let reading=null;
const voices=()=>TTS?TTS.getVoices().filter(v=>v.lang.toLowerCase().startsWith(isEN()?'en':'de')):[];
function textToRead(){const sel=String(getSelection()||'').trim();if(sel)return sel;
  const te=target();if(te)return(te.isContentEditable?te.innerText:te.value)||'';
  const main=Q('#page[contenteditable],#page,[contenteditable="true"]');return main?main.innerText:''}
function speak(text){if(!TTS)return toast(T('Vorlesen wird von diesem Browser nicht unterstützt.','Read aloud is not supported by this browser.'));
  text=String(text||'').replace(/\s+/g,' ').trim();if(!text)return toast(T('Markiere zuerst den Text, der vorgelesen werden soll.','Select the text to read aloud first.'));
  stopSpeak();const parts=[];let cur='';for(const s of text.match(/[^.!?;:]+[.!?;:]*\s*/g)||[text]){if((cur+s).length>220&&cur){parts.push(cur);cur=s}else cur+=s}if(cur)parts.push(cur);
  const v=voices(),voice=v.find(x=>x.name===S.stimme)||v.find(x=>/natural|online/i.test(x.name))||v[0];reading={i:0,n:parts.length,paused:false};
  parts.forEach((p,i)=>{const u=new SpeechSynthesisUtterance(p);u.lang=voice?.lang||(isEN()?'en-US':'de-DE');if(voice)u.voice=voice;u.rate=S.rate;u.onstart=()=>{if(reading){reading.i=i;upd()}};if(i===parts.length-1)u.onend=()=>{reading=null;upd()};u.onerror=()=>{if(i===parts.length-1){reading=null;upd()}};TTS.speak(u)});upd()}
function stopSpeak(){if(TTS)TTS.cancel();reading=null;upd()}
function pauseSpeak(){if(!reading)return;if(reading.paused){TTS.resume();reading.paused=false}else{TTS.pause();reading.paused=true}upd()}

/* ---------- Diktieren ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let dict=null;
const CMDS_DE=[[/\s*\b(neuer absatz)\b\s*/gi,'\n\n'],[/\s*\b(neue zeile)\b\s*/gi,'\n'],[/\s*\b(punkt)\b/gi,'.'],[/\s*\b(komma)\b/gi,','],[/\s*\b(fragezeichen)\b/gi,'?'],[/\s*\b(ausrufezeichen)\b/gi,'!'],[/\s*\b(doppelpunkt)\b/gi,':'],[/\s*\b(semikolon|strichpunkt)\b/gi,';'],[/\s*\b(bindestrich)\b\s*/gi,'-']];
const CMDS_EN=[[/\s*\b(new paragraph)\b\s*/gi,'\n\n'],[/\s*\b(new line)\b\s*/gi,'\n'],[/\s*\b(period|full stop)\b/gi,'.'],[/\s*\b(comma)\b/gi,','],[/\s*\b(question mark)\b/gi,'?'],[/\s*\b(exclamation mark)\b/gi,'!'],[/\s*\b(colon)\b/gi,':']];
function tidy(t){for(const [r,s] of(isEN()?CMDS_EN:CMDS_DE))t=t.replace(r,s);return t.replace(/([.!?]\s+|\n)([a-zäöü])/g,(m,a,b)=>a+b.toUpperCase())}
function insertText(t){t=tidy(t.trim());if(!t)return;const el=target();
  if(!el){navigator.clipboard?.writeText(t).catch(()=>{});return toast(T('Kein Textfeld ausgewählt – der Text ist in der Zwischenablage (Strg+V).','No text field selected – the text is on the clipboard (Ctrl+V).'),4000)}
  el.focus();if(el.isContentEditable){const s=getSelection();if(lastRange&&el.contains(lastRange.startContainer)){s.removeAllRanges();s.addRange(lastRange)}
    const r=s.rangeCount?s.getRangeAt(0):null,before=r&&r.startContainer.nodeType===3?r.startContainer.textContent.slice(0,r.startOffset):'';if(before&&!/\s$/.test(before)&&!/^[.,!?:;]/.test(t))t=' '+t;
    document.execCommand('insertText',false,t);if(s.rangeCount)lastRange=s.getRangeAt(0).cloneRange()}
  else{const a=el.selectionStart??el.value.length,b=el.selectionEnd??a,before=el.value.slice(0,a);if(before&&!/\s$/.test(before)&&!/^[.,!?:;]/.test(t))t=' '+t;el.setRangeText(t,a,b,'end');el.dispatchEvent(new Event('input',{bubbles:true}))}}
const live=t=>{const l=Q('#wkz-live');if(l)l.textContent=t};
async function startDict(){if(dict)return stopDict();const mode=S.diktat==='lokal'||!SR?'lokal':'browser';
  if(mode==='browser'){const r=new SR();r.lang=isEN()?'en-US':'de-DE';r.continuous=true;r.interimResults=true;dict={mode,r,on:true};
    r.onresult=e=>{let interim='';for(let i=e.resultIndex;i<e.results.length;i++){const x=e.results[i];if(x.isFinal)insertText(x[0].transcript);else interim+=x[0].transcript}live(interim)};
    r.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed'){toast(T('Mikrofon nicht erlaubt.','Microphone not allowed.'));dict.on=false}else if(e.error==='network'){toast(T('Keine Verbindung zum Spracherkennungsdienst – stelle in den Einstellungen auf „Lokal“ um.','No connection to the speech service – switch to “Local”.'),4500);dict.on=false}};
    r.onend=()=>{if(dict&&dict.on&&dict.r===r){try{r.start()}catch(e){dict=null;upd()}}else{dict=null;upd()}};try{r.start()}catch(e){dict=null}upd();return}
  try{const st=await navigator.mediaDevices.getUserMedia({audio:true}),mr=new MediaRecorder(st),chunks=[];dict={mode,mr,st};mr.ondataavailable=e=>chunks.push(e.data);
    mr.onstop=async()=>{st.getTracks().forEach(t=>t.stop());dict=null;upd();live(T('Erkenne Sprache …','Recognising speech …'));
      try{const buf=await new Blob(chunks).arrayBuffer(),ac=new(window.AudioContext||window.webkitAudioContext)({sampleRate:16000}),au=await ac.decodeAudioData(buf);ac.close();
        if(!window.WerkKI)await new Promise((res,rej)=>{const s=document.createElement('script');s.src='wk-ki.js?v=2';s.onload=res;s.onerror=()=>rej(new Error('wk-ki.js'));document.head.append(s)});
        const seg=await WerkKI.transcribe(au.getChannelData(0),{lang:isEN()?'english':'german',model:'schnell'});WerkKI.hide?.();insertText(seg.map(s=>s.text).join(' '));live('')}
      catch(e){WerkKI?.hide?.();live('');toast(T('Erkennung fehlgeschlagen: ','Recognition failed: ')+e.message,4000)}};
    mr.start();upd()}catch(e){dict=null;toast(T('Mikrofon nicht verfügbar.','Microphone not available.'));upd()}}
function stopDict(){if(!dict)return;if(dict.mode==='browser'){dict.on=false;try{dict.r.stop()}catch(e){}dict=null;live('')}else dict.mr.stop();upd()}

/* ---------- Panel ---------- */
function upd(){const p=Q('#wkz-p');const b=Q('#wkz-b');if(b)b.style.background=dict?'#c92a2a':reading?'#3d3466':'';if(!p)return;
  const rd=Q('#wkz-read',p),ds=Q('#wkz-dict',p),ps=Q('#wkz-pause',p);rd.textContent=reading?T('■ Stopp','■ Stop'):T('▶ Vorlesen','▶ Read aloud');rd.className=reading?'rec':'pri';
  ps.style.display=reading?'':'none';ps.textContent=reading?.paused?T('▶ Weiter','▶ Resume'):T('❚❚ Pause','❚❚ Pause');Q('#wkz-rs',p).textContent=reading?`${reading.i+1} / ${reading.n}`:'';
  ds.textContent=dict?(dict.mode==='lokal'?T('■ Aufnahme beenden','■ Stop recording'):T('■ Diktat beenden','■ Stop dictation')):T('🎤 Diktieren','🎤 Dictate');ds.className=dict?'rec':'pri'}
function open(){if(Q('#wkz-p'))return close();const p=document.createElement('div');p.id='wkz-p';const v=voices(),tg=(k,l,h)=>`<label class="t"><input type="checkbox" data-k="${k}" ${S[k]?'checked':''}> <span>${l}${h?`<br><small>${h}</small>`:''}</span></label>`;
  p.innerHTML=`<h3><span>♿ ${T('Barrierefreiheit','Accessibility')}</span><button id="wkz-x">✕</button></h3>
  <section><h4>${T('Vorlesen','Read aloud')}</h4><div class="row"><button id="wkz-read" class="pri"></button><button id="wkz-pause"></button><small id="wkz-rs"></small></div>
   <small>${T('Liest den markierten Text vor – ohne Markierung das ganze Dokument.','Reads the selected text – or the whole document if nothing is selected.')}</small>
   <div class="row"><small>${T('Tempo','Speed')}</small><input type="range" id="wkz-rate" min=".6" max="1.8" step=".1" value="${S.rate}" style="flex:1"><small id="wkz-rv">${S.rate}×</small></div>
   <div class="row"><select id="wkz-v" style="flex:1"><option value="">${T('Stimme: automatisch','Voice: automatic')}</option>${v.map(x=>`<option ${x.name===S.stimme?'selected':''}>${E(x.name)}</option>`).join('')}</select></div></section>
  <section><h4>${T('Diktieren','Dictation')}</h4><div class="row"><button id="wkz-dict" class="pri"></button><select id="wkz-dm">${SR?`<option value="auto" ${S.diktat!=='lokal'?'selected':''}>${T('Browser (schnell)','Browser (fast)')}</option>`:''}<option value="lokal" ${S.diktat==='lokal'||!SR?'selected':''}>${T('Lokal (privat, Whisper)','Local (private, Whisper)')}</option></select></div>
   <div id="wkz-live"></div><small id="wkz-dh"></small></section>
  <section><h4>${T('Darstellung','Display')}</h4>${tg('dys',T('Legasthenie-Schrift','Dyslexia-friendly font'),T('OpenDyslexic – leichter zu lesen','OpenDyslexic – easier to read'))}${tg('hc',T('Hoher Kontrast','High contrast'),T('Beschriftungen schwarz/weiss, deutliche Rahmen','Labels in black/white, clear borders'))}${tg('fokus',T('Deutlicher Fokusrahmen','Clear focus outline'),T('für die Bedienung mit der Tastatur','for keyboard use'))}${tg('lineal',T('Leselineal','Reading ruler'),T('heller Streifen folgt der Maus','a bright band follows the mouse'))}${tg('ruhig',T('Ruhige Darstellung','Reduce motion'),T('keine Animationen','no animations'))}</section>
  <section><small>${T('Tasten: Strg+Alt+Umschalt+L Vorlesen · Strg+Alt+Umschalt+D Diktieren · Strg+Alt+Umschalt+A dieses Fenster','Keys: Ctrl+Alt+Shift+L read · Ctrl+Alt+Shift+D dictate · Ctrl+Alt+Shift+A this panel')}</small></section>`;
  document.body.append(p);p.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()});
  Q('#wkz-x',p).onclick=close;Q('#wkz-read',p).onclick=()=>reading?stopSpeak():speak(textToRead());Q('#wkz-pause',p).onclick=pauseSpeak;Q('#wkz-dict',p).onclick=startDict;
  Q('#wkz-rate',p).oninput=e=>{S.rate=+e.target.value;Q('#wkz-rv',p).textContent=S.rate+'×';save()};Q('#wkz-v',p).onchange=e=>{S.stimme=e.target.value;save()};
  const hint=()=>{Q('#wkz-dh',p).textContent=(Q('#wkz-dm',p).value==='lokal')?T('Sprich, dann „Aufnahme beenden“. Die Erkennung läuft auf deinem Gerät (einmalig ca. 40 MB laden).','Speak, then press “Stop recording”. Recognition runs on your device (one-time 40 MB download).'):T('Schreibt live ins zuletzt angeklickte Textfeld. Die Sprache wird dabei vom Spracherkennungsdienst deines Browsers verarbeitet. Sag „Punkt“, „Komma“, „neue Zeile“.','Types live into the last clicked text field. Your browser’s speech service processes the audio. Say “period”, “comma”, “new line”.')};
  Q('#wkz-dm',p).onchange=e=>{S.diktat=e.target.value;save();hint()};hint();
  p.querySelectorAll('[data-k]').forEach(c=>c.onchange=()=>{S[c.dataset.k]=c.checked;save();apply()});upd()}
function close(){Q('#wkz-p')?.remove()}
if(TTS&&TTS.onvoiceschanged!==undefined)TTS.addEventListener('voiceschanged',()=>{if(Q('#wkz-p')){close();open()}});

function mount(){const p=Q('#wkp-pill');if(!p)return setTimeout(mount,400);if(Q('#wkz-b'))return;const b=document.createElement('button');b.id='wkz-b';b.textContent='♿';b.title=T('Barrierefreiheit: Vorlesen, Diktieren, Schrift, Kontrast (Strg+Alt+Umschalt+A)','Accessibility: read aloud, dictation, font, contrast (Ctrl+Alt+Shift+A)');b.onclick=open;const th=Q('#wkp-theme',p);th?th.before(b):p.append(b)}
addEventListener('keydown',e=>{if(!(e.ctrlKey&&e.altKey&&e.shiftKey))return;const k={KeyL:()=>reading?stopSpeak():speak(textToRead()),KeyD:startDict,KeyA:open}[e.code];if(k){e.preventDefault();e.stopImmediatePropagation();k()}},true);
(window.WKP_CMDS=window.WKP_CMDS||[]).push({l:T('Vorlesen','Read aloud'),p:'WerkSuite',kb:'Strg+Alt+Umschalt+L',run:()=>speak(textToRead())},{l:T('Diktieren','Dictate'),p:'WerkSuite',kb:'Strg+Alt+Umschalt+D',run:startDict},{l:T('Barrierefreiheit (Schrift, Kontrast, Leselineal)','Accessibility'),p:'WerkSuite',kb:'Strg+Alt+Umschalt+A',run:open});
const init=()=>{apply();mount()};document.body?init():addEventListener('DOMContentLoaded',init);
window.WKZugang={open,close,speak,stopSpeak,startDict,stopDict,insertText,settings:S,apply};
})();
