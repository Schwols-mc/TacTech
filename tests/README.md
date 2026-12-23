# TacTech testleri

Video Analiz'in Windows'a özgü kısımları (saha tanıma modeli, kamera takibi) Linux'ta Electron ile denenir.

Gerekenler: `npm i electron@33.2.1 playwright@1.49.1` (ör. /tmp/el içinde), `windows/` klasöründe `npm ci`,
ffmpeg/ffprobe, saha modeli (`model-saha-v1` sürümündeki `tt_saha_kp_v1.onnx`), test videoları.

```
export NODE_PATH=/tmp/el/node_modules EL=/tmp/el/node_modules/electron/dist/electron KP_MODEL=/yol/tt_saha_kp_v1.onnx
xvfb-run -a node tests/refinepl.js          # çizgi oturtma (tarayıcı, video gerekmez)
xvfb-run -a node tests/va_kpcrash.js        # model süreci çökme senaryoları
TT_VID_SCO=/yol/kesit.mp4 xvfb-run -a node tests/va_auto.js   # Bul + takip uçtan uca
TT_VID_SCO=/yol/kesit.mp4 xvfb-run -a node tests/va_ahead.js  # oynatırken önden hesaplama (izlerken "Takip yok"a düşmemeli)
node tests/trackeval.js kesit.mp4 cikti.json [anlar.json]      # takip ölçümü (doğruluk referansıyla karşılaştırma için)
node tests/fix_0779.js                     # yapay zekâ maskesi kanalı + Google hata yanıtı (Electron gerekmez)
xvfb-run -a node tests/board_swap.js       # taktik tahtası: kale değiştir sonrası kanat yerleşimi (video gerekmez)
TT_VID=/yol/kesit.mp4 xvfb-run -a node tests/va_tools.js   # çizim araçları: ofsayt hattı kaldırıldı, eski kayıt bozulmuyor
xvfb-run -a node tests/va_ring.js         # oyuncu etiketi: zemin halkası oyuncunun arkasından geçer (video gerekmez)
```

`trackeval.js` ortam değişkenleri: `TT_HTML` (başka bir index.html ile dene), `TT_TRK` (takip ayarları, JSON; ör. `{"step":8}`),
`TT_FULLCAM=1` (Bul'dan sonra bütün bölümün kamerasını baştan hesapla; süre ölçümü için). Çıktıda `F` takibin (camAt),
`C` ekranda görünen perspektifin (calAt: takip yoksa anahtar kareler arası tahmin), `K` yalnız anahtar karelerle görünenin
saha→görüntü dönüşümüdür. Çıktıdaki `stats`:
model çağrısı (`calls`), işlenen kare (`grabs`), oynatmanın yavaşladığı an (`slow`), referans eşleştirme (`orb`) ve
kare başına süreler (`tAll`, `tLm` çizgi haritası, `tKlt` kısa takip, `tOrb` eşleştirme, `tRef` oturtma; ms toplamı).
