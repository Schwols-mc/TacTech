TacTech Video Analiz "Yapay zekâ ile sahayı tanı" özelliğinin saha tanıma modeli. Uygulama (0.7.8.0 ve sonrası) bu dosyayı ilk kullanımda kendisi indirir; elle kurmaya gerek yoktur.

- Dosya: `tt_saha_kp_v3.onnx` (132.290.686 bayt)
- SHA-256: `1cccc5f20e89a3caa436d2c4538a5c4c0a7991cc1556977738cfdd228dc2941c`

**Kaynak ve lisans:** Bu model, Marc Gutiérrez-Pérez ve Antonio Agudo'nun PnLCalib çalışmasının anahtar nokta ağırlıklarından (`SV_kp`, https://github.com/mguti97/PnLCalib) türetilmiştir. Özgün ağırlıklar Creative Commons Attribution 4.0 (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) lisanslıdır; bu dosya da aynı lisansla dağıtılır.

Atıf: M. Gutiérrez-Pérez, A. Agudo, "PnLCalib: Sports Field Registration via Points and Lines Optimization", arXiv:2404.08401.

**Yapılan değişiklikler:** Ağırlıklar TacTech tarafından amatör saha ve yayın görüntüleriyle yeniden eğitildi (öğrenilmiş değerler değişti; ağ yapısı aynıdır), ONNX biçimine dönüştürüldü (540×960 giriş) ve 16 bit kayan noktalı olarak saklandı (hesap 32 bit). Özgün yazarlar bu değişiklikleri onaylamış ya da desteklemiş sayılmaz. Çıkarım ve son işlem kodu TacTech'e aittir; PnLCalib kodu kullanılmamıştır.
