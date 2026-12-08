// Sahayı otomatik bul + kamera takibi uçtan uca: model indirme (sahte sunucu, ilerleme, doğrulama), tarama, takip kapsaması, yeniden açılışta indirme yok
const {_electron}=require('playwright'); const fs=require('fs'), http=require('http'); const C=require('./common');
const VID=process.env.TT_VID_SCO||'/home/claude/vt/sco_test.mp4';
(async()=>{
  let hits=0; const srv=http.createServer((q,r)=>{ hits++; const st=fs.statSync(C.MODEL); r.writeHead(200,{'Content-Length':st.size}); fs.createReadStream(C.MODEL).pipe(r); });
  await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const env={TT_KP_TEST:'http://127.0.0.1:'+srv.address().port+'/m.onnx'};
  const {APP,HOME}=C.prepApp('vaauto',false); let app=await C.launch(_electron,env,APP,HOME); const errs=[]; let p=await app.firstWindow(); p.on('pageerror',e=>errs.push(e.message)); await p.waitForTimeout(3000);
  await C.openAnalysis(p,VID);
  await p.click('#va-auto-go'); await p.waitForTimeout(500);
  const dlg=await p.evaluate(()=>document.body.innerText.includes('Saha tanıma modeli')&&document.body.innerText.includes('CC BY 4.0'));
  await p.click('#va-kp-o'); for(let i=0;i<300;i++){ await p.waitForTimeout(250); if(await p.evaluate(()=>!!__va.V.autoJob)) break; }
  await C.waitIdle(p); await p.evaluate(()=>__va.camWhole(__va.A.segs[0])); await C.waitIdle(p);
  const r=await p.evaluate(()=>{ const s=__va.A.segs[0]; let n=0,ok=0; for(let t=s.a+0.5;t<s.b-0.5;t+=1){ n++; if(__va.camAt(s,t)) ok++; } return {n,ok,auto:s.cal.kf.filter(k=>k.auto).length,last:__va.V.autoLast,stats:Object.assign({},__va.TRKS)}; });
  console.log('pencere',dlg,'indirme',hits,'otomatik kare',r.auto,'kapsama',r.ok+'/'+r.n,'takip',JSON.stringify(r.stats));
  await app.close(); app=await C.launch(_electron,env,APP,HOME); p=await app.firstWindow(); await p.waitForTimeout(2500);
  const st=await p.evaluate(()=>window.tactechNative.va.kpStatus()); console.log('yeniden açılış: model var',st.have,'indirme',hits);
  await app.close(); srv.close(); console.log('errors',JSON.stringify(errs));
  if(!dlg||hits!==1||!st.have||r.auto<Math.max(2,(r.last&&r.last.done||0)*0.6)||r.ok<r.n*0.8||errs.length) process.exit(1);
})().catch(e=>{ console.log('TEST HATASI',e); process.exit(1); });
