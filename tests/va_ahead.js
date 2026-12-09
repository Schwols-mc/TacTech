// Oynatırken önden hesaplama: Bul'dan sonra baştan oynat; oynatma noktası hesaplanmış bölgede kalmalı ("Takip yok"a düşmemeli), aynı aralık iki kez kuyruğa girmemeli
const {_electron}=require('playwright'); const C=require('./common');
const VID=process.env.TT_VID_SCO||'/home/claude/vt/sco_test.mp4';
(async()=>{ const {APP,HOME}=C.prepApp('vaahead',true); const app=await C.launch(_electron,{},APP,HOME); const errs=[]; const p=await app.firstWindow(); p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(/kamera|model/.test(m.text())) console.log('CONSOLE',m.text().slice(0,500)); }); await p.waitForTimeout(3000);
  const DUR=await C.openAnalysis(p,VID);
  await p.evaluate(()=>{ __va.autoFind(__va.A.segs[0]); }); for(let i=0;i<300;i++){ await p.waitForTimeout(250); if(await p.evaluate(()=>!!__va.V.autoJob)) break; }
  for(let i=0;i<1200;i++){ await p.waitForTimeout(500); if(await p.evaluate(()=>!__va.V.autoJob)) break; }
  const nkf=await p.evaluate(()=>__va.A.segs[0].cal.kf.filter(k=>k.auto).length); if(!nkf) console.log('UYARI: Bul kare bulamadı');
  // Bul'un başlattığı çevre hesabını durdur, kamerayı sil: yalnız oynatma önden hesaplasın
  await p.evaluate(()=>{ const s=__va.A.segs[0]; __va.camInval(s,(s.a+s.b)/2,(s.b-s.a)/2+1); });
  await p.waitForTimeout(1500);
  await p.evaluate(()=>{ __va.seek(0); }); await p.waitForTimeout(500);
  await p.evaluate(()=>{ document.querySelector('#va-play')?document.querySelector('#va-play').click():null; });
  const playing=await p.evaluate(()=>__va.P.playing); if(!playing) await p.keyboard.press('Space');
  const samp=[]; let dup=0;
  for(let i=0;i<Math.min(90,DUR-5);i++){ await p.waitForTimeout(1000); const r=await p.evaluate(()=>{ const s=__va.A.segs[0], st=__va.P.t; const q=__va.CAMQ.filter(j=>j.seg===s.id).map(j=>[+j.a.toFixed(1),+j.b.toFixed(1)]), jb=__va.V.camJob?[+__va.V.camJob.a.toFixed(1),+__va.V.camJob.b.toFixed(1)]:null;
      const cv=(__va.CAMS[__va.camKey(s)]||{cov:[]}).cov; return {t:+st.toFixed(1),ok:!!__va.camAt(s,st),playing:__va.P.playing,job:jb,q:q,kapsam:cv.map(c=>c[0].toFixed(0)+'-'+c[1].toFixed(0)).join(',')}; });
    const all=(r.job?[r.job]:[]).concat(r.q); for(let a=0;a<all.length;a++) for(let b=a+1;b<all.length;b++){ if(all[a][0]<all[b][1]-0.5&&all[b][0]<all[a][1]-0.5) dup++; }
    samp.push(r); if(!r.playing) break; }
  const late=samp.filter(r=>r.t>8&&!r.ok).length, n=samp.filter(r=>r.t>8).length;
  console.log('oynatma',samp.length,'sn; ilk 8 sn sonrası takip yok:',late+'/'+n,'; çakışan iş:',dup,'; hatalar',errs.length);
  console.log(samp.filter((r,i)=>i%10===0).map(r=>r.t+'sn '+(r.ok?'takip':'yok')+' kapsam '+r.kapsam).join('\n'));
  await app.close(); })();
