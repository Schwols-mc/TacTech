// Ortak test düzeneği: Windows uygulamasını (main.js + preload + kpworker) Linux'ta Electron ile açar.
// Ortam: EL (electron yolu), KP_MODEL (saha modeli), TT_VID_* (test videoları). Bağımlılık: playwright (NODE_PATH ile).
const fs=require('fs'), cp=require('child_process'), path=require('path');
const ROOT=path.join(__dirname,'..'), EL=process.env.EL||'/tmp/el/node_modules/electron/dist/electron', MODEL=process.env.KP_MODEL||'/home/claude/models/tt_saha_kp_v3.onnx';
function prepApp(name,withModel){ const APP='/tmp/tt_'+name, HOME='/tmp/tt_'+name+'_h';
  cp.execSync(`rm -rf ${APP} ${HOME} && mkdir -p ${APP} "${HOME}/.config/TacTech/models" && cd ${ROOT}/windows && cp main.js kpworker.js preload.js package.json ${APP}/ && ln -s ${ROOT}/windows/node_modules ${APP}/node_modules && node prep.js >/dev/null && mv app ${APP}/app`);
  // TT_PAR=2: tarama aynı anda iki parça (az çekirdekli makinede kendiliğinden tek parça olur); TT_WK=0: arka plan işçisi kapalı, hesap pencerenin içinde
  if(process.env.TT_PAR||process.env.TT_WK==='0'){ const f=APP+'/app/index.html', t=fs.readFileSync(f,'utf8'), k='var TRK={wait:1,'; if(t.split(k).length!==2) throw new Error('TRK bulunamadı'); fs.writeFileSync(f,t.replace(k,k+(process.env.TT_PAR?'par:'+(+process.env.TT_PAR)+',':'')+(process.env.TT_WK==='0'?'wk:false,':''))); }
  if(withModel) fs.symlinkSync(MODEL, HOME+'/.config/TacTech/models/'+path.basename(MODEL));
  return {APP,HOME}; }
async function launch(_electron,env,APP,HOME){ return _electron.launch({executablePath:EL,args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required',APP],env:Object.assign({},process.env,{HOME,TT_KM_FAKE:'yok'},env||{})}); }
async function openAnalysis(p,VID){ const DUR=+cp.execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${VID}"`).toString();
  await p.evaluate(async(a)=>{ document.querySelectorAll('#splash,.splash,#tt-login').forEach(e=>e.remove());
    teamsSave([{id:'t1',name:'Test',players:[],updatedAt:1}],'own'); teamSetActive('t1'); const i=await window.tactechNative.va.allow(a.VID);
    const r=recPut('tactech_video_analyses_v1',{teamId:'t1',folderId:'',name:'Test',match:{},sources:[{id:'s1',path:a.VID,name:'t.mp4',dur:i.dur,w:i.w,h:i.h,size:i.size,color:0}],segs:[{id:'g1',k:'v',src:'s1',a:0,b:a.DUR,sp:1,tr:{t:'cut',d:.5},cal:{v:2,fl:105,fwid:68,kf:[]}}],exports:[]},'va');
    openScreen('video'); await __va.edit(r.id); __va.V.calEdit=true; __va.refresh(); },{VID,DUR});
  await p.waitForTimeout(800); return DUR; }
async function waitIdle(p,maxS){ for(let i=0;i<(maxS||3600);i++){ await p.waitForTimeout(1000); if(await p.evaluate(()=>!__va.V.scan&&!__va.V.autoJob&&!__va.V.camJob&&!__va.CAMQ.length)) return true; } return false; }
// model yanıtlarını karenin içeriğine göre saklar (aynı kesit yeniden çalıştırılırken model beklenmez); TT_KP_MS: saklanan yanıt için taklit süre; TT_KP_BOS=1: saklanmamış karede model çalıştırılmaz, boş yanıt döner (yalnız hız ölçümü)
function kpCache(APP,dir){ fs.mkdirSync(dir,{recursive:true}); const wj=APP+'/kpworker.js', t=fs.readFileSync(wj,'utf8'), k="    const x = new Float32Array(3 * n);"; if(!t.includes(k)) throw new Error('kpworker.js değişmiş: önbellek yaması uymuyor'); const ms=+process.env.TT_KP_MS||0;
  fs.writeFileSync(wj,t.replace(k,"    const cfn = "+JSON.stringify(dir)+" + '/' + require('crypto').createHash('md5').update(d).digest('hex') + '.json';\n    if (fs.existsSync(cfn)) { "+(ms?"await new Promise(r => setTimeout(r, "+ms+")); ":"")+"say({ id: m.id, p: JSON.parse(fs.readFileSync(cfn)), ms: 300, ep: 'cpu' }); return; }\n"+(process.env.TT_KP_BOS?"    { await new Promise(r => setTimeout(r, "+(ms||100)+")); say({ id: m.id, p: Array.from({ length: 57 }, () => [0, 0, 0]), ms: 100, ep: 'cpu' }); return; }\n":"")+k).replace("say({ id: m.id, p: peaks(r.t.data, Math.min(57, dm[1] - 1), dm[2], dm[3]), ms: r.ms, ep });","const pk = peaks(r.t.data, Math.min(57, dm[1] - 1), dm[2], dm[3]); fs.writeFileSync(cfn, JSON.stringify(pk)); say({ id: m.id, p: pk, ms: r.ms, ep });")); }
module.exports={ROOT,EL,MODEL,prepApp,launch,openAnalysis,waitIdle,kpCache};
