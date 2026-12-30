const { app, BrowserWindow, Menu, shell, ipcMain, net, safeStorage, protocol, dialog } = require('electron');
const { Readable } = require('stream');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');


// ---- Transfermarkt köprüsü ----
// Uygulama sayfası tarayıcı kısıtlaması (CORS) yüzünden Transfermarkt'a doğrudan erişemez.
// İstekler burada, kullanıcının kendi bağlantısıyla, sınırlı hızda ve sadece izinli adreslere atılır.
const TM_HOSTS = ['www.transfermarkt.com.tr', 'img.a.transfermarkt.technology', 'tmssl.akamaized.net'];
let tmQueue = Promise.resolve();
let tmLast = 0;
const TM_GAP_MS = 350; // istekler arası en az bekleme (siteyi yormamak için)
function chromeUA() { return app.userAgentFallback.replace(/\s*Electron\/\S+/i, '').replace(/\s*tactech\/\S+/i, ''); }
async function tmFetchOnce(url, binary) {
  let u;
  try { u = new URL(url); } catch (e) { return { ok: false, error: 'Geçersiz adres' }; }
  if (u.protocol !== 'https:' || !TM_HOSTS.includes(u.hostname)) return { ok: false, error: 'İzin verilmeyen adres' };
  const wait = TM_GAP_MS - (Date.now() - tmLast);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  tmLast = Date.now();
  const res = await net.fetch(url, { headers: {
    'User-Agent': chromeUA(),
    'Accept': binary ? 'image/avif,image/webp,image/png,image/*,*/*;q=0.8' : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8'
  } });
  if (!res.ok) return { ok: false, status: res.status, error: 'HTTP ' + res.status };
  if (binary) {
    const buf = Buffer.from(await res.arrayBuffer());
    const type = res.headers.get('content-type') || 'image/png';
    return { ok: true, dataUrl: 'data:' + type + ';base64,' + buf.toString('base64') };
  }
  return { ok: true, status: res.status, text: await res.text() };
}
// Transfermarkt doğrudan isteklere bot kontrol sayfası gönderiyor: sayfalar gizli, gerçek bir tarayıcı penceresinde açılır,
// doğrulama kendiliğinden geçer ve hazır sayfanın HTML'i döndürülür. Resimler eskisi gibi doğrudan indirilir.
let tmWin = null, mainWin = null;
function tmReadyJs(target) {
  return "(function(){try{if(document.readyState!=='complete')return '';if(window.__ttOld)return '';var ok=document.querySelector('a[href*=\"/profil/spieler/\"],a[href*=\"/startseite/verein/\"],table.items,.data-header,.info-table,.vereinsfarbe,form[action*=\"schnellsuche\"],.fiksturListesiTable,span[id$=\"lblTarih\"],a[href*=\"kulupI\"],a[href*=\"kulupi\"]');return ok?document.documentElement.outerHTML:'';}catch(e){return '';}})()";
}
function tmWindow() {
  if (tmWin && !tmWin.isDestroyed()) return tmWin;
  tmWin = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { partition: 'persist:tm', javascript: true, images: false, contextIsolation: true, nodeIntegration: false, sandbox: true } });
  tmWin.webContents.setUserAgent(chromeUA());
  tmWin.webContents.setAudioMuted(true);
  tmWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  tmWin.on('closed', () => { tmWin = null; });
  return tmWin;
}
// TFF kulüp sayfası gibi sonuçları bir düğmeyle (form gönderimiyle) gelen sayfalar için:
// sayfa yüklenince alanlar doldurulur, düğmeye basılır ve gelen yeni sayfa okunur
function tmSubmitJs(form) {
  return "(function(f){try{var F=document.forms[0];if(!F)return 0;var c=null;for(var k in f){if(k==='__click'){c=f[k];continue;}var e=F.elements[k];if(e&&!e.tagName&&e.length)e=e[0];if(!e||e.type==='submit'){e=document.createElement('input');e.type='hidden';e.name=k;F.appendChild(e);}e.value=String(f[k]);}window.__ttOld=1;var b=c&&F.elements[c];if(b&&!b.tagName&&b.length)b=b[0];if(b&&b.click)b.click();else F.submit();return 1;}catch(x){return 0;}})(" + JSON.stringify(form) + ")";
}
function tmFormOk(form) {
  if (!form) return true;
  if (typeof form !== 'object' || Array.isArray(form)) return false;
  const ks = Object.keys(form); if (ks.length > 40) return false;
  return ks.every(k => typeof k === 'string' && k.length < 200 && ['string', 'number'].indexOf(typeof form[k]) >= 0 && String(form[k]).length < 400);
}
async function tmFetchPage(url, form) {
  let u;
  try { u = new URL(url); } catch (e) { return { ok: false, error: 'Geçersiz adres' }; }
  if (u.protocol !== 'https:' || ['www.transfermarkt.com.tr','www.tff.org'].indexOf(u.hostname) < 0) return { ok: false, error: 'İzin verilmeyen adres' };
  const w = tmWindow();
  // Eski sayfayı işaretle: yeni sayfa yüklenene kadar eski içerik okunmaz
  if (w.webContents.getURL()) { try { await Promise.race([w.webContents.executeJavaScript('window.__ttOld=1', true), new Promise(r => setTimeout(r, 1500))]); } catch (e) {} }
  if (!tmFormOk(form)) return { ok: false, error: 'Geçersiz form' };
  if (form && u.hostname !== 'www.tff.org') return { ok: false, error: 'İzin verilmeyen adres' };
  try { w.webContents.loadURL(url).catch(() => {}); } catch (e) {}
  let t0 = Date.now(), pending = form || null;
  while (Date.now() - t0 < 25000) {
    await new Promise(r => setTimeout(r, 700));
    if (w.isDestroyed()) return { ok: false, error: 'Pencere kapandı' };
    try { const html = await w.webContents.executeJavaScript(tmReadyJs(url), true);
      if (html) {
        if (!pending) return { ok: true, status: 200, text: html };
        const js = tmSubmitJs(pending); pending = null; t0 = Date.now();
        let ok = 1; try { ok = await Promise.race([w.webContents.executeJavaScript(js, true), new Promise(r => setTimeout(() => r(1), 3000))]); } catch (e) { ok = 1; } // gönderim sayfayı değiştirirken yanıt kaybolabilir
        if (!ok) return { ok: false, error: 'Sayfadaki form gönderilemedi' };
      } } catch (e) {}
  }
  try { const html = await w.webContents.executeJavaScript("document.documentElement?document.documentElement.outerHTML:''", true); if (html) return { ok: true, status: 200, text: html }; } catch (e) {}
  return { ok: false, error: 'Sayfa yüklenemedi' };
}
ipcMain.handle('tm-fetch', (e, url, binary, form) => {
  const job = tmQueue.then(() => (binary ? tmFetchOnce(String(url), true) : tmFetchPage(String(url), form || null))).catch(err => ({ ok: false, error: String(err && err.message || err) }));
  tmQueue = job.then(() => {}, () => {});
  return job;
});


// ---- Google ile giriş + Drive (Windows) ----
// Giriş sistem tarayıcısında yapılır (Google gömülü pencerelerde girişe izin vermiyor).
// Dönüş adresi bu bilgisayardaki geçici bir yerel sunucudur (127.0.0.1). Yenileme anahtarı şifreli saklanır.
// Değerler depoda tutulmaz: GitHub Actions derlerken GOOGLE_DESKTOP_CLIENT_ID / _SECRET gizli değişkenlerinden yazar
const G_CLIENT_ID = '__G_DESKTOP_CLIENT_ID__';
const G_CLIENT_SECRET = '__G_DESKTOP_CLIENT_SECRET__';
// drive.file: yalnızca TacTech'in oluşturduğu dosyalar (analiz videoları); kullanıcının diğer Drive dosyalarına erişilmez
const G_SCOPES = 'openid email profile https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/drive.file';
const G_FILE = () => path.join(app.getPath('userData'), 'google-auth.bin');
let gTok = null; // { access_token, expires_at, refresh_token, user }
function gSave(){ try{ const raw=JSON.stringify({refresh_token:gTok.refresh_token,user:gTok.user,scope:gTok.scope||''}); const buf=safeStorage.isEncryptionAvailable()?safeStorage.encryptString(raw):Buffer.from(raw); fs.writeFileSync(G_FILE(),buf); }catch(e){} }
function gLoad(){ if(gTok) return gTok; try{ const buf=fs.readFileSync(G_FILE()); const raw=safeStorage.isEncryptionAvailable()?safeStorage.decryptString(buf):buf.toString(); const o=JSON.parse(raw); if(o.refresh_token) gTok={refresh_token:o.refresh_token,user:o.user,scope:o.scope||'',access_token:null,expires_at:0}; }catch(e){} return gTok; }
function b64url(b){ return b.toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function userFromIdToken(t){ try{ const p=JSON.parse(Buffer.from(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString()); return {email:p.email||'',name:p.name||'',picture:p.picture||''}; }catch(e){ return {email:'',name:'',picture:''}; } }
async function gTokenRequest(params){
  const res=await net.fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params).toString()});
  let j={}; try{ j=await res.json(); }catch(e){} if(!res.ok) throw new Error([j.error,j.error_description].filter(Boolean).join(': ')||('HTTP '+res.status)); return j; /* ör. "invalid_grant: Token has been expired or revoked." — kod ve açıklama birlikte, teşhis için */
}
function gSignIn(){
  if(G_CLIENT_ID.indexOf('__')===0) return Promise.resolve({ok:false,error:'Bu sürümde Google giriş bilgileri yok'});
  return new Promise((resolve)=>{
    const verifier=b64url(crypto.randomBytes(32)), challenge=b64url(crypto.createHash('sha256').update(verifier).digest()), state=b64url(crypto.randomBytes(16));
    let done=false;
    const server=http.createServer(async (req,res)=>{
      const u=new URL(req.url,'http://127.0.0.1'); if(u.pathname!=='/'){ res.writeHead(404); res.end(); return; }
      const code=u.searchParams.get('code'), st=u.searchParams.get('state'), err=u.searchParams.get('error');
      const page=(msg)=>{ res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); res.end('<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif;background:#0f1a10;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h2 style="color:#7fff5a">TacTech</h2><p>'+msg+'</p></div></body>'); };
      if(err||!code||st!==state){ page('Giriş tamamlanamadı. Uygulamaya dönüp tekrar deneyebilirsin.'); finish({ok:false,error:err||'iptal'}); return; }
      try{
        const j=await gTokenRequest({code,client_id:G_CLIENT_ID,client_secret:G_CLIENT_SECRET,redirect_uri:'http://127.0.0.1:'+server.address().port,grant_type:'authorization_code',code_verifier:verifier});
        gTok={access_token:j.access_token,expires_at:Date.now()+(j.expires_in-60)*1000,refresh_token:j.refresh_token||(gLoad()&&gLoad().refresh_token),user:userFromIdToken(j.id_token||''),scope:j.scope||''};
        gSave(); page('Giriş tamam. Bu sekmeyi kapatıp TacTech\'e dönebilirsin.');
        finish({ok:true,user:gTok.user});
        const w=mainWin; if(w&&!w.isDestroyed()){ if(w.isMinimized()) w.restore(); w.focus(); }
      }catch(e){ page('Giriş tamamlanamadı: '+String(e.message||e)); finish({ok:false,error:String(e.message||e)}); }
    });
    const finish=(r)=>{ if(done) return; done=true; clearTimeout(to); setTimeout(()=>server.close(),500); resolve(r); };
    const to=setTimeout(()=>finish({ok:false,error:'zaman aşımı'}),5*60*1000);
    server.listen(0,'127.0.0.1',()=>{
      const port=server.address().port;
      const url='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:G_CLIENT_ID,redirect_uri:'http://127.0.0.1:'+port,response_type:'code',scope:G_SCOPES,code_challenge:challenge,code_challenge_method:'S256',state,access_type:'offline',prompt:'consent select_account'}).toString();
      shell.openExternal(url);
    });
  });
}
async function gAccessToken(){
  const t=gLoad(); if(!t||!t.refresh_token) return null;
  if(t.access_token && Date.now()<t.expires_at) return t.access_token;
  const j=await gTokenRequest({client_id:G_CLIENT_ID,client_secret:G_CLIENT_SECRET,refresh_token:t.refresh_token,grant_type:'refresh_token'});
  t.access_token=j.access_token; t.expires_at=Date.now()+(j.expires_in-60)*1000; if(j.scope&&j.scope!==t.scope){ t.scope=j.scope; gTok=t; gSave(); } return t.access_token;
}
ipcMain.handle('g-signin', ()=>gSignIn());
// ---- Drive'a analiz videosu gönderme (parça parça, kesilirse kaldığı yerden) ----
// Test: paketlenmemiş uygulamada TT_DRIVE_TEST yerel sahte Drive sunucusunu gösterir (gerçek uygulamada etkisiz)
const DRV_TEST = (!app.isPackaged && /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.TT_DRIVE_TEST || '')) ? process.env.TT_DRIVE_TEST : '';
const DRV = DRV_TEST || 'https://www.googleapis.com';
const dFolders = new Map(), dCancel = new Set();
async function gHasDriveFile(){ if(DRV_TEST) return true; const t=gLoad(); if(!t||!t.refresh_token) return false; if(!t.scope){ try{ t.access_token=null; await gAccessToken(); }catch(e){} } return /drive\.file/.test(gLoad().scope||''); }
async function dFetch(url, o){ o=o||{}; const tok=DRV_TEST?'test':await gAccessToken(); if(!tok){ const e=new Error('Google ile giriş yapılmamış'); e.auth=true; throw e; }
  return net.fetch(url,{method:o.method||'GET',headers:Object.assign({},o.headers||{},{Authorization:'Bearer '+tok}),body:o.body}); }
async function dJson(r){ let j={}; try{ j=await r.json(); }catch(e){} if(!r.ok){ const e=new Error((j.error&&j.error.message)||('Drive hatası ('+r.status+')')); e.status=r.status; if(r.status===401||r.status===403) e.auth=true; throw e; } return j; }
function dq(s){ return String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'"); }
async function dFolder(names){ let parent='root'; for(const nm0 of names){ const nm=vaSafeName(nm0,'Klasör'), key=parent+'/'+nm; if(dFolders.has(key)){ parent=dFolders.get(key); continue; }
    const q="name='"+dq(nm)+"' and mimeType='application/vnd.google-apps.folder' and '"+parent+"' in parents and trashed=false";
    let j=await dJson(await dFetch(DRV+'/drive/v3/files?fields=files(id)&q='+encodeURIComponent(q))); let id=j.files&&j.files[0]&&j.files[0].id;
    if(!id){ j=await dJson(await dFetch(DRV+'/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:nm,mimeType:'application/vnd.google-apps.folder',parents:[parent]})})); id=j.id; }
    dFolders.set(key,id); parent=id; } return parent; }
const dMime = (p) => { const e=path.extname(p).toLowerCase(); return VA_ATYPE[e]||(e==='.json'?'application/json':e==='.webm'?'video/webm':e==='.mkv'?'video/x-matroska':e==='.avi'?'video/x-msvideo':e==='.mov'?'video/quicktime':'video/mp4'); };
const sleep = (ms) => new Promise(r=>setTimeout(r,ms));
// jobId: iptal ve ilerleme için; folders: ['TacTech','Video Analiz','Takım', …]
ipcMain.handle('va-drive-upload', async (e, jobId, p, folders, name) => {
  try{
    if(!(await gHasDriveFile())) return {ok:false,needAuth:true};
    if(!vaIsOk(p)) return {ok:false,error:'Dosyaya izin yok'};
    const st=await fs.promises.stat(p), size=st.size, nm=vaSafeName(name||path.basename(p),'video'), parent=await dFolder((folders||[]).slice(0,6));
    // aynı klasörde aynı ad ve boyutta dosya varsa yeniden gönderilmez
    const ex=await dJson(await dFetch(DRV+'/drive/v3/files?fields=files(id,size,webViewLink)&q='+encodeURIComponent("name='"+dq(nm)+"' and '"+parent+"' in parents and trashed=false")));
    const same=(ex.files||[]).find(f=>+f.size===size); if(same) return {ok:true,id:same.id,link:same.webViewLink||'',skipped:true};
    const ir=await dFetch(DRV+'/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink',{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':dMime(p),'X-Upload-Content-Length':String(size)},body:JSON.stringify({name:nm,parents:[parent]})});
    if(!ir.ok) await dJson(ir); const loc=ir.headers.get('location'); if(!loc) throw new Error('Drive yükleme adresi alınamadı');
    const fh=await fs.promises.open(p,'r'), CH=16*1024*1024; let off=0, fails=0, done=null;
    try{
      while(!done){
        if(dCancel.has(jobId)){ dCancel.delete(jobId); try{ await net.fetch(loc,{method:'DELETE'}); }catch(x){} return {ok:false,cancelled:true}; }
        const n=Math.min(CH,size-off), buf=Buffer.alloc(n); if(n) await fh.read(buf,0,n,off);
        let r;
        try{ r=await net.fetch(loc,{method:'PUT',headers:{'Content-Range':n?('bytes '+off+'-'+(off+n-1)+'/'+size):('bytes */'+size)},body:buf}); }
        catch(x){ r=null; console.warn('drive parça hatası',String(x&&x.message||x)); }
        if(r&&(r.status===200||r.status===201)){ done=await r.json(); break; }
        if(r&&r.status===308){ const rg=r.headers.get('range'); off=rg?(+rg.split('-')[1]+1):0; fails=0; if(!e.sender.isDestroyed()) e.sender.send('va-drive-prog',jobId,off/size); continue; }
        if(r&&r.status>=400&&r.status<500&&r.status!==408&&r.status!==429) await dJson(r);
        // bağlantı koptu ya da sunucu hatası: bekle, kaldığı yeri sor, devam et
        if(++fails>(DRV_TEST?3:8)) throw new Error('İnternet bağlantısı koptu; gönderim yarım kaldı');
        await sleep(DRV_TEST?300:Math.min(30000,1000*Math.pow(2,fails)));
        try{ const q=await net.fetch(loc,{method:'PUT',headers:{'Content-Range':'bytes */'+size}}); if(q.status===200||q.status===201){ done=await q.json(); break; } if(q.status===308){ const rg=q.headers.get('range'); off=rg?(+rg.split('-')[1]+1):0; } }catch(x){}
      }
    } finally { await fh.close(); }
    if(!e.sender.isDestroyed()) e.sender.send('va-drive-prog',jobId,1);
    return {ok:true,id:done.id,link:done.webViewLink||''};
  }catch(x){ return {ok:false,error:String(x&&x.message||x),needAuth:!!x.auth}; }
});
ipcMain.handle('va-drive-text', async (e, folders, name, text) => {
  try{ if(!(await gHasDriveFile())) return {ok:false,needAuth:true}; const parent=await dFolder((folders||[]).slice(0,6)), nm=vaSafeName(name,'proje.json');
    const ex=await dJson(await dFetch(DRV+'/drive/v3/files?fields=files(id)&q='+encodeURIComponent("name='"+dq(nm)+"' and '"+parent+"' in parents and trashed=false"))); let id=ex.files&&ex.files[0]&&ex.files[0].id;
    if(!id){ const j=await dJson(await dFetch(DRV+'/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:nm,parents:[parent],mimeType:'application/json'})})); id=j.id; }
    await dJson(await dFetch(DRV+'/upload/drive/v3/files/'+id+'?uploadType=media&fields=id',{method:'PATCH',headers:{'Content-Type':'application/json; charset=UTF-8'},body:String(text)})); return {ok:true,id};
  }catch(x){ return {ok:false,error:String(x&&x.message||x),needAuth:!!x.auth}; } });
ipcMain.handle('va-drive-cancel', (e, jobId) => { dCancel.add(jobId); return true; });
// Sil: Drive'daki dosyalar çöp kutusuna taşınır (30 gün geri alınabilir)
ipcMain.handle('va-drive-trash', async (e, ids) => { let n=0; for(const id of (ids||[]).slice(0,200)){ try{ const r=await dFetch(DRV+'/drive/v3/files/'+encodeURIComponent(id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({trashed:true})}); if(r.ok||r.status===404) n++; }catch(x){} } return n; });
ipcMain.handle('g-status', ()=>{ if(DRV_TEST) return {signedIn:true,user:{email:'test@tactech',name:'Test'}}; const t=gLoad(); return t&&t.refresh_token?{signedIn:true,user:t.user}:{signedIn:false}; });
ipcMain.handle('g-token', async ()=>{ try{ return {ok:true,token:await gAccessToken()}; }catch(e){ return {ok:false,error:String(e.message||e)}; } });
ipcMain.handle('g-signout', async ()=>{ const t=gLoad(); try{ if(t&&t.refresh_token) await net.fetch('https://oauth2.googleapis.com/revoke?token='+encodeURIComponent(t.refresh_token),{method:'POST'}); }catch(e){} gTok=null; try{ fs.unlinkSync(G_FILE()); }catch(e){} return {ok:true}; });
// Drive istekleri (sadece googleapis.com)
ipcMain.handle('g-fetch', async (e, url, opts)=>{
  try{
    const u=new URL(String(url)); if(u.protocol!=='https:'||u.hostname!=='www.googleapis.com') return {ok:false,status:0,error:'İzin verilmeyen adres'};
    // Oturum yenileme hatası "çevrimdışı" sanılmasın: bağlantı hatası değilse yeniden giriş gerekir (401)
    let tok=null;
    try{ tok=await gAccessToken(); }catch(te){ const m=String(te&&te.message||te); return /net::ERR|ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN/i.test(m)?{ok:false,status:0,error:m}:{ok:false,status:401,error:'reauth: '+m}; }
    if(!tok) return {ok:false,status:401,error:'Giriş yapılmamış'};
    const o=opts||{}; const headers=Object.assign({},o.headers||{},{Authorization:'Bearer '+tok});
    const res=await net.fetch(u.toString(),{method:o.method||'GET',headers,body:o.body});
    return {ok:res.ok,status:res.status,text:await res.text()};
  }catch(err){ return {ok:false,status:0,error:String(err&&err.message||err)}; }
});


// ---- Video Analiz: yerel video dosyaları ----
// Sayfa diske doğrudan erişemez. Sadece kullanıcının seçtiği (ya da sürüklediği) videolar ve
// TacTech'in kendi "Video Analiz" klasöründeki dosyalar ttvideo:// adresiyle okunabilir.
protocol.registerSchemesAsPrivileged([{ scheme: 'ttvideo', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
const VA_EXT = ['.mp4', '.mov', '.m4v', '.mkv', '.avi', '.webm'];
let vaAllowed = null, vaBusy = false;
const vaOut = new Map();
function vaAllowFile() { return path.join(app.getPath('userData'), 'va-allowed.json'); }
function vaLoadAllowed() { if (vaAllowed) return vaAllowed; try { vaAllowed = new Set(JSON.parse(fs.readFileSync(vaAllowFile(), 'utf8'))); } catch (e) { vaAllowed = new Set(); } return vaAllowed; }
function vaKey(p) { return path.resolve(String(p)).toLowerCase(); }
function vaAllow(p) { const s = vaLoadAllowed(); const k = vaKey(p); if (!s.has(k)) { s.add(k); if (s.size > 5000) { const a = Array.from(s); vaAllowed = new Set(a.slice(a.length - 5000)); } try { fs.writeFileSync(vaAllowFile(), JSON.stringify(Array.from(vaAllowed))); } catch (e) {} } }
function vaLibDir() { return path.join(app.getPath('documents'), 'TacTech', 'Video Analiz'); }
function vaInLib(p) { const r = path.resolve(String(p)).toLowerCase(), l = vaLibDir().toLowerCase() + path.sep; return r.startsWith(l); }
function vaIsOk(p) { if (!p || typeof p !== 'string') return false; if (vaInLib(p)) return true; return vaLoadAllowed().has(vaKey(p)); }
function vaVidExt(p) { return VA_EXT.indexOf(path.extname(String(p)).toLowerCase()) >= 0; }
const VA_AEXT = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.flac', '.weba'];
function vaAudExt(p) { return VA_AEXT.indexOf(path.extname(String(p)).toLowerCase()) >= 0; }
const VA_ATYPE = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac', '.weba': 'audio/webm' };
function vaSafeName(s, def) { s = String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 80); return s || def; }
async function vaInfo(p) { try { const st = await fs.promises.stat(p); if (!st.isFile()) return null; return { path: p, name: path.basename(p), dir: path.dirname(p), size: st.size, mtime: st.mtimeMs }; } catch (e) { return null; } }
function vaRegisterProtocol() {
  protocol.handle('ttvideo', async (req) => {
    try {
      const u = new URL(req.url);
      // Otomatik oyuncu ayırma (MediaPipe, Apache-2.0) dosyaları: yalnızca uygulamanın içindeki app/mp klasöründen
      if (u.host === 'mp') { const n = path.basename(decodeURIComponent(u.pathname)); if (!/^(selfie_segmentation[\w.-]*|opencv\.js)$/.test(n)) return new Response('yok', { status: 404 });
        const f = path.join(__dirname, 'app', 'mp', n); const ext = path.extname(n).toLowerCase(); const ct = ext === '.wasm' ? 'application/wasm' : ext === '.js' ? 'text/javascript' : 'application/octet-stream';
        const b = await fs.promises.readFile(f); return new Response(b, { status: 200, headers: { 'Content-Type': ct, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'max-age=86400' } }); }
      if (u.host === 'wk') { const js = /va\.js$/.test(u.pathname); return new Response(js ? vaWkJs() : VA_WK_HTML, { status: 200, headers: { 'Content-Type': (js ? 'text/javascript' : 'text/html') + '; charset=utf-8', 'Cache-Control': 'no-store' } }); }
      const p = decodeURIComponent(u.pathname.replace(/^\//, ''));
      if (!vaIsOk(p)) return new Response('izin yok', { status: 403 });
      const st = await fs.promises.stat(p); const size = st.size;
      const ext = path.extname(p).toLowerCase(), type = VA_ATYPE[ext] ? VA_ATYPE[ext] : ext === '.webm' ? 'video/webm' : ext === '.mkv' ? 'video/x-matroska' : ext === '.avi' ? 'video/x-msvideo' : 'video/mp4';
      const h = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
      if (m) { let a = m[1] === '' ? Math.max(0, size - (+m[2] || 0)) : +m[1], b = (m[1] !== '' && m[2] !== '') ? +m[2] : size - 1; b = Math.min(b, size - 1); if (a > b || a >= size) return new Response(null, { status: 416, headers: Object.assign(h, { 'Content-Range': 'bytes */' + size }) });
        return new Response(Readable.toWeb(fs.createReadStream(p, { start: a, end: b })), { status: 206, headers: Object.assign(h, { 'Content-Range': 'bytes ' + a + '-' + b + '/' + size, 'Content-Length': String(b - a + 1) }) }); }
      return new Response(Readable.toWeb(fs.createReadStream(p)), { status: 200, headers: Object.assign(h, { 'Content-Length': String(size) }) });
    } catch (e) { return new Response('yok', { status: 404 }); }
  });
}
// Yarım kalmış dışa aktarmalar (program kapanırken) silinir
function vaCleanParts(dir, depth) { if (depth > 4) return; let L = []; try { L = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; } L.forEach(d => { const f = path.join(dir, d.name); if (d.isDirectory()) vaCleanParts(f, depth + 1); else if (/\.part$/i.test(d.name)) { try { fs.unlinkSync(f); } catch (e) {} } }); }
const VA_FILTERS = [{ name: 'Video', extensions: ['mp4', 'mov', 'm4v', 'mkv', 'avi', 'webm'] }];
ipcMain.handle('va-pick', async (e, multi) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Maç videosu seç', properties: multi ? ['openFile', 'multiSelections'] : ['openFile'], filters: VA_FILTERS });
  if (r.canceled) return []; const out = []; for (const p of r.filePaths.slice(0, 20)) { if (!vaVidExt(p)) continue; vaAllow(p); const i = await vaInfo(p); if (i) out.push(i); } return out;
});
ipcMain.handle('va-allow', async (e, p) => { if (typeof p !== 'string' || !(vaVidExt(p) || vaAudExt(p))) return null; const i = await vaInfo(p); if (!i) return null; vaAllow(p); return i; });
// Ses dosyası seçimi (müzik, ses): yalnızca seçilen dosyalar okunabilir
ipcMain.handle('va-apick', async (e) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Ses dosyası seç', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Ses', extensions: VA_AEXT.map(x => x.slice(1)) }] });
  if (r.canceled) return []; const out = []; for (const p of r.filePaths.slice(0, 20)) { if (!vaAudExt(p)) continue; vaAllow(p); const i = await vaInfo(p); if (i) out.push(i); } return out;
});
// Ses kaydı (anlatım): Belgeler › TacTech › Video Analiz › Kayıtlar klasörüne yazılır
ipcMain.handle('va-rec-save', async (e, name, data) => {
  try { const b = Buffer.from(data.buffer ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : data); if (!b.length || b.length > 500e6) return null;
    const dir = path.join(vaLibDir(), 'Kayıtlar'); await fs.promises.mkdir(dir, { recursive: true });
    let f = path.join(dir, vaSafeName(name, 'Anlatım') + '.wav'), i = 2; while (fs.existsSync(f)) f = path.join(dir, vaSafeName(name, 'Anlatım') + ' (' + (i++) + ').wav');
    await fs.promises.writeFile(f, b); return await vaInfo(f); } catch (x) { return null; } });
ipcMain.handle('va-stat', async (e, p) => (vaIsOk(p) ? await vaInfo(p) : null));
// Kaynak video bulunamadı: kullanıcı yeni yerini gösterir; aynı klasörde diğer eksik dosyalar da aranır
ipcMain.handle('va-relocate', async (e, want, others) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: String(want || 'Videoyu bul').slice(0, 120) + ' dosyasını göster', properties: ['openFile'], filters: VA_FILTERS });
  if (r.canceled || !r.filePaths[0]) return null; const p = r.filePaths[0]; if (!vaVidExt(p)) return null; vaAllow(p);
  const found = {}; (Array.isArray(others) ? others.slice(0, 50) : []).forEach(n => { const q = path.join(path.dirname(p), path.basename(String(n))); if (vaVidExt(q) && fs.existsSync(q)) { vaAllow(q); found[n] = q; } });
  return { file: await vaInfo(p), found };
});
ipcMain.handle('va-libdir', () => vaLibDir());
ipcMain.handle('va-out-open', async (e, sub, name) => {
  const dir = path.join(vaLibDir(), vaSafeName(sub, 'Kişisel')); await fs.promises.mkdir(dir, { recursive: true });
  const base = vaSafeName(name, 'Analiz'); let f = path.join(dir, base + '.mp4'), n = 2; while (fs.existsSync(f)) f = path.join(dir, base + ' (' + (n++) + ').mp4');
  const id = crypto.randomBytes(8).toString('hex'); const part = f + '.part'; const fd = await fs.promises.open(part, 'w'); vaOut.set(id, { fd, part, file: f });
  return { id, path: f };
});
ipcMain.handle('va-out-write', async (e, id, pos, data) => { const o = vaOut.get(id); if (!o) return false; const b = Buffer.from(data.buffer ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : data); await o.fd.write(b, 0, b.length, Number(pos) || 0); return true; });
ipcMain.handle('va-out-close', async (e, id, ok) => {
  const o = vaOut.get(id); if (!o) return null; vaOut.delete(id); try { await o.fd.close(); } catch (x) {}
  if (!ok) { try { await fs.promises.unlink(o.part); } catch (x) {} return null; }
  await fs.promises.rename(o.part, o.file); return await vaInfo(o.file);
});
ipcMain.handle('va-show', (e, p) => { if (vaIsOk(p) && fs.existsSync(p)) { shell.showItemInFolder(path.resolve(p)); return true; } if (p === 'lib') { fs.mkdirSync(vaLibDir(), { recursive: true }); shell.openPath(vaLibDir()); return true; } return false; });
// "Bilgisayara da MP4 indir": İndirilenler klasörüne kopya
ipcMain.handle('va-download', async (e, p) => {
  if (!vaInLib(p) || !fs.existsSync(p)) return null; const dir = app.getPath('downloads'); const b = path.basename(p, '.mp4'); let f = path.join(dir, b + '.mp4'), n = 2; while (fs.existsSync(f)) f = path.join(dir, b + ' (' + (n++) + ').mp4');
  await fs.promises.copyFile(p, f); return f;
});
// Sil: yalnızca TacTech'in dışa aktardığı dosyalar (asıl maç videosu asla silinmez)
ipcMain.handle('va-delete', async (e, p) => { if (!vaInLib(p) || path.extname(p).toLowerCase() !== '.mp4') return false; try { await fs.promises.unlink(p); return true; } catch (x) { return false; } });
ipcMain.handle('va-busy', (e, b) => { vaBusy = !!b; return true; });
// Video Analiz büyük veri (kamera bilgisi): projenin içine değil, uygulama klasöründe ayrı dosyaya
const vaDataDir = () => path.join(app.getPath('userData'), 'va-data');
const vaDataName = (n) => (typeof n === 'string' && /^[\w.-]{1,120}$/.test(n)) ? path.join(vaDataDir(), n + '.json') : null;
ipcMain.handle('va-data-put', async (e, n, text) => { const f = vaDataName(n); if (!f || typeof text !== 'string' || text.length > 200e6) return false; try { await fs.promises.mkdir(vaDataDir(), { recursive: true }); const tmp = f + '.tmp'; await fs.promises.writeFile(tmp, text, 'utf8'); await fs.promises.rename(tmp, f); return true; } catch (err) { return false; } });
ipcMain.handle('va-data-get', async (e, n) => { const f = vaDataName(n); if (!f) return null; try { return await fs.promises.readFile(f, 'utf8'); } catch (err) { return null; } });
ipcMain.handle('va-data-del', async (e, n) => { const f = vaDataName(n); if (!f) return false; try { await fs.promises.unlink(f); return true; } catch (err) { return false; } });

// ---- Arka plan işçisi (Video Analiz) ----
// Sahayı bulma ve kamera takibi görünmeyen, düşük öncelikli ayrı bir pencerede (kendi süreci) yürür; arayüz beklemez.
// İşçi, index.html'deki Video Analiz betiğinin aynısını çalıştırır (id="va-main"); böylece iki ayrı hesap kodu olmaz.
const VA_WK_HTML = '<!doctype html><html><head><meta charset="utf-8"><title>TacTech işçi</title></head><body><script>window.__VAWK=1;window.__wkS={};function stGet(k){return window.__wkS[k]||null}function stSet(){}function recAll(){return []}function recGet(){return null}function recPut(){}function recDel(){}</script><script src="va.js"></script></body></html>';
function vaWkJs() { const s = fs.readFileSync(path.join(__dirname, 'app', 'index.html'), 'utf8'), k = '<script id="va-main">', a = s.indexOf(k); return a < 0 ? '' : s.slice(a + k.length, s.indexOf('</script>', a)); }
// belleğe göre en çok işçi: 6 GB altı 1, 12 GB altı 3, fazlası 5
const vaWk = new Map(), VA_WK_MAX = os.totalmem() < 6e9 ? 1 : os.totalmem() < 12e9 ? 3 : 5;
function vaWkLow(pid) { try { if (pid) os.setPriority(pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) {} }
function vaWkEnd(i) { const o = vaWk.get(i); if (!o) return; vaWk.delete(i); if (o.ready) o.ready(false); try { if (!o.win.isDestroyed()) o.win.destroy(); } catch (e) {} }
ipcMain.handle('va-wk-info', () => ({ max: VA_WK_MAX }));
ipcMain.handle('va-wk-open', async (e, i, opt) => {
  if (!mainWin || e.sender !== mainWin.webContents || !(i >= 0 && i < VA_WK_MAX)) return false;
  const old = vaWk.get(i); if (old) return old.up;
  const osr = !!(opt && opt.osr);   // osr: ekran dışı çizim; gizli pencerede video karesi gelmeyen bilgisayarlar için yedek yol
  const win = new BrowserWindow({ width: 160, height: 100, show: false, skipTaskbar: true, focusable: false, webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false, offscreen: osr, autoplayPolicy: 'no-user-gesture-required', preload: path.join(__dirname, 'preload.js') } });
  const o = { win, ready: null }; vaWk.set(i, o); win.webContents.setAudioMuted(true); if (osr) win.webContents.setFrameRate(60);
  const gone = () => { if (vaWk.get(i) !== o) return; vaWkEnd(i); if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('va-wk-msg', i, { kind: 'gone' }); };
  win.webContents.on('render-process-gone', gone); win.on('closed', gone);
  o.up = new Promise((res) => { const to = setTimeout(() => { if (o.ready) { o.ready = null; vaWkEnd(i); res(false); } }, 30000); o.ready = (ok) => { clearTimeout(to); o.ready = null; if (ok) vaWkLow(win.webContents.getOSProcessId()); res(ok); }; });
  win.loadURL('ttvideo://wk/isci.html').catch(() => {});
  return o.up;
});
ipcMain.on('va-wk-post', (e, i, m) => { const o = vaWk.get(i); if (o && mainWin && e.sender === mainWin.webContents && !o.win.isDestroyed()) o.win.webContents.send('va-wk-job', m); });
ipcMain.on('va-wk-close', (e, i) => { if (mainWin && e.sender === mainWin.webContents) vaWkEnd(i); });
ipcMain.on('va-wk-reply', (e, m) => { for (const [i, o] of vaWk) { if (o.win.isDestroyed() || o.win.webContents !== e.sender) continue; if (m && m.kind === 'hazir') { if (o.ready) o.ready(true); } else if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('va-wk-msg', i, m); return; } });

// ---- Saha tanıma modeli (Video Analiz · otomatik referans) ----
// Ağırlıklar: PnLCalib anahtar nokta ağı (M. Gutiérrez-Pérez, A. Agudo), CC BY 4.0; TacTech tarafından amatör saha görüntüleriyle yeniden eğitildi. Çıkarım ve son işlem kodu TacTech'e aittir.
// Model uygulamayla gelmez; kullanıcı isteyince indirilir (ya da elle seçilir) ve özet (SHA-256) ile doğrulanır.
const KP = { file: 'tt_saha_kp_v3.onnx', url: 'https://github.com/Schwols-mc/TacTech/releases/download/model-saha-v3/tt_saha_kp_v3.onnx', size: 132290686, sha256: '1cccc5f20e89a3caa436d2c4538a5c4c0a7991cc1556977738cfdd228dc2941c' };
// önceki sürümlerin modeli: yenisi indirilene kadar kullanılmaya devam eder, yenisi doğrulanınca silinir
const KP_OLD = [{ file: 'tt_saha_kp_v1.onnx', size: 132220290 }];
const KP_TEST = (!app.isPackaged && /^http:\/\/127\.0\.0\.1:\d+\/\S+$/.test(process.env.TT_KP_TEST || '')) ? process.env.TT_KP_TEST : '';
const kpDir = () => path.join(app.getPath('userData'), 'models');
const kpFile = () => path.join(kpDir(), KP.file);
const kpIs = (m) => { try { return fs.statSync(path.join(kpDir(), m.file)).size === m.size; } catch (e) { return false; } };
// kullanılacak model: yenisi, yoksa eskisi; hiçbiri yoksa null
const kpUse = () => { const m = [KP].concat(KP_OLD).find(kpIs); return m ? path.join(kpDir(), m.file) : null; };
async function kpDropOld() { for (const m of KP_OLD) { try { await fs.promises.unlink(path.join(kpDir(), m.file)); } catch (e) {} } }
const KPS = { busy: false, cancel: false };
let kpW = null, kpEP = '', kpSeq = 0, kpCpu = false, kpOkOnce = false;
const kpWait = new Map();
const KP_FAKE = (!app.isPackaged && /^(dml-crash|all-crash)$/.test(process.env.TT_KP_FAKE || '')) ? process.env.TT_KP_FAKE : '';
const kpHave = () => kpIs(KP);
function kpShaFile(f) { return new Promise((res, rej) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', d => h.update(d)).on('end', () => res(h.digest('hex'))).on('error', rej); }); }
// Model dosyası indirme (ortak): yarım kalan .part silinir, özet tutmazsa dosya kullanılmaz. st: {busy, cancel}
async function modelGet(st, M, url, prog) {
  if (st.busy) return { ok: false, error: 'İndirme zaten sürüyor' };
  st.busy = true; st.cancel = false;
  const file = path.join(kpDir(), M.file), part = file + '.part';
  try {
    await fs.promises.mkdir(kpDir(), { recursive: true });
    const res = await net.fetch(url);
    if (!res.ok || !res.body) throw new Error('Sunucu yanıtı ' + res.status);
    const h = crypto.createHash('sha256'), out = fs.createWriteStream(part);
    let got = 0, lastPc = -1;
    const rd = res.body.getReader();
    for (;;) {
      if (st.cancel) { try { await rd.cancel(); } catch (x) {} await new Promise(r => out.end(r)); throw new Error('iptal'); }
      const { done, value } = await rd.read(); if (done) break;
      const b = Buffer.from(value); h.update(b); got += b.length;
      if (!out.write(b)) await new Promise(r => out.once('drain', r));
      const pc = Math.floor(got / M.size * 100); if (pc !== lastPc) { lastPc = pc; try { prog(Math.min(100, pc)); } catch (x) {} }
    }
    await new Promise((r, j) => out.end(err => err ? j(err) : r()));
    if (got !== M.size || h.digest('hex') !== M.sha256) throw new Error('İndirilen dosya bozuk (doğrulama tutmadı)');
    await fs.promises.rename(part, file);
    return { ok: true };
  } catch (err) {
    try { await fs.promises.unlink(part); } catch (x) {}
    return { ok: false, cancelled: err.message === 'iptal', error: err.message === 'iptal' ? 'İptal edildi' : (err.message || 'İndirilemedi') };
  } finally { st.busy = false; }
}
// İnternet yoksa: modeli başka yerden getirip elle seç (aynı doğrulama)
async function modelPick(sender, M, title, wrong) {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(sender), { title, properties: ['openFile'], filters: [{ name: 'ONNX modeli', extensions: ['onnx'] }] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true };
  const f = r.filePaths[0], file = path.join(kpDir(), M.file);
  try {
    if (fs.statSync(f).size !== M.size || await kpShaFile(f) !== M.sha256) return { ok: false, error: wrong };
    await fs.promises.mkdir(kpDir(), { recursive: true }); const tmp = file + '.part';
    if (path.resolve(f) !== path.resolve(file)) { await fs.promises.copyFile(f, tmp); await fs.promises.rename(tmp, file); }
    return { ok: true };
  } catch (err) { return { ok: false, error: err.message }; }
}
// sorun olursa tanı için: userData/models/kp-log.txt (son 200 KB)
function kpLog(line) { try { const f = path.join(kpDir(), 'kp-log.txt'); fs.mkdirSync(kpDir(), { recursive: true }); let old = ''; try { old = fs.readFileSync(f, 'utf8'); } catch (e) {} if (old.length > 200000) old = old.slice(-150000); fs.writeFileSync(f, old + new Date().toISOString() + ' ' + line + '\n'); } catch (e) {} }
// Model ayrı süreçte çalışır (Electron ana sürecinde büyük model çalıştırmak süreci düşürüyor); süreç çökerse sonraki istek yeniden başlatır
function kpWorker() {
  if (kpW) return kpW;
  const env = Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }); delete env.TT_KP_FAKE; if (KP_FAKE) env.TT_KP_FAKE = KP_FAKE;
  const w = require('child_process').fork(path.join(__dirname, 'kpworker.js'), [], { execPath: process.execPath, env, serialization: 'advanced', stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
  w._err = ''; w._ep = ''; w._ready = false;
  if (w.stderr) w.stderr.on('data', (d) => { w._err = (w._err + d.toString()).slice(-4000); });
  w.on('message', (m) => {
    if (!m) return;
    if (m.ready) { w._ready = true; return; }
    if (m.stage) { w._ep = m.ep || ''; return; }
    const f = kpWait.get(m.id); if (!f) return; kpWait.delete(m.id); if (m.ep) kpEP = m.ep; if (m.p) kpOkOnce = true; f(m);
  });
  w.on('error', (err) => { w._err = (w._err + '\n' + String(err && err.message || err)).slice(-4000); });
  w.on('exit', (code, sig) => {
    if (kpW === w) kpW = null;
    const det = 'çıkış ' + (code == null ? '-' : code) + (sig ? ' ' + sig : '') + (w._ready ? '' : ' (süreç başlayamadı)') + (w._ep ? ' · yol: ' + w._ep : '') + (w._err.trim() ? ' · ' + w._err.trim().split('\n').slice(-3).join(' | ') : '');
    if (kpWait.size || code) kpLog('model süreci kapandı: ' + det);
    // ekran kartı denenirken çöktüyse ya da hiç başarılı çalışmadıysa bir dahakine yalnız işlemci
    const gpuDied = w._ep === 'dml' || !kpOkOnce;
    if (gpuDied) kpCpu = true;
    for (const [id, f] of kpWait) f({ id, error: 'Model süreci kapandı', crash: true, det, ep: w._ep });
    kpWait.clear();
  });
  vaWkLow(w.pid); kpW = w; return w;
}
function kpAsk(data, cpu) {
  const id = ++kpSeq, wk = kpWorker();
  return new Promise((res) => { kpWait.set(id, res); try { wk.send({ id, file: kpUse(), data, cpu }); } catch (err) { kpWait.delete(id); res({ id, error: 'Model sürecine ulaşılamadı', crash: true, det: String(err && err.message || err) }); } });
}
app.on('before-quit', () => { if (kpW) { try { kpW.kill(); } catch (e) {} kpW = null; } });
ipcMain.handle('va-kp-status', () => ({ have: !!kpUse(), old: !kpHave() && !!kpUse(), size: KP.size, ep: kpEP }));
// İndir: GitHub sürüm dosyası; yarım kalan .part silinir, özet tutmazsa dosya kullanılmaz
ipcMain.handle('va-kp-get', async (e) => {
  if (kpHave()) return { ok: true };
  const r = await modelGet(KPS, KP, KP_TEST || KP.url, (pc) => e.sender.send('va-kp-prog', pc));
  if (r.ok) await kpDropOld();
  return r;
});
ipcMain.handle('va-kp-cancel', () => { KPS.cancel = true; return true; });
ipcMain.handle('va-kp-pick', async (e) => { const r = await modelPick(e.sender, KP, 'Saha tanıma modelini seç', 'Bu dosya TacTech saha tanıma modeli değil'); if (r.ok) await kpDropOld(); return r; });
// Bir kare (960x540 RGBA) → 57 saha noktası için ısı haritası tepeleri [x, y, güven] (ısı haritası ölçeği 480x270)
ipcMain.handle('va-kp-run', async (e, data, w, h) => {
  if (w !== 960 || h !== 540 || !data || data.length !== w * h * 4 || !kpUse()) return null;
  const buf = new Uint8Array(data.buffer ? data.buffer : data, data.byteOffset || 0, data.length);
  let r = await kpAsk(buf, kpCpu);
  // süreç çöktüyse: bir kez de yalnız işlemciyle yeni süreçte dene
  if (r.crash) { kpCpu = true; const r2 = await kpAsk(buf, true); if (!r2.crash) r = r2; else r = { error: 'Model süreci kapandı (' + (r2.det || r.det || '') + ')' }; }
  if (r.error) { kpLog('kare hatası: ' + r.error); throw new Error(r.error); }
  return { p: r.p, ms: r.ms, ep: r.ep };
});

// ---- Oyuncu maskesi modeli (Video Analiz · çizimin oyuncunun arkasından geçmesi) ----
// Ağırlıklar: RF-DETR-Seg Medium (Roboflow), Apache License 2.0; ONNX'e TacTech tarafından çevrildi, ağırlıklar 16 bite indirildi. İlk kullanımda indirilir, SHA-256 ile doğrulanır.
const KM = { file: 'tt_oyuncu_seg_v1.onnx', url: 'https://github.com/Schwols-mc/TacTech/releases/download/model-oyuncu-v1/tt_oyuncu_seg_v1.onnx', size: 67152494, sha256: 'fddd8e40f7d547f3eb03a50f2652b7302bfcf3ae2d15901ed9f329cb05b537a6' };
const KM_TEST = (!app.isPackaged && /^http:\/\/127\.0\.0\.1:\d+\/\S+$/.test(process.env.TT_KM_TEST || '')) ? process.env.TT_KM_TEST : '';
// geliştirme testleri: 'renk' modeli çalıştırmadan kırmızı pikselleri oyuncu sayar; 'yok' bu özelliği kapatır
const KM_FAKE = (!app.isPackaged && /^(renk|yok|dml-crash|all-crash)$/.test(process.env.TT_KM_FAKE || '')) ? process.env.TT_KM_FAKE : '';
const kmHave = () => KM_FAKE === 'renk' || kpIs(KM);
const KMS = { busy: false, cancel: false }, kmWait = new Map();
let kmW = null, kmSeq = 0, kmCpu = false, kmOkOnce = false, kmEP = '', kmIdle = null;
// Saha modelinden ayrı süreç: iki model birbirini beklemez; bir dakika iş gelmezse kapanır (bellek boşalır)
function kmWorker() {
  if (kmW) return kmW;
  const env = Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }); delete env.TT_KP_FAKE; if (KM_FAKE) env.TT_KP_FAKE = KM_FAKE;
  const w = require('child_process').fork(path.join(__dirname, 'kpworker.js'), [], { execPath: process.execPath, env, serialization: 'advanced', stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
  w._err = ''; w._ep = ''; w._son = false;
  if (w.stderr) w.stderr.on('data', (d) => { w._err = (w._err + d.toString()).slice(-4000); });
  w.on('message', (m) => { if (!m || m.ready) return; if (m.stage) { w._ep = m.ep || ''; return; } const f = kmWait.get(m.id); if (!f) return; kmWait.delete(m.id); if (m.ep) kmEP = m.ep; if (m.g) kmOkOnce = true; f(m); });
  w.on('error', (err) => { w._err = (w._err + '\n' + String(err && err.message || err)).slice(-4000); });
  w.on('exit', (code, sig) => {
    if (kmW === w) kmW = null; if (w._son) return;
    const det = 'çıkış ' + (code == null ? '-' : code) + (sig ? ' ' + sig : '') + (w._ep ? ' · yol: ' + w._ep : '') + (w._err.trim() ? ' · ' + w._err.trim().split('\n').slice(-3).join(' | ') : '');
    kpLog('oyuncu maskesi süreci kapandı: ' + det); if (w._ep === 'dml' || !kmOkOnce) kmCpu = true;
    for (const [id, f] of kmWait) f({ id, error: 'Model süreci kapandı', crash: true, det }); kmWait.clear();
  });
  vaWkLow(w.pid); kmW = w; return w;
}
function kmStop() { if (!kmW) return; const w = kmW; kmW = null; w._son = true; try { w.kill(); } catch (e) {} for (const [id, f] of kmWait) f({ id, error: 'Model süreci kapandı', crash: true, det: '' }); kmWait.clear(); }
function kmAsk(data, cpu) {
  const id = ++kmSeq, w = kmWorker(); clearTimeout(kmIdle); kmIdle = setTimeout(() => { if (!kmWait.size) kmStop(); }, 60000);
  return new Promise((res) => { kmWait.set(id, res); try { w.send({ id, kisi: 1, file: path.join(kpDir(), KM.file), data, cpu }); } catch (err) { kmWait.delete(id); res({ id, error: 'Model sürecine ulaşılamadı', crash: true, det: String(err && err.message || err) }); } });
}
app.on('before-quit', kmStop);
ipcMain.handle('va-km-status', () => ({ have: kmHave(), off: KM_FAKE === 'yok', size: KM.size, ep: kmEP }));
ipcMain.handle('va-km-get', async (e) => kpIs(KM) ? { ok: true } : modelGet(KMS, KM, KM_TEST || KM.url, (pc) => e.sender.send('va-km-prog', pc)));
ipcMain.handle('va-km-cancel', () => { KMS.cancel = true; return true; });
ipcMain.handle('va-km-pick', (e) => modelPick(e.sender, KM, 'Oyuncu ayırma modelini seç', 'Bu dosya TacTech oyuncu ayırma modeli değil'));
// 432x432 RGBA kırpma → {g: 108x108 maske, b: kişi kutuları}
ipcMain.handle('va-km-run', async (e, data) => {
  if (!data || data.length !== 432 * 432 * 4 || !kmHave()) return null;
  const buf = new Uint8Array(data.buffer ? data.buffer : data, data.byteOffset || 0, data.length);
  let r = await kmAsk(buf, kmCpu);
  if (r.crash) { const r2 = await kmAsk(buf, kmCpu); r = r2.crash ? { error: 'Model süreci kapandı (' + (r2.det || r.det || '') + ')' } : r2; }
  if (r.error) { kpLog('oyuncu maskesi hatası: ' + r.error); throw new Error(r.error); }
  return { g: r.g, b: r.b, ms: r.ms, ep: r.ep };
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1400, height: 850, minWidth: 900, minHeight: 560,
    backgroundColor: '#000000',
    title: 'TacTech',
    icon: path.join(__dirname, 'app', 'icons', 'icon-512.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') }
  });
  mainWin = win;
  // Ana pencere kapanınca gizli Transfermarkt penceresi de kapanır (uygulama arka planda açık kalmasın)
  // Dışa aktarma sürerken kapatma uyarısı
  win.on('close', (ev) => { if (!vaBusy) return; const c = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Kapatma', 'Yine de kapat'], defaultId: 0, cancelId: 0, title: 'TacTech', message: 'Dışa aktarma sürüyor, kapatılsın mı?', detail: 'Kapatırsan yarım kalan video silinir. Proje kayıtlı olduğu için bir şey kaybolmaz; sonra yeniden dışa aktarabilirsin.' }); if (c === 0) ev.preventDefault(); else vaBusy = false; });
  win.on('closed', () => { mainWin = null; [...vaWk.keys()].forEach(vaWkEnd); if (tmWin && !tmWin.isDestroyed()) tmWin.destroy(); });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  // F11 tam ekran, F12 yok
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  // Harici linkler tarayıcıda açılsın; PNG önizleme penceresi uygulama içinde açılsın
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: '#111' } };
  });
}

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => { const w = mainWin; if (w && !w.isDestroyed()) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => { vaRegisterProtocol(); setTimeout(() => vaCleanParts(vaLibDir(), 0), 3000); createWindow(); });
  app.on('window-all-closed', () => app.quit());
}
