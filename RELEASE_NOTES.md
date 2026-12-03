## TacTech 0.7.6.0

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz – Perspektif
- Sahanın 17 bilinen noktası (köşeler, orta çizgi uçları, santra, ceza sahası köşeleri, penaltı noktaları) panelde küçük bir sahada gösterilir.
- Önce küçük sahada noktaya, sonra videoda aynı yere basılır; sıradaki nokta kendiliğinden seçilir. En az 4 nokta yeter, 12–14 nokta daha doğru sonuç verir.
- Kamera hareket ediyorsa başka bir anda noktalar sürüklenerek düzeltilir (anahtar kare).
- Saha ölçüsü (boy × en) bir kez girilir, takım için hatırlanır.

### Video Analiz – Çizim
- **Yeni düzen:** İşaretler solda (Kaynaklar · Araçlar · İşaretler), çizim araçları ve ayarları sağda.
- **Sağ tık:** videodaki çizime sağ tıklayınca tüm ayarları açılır (renk, kalınlık, boyut, animasyon, çoğalt, sil…); boş yere sağ tıklayınca araç menüsü.
- **Kalınlık ve boyut:** 1–100 arası kaydırıcı.
- **Oyuncu etiketi:** dönen kesikli halka, parıltı ve iç halka, dönüş hızı ayarı. Video durunca ya da dondurmada da döner; MP4'te de döner.
- **Oyuncunun arkasından geçme:** Otomatik (yapay zekâ – yalnızca Windows, ücretsiz ve internetsiz), geliştirilmiş Çim rengi, Oyuncu şekli, Kapalı. "Maskeyi göster" ile çizimin gizlendiği yer pembe görünür.
- **Çizim izleri Ç1, Ç2, Ç3…:** her izde araç simgesi ve adı; çubuğu başka ize sürükleyerek öne/arkaya al (üstteki iz önde); izi gizle (göz) ya da kilitle; ok ile tek satıra daralt. Çubuğun üzerine gelince çizim videoda yanıp söner.

**Not:** Yapay zekâ ayırması uzaktaki küçük oyuncularda zayıf kalabilir; o zaman "Oyuncu şekli" ya da "Çim rengi" seçin. Eski 4 noktalı perspektif çalışmaya devam eder; düzenlemek isterseniz yeni yöntemle yeniden ayarlanır.

Yapay zekâ ayırması için Google MediaPipe Selfie Segmentation (Apache-2.0) kullanılır.
