/* TabellenWerk – weitere Excel-Funktionen (Finanzmathematik, Statistik, Text, Datum, Mathematik, Nachschlagen) */
(()=>{const F=FN,arr=a=>flat([a]),N=v=>num(v),D=s=>xd(N(s));
const toSerial=d=>Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())/864e5+25569;
const matchAll=(pairs)=>{const ranges=[],tests=[];for(let i=0;i<pairs.length;i+=2){ranges.push(flat(pairs[i]));tests.push(crit(pairs[i+1]))}return ranges[0].map((_,j)=>ranges.every((r,k)=>tests[k](r[j])))};
Object.assign(F,{
 /* Finanzmathematik */
 PMT:(r,n,pv,fv=0,t=0)=>{r=N(r);n=N(n);pv=N(pv);fv=N(fv);t=N(t);if(!r)return-(pv+fv)/n;const q=Math.pow(1+r,n);return-(r*(fv+pv*q))/((1+r*t)*(q-1))},
 FV:(r,n,pmt,pv=0,t=0)=>{r=N(r);n=N(n);pmt=N(pmt);pv=N(pv);t=N(t);if(!r)return-(pv+pmt*n);const q=Math.pow(1+r,n);return-(pv*q+pmt*(1+r*t)*(q-1)/r)},
 PV:(r,n,pmt,fv=0,t=0)=>{r=N(r);n=N(n);pmt=N(pmt);fv=N(fv);t=N(t);if(!r)return-(fv+pmt*n);const q=Math.pow(1+r,n);return-(fv+pmt*(1+r*t)*(q-1)/r)/q},
 NPER:(r,pmt,pv,fv=0,t=0)=>{r=N(r);pmt=N(pmt);pv=N(pv);fv=N(fv);t=N(t);if(!r)return-(pv+fv)/pmt;const z=pmt*(1+r*t)/r;return Math.log((z-fv)/(z+pv))/Math.log(1+r)},
 NPV:(r,...v)=>{r=N(r);return nums(v).reduce((s,x,i)=>s+x/Math.pow(1+r,i+1),0)},
 IRR:(v,g=.1)=>{const c=nums([v]);let x=N(g);for(let i=0;i<100;i++){let f=0,d=0;c.forEach((cf,k)=>{f+=cf/Math.pow(1+x,k);d-=k*cf/Math.pow(1+x,k+1)});if(Math.abs(d)<1e-12)break;const nx=x-f/d;if(Math.abs(nx-x)<1e-10)return nx;x=nx}if(!isFinite(x))throw ERR('#ZAHL!');return x},
 RATE:(n,pmt,pv,fv=0,t=0,g=.1)=>{n=N(n);pmt=N(pmt);pv=N(pv);fv=N(fv);t=N(t);let r=N(g);const f=x=>Math.abs(x)<1e-12?pv+pmt*n+fv:pv*Math.pow(1+x,n)+pmt*(1+x*t)*(Math.pow(1+x,n)-1)/x+fv;for(let i=0;i<100;i++){const y=f(r),d=(f(r+1e-6)-y)/1e-6;if(!d)break;const nr=r-y/d;if(Math.abs(nr-r)<1e-10)return nr;r=nr}if(!isFinite(r))throw ERR('#ZAHL!');return r},
 SLN:(c,s,l)=>(N(c)-N(s))/N(l),
 /* Mathematik & Trigonometrie */
 SUMPRODUCT:(...a)=>{const L=a.map(x=>flat([x]));return L[0].reduce((s,_,i)=>s+L.reduce((p,l)=>p*(+l[i]||0),1),0)},
 CEILING:(x,s=1)=>Math.ceil(N(x)/N(s))*N(s),FLOOR:(x,s=1)=>Math.floor(N(x)/N(s))*N(s),TRUNC:(x,d=0)=>Math.trunc(N(x)*10**N(d))/10**N(d),SIGN:x=>Math.sign(N(x)),
 LN:x=>Math.log(N(x)),LOG10:x=>Math.log10(N(x)),LOG:(x,b=10)=>Math.log(N(x))/Math.log(N(b)),EXP:x=>Math.exp(N(x)),SIN:x=>Math.sin(N(x)),COS:x=>Math.cos(N(x)),TAN:x=>Math.tan(N(x)),
 DEGREES:x=>N(x)*180/Math.PI,RADIANS:x=>N(x)*Math.PI/180,FACT:x=>{let r=1;for(let i=2;i<=N(x);i++)r*=i;return r},
 GCD:(...a)=>nums(a).reduce((g,x)=>{let y=Math.abs(Math.round(x));while(y){[g,y]=[y,g%y]}return g},0),LCM:(...a)=>nums(a).reduce((l,x)=>{const g=F.GCD(l,x);return g?l*x/g:0},1),
 EVEN:x=>{const v=Math.ceil(Math.abs(N(x))/2)*2;return Math.sign(N(x))*v},ODD:x=>{let v=Math.ceil(Math.abs(N(x)));if(v%2===0)v++;return Math.sign(N(x)||1)*v},SUMSQ:(...a)=>nums(a).reduce((s,x)=>s+x*x,0),
 /* Statistik */
 COUNTIFS:(...a)=>matchAll(a).filter(Boolean).length,
 SUMIFS:(s,...a)=>{const S_=flat([s]),m=matchAll(a);return S_.reduce((t,v,i)=>t+(m[i]?(+v||0):0),0)},
 AVERAGEIFS:(s,...a)=>{const S_=flat([s]),m=matchAll(a),v=S_.filter((_,i)=>m[i]).map(Number).filter(x=>!isNaN(x));if(!v.length)throw ERR('#DIV/0!');return v.reduce((x,y)=>x+y,0)/v.length},
 MAXIFS:(s,...a)=>{const S_=flat([s]),m=matchAll(a);return Math.max(...S_.filter((_,i)=>m[i]).map(Number))},MINIFS:(s,...a)=>{const S_=flat([s]),m=matchAll(a);return Math.min(...S_.filter((_,i)=>m[i]).map(Number))},
 LARGE:(a,k)=>{const v=nums([a]).sort((x,y)=>y-x);const r=v[N(k)-1];if(r===undefined)throw ERR('#ZAHL!');return r},SMALL:(a,k)=>{const v=nums([a]).sort((x,y)=>x-y);const r=v[N(k)-1];if(r===undefined)throw ERR('#ZAHL!');return r},
 RANK:(x,a,o=0)=>{const v=nums([a]);x=N(x);if(!v.includes(x))throw ERR('#NV');return 1+v.filter(y=>N(o)?y<x:y>x).length},
 MODE:(...a)=>{const c={};let b=null,bc=0;nums(a).forEach(x=>{c[x]=(c[x]||0)+1;if(c[x]>bc){bc=c[x];b=x}});if(bc<2)throw ERR('#NV');return b},
 VAR:(...a)=>{const n=nums(a),m=n.reduce((s,x)=>s+x,0)/n.length;return n.reduce((s,x)=>s+(x-m)**2,0)/(n.length-1)},
 CORREL:(a,b)=>{const x=flat([a]).map(Number),y=flat([b]).map(Number),n=x.length,mx=x.reduce((s,v)=>s+v,0)/n,my=y.reduce((s,v)=>s+v,0)/n;let sxy=0,sx=0,sy=0;for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sx+=(x[i]-mx)**2;sy+=(y[i]-my)**2}return sxy/Math.sqrt(sx*sy)},
 FORECAST:(x,ys,xs)=>{const X=flat([xs]).map(Number),Y=flat([ys]).map(Number),n=X.length,mx=X.reduce((s,v)=>s+v,0)/n,my=Y.reduce((s,v)=>s+v,0)/n;let a=0,b=0;for(let i=0;i<n;i++){a+=(X[i]-mx)*(Y[i]-my);b+=(X[i]-mx)**2}const sl=a/b;return my+sl*(N(x)-mx)},
 /* Logisch */
 IFS:(...a)=>{for(let i=0;i<a.length;i+=2)if(a[i]&&a[i]!==0)return a[i+1];throw ERR('#NV')},XOR:(...a)=>flat(a).filter(Boolean).length%2===1,
 SWITCH:(e,...a)=>{for(let i=0;i+1<a.length;i+=2)if(String(a[i])===String(e))return a[i+1];if(a.length%2)return a[a.length-1];throw ERR('#NV')},
 /* Nachschlagen */
 XLOOKUP:(k,la,ra,nf)=>{const L=flat([la]),R=flat([ra]),i=L.findIndex(v=>String(v).toLowerCase()===String(k).toLowerCase());if(i<0){if(nf!==undefined)return nf;throw ERR('#NV')}return R[i]},
 CHOOSE:(i,...a)=>{const v=a[N(i)-1];if(v===undefined)throw ERR('#WERT!');return v},ROWS:a=>Array.isArray(a)?a.length:1,COLUMNS:a=>Array.isArray(a)?(a[0]||[]).length:1,
 /* Text */
 TEXTJOIN:(d,ign,...a)=>flat(a).filter(v=>!(ign&&(v===''||v==null))).join(d),FIND:(f,t,s=1)=>{const i=String(t).indexOf(String(f),N(s)-1);if(i<0)throw ERR('#WERT!');return i+1},SEARCH:(f,t,s=1)=>{const i=String(t).toLowerCase().indexOf(String(f).toLowerCase(),N(s)-1);if(i<0)throw ERR('#WERT!');return i+1},
 REPLACE:(o,s,n,x)=>{o=String(o);return o.slice(0,N(s)-1)+x+o.slice(N(s)-1+N(n))},REPT:(t,n)=>String(t).repeat(Math.max(0,N(n))),VALUE:t=>{const v=+String(t).replace(/'/g,'').replace(',','.');if(isNaN(v))throw ERR('#WERT!');return v},EXACT:(a,b)=>String(a)===String(b),CHAR:n=>String.fromCharCode(N(n)),CODE:t=>String(t).charCodeAt(0),
 /* Datum & Uhrzeit */
 EDATE:(d,m)=>{const x=D(d),y=x.getUTCFullYear(),mo=x.getUTCMonth()+N(m),last=new Date(Date.UTC(y,mo+1,0)).getUTCDate();return toSerial(new Date(Date.UTC(y,mo,Math.min(x.getUTCDate(),last))))},EOMONTH:(d,m)=>{const x=D(d);return toSerial(new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+N(m)+1,0)))},
 NETWORKDAYS:(a,b)=>{let s=Math.floor(N(a)),e=Math.floor(N(b)),sg=1;if(e<s){[s,e]=[e,s];sg=-1}let n=0;for(let d=s;d<=e;d++){const w=xd(d).getUTCDay();if(w&&w<6)n++}return n*sg},
 DATEDIF:(a,b,u)=>{const x=D(a),y=D(b);u=String(u).toUpperCase();const m=(y.getUTCFullYear()-x.getUTCFullYear())*12+y.getUTCMonth()-x.getUTCMonth()-(y.getUTCDate()<x.getUTCDate()?1:0);if(u==='Y')return Math.floor(m/12);if(u==='M')return m;if(u==='D')return Math.floor(N(b)-N(a));throw ERR('#ZAHL!')},
 ISOWEEKNUM:d=>{const x=D(d),t=new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),x.getUTCDate()));t.setUTCDate(t.getUTCDate()+4-(t.getUTCDay()||7));const y0=new Date(Date.UTC(t.getUTCFullYear(),0,1));return Math.ceil(((t-y0)/864e5+1)/7)},
 HOUR:d=>Math.floor((N(d)%1)*24+1e-9),MINUTE:d=>Math.floor(((N(d)%1)*1440+1e-9)%60),SECOND:d=>Math.round(((N(d)%1)*86400)%60),TIME:(h,m,s)=>(N(h)*3600+N(m)*60+N(s))/86400,DAYS:(e,s)=>N(e)-N(s)});
Object.assign(ALIAS,{RMZ:'PMT',ZW:'FV',BW:'PV',ZZR:'NPER',NBW:'NPV',IKV:'IRR',ZINS:'RATE',LIA:'SLN',SUMMENPRODUKT:'SUMPRODUCT',OBERGRENZE:'CEILING',UNTERGRENZE:'FLOOR',KÜRZEN:'TRUNC',VORZEICHEN:'SIGN',GRAD:'DEGREES',BOGENMASS:'RADIANS',FAKULTÄT:'FACT',GGT:'GCD',KGV:'LCM',GERADE:'EVEN',UNGERADE:'ODD',QUADRATESUMME:'SUMSQ',
 ZÄHLENWENNS:'COUNTIFS',SUMMEWENNS:'SUMIFS',MITTELWERTWENNS:'AVERAGEIFS',MAXWENNS:'MAXIFS',MINWENNS:'MINIFS',KGRÖSSTE:'LARGE',KKLEINSTE:'SMALL',RANG:'RANK',MODALWERT:'MODE',VARIANZ:'VAR',KORREL:'CORREL',PROGNOSE:'FORECAST',
 WENNS:'IFS',XODER:'XOR',ERSTERWERT:'SWITCH',XVERWEIS:'XLOOKUP',WAHL:'CHOOSE',ZEILEN:'ROWS',SPALTEN:'COLUMNS',TEXTVERKETTEN:'TEXTJOIN',FINDEN:'FIND',SUCHEN:'SEARCH',ERSETZEN:'REPLACE',WIEDERHOLEN:'REPT',WERT:'VALUE',IDENTISCH:'EXACT',ZEICHEN:'CHAR',CODE:'CODE',
 EDATUM:'EDATE',MONATSENDE:'EOMONTH',NETTOARBEITSTAGE:'NETWORKDAYS',ISOKALENDERWOCHE:'ISOWEEKNUM',STUNDE:'HOUR',SEKUNDE:'SECOND',ZEIT:'TIME',TAGE:'DAYS'});
window.TW_CATS={'Finanzmathematik':['RMZ','ZW','BW','ZZR','NBW','IKV','ZINS','LIA'],'Logisch':['WENN','WENNS','UND','ODER','NICHT','XODER','WENNFEHLER','ERSTERWERT'],'Text':['VERKETTEN','TEXTVERKETTEN','LINKS','RECHTS','TEIL','LÄNGE','FINDEN','SUCHEN','ERSETZEN','WECHSELN','GROSS','KLEIN','GLÄTTEN','WIEDERHOLEN','TEXT','WERT'],
 'Datum u. Uhrzeit':['HEUTE','JETZT','DATUM','JAHR','MONAT','TAG','WOCHENTAG','ISOKALENDERWOCHE','EDATUM','MONATSENDE','NETTOARBEITSTAGE','DATEDIF','STUNDE','MINUTE','ZEIT','TAGE'],'Nachschlagen und Verweisen':['SVERWEIS','WVERWEIS','XVERWEIS','INDEX','VERGLEICH','WAHL','ZEILEN','SPALTEN'],
 'Mathematik und Trigonometrie':['SUMME','SUMMEWENN','SUMMEWENNS','SUMMENPRODUKT','PRODUKT','RUNDEN','AUFRUNDEN','ABRUNDEN','OBERGRENZE','UNTERGRENZE','KÜRZEN','GANZZAHL','ABS','WURZEL','POTENZ','REST','PI','LN','LOG','EXP','SIN','COS','TAN','GRAD','BOGENMASS','FAKULTÄT','GGT','KGV','ZUFALLSZAHL','ZUFALLSBEREICH'],
 'Statistik':['MITTELWERT','MITTELWERTWENN','MITTELWERTWENNS','MEDIAN','MODALWERT','MIN','MAX','MINWENNS','MAXWENNS','ANZAHL','ANZAHL2','ZÄHLENWENN','ZÄHLENWENNS','KGRÖSSTE','KKLEINSTE','RANG','STABW','VARIANZ','KORREL','PROGNOSE']};
})();
