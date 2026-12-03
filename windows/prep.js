// Uygulama dosyalarını app/ klasörüne kopyalar (Windows ve Linux'ta aynı çalışır)
const fs = require('fs'), path = require('path');
const app = path.join(__dirname, 'app'), root = path.join(__dirname, '..');
fs.rmSync(app, { recursive: true, force: true }); fs.mkdirSync(path.join(app, 'mp'), { recursive: true });
['index.html', 'sw.js', 'manifest.json'].forEach(f => fs.copyFileSync(path.join(root, f), path.join(app, f)));
fs.cpSync(path.join(root, 'icons'), path.join(app, 'icons'), { recursive: true });
const mp = path.join(__dirname, 'vendor', 'mediapipe'); fs.readdirSync(mp).forEach(f => fs.copyFileSync(path.join(mp, f), path.join(app, 'mp', f)));
console.log('app hazır:', fs.readdirSync(app).join(', '), '· mp:', fs.readdirSync(path.join(app, 'mp')).length, 'dosya');
