// Windows 11'in sistem klasöründe (System32) eski bir onnxruntime.dll (1.17) bulunuyor. Model motoru "onnxruntime.dll" adıyla
// istendiğinde Windows, dosya nerede durursa dursun o eski kopyayı veriyor ve model açılamıyor ("API version [31] is not available").
// Çözüm: motorun kendi kopyası benzersiz bir adla (ttonnxrt131.dll) yanına konur ve Node modülünün içe aktardığı DLL adı buna çevrilir.
// Paketlemeden önce çalışır (prep.js); tekrar çalıştırmak zararsızdır.
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'node_modules', 'onnxruntime-node', 'bin', 'napi-v6', 'win32', 'x64');
const OLD = 'onnxruntime.dll', NEW = 'ttonnxrt131.dll';
function ortfix() {
  const bind = path.join(DIR, 'onnxruntime_binding.node'), src = path.join(DIR, OLD), dst = path.join(DIR, NEW);
  if (!fs.existsSync(bind)) { console.log('ortfix: onnxruntime-node Windows dosyaları yok, atlandı'); return false; }
  if (OLD.length !== NEW.length) throw new Error('ortfix: ad uzunlukları eşit olmalı');
  if (fs.existsSync(src) && (!fs.existsSync(dst) || fs.statSync(dst).size !== fs.statSync(src).size)) fs.copyFileSync(src, dst);
  if (!fs.existsSync(dst)) throw new Error('ortfix: ' + NEW + ' oluşturulamadı');
  let b = fs.readFileSync(bind);
  const find = (s) => { const n = Buffer.from(s + '\0', 'latin1'), at = []; let i = -1; while ((i = b.indexOf(n, i + 1)) >= 0) at.push(i); return at; };
  const old = find(OLD), done = find(NEW);
  if (old.length === 0 && done.length === 1) { console.log('ortfix: zaten uygulanmış'); return true; }
  if (old.length !== 1) throw new Error('ortfix: içe aktarma adı bulunamadı (' + old.length + ')');
  b.write(NEW, old[0], 'latin1');
  // değişen dosyanın imzası geçersiz olur: imza tablosu kaldırılır (dosya imzasız sayılır), sağlama toplamı sıfırlanır
  const pe = b.readUInt32LE(0x3c);
  if (b.toString('latin1', pe, pe + 4) !== 'PE\0\0') throw new Error('ortfix: PE başlığı yok');
  const opt = pe + 24, magic = b.readUInt16LE(opt), dd = opt + (magic === 0x20b ? 112 : 96), sec = dd + 4 * 8;
  const va = b.readUInt32LE(sec), sz = b.readUInt32LE(sec + 4);
  if (va && va + sz === b.length) b = b.subarray(0, va);
  b.writeUInt32LE(0, sec); b.writeUInt32LE(0, sec + 4); b.writeUInt32LE(0, opt + 64);
  fs.writeFileSync(bind, b);
  console.log('ortfix: model motoru ' + NEW + ' adıyla bağlandı');
  return true;
}
module.exports = ortfix;
if (require.main === module) ortfix();
