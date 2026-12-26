/* SpielWerk – ein Spiel als echten, lesbaren Code: Bilder, Figuren, Level und Regeln werden zu JavaScript-Dateien.
   spProjekt(doc, en) → {dateien:[{n,t}], haupt, akt}; spCodeDlg() zeigt den Code und öffnet ihn in CodeWerk. Der Motor dazu liegt fertig in sp-motor.js. */
const spProjekt=(D,en=false)=>{
const {WOERTER:W,WERTE:V,BEFEHLE:B}=SP_WORT,G=spPruef(JSON.parse(JSON.stringify(D))),T=(d,e)=>en?e:d,i=en?1:0;
const wort=(g,k)=>{const a=W[g][k];return a?a[i]??a[0]:k},we=(g,v)=>en?V[g]?.[v]??v:v,bf=n=>en?B[n]:n,q=s=>"'"+String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\n/g,'\\n').replace(/<\/(script)/gi,'<\\/$1')+"'",key=k=>/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(k)?k:q(k),kom=s=>String(s).replace(/[\r\n]+/g,' ').replace(/\*\//g,'* /'),lit=v=>typeof v==='string'?q(v):String(typeof v==='number'?+v.toFixed(3):v);
const obj=(P,ein='')=>{const L=P.filter(p=>p[1]!==undefined).map(([k,v])=>`${k}: ${v}`),z='{ '+L.join(', ')+' }';return z.length+ein.length<110?z:'{\n'+L.map(l=>ein+'  '+l+',\n').join('')+ein+'}'};
const F=id=>G.figuren.find(f=>f.id===id),kwS=en&&!F('player')?'player':'spieler',wer=id=>q(id==='spieler'&&!F('spieler')?kwS:id),nam=id=>id==='spieler'?T('die Spielfigur','the player'):id==='*'?T('irgendeine Figur','any character'):F(id)?.n||id;
/* ---------- bilder.js ---------- */
const farben='1a1423 3b2b4f 6b4a7a a56cc1 f3a6c8 e6455a 9c2746 f07f3c f9c440 fff1a8 8bd450 3fa45b 1c6b4f 39c5bb 4aa3f0 2b5fc4 23346e b5e6ff ffffff c9d0dc 8a93a6 555d70 333844 7a4a2b a9713f d9a66c f7d7b0 5a3220 7c5cff b7a4ff 000000 ffb02e'.split(' '),nF=T(['Nachtblau','Dunkelviolett','Violett','Flieder','Rosa','Rot','Weinrot','Orange','Gelb','Hellgelb','Hellgrün','Grün','Dunkelgrün','Türkis','Hellblau','Blau','Dunkelblau','Eisblau','Weiss','Hellgrau','Grau','Dunkelgrau','Anthrazit','Braun','Hellbraun','Sand','Haut','Dunkelbraun','Lila','Helllila','Schwarz','Bernstein'],['midnight','dark violet','violet','lilac','pink','red','wine red','orange','yellow','light yellow','light green','green','dark green','teal','light blue','blue','dark blue','ice blue','white','light grey','grey','dark grey','charcoal','brown','light brown','sand','skin','dark brown','purple','light purple','black','amber']);
const benutzt=new Set([...G.figuren.map(f=>f.bild),...G.kacheln.map(k=>k.bild)]);G.regeln.forEach(r=>r.dann.forEach(d=>d.t==='bild'&&benutzt.add(d.b)));
const bilder=`/* ${T('Bilder aus Buchstaben','Images made of letters')}
   ${T('Jedes Zeichen ist ein Bildpunkt, ein Punkt ist durchsichtig. Ändere ein Zeichen und du änderst das Bild.','Every character is one pixel, a dot is transparent. Change a character and you change the image.')}
   ${T('Mehrere Bilder hintereinander ergeben eine Bewegung, „tempo“ sagt, wie schnell sie läuft.','Several frames in a row make an animation, “speed” sets how fast it runs.')}

${farben.reduce((s,_,k)=>s+(k%4?'  ':'   ')+`${'0123456789abcdefghijklmnopqrstuv'[k]} = ${nF[k]}`.padEnd(20)+(k%4===3?'\n':''),'').replace(/ +\n/g,'\n')}*/
const ${T('bilder','images')} = {
${G.bilder.filter(b=>benutzt.has(b.id)).map(b=>b.img?`  // ${kom(b.n)}\n  ${key(b.id)}: ${q(b.img)},`:`  // ${kom(b.n)}\n  ${key(b.id)}: { ${T('tempo','speed')}: ${b.tempo}, ${T('bilder','frames')}: [${b.f.map(f=>{const n=Math.round(Math.sqrt(f.length));return'`\n'+f.match(new RegExp(`.{${n}}`,'g')).map(z=>'    '+z).join('\n')+'\n  `'}).join(', ')}] },`).join('\n')}
};
`;
/* ---------- figuren.js ---------- */
const verh=b=>obj(Object.entries(b).filter(([k,v])=>W.verhalten[k]&&v!=='').map(([k,v])=>[wort('verhalten',k),k==='t'?q(we('verhalten',v)):k==='tasten'?q(we('tasten',v)):k==='richt'?q(we('richt',v)):k==='offen'?q(String(v).split(' ').map(x=>en?{oben:'top',unten:'bottom'}[x]||we('ort',x):x).join(' ')):lit(v)]),'      ');
const figuren=`/* ${T('Alle Figuren und was sie von allein tun','All characters and what they do by themselves')}
   ${T('Grössen und Tempo zählen in Feldern. „ebene“: Höhere Zahlen liegen weiter vorne.','Sizes and speeds are counted in tiles. “layer”: higher numbers are further in front.')} */
const ${T('figuren','characters')} = {
${G.figuren.map(f=>`  ${key(f.id)}: {
    ${obj([['name',q(f.n)],[wort('figur','bild'),q(f.bild)],[wort('figur','gr'),lit(f.gr)],[wort('figur','box'),lit(f.box)],[wort('figur','hp'),f.hp>1?lit(f.hp):undefined],[wort('figur','fest'),f.fest?'true':undefined],[wort('figur','boden'),f.boden===false?'false':undefined],[wort('figur','spiegeln'),f.spiegeln===false?'false':undefined],[wort('figur','z'),f.z?lit(f.z):undefined],[wort('figur','lang'),f.lang?lit(f.lang):undefined],[wort('figur','hoch'),f.hoch?lit(f.hoch):undefined]].map(([k,v])=>[k,v])).replace(/^\{\s*|,?\s*\}$/g,'').replace(/\n\s*/g,'\n    ')},
    ${wort('figur','beh')}: [${f.beh.length?'\n'+f.beh.map(b=>'      '+verh(b)+',').join('\n')+'\n    ':''}],
  },`).join('\n')}
};
`;
/* ---------- level.js ---------- */
const vor={fest:'#=XHMBWGTS',oben:'-_~',gefahr:'^!v*',leiter:'|H',deko:',"\':;'},frei=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#=-_~^!*|,:;+%&@$?/()[]{}<>°§äöüÄÖÜéèàçñßæøåÆØÅ'],zz=[],da=new Set();G.kacheln.forEach(k=>{const c=[...(vor[k.art]||''),...frei].find(x=>!da.has(x)&&x!=="'")||'?';da.add(c);zz.push(c)});
const reih=S=>[...Array(S.h)].map((_,y)=>'    '+S.karte.slice(y*S.w,(y+1)*S.w).map(n=>n?zz[n-1]:'.').join('')).join('\n');
const level=`/* ${T('Kacheln und Level','Tiles and levels')}
   ${T('Die Karte ist gemalt aus den Zeichen der Kacheln, ein Punkt ist leer. Figuren stehen darunter mit Spalte und Zeile (ab 0).','The map is drawn with the characters of the tiles, a dot is empty. Characters are listed below with column and row (from 0).')} */
const ${T('kacheln','tiles')} = {
${G.kacheln.map((k,n)=>`  ${key(k.id)}: ${obj([[T('zeichen','char'),q(zz[n])],['name',q(k.n)],[T('bild','image'),q(k.bild)],[T('art','type'),q(we('art',k.art))]])},`).join('\n')}
};

const level${en?'s':''} = [
${G.szenen.map((S,n)=>`  {
    id: ${q(S.id)}, name: ${q(S.n)},
    ${[[wort('level','schwer'),lit(S.schwer)],[wort('level','zeit'),S.zeit?lit(S.zeit):undefined],[wort('level','zeitEnde'),S.zeit?q(we('ende',S.zeitEnde)):undefined],[wort('level','musik'),S.musik?q(we('musik',S.musik)):undefined]].filter(x=>x[1]!==undefined).map(x=>x.join(': ')).join(', ')},
    ${wort('level','hinter')}: ${obj([[wort('hintergrund','a'),q(S.hinter.a)],[wort('hintergrund','b'),q(S.hinter.b)],[wort('hintergrund','c'),S.hinter.c?q(S.hinter.c):undefined],[wort('hintergrund','d'),S.hinter.d?q(S.hinter.d):undefined],[wort('hintergrund','deko'),q(we('deko',S.hinter.deko))],[wort('hintergrund','fliegt'),S.hinter.fliegt?'true':undefined]],'    ')},
    ${wort('level','karte')}: \`
${reih(S)}
    \`,
    ${wort('level','figuren')}: [${S.figuren.length?'\n'+S.figuren.reduce((Z,f)=>{const e=`[${q(f.f)}, ${lit(f.x)}, ${lit(f.y)}]`,l=Z[Z.length-1];if(l&&l.length+e.length<96)Z[Z.length-1]=l+', '+e;else Z.push(e);return Z},[]).map(z=>'      '+z+',').join('\n')+'\n    ':''}],
  },`).join('\n')}
];
`;
/* ---------- spiel.js: Regeln werden zu Funktionen ---------- */
const VN={punkte:T('Punkte','points'),leben:T('Leben','lives'),zeit:T('Zeit','time'),...Object.fromEntries(G.werte.map(w=>[w.id,w.n]))},OP={'=':'===','<=':'<=','<':'<','>':'>'},OS=T({'>=':'mindestens','=':'genau','<=':'höchstens','>':'mehr als','<':'weniger als'},{'>=':'at least','=':'exactly','<=':'at most','>':'more than','<':'less than'}),TA=T({leer:'Leertaste',links:'Pfeil links',rechts:'Pfeil rechts',hoch:'Pfeil hoch',runter:'Pfeil runter',enter:'Eingabe'},{leer:'space',links:'left arrow',rechts:'right arrow',hoch:'up arrow',runter:'down arrow',enter:'enter'}),ORT=T({oben:'oben',unten:'unten',links:'links',rechts:'rechts'},{oben:'at the top',unten:'at the bottom',links:'on the left',rechts:'on the right'});
const cond=c=>c.t==='wert'?`${bf('wert')}(${q(c.v)}) ${OP[c.op]||'>='} ${lit(+c.n||0)}`:c.t==='anzahl'?`${bf('anzahl')}(${wer(c.a)}) ${OP[c.op]||'>='} ${lit(+c.n||0)}`:c.t==='taste'?`${bf('taste')}(${q(we('taste',c.k))})`:c.t==='zufall'?`${bf('glueck')}(${lit(+c.p||0)})`:'true';
const satz=c=>({start:T('das Level startet','the level starts'),beruehrt:T(`${nam(c.a)} ${nam(c.b)} berührt`,`${nam(c.a)} touches ${nam(c.b)}`)+(c.wie==='oben'?T(' (von oben)',' (from above)'):c.wie==='seite'?T(' (von der Seite)',' (from the side)'):''),taste:T(`die Taste ${TA[c.k]||String(c.k).toUpperCase()} gedrückt wird`,`the ${TA[c.k]||String(c.k).toUpperCase()} key is pressed`),klick:c.a?T(`auf ${nam(c.a)} geklickt wird`,`${nam(c.a)} is clicked`):T('geklickt wird','there is a click'),alle:T(`${c.s} Sekunden vergangen sind, immer wieder`,`${c.s} seconds have passed, again and again`),zeit:T(`${c.s} Sekunden vorbei sind`,`${c.s} seconds are over`),wert:T(`${VN[c.v]||c.v} ${OS[c.op]||OS['>=']} ${c.n} ist`,`${VN[c.v]||c.v} is ${OS[c.op]||OS['>=']} ${c.n}`),anzahl:T(`es von ${nam(c.a)} ${OS[c.op]||OS['>=']} ${c.n} gibt`,`there are ${OS[c.op]||OS['>=']} ${c.n} of ${nam(c.a)}`),raus:T(`${nam(c.a)} den Rand verlässt`,`${nam(c.a)} leaves the screen`)+(ORT[c.wo]?` (${ORT[c.wo]})`:''),besiegt:T(`${nam(c.a)} besiegt ist`,`${nam(c.a)} is defeated`)}[c.t]||c.t);
const belegt=new Set(['bilder','images','figuren','characters','kacheln','tiles','level','levels','name','window','document','class','function','new','var','let','const','return','switch','case','if','else','for','while','do','default','delete','in','of','this','null','true','false','super','static','enum','await','async','import','export','with','void','typeof','try','catch','throw','yield','package','private','public','interface',...Object.keys(B),...Object.values(B)]),param=(id,nr)=>{const n=id==='spieler'?T('spieler','player'):id==='*'||!id?T('figur','character'):F(id)?.id||'figur';let s=n.replace(/[^\p{L}\p{N}]+(.)?/gu,(_,c)=>c?c.toUpperCase():'').replace(/^[A-ZÄÖÜ]/,c=>c.toLowerCase());if(!/^[\p{L}_]/u.test(s))s='f'+s;if(belegt.has(s))s+=nr===2?'2':T('Figur','Char');return s};
const regel=r=>{const c=r.wenn,hatA=['beruehrt','raus','besiegt'].includes(c.t)||(c.t==='klick'&&c.a),a=hatA?param(c.a,1):null;let b=c.t==='beruehrt'?param(c.b,2):null;if(b&&b===a)b+='2';let nA=false,nB=false;const ziel=w=>w==='a'?a?(nA=true,a):wer('spieler'):w==='b'?b?(nB=true,b):wer('spieler'):wer(w||'spieler'),n=(v,s=0)=>lit(Number.isFinite(+v)?+v:s);
 const akt=d=>{switch(d.t){case'wert':{const m=+d.n||0,x=d.op==='-'?-m:m;return d.op==='='?`${bf('setze')}(${q(d.v)}, ${lit(m)})`:d.v==='punkte'?`${bf('punkte')}(${lit(x)})`:d.v==='leben'?`${bf('leben')}(${lit(x)})`:`${bf('aendere')}(${q(d.v)}, ${lit(x)})`}
  case'weg':return`${bf('entferne')}(${ziel(d.wen)})`;case'schaden':return`${bf('schaden')}(${ziel(d.wen)}, ${n(d.n,1)})`;case'neu':{const o=[];if((+d.n||1)!==1)o.push(`${T('anzahl','count')}: ${n(d.n,1)}`);if(d.wo&&d.wo!=='zufall')o.push(`${T('wo','where')}: ${['a','b'].includes(d.wo)?ziel(d.wo):q(we('ort',d.wo))}`);return`${bf('erzeuge')}(${q(d.o)}${o.length?`, { ${o.join(', ')} }`:''})`}
  case'ton':return`${bf('ton')}(${q(we('ton',d.k))})`;case'szene':return`${bf('geheZu')}(${q(we('szene',d.s))})`;case'ende':return`${bf(d.e==='gewonnen'?'gewonnen':'verloren')}()`;case'text':return`${bf('text')}(${q(d.s||'')}, ${n(d.d,2)})`;case'stoss':return`${bf('springe')}(${ziel(d.wen)}, ${n(d.n,2)})`;case'hin':return`${bf('versetze')}(${ziel(d.wen)}, ${q(we('ort',d.wo==='zufall'?'zufall':'start'))})`;case'tempo':return`${bf('tempo')}(${ziel(d.wen)}, ${n(d.n,1)})`;case'groesse':return`${bf('groesse')}(${ziel(d.wen)}, ${n(d.n,1)})`;case'bild':return`${bf('aussehen')}(${ziel(d.wen)}, ${q(d.b)})`;case'kehrt':return`${bf('dreheUm')}(${ziel(d.wen)}${d.n?', '+n(d.n):''})`;case'funken':return`${bf('funken')}(${ziel(d.wen)})`;case'wackeln':return`${bf('wackeln')}()`;case'paar':return`${bf('hindernis')}(${q(d.o)}, ${n(d.n,4)}${d.x?', '+q(d.x):''})`}return`// ? ${kom(d.t)}`};
 const tut=r.dann.map(d=>akt(d)+';'),U=(r.und||[]).map(cond),K=U.length?[`if (${U.join(' && ')}) {`,...tut.map(x=>'  '+x),'}']:tut,p=c.t==='beruehrt'?nA||nB?`(${a}, ${b})`:'()':hatA&&nA?`(${a})`:'()';
 const opt=[];if(c.t==='beruehrt'&&c.wie&&c.wie!=='egal')opt.push(`${T('von','from')}: ${q(we('ort',c.wie))}`);if(c.t==='raus'&&c.wo&&c.wo!=='egal')opt.push(`${T('wo','where')}: ${q(we('ort',c.wo))}`);if(r.sz)opt.push(`level: ${q(r.sz)}`);
 const kopf={start:['beimStart',[]],beruehrt:['wennBeruehrt',[wer(c.a),wer(c.b)]],taste:['wennTaste',[q(we('taste',c.k))]],klick:['wennKlick',c.a?[wer(c.a)]:[]],alle:['alle',[lit(+c.s||1)]],zeit:['nach',[lit(+c.s||0)]],wert:['sobald',[`() => ${cond(c)}`]],anzahl:['sobald',[`() => ${cond(c)}`]],raus:['wennDraussen',[wer(c.a)]],besiegt:['wennBesiegt',[wer(c.a)]]}[c.t];if(!kopf)return'';
 const S=r.sz&&G.szenen.find(s=>s.id===r.sz),code=`${bf(kopf[0])}(${[...kopf[1],`${p} => {`].join(', ')}\n${K.map(x=>'  '+x).join('\n')}\n}${opt.length?`, { ${opt.join(', ')} }`:''});`;
 return`// ${T('Wenn','When')} ${kom(satz(c))}${S?T(`, nur in „${kom(S.n)}“`,`, only in “${kom(S.n)}”`):''}${r.aus?T(' (ausgeschaltet)',' (switched off)'):''}\n${r.aus?code.split('\n').map(z=>'// '+z).join('\n'):code}`};
const name=G.name||T('Mein Spiel','My game'),B2=[['werte',G.werte.length?obj(G.werte.map(w=>[key(w.id),obj([['name',q(w.n)],['start',lit(w.start)],[wort('wert','zeig'),w.zeig===false?'false':undefined]])]),'  '):undefined]];
const spiel=`/* ${kom(name)}
   ${T('Hier stehen die Regeln: Was passiert wann? Alle Befehle erklärt HILFE.md.','These are the rules: what happens when? HELP.md explains all commands.')}

   ${T('Probier zum Beispiel:','Try for example:')}
   ${T(`- Ändere eine Zahl bei punkte(…) und starte neu.`,`- Change a number in points(…) and restart.`)}
   ${T(`- Schreib text('Super!') in eine Regel.`,`- Write text('Great!') into a rule.`)}
   ${T(`- Mal in level.js mit den Zeichen eine neue Plattform.`,`- Draw a new platform in levels.js with the characters.`)} */

${G.regeln.map(regel).filter(Boolean).join('\n\n')||'// '+T('Noch keine Regeln','No rules yet')}

// ${T('Spiel starten','Start the game')}
${bf('starteSpiel')}({
  name: ${q(name)},
${G.info?`  info: ${q(G.info)},\n`:''}  ${wort('spiel','breite')}: ${G.breite}, ${wort('spiel','hoehe')}: ${G.hoehe}, // ${T('sichtbare Felder','visible tiles')}
  ${wort('spiel','leben')}: ${G.leben},
${B2[0][1]?`  ${wort('spiel','werte')}: ${B2[0][1]},\n`:''}${G.zeigPunkte?'':`  ${wort('spiel','zeigPunkte')}: false,\n`}${G.textG?`  ${wort('spiel','textG')}: ${q(G.textG)},\n`:''}${G.textV?`  ${wort('spiel','textV')}: ${q(G.textV)},\n`:''}  ${T('bilder, kacheln, figuren, level','images, tiles, characters, levels')},
});
`;
const html=`<!doctype html>
<html lang="${en?'en':'de'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(name)}</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="spiel"></div>

  <script src="motor.js"></script>
  <script src="${T('bilder','images')}.js"></script>
  <script src="${T('figuren','characters')}.js"></script>
  <script src="${T('level','levels')}.js"></script>
  <script src="${T('spiel','game')}.js"></script>
</body>
</html>
`,css=`/* ${T('Das Spiel füllt das ganze Fenster','The game fills the whole window')} */
html, body {
  margin: 0;
  height: 100%;
  background: #0d0a14;
  overflow: hidden;
}

#spiel {
  position: fixed;
  inset: 0;
}
`;
const f=(n)=>'`'+bf(n)+'`',hilfe=T(`# Befehle für dein Spiel

Eine Figur ist entweder ein Name wie 'muenze' (alle davon), 'spieler' oder die Figur, die eine Regel mitbringt.

## Wenn etwas passiert
- beimStart(() => { … }) – einmal am Anfang des Levels
- wennBeruehrt('spieler', 'muenze', (spieler, muenze) => { … }) – mit { von: 'oben' } nur von oben, mit { von: 'seite' } nur seitlich
- wennTaste('leer', () => { … }) – 'leer', 'links', 'rechts', 'hoch', 'runter', 'enter' oder ein Buchstabe
- wennKlick('ballon', (ballon) => { … }) – ohne Namen: Klick irgendwo
- alle(2, () => { … }) – alle 2 Sekunden
- nach(5, () => { … }) – einmal nach 5 Sekunden
- sobald(() => wert('punkte') >= 100, () => { … }) – sobald etwas stimmt
- wennDraussen('ball', (ball) => { … }, { wo: 'unten' }) – wenn eine Figur den Rand verlässt
- wennBesiegt('monster', (monster) => { … })
- jedenSchritt((zeit) => { … }) – 60 Mal pro Sekunde, für eigene Bewegungen

Mit { level: '…' } am Schluss gilt eine Regel nur in einem Level.

## Fragen
- wert('punkte'), wert('leben'), wert('zeit') oder ein eigener Wert
- anzahl('muenze'), alleFiguren('muenze')
- taste('links') – wird sie gerade gehalten?
- glueck(30) – stimmt in 30 % der Fälle
- maus() – { x, y }

## Etwas tun
- punkte(10), leben(-1), aendere('schluessel', 1), setze('schluessel', 0)
- erzeuge('muenze'), erzeuge('muenze', { anzahl: 3, wo: 'oben' }), auch wo: figur
- entferne(figur), schaden(figur, 1), funken(figur)
- springe(figur, 2), versetze(figur, 'start'), versetze(figur, 'zufall')
- tempo(figur, 1.5), groesse(figur, 2), aussehen(figur, 'bildname'), dreheUm(figur)
- hindernis('rohr', 4, 'muenze') – zwei Hindernisse mit Lücke
- ton('muenze') – muenze, sprung, huepf, schuss, knall, treffer, power, sieg, verloren, klick, tuer
- text('Super!', 2), wackeln()
- geheZu('weiter'), geheZu('neu'), geheZu('level-id'), gewonnen(), verloren()

## Eine Figur direkt steuern
Jede Figur hat x, y (Ort), w, h (Grösse), vx, vy (Tempo pro Sekunde). 32 Punkte sind ein Feld.

    jedenSchritt(() => {
      for (const m of alleFiguren('muenze')) m.x += Math.sin(m.alt * 5);
    });
`,`# Commands for your game

A character is either a name like 'coin' (all of them), 'player' or the character a rule hands you.

## When something happens
- onStart(() => { … }) – once at the start of the level
- onTouch('player', 'coin', (player, coin) => { … }) – with { from: 'above' } only from above, with { from: 'side' } only from the side
- onKey('space', () => { … }) – 'space', 'left', 'right', 'up', 'down', 'enter' or a letter
- onClick('balloon', (balloon) => { … }) – without a name: a click anywhere
- every(2, () => { … }) – every 2 seconds
- after(5, () => { … }) – once after 5 seconds
- when(() => value('punkte') >= 100, () => { … }) – as soon as something is true
- onLeave('ball', (ball) => { … }, { where: 'below' }) – when a character leaves the screen
- onDefeat('monster', (monster) => { … })
- eachStep((time) => { … }) – 60 times per second, for your own movements

With { level: '…' } at the end a rule only applies to one level.

## Questions
- value('punkte') is the points, value('leben') the lives, value('zeit') the time, or a value of your own
- count('coin'), allCharacters('coin')
- key('left') – is it being held?
- chance(30) – true in 30% of cases
- mouse() – { x, y }

## Doing something
- points(10), lives(-1), change('keys', 1), set('keys', 0)
- create('coin'), create('coin', { count: 3, where: 'above' }), also where: character
- remove(character), damage(character, 1), sparks(character)
- jump(character, 2), place(character, 'start'), place(character, 'random')
- speed(character, 1.5), size(character, 2), look(character, 'imagename'), turnAround(character)
- obstacle('pipe', 4, 'coin') – two obstacles with a gap
- sound('coin') – coin, jump, hop, shot, bang, hit, power, win, lose, click, door
- text('Great!', 2), shake()
- goTo('next'), goTo('again'), goTo('level-id'), win(), lose()

## Control a character directly
Every character has x, y (position), w, h (size), vx, vy (speed per second). 32 points are one tile.

    eachStep(() => {
      for (const c of allCharacters('coin')) c.x += Math.sin(c.alt * 5);
    });
`);
return{haupt:'index.html',akt:T('spiel','game')+'.js',dateien:[{n:'index.html',t:html},{n:'style.css',t:css},{n:T('spiel','game')+'.js',t:spiel},{n:T('level','levels')+'.js',t:level},{n:T('figuren','characters')+'.js',t:figuren},{n:T('bilder','images')+'.js',t:bilder},{n:'motor.js',t:SP_MOTOR},{n:T('HILFE.md','HELP.md'),t:hilfe}],regel}};
/* ---------- Fenster ---------- */
const spMotorLaden=()=>window.SP_MOTOR?Promise.resolve():loadLib('sp-motor.js?v=1');
const spFarbe=t=>{const r=/(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|('(?:\\.|[^'\\\n])*'|`[^`]*`)|\b(const|let|if|else|for|of|return|true|false|function)\b|\b(\d+(?:\.\d+)?)\b|([\p{L}_$][\p{L}\p{N}_$]*)(?=\()/gu;let a='',p=0,m;while(m=r.exec(t)){a+=esc(t.slice(p,m.index));p=r.lastIndex;const k=m[1]?'k':m[2]?'s':m[3]?'w':m[4]?'z':'f';a+=`<span class="c-${k}">${esc(m[0])}</span>`}return a+esc(t.slice(p))};
document.head.insertAdjacentHTML('beforeend','<style>.spc{display:grid;grid-template-columns:150px 1fr;gap:10px;height:min(56vh,560px)}.spc nav{display:flex;flex-direction:column;gap:3px;overflow:auto}.spc nav button{all:unset;cursor:pointer;padding:6px 9px;border-radius:6px;font-size:13px}.spc nav button:hover{background:#8882}.spc nav button.on{background:var(--acc);color:#fff}.spc nav button:focus-visible{outline:2px solid var(--acc)}.spc pre,.rc{margin:0;overflow:auto;background:#16131d;color:#e9e4f2;border-radius:8px;padding:12px 14px;font:13px/1.55 ui-monospace,Consolas,monospace;tab-size:2}.c-k{color:#8f86a8}.c-s{color:#9ee29a}.c-w{color:#ff9ac1}.c-z{color:#ffc46b}.c-f{color:#8cc8ff}'+
'.rc{margin:8px 0 0}@media(max-width:640px){.spc{grid-template-columns:1fr;grid-template-rows:auto 1fr}.spc nav{flex-direction:row}}</style>');
async function spCodeDlg(){const en=!!(window.WerkI18n&&WerkI18n.lang?.()==='en'),T=(d,e)=>en?e:d;try{await spMotorLaden()}catch(e){return toast(T('Der Spiel-Motor konnte nicht geladen werden','The game engine could not be loaded'))}
 const P=spProjekt(doc,en),L=P.dateien.filter(f=>f.n!=='motor.js');let i=2;
 dialog(T('Dein Spiel als Code','Your game as code'),`<div class="ws-noi18n"><p class="hint" style="margin:0 0 10px">${T('Aus deinen Regeln ist JavaScript geworden. In CodeWerk programmierst du damit weiter. Dein Spiel hier bleibt, wie es ist.','Your rules have become JavaScript. In CodeWerk you can keep programming with it. Your game here stays as it is.')}</p><div class="spc"><nav></nav><pre tabindex="0"></pre></div><button class="btn" id="spcZ" style="margin-top:10px">${T('Alle Dateien als ZIP','All files as ZIP')}</button></div>`,{wide:true,okText:T('In CodeWerk öffnen','Open in CodeWerk'),onOk:()=>{spInCode(P)}});
 $('#spcZ').onclick=()=>spCodeZip(P).catch(()=>toast(T('Das ZIP konnte nicht erstellt werden','The ZIP could not be created')));const N=$('.spc nav'),V=$('.spc pre'),zeig=()=>{N.innerHTML=L.map((f,k)=>`<button class="${k===i?'on':''}" data-i="${k}">${f.n}</button>`).join('');V.innerHTML=/\.js$/.test(L[i].n)?spFarbe(L[i].t):esc(L[i].t);V.scrollTop=0};N.onclick=e=>{const b=e.target.closest('button');if(b){i=+b.dataset.i;zeig()}};zeig()}
async function spCodeZip(P){await loadLib('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');const z=new JSZip();P.dateien.forEach(f=>z.file(f.n,f.t));download(await z.generateAsync({type:'blob',compression:'DEFLATE'}),sauber()+'-code.zip','application/zip')}
async function spInCode(P){try{await kvSet(KEY,{doc,name:docName});await WKTeilen.kopie('CodeWerk',{name:doc.name||'Mein Spiel',doc:{v:1,files:P.dateien,haupt:P.haupt,akt:P.akt}},(doc.name||'Spiel'))}catch(e){toast(e.message)}}
/* Eine einzelne Regel als Code, für den Knopf an jeder Regel */
async function spRegelCode(r){await spMotorLaden();const en=!!(window.WerkI18n&&WerkI18n.lang?.()==='en');return spFarbe(spProjekt(doc,en).regel(r))}
