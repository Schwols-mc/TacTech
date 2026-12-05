const { app, BrowserWindow, Menu, shell, ipcMain, net, safeStorage, protocol, dialog } = require('electron');
const { Readable } = require('stream');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');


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
const G_SCOPES = 'openid email profile https://www.googleapis.com/auth/drive.appdata';
const G_FILE = () => path.join(app.getPath('userData'), 'google-auth.bin');
let gTok = null; // { access_token, expires_at, refresh_token, user }
function gSave(){ try{ const raw=JSON.stringify({refresh_token:gTok.refresh_token,user:gTok.user}); const buf=safeStorage.isEncryptionAvailable()?safeStorage.encryptString(raw):Buffer.from(raw); fs.writeFileSync(G_FILE(),buf); }catch(e){} }
function gLoad(){ if(gTok) return gTok; try{ const buf=fs.readFileSync(G_FILE()); const raw=safeStorage.isEncryptionAvailable()?safeStorage.decryptString(buf):buf.toString(); const o=JSON.parse(raw); if(o.refresh_token) gTok={refresh_token:o.refresh_token,user:o.user,access_token:null,expires_at:0}; }catch(e){} return gTok; }
function b64url(b){ return b.toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
function userFromIdToken(t){ try{ const p=JSON.parse(Buffer.from(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString()); return {email:p.email||'',name:p.name||'',picture:p.picture||''}; }catch(e){ return {email:'',name:'',picture:''}; } }
async function gTokenRequest(params){
  const res=await net.fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params).toString()});
  const j=await res.json(); if(!res.ok) throw new Error(j.error_description||j.error||('HTTP '+res.status)); return j;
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
        gTok={access_token:j.access_token,expires_at:Date.now()+(j.expires_in-60)*1000,refresh_token:j.refresh_token||(gLoad()&&gLoad().refresh_token),user:userFromIdToken(j.id_token||'')};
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
  t.access_token=j.access_token; t.expires_at=Date.now()+(j.expires_in-60)*1000; return t.access_token;
}
ipcMain.handle('g-signin', ()=>gSignIn());
ipcMain.handle('g-status', ()=>{ const t=gLoad(); return t&&t.refresh_token?{signedIn:true,user:t.user}:{signedIn:false}; });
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
      const p = decodeURIComponent(u.pathname.replace(/^\//, ''));
      if (!vaIsOk(p)) return new Response('izin yok', { status: 403 });
      const st = await fs.promises.stat(p); const size = st.size;
      const ext = path.extname(p).toLowerCase(), type = ext === '.webm' ? 'video/webm' : ext === '.mkv' ? 'video/x-matroska' : ext === '.avi' ? 'video/x-msvideo' : 'video/mp4';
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
ipcMain.handle('va-allow', async (e, p) => { if (typeof p !== 'string' || !vaVidExt(p)) return null; const i = await vaInfo(p); if (!i) return null; vaAllow(p); return i; });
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
  win.on('closed', () => { mainWin = null; if (tmWin && !tmWin.isDestroyed()) tmWin.destroy(); });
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
