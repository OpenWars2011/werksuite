/* WerkSuite – Absicherung: Falls der Browser-Speicher (IndexedDB) nicht antwortet (z. B. bei manchen file://-Starts),
   wird nach 1,5 s ein Fehler gemeldet, damit die Apps trotzdem starten (dann ohne automatisches Speichern). */
(()=>{if(!window.indexedDB)return;const orig=indexedDB.open.bind(indexedDB);
indexedDB.open=function(...a){const req=orig(...a);let done=false;['success','error','upgradeneeded','blocked'].forEach(t=>req.addEventListener(t,()=>{done=true}));
  setTimeout(()=>{if(done)return;done=true;console.warn('WerkSuite: Browser-Speicher antwortet nicht – starte ohne automatisches Speichern.');try{const err=new DOMException('Browser-Speicher antwortet nicht','TimeoutError');Object.defineProperty(req,'error',{value:err,configurable:true});Object.defineProperty(req,'result',{value:undefined,configurable:true});req.dispatchEvent(new Event('error'))}catch(e){}},1500);return req}})();
