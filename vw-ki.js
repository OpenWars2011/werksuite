/* VideoWerk – Automatische Untertitel mit KI (Whisper, läuft im Browser). Ergebnis landet in der Untertitel-Spur (bearbeiten, SRT-Export, in Grafik wandeln). */
async function mix16k(a,b){const sr=16000,len=Math.max(1,Math.ceil((b-a)*sr)),oc=new OfflineAudioContext(1,len,sr);let n=0;
  for(const c of seq.clips){if(isV(c.track)||c.off)continue;const m=mediaById(c.mid);if(!m||!m.buf)continue;const s=Math.max(c.start,a),e=Math.min(cEnd(c),b);if(e<=s)continue;
    const src=oc.createBufferSource(),g=oc.createGain();src.buffer=m.buf;src.playbackRate.value=c.speed;src.connect(g);g.connect(oc.destination);for(let t=s;t<=e;t+=1/20)g.gain.setValueAtTime(clipGain(c,t),t-a);src.start(s-a,srcT(c,s),(e-s)*c.speed);n++}
  if(!n)return null;return(await oc.startRendering()).getChannelData(0)}
function autoCaptions(){if(window.WKPRO&&!WKPRO.need('KI-Untertitel'))return;const end=Math.max(0,...seq.clips.map(cEnd));if(!end)return toast('Die Zeitleiste ist leer – zuerst einen Clip mit Ton einfügen.');
  const io=seq.inPt!=null&&seq.outPt!=null&&seq.outPt>seq.inPt;
  dialog('Automatische Untertitel (KI)',`<label class="f">Sprache<select id="acL"><option value="german">Deutsch</option><option value="english">Englisch</option><option value="french">Französisch</option><option value="italian">Italienisch</option><option value="spanish">Spanisch</option><option value="hungarian">Ungarisch</option><option value="auto">Automatisch erkennen</option></select></label>
   <label class="f">Genauigkeit<select id="acM"><option value="genau">Genau (Whisper base, ${WerkKI.ASR.genau.size})</option><option value="schnell">Schnell (Whisper tiny, ${WerkKI.ASR.schnell.size})</option></select></label>
   <label class="f">Bereich<select id="acB"><option value="all">Ganze Sequenz (${end.toFixed(0)} s)</option>${io?`<option value="io" selected>Zwischen In- und Out-Punkt</option>`:''}</select></label>
   <label class="f"><span><input type="checkbox" id="acR" checked> Vorhandene Untertitel im Bereich ersetzen</span></label>
   <p class="hint">Das Modell wird beim ersten Mal geladen und danach im Browser gespeichert. 🔒 Ton und Text bleiben auf deinem Gerät.<br>Die Erkennung dauert je nach Computer etwa so lange wie das Video selbst.</p>`,
   {okText:'Untertitel erstellen',onOk:()=>{const o={lang:$('#acL').value,model:$('#acM').value,rep:$('#acR').checked,a:$('#acB').value==='io'?seq.inPt:0,b:$('#acB').value==='io'?seq.outPt:end};setTimeout(()=>runCaptions(o),0)}})}
async function runCaptions({lang,model,rep,a,b}){WerkKI.show('Automatische Untertitel');try{WerkKI.msg('Mische Ton …',.01);const f=await mix16k(a,b);if(!f){WerkKI.hide();return toast('In diesem Bereich gibt es keinen Ton.')}
   const segs=await WerkKI.transcribe(f,{lang,model}),caps=WerkKI.toCaptions(segs).map(c=>({s:+(c.s+a).toFixed(3),e:+(c.e+a).toFixed(3),text:c.text}));
   if(!caps.length){WerkKI.hide();return toast('Keine Sprache erkannt.')}pushHist('KI-Untertitel');if(rep)seq.captions=seq.captions.filter(c=>c.e<=a||c.s>=b);seq.captions.push(...caps);seq.captions.sort((x,y)=>x.s-y.s);seq.capHide=false;
   requestDraw();scheduleSave();WerkKI.hide();toast(caps.length+' Untertitel erstellt – prüfen unter Grafiken und Titel › Untertitel bearbeiten',4500);setTimeout(captionsDialog,400)}
  catch(e){console.error(e);WerkKI.hide();alert('Untertitel fehlgeschlagen: '+e.message)}}
(()=>{const m=[...document.querySelectorAll('.menu')].find(x=>x.firstChild&&x.firstChild.textContent.trim()==='Grafiken und Titel');if(!m)return;const dd=m.querySelector('.dropdown'),b=document.createElement('button');b.innerHTML='<span>🪄 Automatische Untertitel (KI)…</span><kbd></kbd>';b.onclick=e=>{e.stopPropagation();closeMenus();autoCaptions()};
  const ref=[...dd.querySelectorAll('button')].find(x=>/Untertitel bearbeiten/.test(x.textContent));ref?ref.before(b):dd.prepend(b)})();
