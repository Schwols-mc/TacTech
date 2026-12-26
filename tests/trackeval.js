// Kamera takibi ölçümü: bir video kesitinde "Sahayı otomatik bul" + bütün bölümün kamera hesabı, sonra verilen anlarda kamera (saha→görüntü)
// Kullanım: node trackeval.js <video> <çıktı.json> [anlar.json]   (ortam: EL=electron yolu, KP_MODEL=model dosyası)
const {_electron}=require('playwright'); const fs=require('fs'), cp=require('child_process'), path=require('path');
const VID=process.argv[2], OUT=process.argv[3], TIMES=process.argv[4]?JSON.parse(fs.readFileSync(process.argv[4],'utf8')):null;
const ROOT=path.join(__dirname,'..'), APP='/tmp/tt_app_eval', HOME='/tmp/tt_app_eval_h', EL=process.env.EL||'/tmp/el/node_modules/electron/dist/electron', MODEL=process.env.KP_MODEL||'/home/claude/models/tt_saha_kp_v3.onnx';
(async()=>{
  cp.execSync(`rm -rf ${APP} ${HOME} && mkdir -p ${APP} "${HOME}/.config/TacTech/models" && cd ${ROOT}/windows && cp main.js kpworker.js preload.js package.json ${APP}/ && ln -s ${ROOT}/windows/node_modules ${APP}/node_modules && ln -s ${MODEL} "${HOME}/.config/TacTech/models/tt_saha_kp_v3.onnx" && node prep.js >/dev/null && mv app ${APP}/app`);
  if(process.env.TT_HTML) fs.copyFileSync(process.env.TT_HTML, APP+'/app/index.html');
  // eğitilmiş (boyutu farklı) model denemesi: kopyadaki boyut denetimini o dosyaya uydur
  { const sz=fs.statSync(MODEL).size, mj=APP+'/main.js', t=fs.readFileSync(mj,'utf8'); if(!/size: \d+/.test(t)) throw new Error('main.js model boyutu bulunamadı'); fs.writeFileSync(mj,t.replace(/(const KP = \{[^}]*size: )\d+/,'$1'+sz)); }
  // KP_CACHE=klasör: model sonuçları karenin içeriğine göre saklanır (aynı kesit yeniden ölçülürken model beklenmez)
  if(process.env.KP_CACHE){ fs.mkdirSync(process.env.KP_CACHE,{recursive:true}); const wj=APP+'/kpworker.js', t=fs.readFileSync(wj,'utf8'), k="    const x = new Float32Array(3 * n);"; if(!t.includes(k)) throw new Error('kpworker.js değişmiş: önbellek yaması uymuyor');
    fs.writeFileSync(wj,t.replace(k,"    const cfn = "+JSON.stringify(process.env.KP_CACHE)+" + '/' + require('crypto').createHash('md5').update(d).digest('hex') + '.json';\n    if (fs.existsSync(cfn)) { say({ id: m.id, p: JSON.parse(fs.readFileSync(cfn)), ms: 300, ep: 'cpu' }); return; }\n"+k).replace("say({ id: m.id, p: peaks(r.t.data, Math.min(57, dm[1] - 1), dm[2], dm[3]), ms: r.ms, ep });","const pk = peaks(r.t.data, Math.min(57, dm[1] - 1), dm[2], dm[3]); fs.writeFileSync(cfn, JSON.stringify(pk)); say({ id: m.id, p: pk, ms: r.ms, ep });")); }
  const app=await _electron.launch({executablePath:EL,args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required',APP],env:Object.assign({},process.env,{HOME})});
  const errs=[]; const p=await app.firstWindow(); p.on('pageerror',e=>{ errs.push(e.message); }); await p.waitForTimeout(3000);
  const DUR=+cp.execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${VID}"`).toString();
  await p.evaluate(async(a)=>{ document.querySelectorAll('#splash,.splash,#tt-login').forEach(e=>e.remove());
    teamsSave([{id:'t1',name:'Test',players:[],updatedAt:1}],'own'); teamSetActive('t1'); const i=await window.tactechNative.va.allow(a.VID);
    const r=recPut('tactech_video_analyses_v1',{teamId:'t1',folderId:'',name:'Takip ölçümü',match:{},sources:[{id:'s1',path:a.VID,name:'k.mp4',dur:i.dur,w:i.w,h:i.h,size:i.size,color:0}],segs:[{id:'g1',k:'v',src:'s1',a:0,b:a.DUR,sp:1,tr:{t:'cut',d:.5},cal:{v:2,fl:105,fwid:68,kf:[]}}],exports:[]},'va');
    openScreen('video'); await __va.edit(r.id); __va.V.calEdit=true; __va.refresh(); },{VID,DUR});
  await p.waitForTimeout(800);
  if(process.env.TT_TRK) await p.evaluate((c)=>{ if(__va.TRK) Object.assign(__va.TRK,c); },JSON.parse(process.env.TT_TRK));
  // TT_SCAN=1: tek düğmeli taramayla (TT_TRK='{"par":2}' → aynı anda iki parça)
  const SCAN=!!process.env.TT_SCAN; let tScan=0; if(SCAN){ const ts=Date.now(); await p.evaluate(()=>{ __va.scanRun(); }); let k=0; for(let i=0;i<7200;i++){ await p.waitForTimeout(500); const q=await p.evaluate(()=>({on:!!__va.V.scan,j:(__va.V.scan&&__va.V.scan.jobs||[]).length,s:__va.scanStat(__va.A)})); k=Math.max(k,q.j); if(!q.on&&i>6){ console.log('tarama',JSON.stringify(q.s),'aynı anda en çok',k); break; } } tScan=(Date.now()-ts)/1000; }
  const t0=Date.now(); if(!SCAN) await p.evaluate(()=>{ __va.autoFind(__va.A.segs[0]); });
  await p.waitForTimeout(500); for(let i=0;i<3600;i++){ await p.waitForTimeout(1000); if(await p.evaluate(()=>!__va.V.autoJob)) break; }
  const tAuto=(Date.now()-t0)/1000;
  // otomatik bulmanın tetiklediği hesap bitsin, sonra bütün bölüm
  for(let i=0;i<3600;i++){ await p.waitForTimeout(1000); if(await p.evaluate(()=>!__va.V.camJob&&!__va.CAMQ.length)) break; }
  if(process.env.TT_FULLCAM) await p.evaluate(()=>{ const s=__va.A.segs[0]; __va.camInval?__va.camInval(s,(s.a+s.b)/2,(s.b-s.a)/2+1):null; });
  const t1=Date.now(); if(!SCAN) await p.evaluate(()=>__va.camWhole(__va.A.segs[0]));
  for(let i=0;i<3600;i++){ await p.waitForTimeout(1000); if(await p.evaluate(()=>!__va.V.camJob&&!__va.CAMQ.length)) break; }
  const tCam=SCAN?tScan:(Date.now()-t1)/1000;
  const res=await p.evaluate((T)=>{ const s=__va.A.segs[0], cal=s.cal, out={}; const ts=T||(()=>{ const a=[]; for(let t=0.25;t<s.b;t+=0.5) a.push(+t.toFixed(3)); return a; })();
    ts.forEach(t=>{ const F=__va.camAt(s,+t); out[(+t).toFixed(3)]=F?Array.from(F):null; });
    // ekranda görünen perspektif (takip yoksa anahtar kareler arası tahmin dahil) ve yalnız anahtar karelerle (takip hiç hesaplanmamışken) görünen
    const scr={}, kfo={}, cam=__va.CAMS[__va.camKey(s)]; ts.forEach(t=>{ const c=__va.calAt(s,+t); scr[(+t).toFixed(3)]=c?Array.from(c.F2I):null; });
    if(cam){ const keep={t:cam.t,r:cam.r,h:cam.h}; cam.t=[]; cam.r=[]; cam.h=[]; try{ ts.forEach(t=>{ const c=__va.calAt(s,+t); kfo[(+t).toFixed(3)]=c?Array.from(c.F2I):null; }); } finally{ Object.assign(cam,keep); } }
    // örnekler arası daha uzun boşlukta ara değer (karşılaştırma için)
    const F15={}, C15={}, g0=__va.TRK.gap; __va.TRK.gap=1.5; try{ ts.forEach(t=>{ const F=__va.camAt(s,+t), c=__va.calAt(s,+t); F15[(+t).toFixed(3)]=F?Array.from(F):null; C15[(+t).toFixed(3)]=c?Array.from(c.F2I):null; }); } finally{ __va.TRK.gap=g0; }
    return {F:out, C:scr, K:kfo, F15:F15, C15:C15, last:__va.V.autoLast, kf:cal.kf.filter(k=>k.auto).map(k=>k.s), S:((c)=>c?c.t.map((t,i)=>[t,c.r[i]]):[])(cam), log:__va.TRK.log||undefined, dim:[cal.fl,cal.fwid], fc:(__va.A.sources[0]||{}).fc||null, est:(__va.A.sources[0]||{}).fcEst||null, stats:__va.TRKS?Object.assign({},__va.TRKS):null}; },TIMES);
  res.tAuto=tAuto; res.tCam=tCam; res.errors=errs;
  fs.writeFileSync(OUT,JSON.stringify(res)); console.log('bitti', path.basename(VID), 'otomatik', tAuto.toFixed(0)+'sn', 'kamera', tCam.toFixed(0)+'sn', 'model kareleri', res.kf.length, 'hatalar', errs.length);
  await app.close();
})().catch(e=>{ console.log('TEST HATASI',e); process.exit(1); });
