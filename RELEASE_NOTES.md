## TacTech 0.7.6.1

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz – Perspektif kamera takibi (Windows)
- **Kamerayı takip et:** Perspektif panelindeki düğmeyle program bölümü bir kez tarar ve kameranın kaymasını, dönmesini, yakınlaşmasını bulur. Saha kamera hareket ettikçe yerinde kalır.
- **Noktalar farklı saniyelerde:** İlk karede 4 nokta yeter; kamera kaydıkça diğer noktaları başka saniyelerde işaretleyebilirsiniz. Hepsi aynı sahada birleşir ve doğruluğu artırır.
- **Kadraj dışı noktalar kaybolmaz:** Ekranın kenarında numaralı okla gösterilir; küçük sahada kesikli halkayla görünür.
- **Kesme:** Tekrar ya da yakın çekim gibi sahne değişimlerinde takip yeniden başlar; panel o sahnede 4 nokta işaretlemenizi ister.
- Kayma görürseniz o anda bir noktayı sürükleyerek düzeltin.

Kamera takibi için OpenCV (Apache-2.0) kullanılır; ücretsiz ve internetsiz çalışır. Tablette otomatik takip yoktur, noktalar elle düzeltilir.
