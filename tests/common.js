// Ortak test düzeneği: Windows uygulamasını (main.js + preload + kpworker) Linux'ta Electron ile açar.
// Ortam: EL (electron yolu), KP_MODEL (saha modeli), TT_VID_* (test videoları). Bağımlılık: playwright (NODE_PATH ile).
const fs=require('fs'), cp=require('child_process'), path=require('path');
const ROOT=path.join(__dirname,'..'), EL=process.env.EL||'/tmp/el/node_modules/electron/dist/electron', MODEL=process.env.KP_MODEL||'/home/claude/models/tt_saha_kp_v3.onnx';
function prepApp(name,withModel){ const APP='/tmp/tt_'+name, HOME='/tmp/tt_'+name+'_h';
  cp.execSync(`rm -rf ${APP} ${HOME} && mkdir -p ${APP} "${HOME}/.config/TacTech/models" && cd ${ROOT}/windows && cp main.js kpworker.js preload.js package.json ${APP}/ && ln -s ${ROOT}/windows/node_modules ${APP}/node_modules && node prep.js >/dev/null && mv app ${APP}/app`);
  if(withModel) fs.symlinkSync(MODEL, HOME+'/.config/TacTech/models/'+path.basename(MODEL));
  return {APP,HOME}; }
async function launch(_electron,env,APP,HOME){ return _electron.launch({executablePath:EL,args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required',APP],env:Object.assign({},process.env,{HOME},env||{})}); }
async function openAnalysis(p,VID){ const DUR=+cp.execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${VID}"`).toString();
  await p.evaluate(async(a)=>{ document.querySelectorAll('#splash,.splash,#tt-login').forEach(e=>e.remove());
    teamsSave([{id:'t1',name:'Test',players:[],updatedAt:1}],'own'); teamSetActive('t1'); const i=await window.tactechNative.va.allow(a.VID);
    const r=recPut('tactech_video_analyses_v1',{teamId:'t1',folderId:'',name:'Test',match:{},sources:[{id:'s1',path:a.VID,name:'t.mp4',dur:i.dur,w:i.w,h:i.h,size:i.size,color:0}],segs:[{id:'g1',k:'v',src:'s1',a:0,b:a.DUR,sp:1,tr:{t:'cut',d:.5},cal:{v:2,fl:105,fwid:68,kf:[]}}],exports:[]},'va');
    openScreen('video'); await __va.edit(r.id); __va.V.calEdit=true; __va.refresh(); },{VID,DUR});
  await p.waitForTimeout(800); return DUR; }
async function waitIdle(p,maxS){ for(let i=0;i<(maxS||3600);i++){ await p.waitForTimeout(1000); if(await p.evaluate(()=>!__va.V.scan&&!__va.V.autoJob&&!__va.V.camJob&&!__va.CAMQ.length)) return true; } return false; }
module.exports={ROOT,EL,MODEL,prepApp,launch,openAnalysis,waitIdle};
