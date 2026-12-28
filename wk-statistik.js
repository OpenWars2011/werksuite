/* WerkSuite – anonyme Nutzungsstatistik (ohne Cookies, ohne Kennung, ohne IP-Speicherung).
   Gemeldet wird nur: Datum, welche Apps wie oft geöffnet wurden, Sprache EN ja/nein, Pro ja/nein,
   Desktop-Version ja/nein und ob es der erste Tag auf diesem Gerät ist. Höchstens eine Meldung pro Tag
   (plus eine Nachmeldung der restlichen App-Starts am nächsten Tag). Abschalten: Datenschutz-Seite.
   Nicht gemeldet wird, wenn der Browser „Do Not Track“ oder „Global Privacy Control“ sendet. */
(()=>{
try{
  const off=()=>localStorage.getItem('wk-statistik')==='aus'||navigator.doNotTrack==='1'||window.doNotTrack==='1'||navigator.globalPrivacyControl===true;
  window.WKStatistik={get aus(){return off()},set aus(v){v?localStorage.setItem('wk-statistik','aus'):localStorage.removeItem('wk-statistik')}};
  if(off())return;
  const APP=/\/werkzeuge\//.test(location.pathname)?'mini'+(document.querySelector('#w[data-w]')?'-'+document.querySelector('#w[data-w]').dataset.w:''):(location.pathname.split('/').pop()||'index.html').replace(/\.html$/,'')||'index';
  const today=new Date().toISOString().slice(0,10);
  const st=JSON.parse(localStorage.getItem('wk-stat')||'null')||{};
  const send=(server,body)=>fetch(server+'/zaehlen',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:true}).catch(()=>{});
  const go=async()=>{
    const server=(window.WKPRO?.config?.kiServer||'').replace(/\/$/,'');
    if(st.tag&&st.tag!==today){if(server&&st.rest&&Object.keys(st.rest).length)send(server,{tag:st.tag,apps:st.rest,nach:true});st.tag=null;st.rest={}}
    if(st.tag===today){st.rest=st.rest||{};st.rest[APP]=(st.rest[APP]||0)+1;localStorage.setItem('wk-stat',JSON.stringify(st));return}
    const neu=!localStorage.getItem('wk-stat-seit');if(neu)localStorage.setItem('wk-stat-seit',today);
    if(!server){localStorage.setItem('wk-stat',JSON.stringify(st));return}
    try{await window.WKPRO?.ready}catch(e){}
    const en=!!(window.WerkI18n&&WerkI18n.lang&&WerkI18n.lang()==='en');
    localStorage.setItem('wk-stat',JSON.stringify({tag:today,rest:{}}));
    send(server,{tag:today,apps:{[APP]:1},neu,en,pro:!!window.WKPRO?.pro,desktop:/^(file|app):/.test(location.protocol)});
  };
  setTimeout(go,3000);
}catch(e){}
})();
