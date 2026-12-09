// Video Analiz çizim araçları: ofsayt hattı 0.7.7.5'te kaldırıldı. Araç ızgarasında ve E kısayolunda olmamalı;
// eski analizde kayıtlı bir ofsayt hattı hatasız çizilmeli, seçilebilmeli ve silinebilmeli.
// Kullanım: NODE_PATH=/tmp/el/node_modules TT_VID=<kısa video> xvfb-run -a node tests/va_tools.js
const {_electron}=require('playwright'); const {prepApp,launch,openAnalysis}=require('./common');
const VID=process.env.TT_VID||'/home/claude/pgl/pgl_17.mp4';
(async()=>{
  const {APP,HOME}=prepApp('vatools',false); const app=await launch(_electron,{},APP,HOME);
  const p=await app.firstWindow(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.waitForTimeout(2500);
  await openAnalysis(p,VID);
  await p.evaluate(()=>{ __va.V.calEdit=false; __va.V.mode='draw'; __va.refresh(); });
  await p.waitForTimeout(500);
  const r={};
  r.izgaraOfsayt=await p.locator('[data-dt="oline"]').count();
  r.izgaraBolge=await p.locator('[data-dt="zone"]').count();
  r.izgaraKanal=await p.locator('[data-dt="chan"]').count();
  // kısayollar: Z bölge seçer (düzen çalışıyor mu), E artık hiçbir şey seçmemeli
  await p.locator('body').click({position:{x:5,y:5}}).catch(()=>{});
  await p.evaluate(()=>{ if(document.activeElement) document.activeElement.blur(); });
  await p.keyboard.press('z'); r.zSonra=await p.evaluate(()=>__va.V.dtool);
  await p.keyboard.press('v'); r.vSonra=await p.evaluate(()=>__va.V.dtool);
  await p.keyboard.press('e'); r.eSonra=await p.evaluate(()=>__va.V.dtool);
  // eski kayıt: ofsayt hattı çizimi
  await p.evaluate(()=>{ const s=__va.A.segs[0]; __va.A.draws=__va.A.draws||[];
    __va.A.draws.push({id:'dEski',type:'oline',seg:s.id,col:'#ffdd57',w:33,dash:false,ain:'draw',aout:'fade',s0:1,s1:5,pts:[{x:0.5,y:0.4},{x:0.501,y:0.7}]});
    __va.seek(2); __va.refresh(); });
  await p.waitForTimeout(1200);
  r.eskiCizimVar=await p.evaluate(()=>__va.A.draws.some(d=>d.id==='dEski'));
  await p.evaluate(()=>{ __va.V.dsel='dEski'; __va.V.dtool='sel'; __va.refresh(); });
  await p.waitForTimeout(500);
  await p.evaluate(()=>{ if(document.activeElement) document.activeElement.blur(); });
  await p.keyboard.press('Delete'); await p.waitForTimeout(400);
  r.silindi=await p.evaluate(()=>!__va.A.draws.some(d=>d.id==='dEski'));
  r.hatalar=errs;
  const ok=r.izgaraOfsayt===0&&r.izgaraBolge===1&&r.izgaraKanal===1&&r.zSonra==='zone'&&r.eSonra==='sel'&&r.eskiCizimVar&&r.silindi&&!errs.length;
  console.log(JSON.stringify(r)); console.log(ok?'SONUÇ: hepsi tamam':'SONUÇ: HATA');
  await app.close(); process.exit(ok?0:1);
})().catch(e=>{ console.log('TEST HATASI',e); process.exit(1); });
