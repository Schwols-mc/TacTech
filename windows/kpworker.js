// Saha tanıma modeli için ayrı süreç (Electron'un Node kipi). Ana süreçte büyük modelle çalıştırma Electron'u düşürüyor;
// burada çökse bile uygulama etkilenmez. Mesaj: {id, file, data(RGBA 960x540), cpu} → {id, p, ms, ep} | {id, error}
// Ara bildirimler: {ready} başlangıçta, {stage:'load', ep} model açılmadan hemen önce (çökerse ana süreç hangi yolda çöktüğünü bilir).
const os = require('os'), fs = require('fs');
const FAKE = process.env.TT_KP_FAKE || '';   // yalnızca geliştirme testleri (paketli uygulamada ana süreç bunu hiç geçirmez)
let ort = null, sess = null, sessFile = '', ep = '', modelBuf = null;
function say(m) { try { process.send(m); } catch (e) {} }
async function session(file, cpuOnly) {
  if (sess && sessFile === file && !(cpuOnly && ep !== 'cpu')) return sess;
  if (sess && sessFile !== file) { try { await sess.release(); } catch (e) {} sess = null; }   // model yenilendi: eskisinin belleği bırakılır
  if (!ort) ort = require('onnxruntime-node');
  // dosya yolu yerine bayt olarak verilir: Windows'ta Türkçe karakterli kullanıcı klasörü yolları (ç, ş, ğ…) model açılışını bozabiliyor
  if (!modelBuf || sessFile !== file) { const b = fs.readFileSync(file); modelBuf = new Uint8Array(b.buffer, b.byteOffset, b.length); }
  // bilgisayarı yormamak için çekirdeklerin yarısı (tarama arka planda sürerken uygulama ve diğer programlar akıcı kalsın)
  const th = Math.max(1, Math.min(8, Math.floor(os.cpus().length / 2)));
  const gpuOk = (process.platform === 'win32' || FAKE) && !cpuOnly;
  const tries = gpuOk ? ['dml', 'cpu'] : ['cpu'];
  let last = null;
  for (const e of tries) {
    say({ stage: 'load', ep: e });
    if (FAKE === 'dml-crash' && e === 'dml') process.exit(3);
    if (FAKE === 'all-crash') { process.stderr.write('sahte çökme: ' + e + '\n'); process.exit(5); }
    try {
      const o = { executionProviders: [FAKE && e === 'dml' ? 'cpu' : e], intraOpNumThreads: th, graphOptimizationLevel: 'all' };
      if (e === 'dml') { o.enableMemPattern = false; o.executionMode = 'sequential'; }   // DirectML bu ikisini istiyor
      sess = await ort.InferenceSession.create(modelBuf, o); sessFile = file; ep = e; return sess;
    } catch (err) { last = err; }
  }
  throw last || new Error('Model açılamadı');
}
// kanal başına en yüksek değer + alt piksel (parabol); ısı haritası ölçeği
function peaks(d, C, H, W) {
  const out = [];
  for (let c = 0; c < C; c++) {
    const o = c * H * W; let bi = 0, bv = -1;
    for (let i = 0; i < H * W; i++) { const v = d[o + i]; if (v > bv) { bv = v; bi = i; } }
    const y = (bi / W) | 0, x = bi - y * W; let dx = 0, dy = 0;
    if (x > 0 && x < W - 1) { const a = d[o + bi - 1], b = d[o + bi + 1], q = a - 2 * bv + b; if (q < 0) dx = Math.max(-0.5, Math.min(0.5, 0.5 * (a - b) / q)); }
    if (y > 0 && y < H - 1) { const a = d[o + bi - W], b = d[o + bi + W], q = a - 2 * bv + b; if (q < 0) dy = Math.max(-0.5, Math.min(0.5, 0.5 * (a - b) / q)); }
    out.push([Math.round((x + dx) * 1000) / 1000, Math.round((y + dy) * 1000) / 1000, Math.round(bv * 1e4) / 1e4]);
  }
  return out;
}
process.on('uncaughtException', (err) => { try { process.stderr.write('yakalanmamış hata: ' + (err && err.stack || err) + '\n'); } catch (e) {} process.exit(7); });
let sira = Promise.resolve();   // istekler sırayla: model yenilenirken süren hesap bozulmasın
process.on('message', (m) => { sira = sira.then(() => kare(m)); });
async function kare(m) {
  if (!m || m.id == null) return;
  try {
    const w = 960, h = 540, n = w * h, d = m.data;
    if (!d || d.length !== n * 4) throw new Error('Kare boyutu geçersiz');
    const x = new Float32Array(3 * n);
    for (let i = 0, j = 0; i < n; i++, j += 4) { x[i] = d[j] / 255; x[n + i] = d[j + 1] / 255; x[2 * n + i] = d[j + 2] / 255; }
    const run = async (cpu) => { const s = await session(m.file, cpu); const t0 = Date.now(); const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, h, w]) }); return { t: r[s.outputNames[0]], ms: Date.now() - t0 }; };
    let r;
    try { r = await run(!!m.cpu); }
    catch (err) { if (ep !== 'dml') throw err; sess = null; r = await run(true); }   // ekran kartı sorun çıkarırsa işlemciyle devam
    const dm = r.t.dims;
    say({ id: m.id, p: peaks(r.t.data, Math.min(57, dm[1] - 1), dm[2], dm[3]), ms: r.ms, ep });
  } catch (err) { say({ id: m.id, error: String(err && err.message || err) }); }
}
say({ ready: 1 });
