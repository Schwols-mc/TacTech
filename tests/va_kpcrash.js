// Model süreci çökerse: ekran kartı yolunda çökme işlemciyle sürer; her yolda çökme anlaşılır hata ve kayıt bırakır
const {_electron}=require('playwright'); const fs=require('fs'); const C=require('./common');
(async()=>{ const {APP,HOME}=C.prepApp('kpcrash',true); const errs=[]; let ok=true;
  for(const fake of ['dml-crash','all-crash']){ const app=await C.launch(_electron,{TT_KP_FAKE:fake},APP,HOME); const p=await app.firstWindow(); p.on('pageerror',e=>errs.push(e.message)); await p.waitForTimeout(2500);
    const r=await p.evaluate(async()=>{ const n=window.tactechNative.va, d=new Uint8Array(960*540*4).fill(110), out=[]; for(let i=0;i<2;i++){ try{ const r=await n.kpRun(d,960,540); out.push({ok:true,n:r.p.length,ep:r.ep}); }catch(e){ out.push({ok:false,e:String(e.message||e).replace(/^Error invoking remote method '[^']*':\s*(Error:\s*)?/,'')}); } } return out; });
    let log=''; try{ log=fs.readFileSync(HOME+'/.config/TacTech/models/kp-log.txt','utf8'); }catch(e){}
    console.log(fake,JSON.stringify(r)); if(fake==='dml-crash'&&!(r[0].ok&&r[1].ok&&r[0].ep==='cpu')) ok=false;
    if(fake==='all-crash'&&!(!r[0].ok&&/çıkış 5/.test(r[0].e)&&/çıkış 5/.test(log))) ok=false;
    await app.close(); try{ fs.unlinkSync(HOME+'/.config/TacTech/models/kp-log.txt'); }catch(e){} }
  console.log('errors',JSON.stringify(errs)); if(!ok||errs.length) process.exit(1);
})().catch(e=>{ console.log('TEST HATASI',e); process.exit(1); });
