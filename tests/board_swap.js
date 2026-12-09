// Taktik tahtası: kale değiştir sonrası takım yerleşimi. Sağdan sola hücum eden takımda (misafir; kaleler değiştiyse ev sahibi)
// sağ kanat üstte, soldan sağa hücum edende altta olmalı. Ev/misafir × kale değişmiş/değişmemiş, ayrıca "yerleştir → kale değiştir → yeniden yerleştir".
// Kullanım: NODE_PATH=/tmp/el/node_modules xvfb-run -a node tests/board_swap.js   (TT_HTML=başka index.html ile dener)
const {_electron}=require('playwright'); const {prepApp,launch}=require('./common');
(async()=>{
  const {APP,HOME}=prepApp('board',false); if(process.env.TT_HTML) require('fs').copyFileSync(process.env.TT_HTML, APP+'/app/index.html');
  const app=await launch(_electron,{},APP,HOME);
  const p=await app.firstWindow(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.waitForTimeout(2500);
  const res=await p.evaluate(async()=>{
    document.querySelectorAll('#splash,.splash,#tt-login').forEach(e=>e.remove());
    // ayak bilgisi takım kaydından okunur: iki stoperden biri solak, biri sağ ayaklı
    teamsSave([{id:'t1',name:'Test',players:[{name:'Sol Stoper',num:4,pos:'CB',foot:'L'},{name:'Sag Stoper',num:5,pos:'CB',foot:'R'}],updatedAt:1}],'own'); teamSetActive('t1');
    openScreen('tahta');
    const XI=[['GK','Kaleci',1],['RB','Sag Bek',2],['LB','Sol Bek',3],['CB','Sol Stoper',4],['CB','Sag Stoper',5],['CM','Orta 1',6],['CM','Orta 2',8],['RW','Sag Kanat',7],['LW','Sol Kanat',11],['ST','Forvet 1',9],['ST','Forvet 2',10]];
    const place=side=>{ openModal(side); applySquadState({name:side==='home'?'Ev':'Misafir',color:side==='home'?'#d22':'#22d',secColor:'#fff',gkColor:'#0a0',jerseyStyle:'solid',formation:'4-4-2',
      players:XI.map(([pos,name,num])=>({num,name,pos,pos2:'',gen:''})),subs:[]}); confirmSetup(); };
    const get=(side,name)=>players.find(q=>q.side===side&&q.name===name);
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const out=[];
    for(const sw of [false,true]) for(const side of ['home','away']){
      players=[]; goalsSwapped=sw; place(side);
      const al=(side==='away')!==sw, y=n=>get(side,n).y, x=n=>get(side,n).x;
      const ok={
        'sağ bek':     al? y('Sag Bek')<50 : y('Sag Bek')>50,
        'sol bek':     al? y('Sol Bek')>50 : y('Sol Bek')<50,
        'sağ kanat':   al? y('Sag Kanat')<50 : y('Sag Kanat')>50,
        'sol kanat':   al? y('Sol Kanat')>50 : y('Sol Kanat')<50,
        'stoperler (solak sola)': al? y('Sol Stoper')>y('Sag Stoper') : y('Sol Stoper')<y('Sag Stoper'),
        'kaleci kendi kalesinde': al? x('Kaleci')>50 : x('Kaleci')<50 };
      out.push({durum:(sw?'kaleler değişmiş':'kaleler normal')+' · '+(side==='home'?'ev sahibi':'misafir'),hucum:al?'sağdan sola':'soldan sağa',ok,
        y:{RB:y('Sag Bek'),LB:y('Sol Bek'),RW:y('Sag Kanat'),LW:y('Sol Kanat'),CBsol:y('Sol Stoper'),CBsag:y('Sag Stoper'),GKx:x('Kaleci')}});
    }
    // kullanıcının senaryosu: misafiri yerleştir → kaleleri değiştir → misafiri yeniden yerleştir: yeniden yerleşim, döndürülmüş hâlle aynı kanatta olmalı
    const seq=[];
    for(const side of ['away','home']){
      players=[]; goalsSwapped=false; place(side);
      swapGoals(); await wait(900);
      const rot={RB:get(side,'Sag Bek').y,LB:get(side,'Sol Bek').y,RW:get(side,'Sag Kanat').y,LW:get(side,'Sol Kanat').y,CBsol:get(side,'Sol Stoper').y,CBsag:get(side,'Sag Stoper').y,GKx:get(side,'Kaleci').x};
      place(side);
      const re={RB:get(side,'Sag Bek').y,LB:get(side,'Sol Bek').y,RW:get(side,'Sag Kanat').y,LW:get(side,'Sol Kanat').y,CBsol:get(side,'Sol Stoper').y,CBsag:get(side,'Sag Stoper').y,GKx:get(side,'Kaleci').x};
      const same=Object.keys(rot).every(k=>(rot[k]>50)===(re[k]>50)) && ((rot.CBsol>rot.CBsag)===(re.CBsol>re.CBsag));
      seq.push({side,swapped:goalsSwapped,rot,re,same});
      swapGoals(); await wait(900);   // geri al
    }
    return {out,seq};
  });
  let bad=0;
  res.out.forEach(r=>{ const f=Object.keys(r.ok).filter(k=>!r.ok[k]); if(f.length) bad++; console.log((f.length?'HATA ':'tamam ')+r.durum+' ('+r.hucum+' hücum)'+(f.length?' → '+f.join(', '):'')+' '+JSON.stringify(r.y)); });
  res.seq.forEach(s=>{ if(!s.same) bad++; console.log((s.same?'tamam ':'HATA ')+'yerleştir → kale değiştir → yeniden yerleştir ('+(s.side==='home'?'ev sahibi':'misafir')+'): döndürülmüş '+JSON.stringify(s.rot)+' yeniden '+JSON.stringify(s.re)); });
  if(errs.length){ bad++; console.log('sayfa hataları:',errs); }
  console.log(bad?'SONUÇ: '+bad+' hata':'SONUÇ: hepsi tamam');
  await app.close(); process.exit(bad?1:0);
})().catch(e=>{ console.log('TEST HATASI',e); process.exit(1); });
