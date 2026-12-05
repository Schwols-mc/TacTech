## TacTech 0.7.6.6

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz · Perspektif (kamera dönünce kayma)
- **Yeni kamera hesabı:** Program artık bütün videoyu baştan sona takip etmez. 4 nokta işaretlediğiniz kareyi referans alır, her anı bu referans karelerle karşılaştırarak kamerayı bulur, sonra saha çizgilerine göre ince ayar yapar. Kayma birikmez.
- **Kendiliğinden çoğalan referanslar:** Saha çizgileriyle doğrulanan yeni bakış açıları otomatik referans olur. Kamera daha önce görmediği bir bölgeye dönerse (ör. öbür ceza sahası) orada 4 nokta işaretlemeniz yeterli.
- **Beklemek yok:** Hesap bulunduğunuz anın çevresinde (10 sn geri, 40 sn ileri) ve çizim eklediğiniz yerlerde arka planda yapılır. Dışa aktarmadan önce çizimlerin olduğu yerler tamamlanır.
- **Panel:** "Bu an hazır" / "Kamera takibi yok" uyarısı, ilerleme, Durdur, "Bu çevreyi hesapla", "Tüm bölümü hesapla".
- **Aynı çizgideki noktalar:** Noktaların çoğu aynı çizgideyse (ör. hepsi orta çizgide) perspektif bozuk çıkıyordu. Artık panel uyarır ve başka bir çizgiden nokta ister.
- **Kaynak önizlemesi hatası düzeltildi:** Kaynaklar sekmesinde videoyu ilerletip işaretlenen noktalar hep aynı anahtar kareye yazılıyordu ("Anahtar kareler · 1"). Artık zaman çizelgesindeki aynı ana geçilir; o an zaman çizelgesinde yoksa uyarı verilir.
- Kamera verisi ayrı dosyada tutulur (uzun maçlarda kayıt alanı dolmaz). Eski projeler açılır; eski takip verisi olduğu gibi çalışır.

## TacTech 0.7.6.5 (yüklenmedi, bu sürüme dahil)


### Video Analiz
- **Proje listesinde sağ tık:** Aç, Bilgileri düzenle (ad, takımlar, skor, tarih, not, klasör), Klasöre taşı, Çoğalt, Sil. Silmek için artık dışa aktarma ekranına girmek gerekmez. Tablette karta uzun basın ya da köşedeki ⋯ düğmesine dokunun.
- **Kesme/Çizim düğmeleri kaldırıldı:** Tek düzenleme ekranı; kesme araçları solda, çizim araçları sağda, ikisi aynı anda kullanılır.
- **Kısayol:** A = Pas oku, Shift+A = İleriyi seç.
- **Çizim ayarları sağ tıkla:** Çizim eklenince ya da seçilince ayarlar sağ panelde açılmaz. Videoda çizime, zaman çizelgesinde çizim çubuğuna ya da dondurma bloğuna sağ tıklayın. Sağ panelde seçili çizimin adı ve "Ayarlar" düğmesi görünür.
