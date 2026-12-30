// Saha tanıma modeli için ayrı süreç (Electron'un Node kipi). Ana süreçte büyük modelle çalıştırma Electron'u düşürüyor;
// burada çökse bile uygulama etkilenmez. Mesaj: {id, file, data(RGBA 960x540), cpu} → {id, p, ms, ep} | {id, error}
// Oyuncu maskesi: {id, file, kisi:1, data(RGBA 432x432), cpu} → {id, g(108x108, 0-255), b(kişi kutuları), ms, ep}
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
process.on('message', (m) => { sira = sira.then(() => (m && m.kisi ? kisi(m) : kare(m))); });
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
// ---- oyuncu maskesi (RF-DETR-Seg Medium, Roboflow, Apache-2.0) ----
// Çıktı: karedeki bütün kişilerin birleşik maskesi. g: 0-255 arası, modelin ham değeri (-8…8); eşik 127. b: [merkez x, merkez y, en, boy, güven], kırpmaya göre 0-1.
const KS = 432, KG = 108, KQ = 200, KC = 91, KISI = 1, KE = -1.386;   // KE: güven 0,2
const KMU = [0.485, 0.456, 0.406], KSD = [0.229, 0.224, 0.225];
// geliştirme testi: kırmızı pikseller kişi sayılır (gerçek modelin çıktı biçimiyle)
function renk(d) {
  const N = KG * KG, z = KS / KG, g = new Uint8Array(N), b = [], gor = new Uint8Array(N);
  for (let y = 0; y < KG; y++) for (let x = 0; x < KG; x++) { let c = 0; for (let v = 0; v < z; v++) for (let u = 0; u < z; u++) { const j = ((y * z + v) * KS + x * z + u) * 4; if (d[j] > d[j + 1] + 50 && d[j] > d[j + 2] + 50) c++; } g[y * KG + x] = Math.round(c / z / z * 255); }
  for (let s = 0; s < N; s++) { if (g[s] < 128 || gor[s]) continue; const st = [s]; gor[s] = 1; let x0 = KG, x1 = 0, y0 = KG, y1 = 0, a = 0;
    while (st.length) { const p = st.pop(), y = (p / KG) | 0, x = p % KG; a++; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
      for (const q of [x > 0 ? p - 1 : -1, x < KG - 1 ? p + 1 : -1, y > 0 ? p - KG : -1, y < KG - 1 ? p + KG : -1]) if (q >= 0 && !gor[q] && g[q] >= 128) { gor[q] = 1; st.push(q); } }
    if (a > 12) b.push([(x0 + x1) / 2 / KG, (y0 + y1) / 2 / KG, (x1 - x0) / KG, (y1 - y0) / KG, 0.95]); }
  return { g, b };
}
async function kisi(m) {
  if (m.id == null) return;
  try {
    const n = KS * KS, d = m.data;
    if (!d || d.length !== n * 4) throw new Error('Kırpma boyutu geçersiz');
    if (FAKE === 'renk') { say(Object.assign({ id: m.id, ms: 1, ep: 'renk' }, renk(d))); return; }
    const x = new Float32Array(3 * n);
    for (let i = 0, j = 0; i < n; i++, j += 4) for (let c = 0; c < 3; c++) x[c * n + i] = (d[j + c] / 255 - KMU[c]) / KSD[c];
    const run = async (cpu) => { const s = await session(m.file, cpu); const t0 = Date.now(); const r = await s.run({ input: new ort.Tensor('float32', x, [1, 3, KS, KS]) }); return { r, ms: Date.now() - t0 }; };
    let o;
    try { o = await run(!!m.cpu); }
    catch (err) { if (ep !== 'dml') throw err; sess = null; o = await run(true); }
    const L = o.r.logits.data, B = o.r.boxes.data, M = o.r.masks.data, N = KG * KG, u = new Float32Array(N).fill(-8), b = [];
    for (let q = 0; q < KQ; q++) {
      const v = L[q * KC + KISI]; if (!(v > KE)) continue;
      b.push([B[q * 4], B[q * 4 + 1], B[q * 4 + 2], B[q * 4 + 3], 1 / (1 + Math.exp(-v))].map((z) => Math.round(z * 1e4) / 1e4));
      const k = q * N; for (let i = 0; i < N; i++) if (M[k + i] > u[i]) u[i] = M[k + i];
    }
    const g = new Uint8Array(N); for (let i = 0; i < N; i++) g[i] = Math.round((Math.min(8, u[i]) + 8) / 16 * 255);
    say({ id: m.id, g, b, ms: o.ms, ep });
  } catch (err) { say({ id: m.id, error: String(err && err.message || err) }); }
}
say({ ready: 1 });
