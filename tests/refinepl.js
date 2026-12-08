// Çizgi oturtma birim testi (uygulama içinde): bilinen bir sahayı çizip bozulmuş başlangıçtan geri bulmalı
const {_electron}=require('playwright'); const C=require('./common');
(async()=>{ const {APP,HOME}=C.prepApp('refinepl',false); const b=await C.launch(_electron,{},APP,HOME); const p=await b.firstWindow(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.waitForTimeout(2500);
  const r=await p.evaluate(async()=>{ const ok=await __va.cvLoad(); if(!ok) return {err:'cv yok'}; const cv=__va.CV.cv, TW=640, TH=360, AR=16/9;
    // gerçek kamera: saha→görüntü (normalize). Saha çizgilerini yeşil zemine beyaz çiz
    // sahayı görüntüye yerleştiren gerçek dönüşüm: saha köşeleri → görüntüde bir yamuk (normalize koordinat)
    const Q=[[70,90],[570,90],[700,345],[-60,345]].map(q=>[q[0]/TW*AR,q[1]/TH]), sm0=cv.matFromArray(4,1,cv.CV_32FC2,[0,0,105,0,105,68,0,68]), dm0=cv.matFromArray(4,1,cv.CV_32FC2,[].concat(...Q)), M=cv.getPerspectiveTransform(sm0,dm0), F=Array.from(M.data64F); sm0.delete(); dm0.delete(); M.delete();
    const c=document.createElement('canvas'); c.width=TW; c.height=TH; const x=c.getContext('2d'); x.fillStyle='#3d7a2f'; x.fillRect(0,0,TW,TH); x.strokeStyle='#f4f4f0'; x.lineWidth=2;
    const pj=(X,Y)=>{ const w=F[6]*X+F[7]*Y+F[8]; return [(F[0]*X+F[1]*Y+F[2])/w/AR*TW,(F[3]*X+F[4]*Y+F[5])/w*TH]; };
    const seg=(a,b)=>{ x.beginPath(); for(let i=0;i<=40;i++){ const q=pj(a[0]+(b[0]-a[0])*i/40,a[1]+(b[1]-a[1])*i/40); i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]); } x.stroke(); };
    x.lineWidth=2; seg([0,0],[105,0]); seg([0,68],[105,68]); seg([0,0],[0,68]); seg([105,0],[105,68]); seg([52.5,0],[52.5,68]); seg([0,13.84],[16.5,13.84]); seg([16.5,13.84],[16.5,54.16]); seg([16.5,54.16],[0,54.16]); seg([105,13.84],[88.5,13.84]); seg([88.5,13.84],[88.5,54.16]); seg([88.5,54.16],[105,54.16]);
    const im=x.getImageData(0,0,TW,TH), rgba=cv.matFromImageData(im), g=new cv.Mat(); cv.cvtColor(rgba,g,cv.COLOR_RGBA2GRAY); const L=__va.lineMaps(cv,g,rgba);
    const H=[1.006,0.004,0.012, -0.003,1.005,0.010, 0.004,-0.002,1]; const mm=(a,b)=>{ const o=[]; for(let i=0;i<3;i++) for(let j=0;j<3;j++){ let s=0; for(let k=0;k<3;k++) s+=a[i*3+k]*b[k*3+j]; o.push(s); } return o; };
    const F0=mm(H,F), cal={fl:105,fwid:68}, F1=__va.refinePL(L.resp,F0,cal);
    const err=(G)=>{ let s=0,n=0; for(let X=0;X<=105;X+=15) for(let Y=0;Y<=68;Y+=17){ const a=pj(X,Y), w=G[6]*X+G[7]*Y+G[8], b=[(G[0]*X+G[1]*Y+G[2])/w/AR*TW,(G[3]*X+G[4]*Y+G[5])/w*TH]; s+=Math.hypot(a[0]-b[0],a[1]-b[1]); n++; } return s/n; };
    const out={önce:err(F0),sonra:F1?err(F1):null}; L.dt.delete(); L.resp.delete(); L.sm.delete(); rgba.delete(); g.delete(); return out; });
  console.log('oturtma (piksel hata):',JSON.stringify(r),'errors',JSON.stringify(errs)); await b.close();
  if(r.err||r.sonra==null||!(r.sonra<1.5&&r.sonra<r.önce/4)||errs.length) process.exit(1);
})().catch(e=>{ console.log('TEST HATASI',e); process.exit(1); });
