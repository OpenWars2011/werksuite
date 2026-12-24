/* TextWerk – KI-Schreiben im Menüband (Start › KI und Überprüfen › KI) */
if(typeof RIB!=='undefined'&&typeof TB==='function'){const W=a=>()=>WerkSchreiben.open(a);
  RIB['Start'].push(['KI',[TB('✨','KI-Schreiben',W(),{big:1}),{col:[TB('✔️','Korrigieren',W('korrigieren')),TB('🔄','Umformulieren',W('umformulieren')),TB('✍️','Weiterschreiben',W('weiter'))]}]]);
  if(RIB['Überprüfen'])RIB['Überprüfen'].unshift(['KI',[TB('✔️','Mit KI korrigieren',W('korrigieren'),{big:1}),{col:[TB('📝','Zusammenfassen',W('zusammenfassen')),TB('🌍','Übersetzen',W('uebersetzen')),TB('👔','Formeller',W('formeller'))]}]]);
  if(typeof renderRibbon==='function')renderRibbon()}
