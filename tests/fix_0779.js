// 0.7.7.9: (1) yapay zekâ maskesi saydamlıktan okunur, kırmızı kanaldaki geniş hale halkayı silmez;
// (2) Google'ın asıl hata yanıtı Hesap ve Ayarlar'a taşınacak biçimde ayıklanır. Kod index.html'den alınıp sahte maskeyle çalıştırılır.
// Kullanım: node tests/fix_0779.js   (TT_HTML=başka index.html ile dener)
const fs=require('fs'), path=require('path'); const s=fs.readFileSync(process.env.TT_HTML||path.join(__dirname,'..','index.html'),'utf8');
let bad=0; const ok=(n,c,x)=>{ if(!c) bad++; console.log((c?'tamam ':'HATA ')+n+' '+(x===undefined?'':x)); };
const a=s.indexOf('  function aiOne(img)'), b=s.indexOf('  function aiPump(live)'); const src=s.slice(a,b);
const N=256;
function run(paint){ const d=new Uint8ClampedArray(N*N*4); for(let y=0;y<N;y++) for(let x=0;x<N;x++) d.set(paint(x,y),(y*N+x)*4);
  const ctx={drawImage(){},getImageData:()=>({data:d}),putImageData(){}}; const document={createElement:()=>({getContext:()=>ctx})};
  const AI={cb:null,seg:{send(){ return Promise.resolve().then(()=>{ const f=AI.cb; f({segmentationMask:{}}); }); }}};
  return new Function('AI','document','setTimeout','clearTimeout',src+';return aiOne({});')(AI,document,()=>0,()=>{}).then(m=>{ if(!m) return null; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>127) n++; return n/(N*N); }); }
const inP=(x,y,m)=>x>=108-m&&x<148+m&&y>=60-m&&y<200+m, oyuncu=40*140/(N*N);
(async()=>{
  const near=v=>v!=null&&Math.abs(v-oyuncu)<0.01;
  let v=await run((x,y)=>[inP(x,y,45)?255:0,0,0,inP(x,y,0)?255:0]); ok('kırmızıda hale, saydamlık sıkı',near(v),v);
  v=await run((x,y)=>[inP(x,y,0)?255:0,0,0,255]); ok('yalnız kırmızı kanal',near(v),v);
  v=await run((x,y)=>[255,255,255,inP(x,y,0)?255:0]); ok('beyaz + saydamlık',near(v),v);
  v=await run(()=>[255,0,0,255]); ok('bütün kare oyuncu → güvenilmez (null)',v===null,v);
  const i=s.indexOf('  function apiDetail(r)'); if(i<0){ ok('apiDetail var',false); }
  else { const f=new Function(s.slice(i,s.indexOf('\n',i))+';return apiDetail;')();
    ok('yenileme hatası',f({error:'reauth: invalid_grant: Token has been expired or revoked.'})==='invalid_grant: Token has been expired or revoked.');
    ok('Drive hatası',f({text:'{"error":{"code":403,"message":"Quota exceeded"}}'})==='Quota exceeded');
    ok('bozuk yanıt',f({text:'<html>'})===''); }
  console.log(bad?'SONUÇ: '+bad+' hata':'SONUÇ: hepsi tamam'); process.exit(bad?1:0);
})();
