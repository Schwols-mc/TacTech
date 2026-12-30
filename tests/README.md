# TacTech testleri

Video Analiz'in Windows'a özgü kısımları (saha tanıma modeli, kamera takibi) Linux'ta Electron ile denenir.

Gerekenler: `npm i electron@33.2.1 playwright@1.49.1` (ör. /tmp/el içinde), `windows/` klasöründe `npm ci`,
ffmpeg/ffprobe, saha modeli (`model-saha-v3` sürümündeki `tt_saha_kp_v3.onnx`), test videoları.

```
export NODE_PATH=/tmp/el/node_modules EL=/tmp/el/node_modules/electron/dist/electron KP_MODEL=/yol/tt_saha_kp_v3.onnx
xvfb-run -a node tests/refinepl.js          # çizgi oturtma (tarayıcı, video gerekmez)
xvfb-run -a node tests/va_kpcrash.js        # model süreci çökme senaryoları
KP_OLD=/yol/tt_saha_kp_v1.onnx xvfb-run -a node tests/va_kpupdate.js   # eski modelden yenisine geçiş: erteleme, iptal, bozuk indirme, indirme, eskinin silinmesi
TT_VID_SCO=/yol/kesit.mp4 xvfb-run -a node tests/va_auto.js   # Bul + takip uçtan uca
TT_VID_SCO=/yol/kesit.mp4 xvfb-run -a node tests/va_ahead.js  # oynatırken önden hesaplama (izlerken "Takip yok"a düşmemeli)
node tests/trackeval.js kesit.mp4 cikti.json [anlar.json]      # takip ölçümü (doğruluk referansıyla karşılaştırma için)
node tests/fix_0779.js                     # yapay zekâ maskesi kanalı + Google hata yanıtı (Electron gerekmez)
xvfb-run -a node tests/board_swap.js       # taktik tahtası: kale değiştir sonrası kanat yerleşimi (video gerekmez)
TT_VID=/yol/kesit.mp4 xvfb-run -a node tests/va_tools.js   # çizim araçları: ofsayt hattı kaldırıldı, eski kayıt bozulmuyor
xvfb-run -a node tests/va_oyuncumaske.js  # oyuncu maskeleri: hazırlık, önizleme, MP4, dondurma, görüş açısı, saklama, iptal, model çökmesi (kesiti kendi üretir; model gerekmez, TT_KM_FAKE=renk)
xvfb-run -a node tests/va_modelindir.js   # saha ve oyuncu modellerinin indirilmesi: bozuk dosya, iptal, kurulum (model gerekmez)
xvfb-run -a node tests/va_ring.js         # oyuncu etiketi: zemin halkası oyuncunun arkasından geçer (video gerekmez)
node tests/fixedcam.js                    # sabit kamera hesabı: kamera yeri, saha ölçüsü, 2–3 noktayla perspektif, arka plandan yön (yapay veri; Electron gerekmez)
TT_VID=/yol/kesit.mp4 xvfb-run -a node tests/va_scan.js      # tek düğmeyle tarama: izlerken, geri alırken, bölerken, çıkıp dönerken, durdurup sürdürürken; yeniden açılış (2-4 dk kesit)
TT_VID=/yol/kesit.mp4 xvfb-run -a node tests/va_akici.js     # akıcılık: tarama kapalıyken ve sürerken arayüz gecikmesi, oynatma, tarama hızı (en az 2 dk kesit)
TT_VID=/yol/kesit.mp4 xvfb-run -a node tests/va_isci.js      # arka plan işçileri: biri düşünce sürme, hata veren parçanın gizlenmemesi, tam kapanma, hiç açılamayınca eski yol (en az 3 dk kesit)
xvfb-run -a node tests/va_splitcam.js      # bölüm kesilince saha bilgisi iki parçada da kalır; eksik eski kayıt atılır
xvfb-run -a node tests/va_bgstore.js       # arka plan sözlüğünün saklanması (video gerekmez)
TT_VID=/yol/kesit.mp4 xvfb-run -a node tests/va_fixedcam.js  # sabit kamera kullanıcı akışı: ölçüyü görüntüden bulma, elle ölçü uyarısı, öneriyi uygulama, kapatıp açma (ana kamerası sabit kesit)
```

Ortak ortam değişkenleri: `TT_PAR=2` (tarama aynı anda iki parça; az çekirdekli makinede kendiliğinden tek parça olur), `TT_WK=0` (arka plan işçisi kapalı,
hesap pencerenin içinde), `TT_KP_MS` (saklanan model yanıtı için taklit süre) ve `TT_KP_BOS=1` (saklanmamış karede boş yanıt; yalnız hız ölçümü).
`TT_KM_FAKE`: oyuncu ayırma modeli (`renk` kırmızı pikselleri oyuncu sayar, `yok` özelliği kapatır ve testlerde varsayılandır, `dml-crash`/`all-crash` çökme).
`TT_SCAN=1` ile `trackeval.js` ölçümü tek düğmeli taramayla yapar.

`trackeval.js` ortam değişkenleri: `TT_HTML` (başka bir index.html ile dene), `TT_TRK` (takip ayarları, JSON; ör. `{"step":8}`),
`TT_FULLCAM=1` (Bul'dan sonra bütün bölümün kamerasını baştan hesapla; süre ölçümü için),
`KP_CACHE=klasör` (model sonuçlarını saklar; aynı kesiti yeniden ölçerken model beklenmez). Çıktıda `F` takibin (camAt),
`C` ekranda görünen perspektifin (calAt: takip yoksa anahtar kareler arası tahmin), `K` yalnız anahtar karelerle görünenin
saha→görüntü dönüşümüdür. Çıktıdaki `stats`:
model çağrısı (`calls`), işlenen kare (`grabs`), oynatmanın yavaşladığı an (`slow`), referans eşleştirme (`orb`) ve
kare başına süreler (`tAll`, `tLm` çizgi haritası, `tKlt` kısa takip, `tOrb` eşleştirme, `tRef` oturtma; ms toplamı).
