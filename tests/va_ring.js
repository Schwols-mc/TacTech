// Video Analiz: oyuncu etiketinin zemin halkası oyuncunun arkasından geçmeli (zemine konmuş gibi).
// Yapay kare: çim zemin + koyu "oyuncu". Oyuncunun ayakları halkanın ön yarısına taşsa da halka oyuncunun üstünde
// görünmemeli; ayağın altındaki ve oyuncunun yanındaki halka görünür kalmalı. Video ve model gerekmez.
// Kullanım: NODE_PATH=/opt/el/node_modules EL=/opt/el/node_modules/electron/dist/electron xvfb-run -a node tests/va_ring.js
const {_electron}=require('playwright'); const {prepApp,launch}=require('./common');
(async()=>{
  const {APP,HOME}=prepApp('varing',false); if(process.env.TT_HTML) require('fs').copyFileSync(process.env.TT_HTML, APP+'/app/index.html');
  const app=await launch(_electron,{},APP,HOME);
  const p=await app.firstWindow(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.waitForTimeout(2500);
  const res=await p.evaluate(()=>{
    const W=1280,H=720,cx=640,cy=432,rx=24,ry=24*0.36;
    // feetY: oyuncunun en alt pikseli; fill: halka dolgusu
    let say=0; // her senaryo ayrı etiket: kareler arası yumuşatma önceki senaryonun maskesini karıştırmasın
    const run=(feetY,fill,occl)=>{ const id='t'+(++say);
      const fr=document.createElement('canvas'); fr.width=W; fr.height=H; const f=fr.getContext('2d');
      f.fillStyle='rgb(60,140,60)'; f.fillRect(0,0,W,H); f.fillStyle='#222'; f.fillRect(632,cy-85,16,feetY-(cy-85));
      const an={segs:[{id:'g1',k:'v',a:0,b:10,sp:1,cal:{kf:[]}}],draws:[{id,type:'tag',seg:'g1',col:'#ffdd57',s0:0,s1:10,ain:'none',aout:'none',
        kf:[{s:0,x:cx/W,y:cy/H}],size:2,parts:{ring:1,light:0,name:0,view:0},fill:fill||'none',occl:occl||'grass',sens:0.5}]};
      const o=document.createElement('canvas'); o.width=W; o.height=H; const c=o.getContext('2d');
      __va.drawLayer(c,W,H,1,fr,{sel:null,still:true},an);
      const D=c.getImageData(0,0,W,H).data;
      const box=(x0,x1,y0,y1)=>{ let s=0,n=0; for(let y=Math.round(y0);y<=Math.round(y1);y++) for(let x=x0;x<=x1;x++){ s+=D[(y*W+x)*4+3]; n++; } return Math.round(s/n); };
      return {
        arkaOyuncuUstu: box(635,645,cy-ry-2,cy-ry+2),   // arka yarı, oyuncunun üstü → silinmeli
        arkaYan:        box(656,666,cy-ry,cy-1),        // arka yarı, oyuncunun yanı → görünür
        onOyuncuUstu:   box(635,645,cy+ry-2,cy+ry+2),   // ön yarı, oyuncunun önündeki kısım
        onYan:          box(656,666,cy+1,cy+ry),        // ön yarı, oyuncunun yanı → görünür
        oyuncuGovde:    box(635,645,cy-60,cy-20) };     // halkanın parıltısı gövdeye taşmamalı
    };
    return {ayakAsagida:run(cy+ry+4), ayakMerkezde:run(cy), dolguAyakAsagida:run(cy+ry+4,'half'), kapali:run(cy+ry+4,'none','none')};
  });
  const A=res.ayakAsagida, B=res.ayakMerkezde, F=res.dolguAyakAsagida, K=res.kapali;
  const ok={
    'ayak aşağıda: arka yarı oyuncunun arkasında': A.arkaOyuncuUstu<8,
    'ayak aşağıda: ön yarı oyuncunun üstünde değil': A.onOyuncuUstu<8,
    'ayak aşağıda: yanlarda halka görünür': A.arkaYan>30&&A.onYan>30,
    'ayak merkezde: ön yarı ayağın önünde görünür': B.onOyuncuUstu>30,
    'ayak merkezde: arka yarı oyuncunun arkasında': B.arkaOyuncuUstu<8,
    'dolgu: oyuncunun üstünde değil': F.onOyuncuUstu<8&&F.arkaOyuncuUstu<8,
    'dolgu: yanlarda görünür': F.onYan>30,
    'parıltı gövdeye taşmıyor': A.oyuncuGovde<8,
    'Kapalı modu değişmedi (halka oyuncunun üstünde)': K.onOyuncuUstu>30&&K.arkaOyuncuUstu>30,
    'sayfa hatası yok': !errs.length };
  console.log(JSON.stringify(res)); Object.keys(ok).forEach(k=>console.log((ok[k]?'✓ ':'✗ ')+k)); if(errs.length) console.log(errs);
  const all=Object.values(ok).every(Boolean); console.log(all?'SONUÇ: hepsi tamam':'SONUÇ: HATA');
  await app.close(); process.exit(all?0:1);
})().catch(e=>{ console.log('TEST HATASI',e); process.exit(1); });
