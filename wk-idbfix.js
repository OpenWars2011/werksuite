/* WerkSuite – Absicherung: Falls der Browser-Speicher (IndexedDB) nicht antwortet (z. B. bei manchen file://-Starts),
   wird nach 4 s ein Fehler gemeldet, damit die Apps trotzdem starten (dann ohne automatisches Speichern).
   Antwortet der Speicher doch noch (z. B. beim allerersten Start, wenn die Datenbank angelegt wird), bekommen die Apps wieder das echte Ergebnis. */
(()=>{if(!window.indexedDB)return;const orig=indexedDB.open.bind(indexedDB);window.WKIDB=orig;
indexedDB.open=function(...a){const req=orig(...a);let done=false,faked=false;
  ['success','error','upgradeneeded','blocked'].forEach(t=>req.addEventListener(t,()=>{done=true;if(faked){faked=false;delete req.error;delete req.result}}));
  setTimeout(()=>{if(done)return;done=true;console.warn('WerkSuite: Browser-Speicher antwortet nicht – starte ohne automatisches Speichern.');try{const err=new DOMException('Browser-Speicher antwortet nicht','TimeoutError');Object.defineProperty(req,'error',{value:err,configurable:true});Object.defineProperty(req,'result',{value:undefined,configurable:true});req.dispatchEvent(new Event('error'));faked=true}catch(e){}},4000);return req}})();
