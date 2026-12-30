## TacTech 0.7.8.2

**Kurulum:** Tablette ve telefonda `TacTech.apk`, Windows'ta `TacTech.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz (PC): halka oyuncunun arkasından geçiyor
- **Yeni yapay zekâ modeli:** Oyuncu etiketinin halkası, dolgusu ve görüş açısı artık oyuncunun arkasından çok daha doğru geçiyor. Uzaktaki küçük oyuncularda da çalışır.
- Model ilk etikette bir kez indirilir (yaklaşık 67 MB), sonra internetsiz çalışır. İndirmezseniz eski yöntem kullanılır.
- **Tek düğme:** Etikette dört seçenek yerine "Oyuncunun arkasından geç: Açık / Kapalı" var. Yeni etikette açık gelir. Eski kayıtlarda "Kapalı" seçilmemiş etiketler açık sayılır.
- Oyuncular arka planda ayrılır, yüzdesi etikette görünür ve sonuç saklanır. Analizi yeniden açınca baştan hesaplanmaz.
- Video dışa aktarılırken önce bütün kareler hazırlanır; önizlemede ne görüyorsanız videoda da o çıkar.
- Etiketli bölümlerde önizleme daha akıcı oynar.
- Bilinen sınır: Çok uzak ve bulanık oyuncularda ayak bazen eksik kalabilir. Top hesaba katılmaz.

Model: RF-DETR-Seg Medium (Roboflow), Apache License 2.0; TacTech tarafından ONNX biçimine çevrildi.

## TacTech 0.7.8.1

**Kurulum:** Tablette ve telefonda `TacTech.apk`, Windows'ta `TacTech.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz (PC): tarama artık programı yavaşlatmıyor
- **Akıcı kullanım:** Saha taraması ayrı bir arka plan sürecinde çalışır. Tarama sürerken izlemek, çizmek ve gezinmek akıcı kalır.
- **Çok daha hızlı:** Bilgisayarın gücüne göre birkaç bölüm aynı anda taranır. Denediğimiz bilgisayarda (Ryzen 7, RTX 4060) 2 saatlik maçın tamamı 17 dakikada tarandı.
- **Kendini ayarlar:** Programı kullanırken tarama yavaşlar, bıraktığınızda hızlanır.
- Kalan süre tahmini daha doğru.
- **Düzeltme:** Uzun taramada bellek giderek doluyor, program ağırlaşabiliyordu.
- **Düzeltme:** Hesaplanamayan bölümler "saha bulunamadı" sayılıyordu. Artık yeniden denenir; yine olmazsa ne kadarının eksik kaldığı yazılır ve **Kaldığı yerden sürdür** ile tamamlanabilir.

## TacTech 0.7.8.0

**Kurulum:** Tablette ve telefonda `TacTech.apk`, Windows'ta `TacTech.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz (PC): sahayı tek düğmeyle tanıma
- **Yapay zekâ ile sahayı tanı:** Tek düğmeyle videonun tamamı arka planda bir kez taranır ve sonuç saklanır. Tarama sürerken izleyebilir ve çizebilirsiniz; bulunduğunuz yer önce hesaplanır.
- Tarama durdurulup kaldığı yerden sürdürülebilir. Programı kapatırsanız analiz yeniden açılınca kendiliğinden sürer.
- Zaman çizelgesindeki ince şerit sahanın hazır olduğu yerleri yeşil, bulunamadığı yerleri turuncu gösterir.
- Elle nokta işaretleme **Elle düzelt** altında duruyor.
- **Tek kamerayla çekilen maçlarda çok daha tutarlı:** Program ana kameranın yerini ve sahanın gerçek ölçüsünü görüntüden hesaplar. Çizgilerin az göründüğü anlarda çevredeki bina, ağaç ve panolardan yararlanır.
- **Yeni saha tanıma modeli:** Amatör sahalarda ve kısa kliplerde sahayı daha iyi bulur. Taramayı ilk başlattığınızda bir kez indirilir (yaklaşık 132 MB); isterseniz şimdilik eskisiyle devam edebilirsiniz.
- Daha önce hesaplanan videolarda yeni modelden yararlanmak için **Gelişmiş → Baştan tara** deyin.
- **Düzeltme:** Bir bölüm "Böl" ile kesildiğinde kesilen parçada saha bilgisi kaybolabiliyordu. Artık iki parçada da kalıyor.

Model: PnLCalib anahtar nokta ağı (M. Gutiérrez-Pérez, A. Agudo), CC BY 4.0; TacTech tarafından yeniden eğitildi.

## TacTech 0.7.7.9

**Kurulum:** Tablette ve telefonda `TacTech.apk`, Windows'ta `TacTech.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz (PC)
- **Düzeltme:** Oyuncu etiketinde yapay zekâ modu seçiliyken zemin halkası, oyuncu varken tamamen kaybolabiliyordu. Artık yalnız oyuncunun önüne geldiği yerde gizleniyor.

### Hesap ve eşitleme
- Google oturumu yenilenemediğinde Google'ın verdiği asıl yanıt **Hesap ve Ayarlar**'da görünüyor. Böylece eşitlemenin neden durduğu anlaşılabiliyor.
- Oturum yenilenemediğinde ana menüdeki hesap düğmesinin ipucu artık yeniden giriş yapmanızı söylüyor.

## TacTech 0.7.7.8

**Kurulum:** Tablette ve telefonda `TacTech.apk`, Windows'ta `TacTech.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz
- **Düzeltme:** Oyuncu etiketinin zemin halkası, oyuncunun ayakları halkanın ön yarısına taştığında oyuncunun üstünde kalıyordu. Artık halka zemine konmuş gibi oyuncunun arkasından geçiyor; ayağın önündeki kısım görünür kalıyor.
- Halkanın parıltısı ve içi dolu / yarı saydam dolgu da oyuncunun üstüne binmiyor.
- Oyuncunun gölgesi halkayı silmiyor.
- "Kapalı" ve "Oyuncu kutusu" ayarları eskisi gibi çalışır.

## TacTech 0.7.7.7

**Kurulum:** Tablette ve telefonda `TacTech.apk`, Windows'ta `TacTech.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Telefon
- **Düzeltme:** Taktik tahtasında takım kurulum penceresi telefonda aşağı kaydırılamıyordu; alttaki oyuncu listesine ulaşılamıyordu. Artık tablette olduğu gibi kayıyor.
- Kayıtlı kadro ve animasyon yükleme listesi de telefonda kaydırılabiliyor.
- Tablet ve bilgisayar görünümü değişmedi.

## TacTech 0.7.7.6

**Kurulum:** Tablette ve telefonda `TacTech.apk`, Windows'ta `TacTech.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Telefon desteği (Android)
- Aynı uygulama artık telefona da uyuyor. Telefon yatay tutulur; tablettekiyle aynı işlevler, küçük ekrana göre düzenlenmiş olarak gelir.
- **Ana menü:** Telefonda büyük düğmeler. Takım modunda üstte tek satırda sıradaki maç ve bu haftanın antrenman sayısı.
- **Yan paneller açılır-kapanır:** Taktik tahtasında araçlar ve yedekler; Antrenman'da antrenman listesi ve drill ekleme; Driller'de klasörler; Maç Günü'nde yedekler, kadro dışı ve fikstür; Fiziksel Testler'de test listesi ve tuş takımı; Video Analiz'de klasörler. Kapalı panel kenarda ince bir şerit olarak durur, dokununca açılır. Hangi panelin açık olduğu telefonda hatırlanır.
- Taktik tahtasındaki araçlar telefonda kaydırmadan sığar. Drill oluştururken bilgi paneli sahanın üstünde açılır.
- Takım kurulumu, Kayıtlı Takımlar, ayarlar ve diğer pencereler telefon ekranına sığar. Kadro tablosu yana kaydırılır.
- Tablet ve bilgisayar görünümü değişmedi.

## TacTech 0.7.7.5

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz · Kamera takibi (PC)
- **Amatör maç çekimleri:** Alçak tek kameralı, sık yakınlaşan çekimlerde (suni çim, tel çit, yazı bindirmesi) takip artık çalışıyor. Bir PGL maçının 6 dakikasında takip edilen süre %0'dan %30'a çıktı; "Bul"un sahayı tanıdığı kare 2'den 13'e çıktı.
- **Düzeltme:** Alçak kamerada kamera hesabı hata verip yarıda kalıyordu; video "Takip yok"a düşüp yeniden hesaplanıyordu.
- **"Bul" yeniden 8 saniyede bir:** 0.7.7.4'teki 24 saniye, takibin henüz hesaplanmadığı anlarda perspektifi bozuyordu. Bu yüzden hesap 0.7.7.4'e göre biraz daha uzun sürer.
- **Oynatırken önden hesaplama:** Video izlenirken kamera, oynatma noktasının önünden hesaplanıyor; izlerken "Takip yok"a düşmüyor.
- Kamera yakınlaşıp uzaklaştığında takip kopmadan devam ediyor.
- Yayın görüntüsünde ekranda 1 metreden fazla sapan kare oranı %2'den %0'a indi.
- Model yeniden indirilmez.

### Video Analiz · Çizim araçları
- **Ofsayt hattı** aracı kaldırıldı. Eski analizlerdeki ofsayt hatları görünmeye devam eder ve silinebilir.

### Taktik tahtası
- **Düzeltme:** "Kale değiştir"den sonra takım yeniden sahaya yerleştirilince sağ ve sol kanat ters düşüyordu. Örneğin misafir takımın sağ beki altta olması gerekirken üstte kalıyordu; ev sahibinde de tersi oluyordu. Takımlar artık hücum ettikleri kaleye göre yerleşiyor. Aynı mevkideki solak ve sağ ayaklı oyuncuların sırası da buna uyuyor.

## TacTech 0.7.7.4

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz · Kamera takibi (PC)
- **Kayma düzeltmesi:** Kamera dönerken ya da yakınlaşıp uzaklaşırken saha çizimleri artık kaymıyor. Takip her karede saha çizgilerine yeniden oturtuluyor. Çizgiler iyi oturmadığında ya da görüntü kesildiğinde saha tanıma modeli kendiliğinden yeniden çağrılıyor. Hiçbir ayar gerekmiyor.
- Kamerası sürekli hareket eden 7 dakikalık yayın ve taktik kamera görüntüsünde ölçülen hata yarıya indi (ortanca 0,38 m → 0,19 m). 1 metreden fazla sapan kare oranı %10'dan %1'e düştü. Takip edilen süre %93'ten %97'ye çıktı.
- **Daha az işlemci:** "Bul" artık 24 saniyede bir kareye bakıyor (önceden 8 saniyede bir); aradaki kareleri takip dolduruyor. Aynı videonun hesabı önceki sürüme göre yaklaşık %18 daha kısa sürüyor.
- Saha tanıma modeli işlemci çekirdeklerinin yarısını kullanıyor; hesap sürerken bilgisayar rahat kullanılabiliyor.
- Model yeniden indirilmez.

## TacTech 0.7.7.3

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz · Sahayı otomatik bul (PC)
- **Düzeltme:** Windows 11'de tarama "Current ORT Version is: 1.17.1" hatasıyla durmaya devam ediyordu. Windows, `onnxruntime.dll` adını gördüğünde kendi klasöründeki eski kopyayı veriyordu. TacTech'in model motoru artık kendine özgü bir adla (`ttonnxrt131.dll`) yükleniyor; sistemdeki dosyayla karışmıyor.
- Model yeniden indirilmez.

## TacTech 0.7.7.2

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz · Sahayı otomatik bul (PC)
- **Düzeltme:** Windows 11'de tarama "Model süreci kapandı … Current ORT Version is: 1.17.1" hatasıyla duruyordu. Windows kendi klasöründeki eski model motorunu yüklüyordu; TacTech artık kendi motorunu kullanıyor.
- Model yeniden indirilmez.

## TacTech 0.7.7.1

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz · Sahayı otomatik bul (PC)
- **Düzeltme:** Bazı bilgisayarlarda tarama "Model süreci kapandı" hatasıyla yarıda kalıyordu. Model artık Türkçe karakterli klasör yollarında da açılıyor; ekran kartında sorun çıkarsa aynı kare kendiliğinden işlemciyle yeniden denenir.
- Tek bir karedeki hata taramayı durdurmaz; üst üste 3 hatada durur ve nedenini yazar. Sorunlar `%APPDATA%\TacTech\models\kp-log.txt` dosyasına kaydedilir.
- Model yeniden indirilmez.

### Sürüm sayfası
- GitHub sürüm sayfasında artık yalnızca o sürümün notları görünür.

## TacTech 0.7.7.0

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz · Sahayı otomatik bul (yalnızca PC)
- **Perspektif paneli › Otomatik › Bul:** Saha tanıma modeli videoyu 8 saniyede bir tarar, sahayı bulduğu kareleri kendiliğinden referans yapar. Kamera takibi bu karelerle çalışır; elle saha noktası koymak artık zorunlu değil.
- Model ilk kullanımda bir kez indirilir (yaklaşık 132 MB, ilerleme çubuğuyla); sonra internetsiz çalışır. İnternet yoksa "Dosyadan seç" ile elle yüklenebilir. Dosya doğrulanır; bozuk ya da yanlış dosya kabul edilmez.
- Tarama arka planda sürer, panelden durdurulabilir. Ekran kartı varsa kullanılır, yoksa işlemciyle çalışır.
- Elle koyduğun referanslar her zaman önceliklidir. Bulunan kareler projeye yazılır, tablette de kullanılır. Gelişmiş › "Otomatik kareleri sil" ile kaldırılabilir.
- Sınır: bütün stadyumu gösteren çok geniş çekimlerde saha bulunamayabilir; orada elle 4 nokta koymak gerekir.
- Model: PnLCalib anahtar nokta ağı (M. Gutiérrez-Pérez, A. Agudo), CC BY 4.0.

## TacTech 0.7.6.9

**Kurulum:** Tablette `TacTech_AndTab.apk`, Windows'ta `TacTech_win.exe` dosyasını indirip kurun. Önceki sürümün üzerine güncelleme olarak kurulur; kayıtlarınız silinmez.

### Video Analiz · Oyuncu etiketi
- **İçi dolu / yarı saydam dolguda delik ve lekeler düzeltildi:** Oyuncunun ayağındaki gölge artık dolguyu delmiyor; oyuncunun kenarları yumuşak geçiyor, etrafında koyu kutu oluşmuyor; hareket ederken arkada iz kalmıyor. Dolgusuz halka aynen çalışır.

## TacTech 0.7.6.8


### Taktik tahtası ve drill ekranı
- **Metin aracı (T):** Sahaya tıkla, yaz, Enter. Shift+Enter yeni satır. Seç aracıyla taşınır, çift tıkla düzenlenir; sağ tık: yazı boyu (küçük/orta/büyük), zemin, renk, düzenle, sil. Drill'lere ve drill kartı önizlemesine de girer.
- **Yeni araç simgeleri:** Kalem, ok, kesik ok, cetvel, çember, dikdörtgen, silgi, geri al ve çizimleri sil yenilendi. Arka plan şeffaf; seçili araç yeşil.
- **Klavye kısayolları (PC):** S Seç · P Kalem · A Ok · Q Kesik ok · D Cetvel · O Çember · R Dikdörtgen · E Silgi · T Metin · M Malzemeler · C Renk · B Bağlantı · Ctrl+Z Geri al · Shift+Delete Çizimleri sil · Esc açık menüyü kapatır / Seç'e döner.
- Düzeltme: çizim menüsü açıkken Esc'e basınca ana menüye dönülüyordu.

### Video Analiz
- **Dışa aktarmada aralık yazma:** "Aralık" seçilince başlangıç ve bitiş süresi yazılır (39:35 · 0:39:35 · 2375). Süre ve tahmini boyut anında görünür; hatalı girişte uyarı.

## TacTech 0.7.6.7


### Video Analiz · Ses
- **Ses ekleme (A2):** Kaynaklar › "+ Ses ekle" ile müzik ya da ses dosyası (MP3, WAV, M4A, OGG, FLAC) bulunduğun saniyeye eklenir. Sürükle: taşı · uçlar: kısalt · sağ tık: ses düzeyi, yumuşak açılış/kapanış, sil.
- **Ses kaydı / anlatım (A3, yalnızca PC):** "● Kayıt"a bas; video bulunduğun saniyeden oynar, konuştuğun kaydedilir, durunca o saniyeye kendiliğinden yerleşir. Kayıtlar Belgeler › TacTech › Video Analiz › Kayıtlar klasöründe.
- **Maç sesi:** A1'e sağ tık ile ses düzeyi. Anlatım sırasında maç sesi ve müzik kendiliğinden kısılır (kapatılabilir).
- Dışa aktarılan MP4'te bütün sesler karıştırılır.

### Video Analiz · Google Drive
- Analiz videoları Drive › TacTech › Video Analiz › takım klasörüne gönderilir. Parça parça yüklenir; internet koparsa kaldığı yerden devam eder. Kartta "Drive'a gönderiliyor %…" / "Drive ✓".
- **Ayarlar (ana menü › Hesap ve Ayarlar):** "Analiz videolarını Drive'a gönder" (otomatik) ve "Ham maç videolarını da gönder" (maç videoları, sesler, ses kayıtları ve proje dosyası). Otomatik kapalıysa kartta sağ tık › Drive'a gönder.
- İlk gönderimde Google bir kez daha izin ister. TacTech yalnızca kendi oluşturduğu dosyaları görür.
- Analiz silinince Drive'daki kopyaları Drive çöp kutusuna taşınır (30 gün geri alınabilir).

### Video Analiz · Sağ panel
- Çizim araçları tek sıkı ızgarada (grup renkleri), "Bu anda" çizim listesi kendi içinde kayar; panel uzamaz.
- Perspektif paneli: kamera durumu tek satır, nadir ayarlar "Gelişmiş" altında, "Bitti" hep altta.
- Düzeltmeler: kamera hesaplanırken küçük sahadaki tıklamanın kaybolması; seçilen nokta yerine yakındaki başka noktanın yakalanması; 4 nokta tamamlanınca çevrenin yeniden hesaplanması; açılır balon açıkken Esc'in editörden çıkarması.

## TacTech 0.7.6.6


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
