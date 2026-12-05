TacTech Video Analiz "Sahayı otomatik bul" özelliğinin saha tanıma modeli. Uygulama bu dosyayı ilk kullanımda kendisi indirir; elle kurmaya gerek yoktur.

- Dosya: `tt_saha_kp_v1.onnx` (132.220.290 bayt)
- SHA-256: `85322eb2a1f795d1aad54bba155e17698f645aed09a9f1556260b8ac52e32864`

**Kaynak ve lisans:** Bu model, Marc Gutiérrez-Pérez ve Antonio Agudo'nun PnLCalib çalışmasının anahtar nokta ağırlıklarından (`SV_kp`, https://github.com/mguti97/PnLCalib) türetilmiştir. Özgün ağırlıklar Creative Commons Attribution 4.0 (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) lisanslıdır; bu dosya da aynı lisansla dağıtılır.

Atıf: M. Gutiérrez-Pérez, A. Agudo, "PnLCalib: Sports Field Registration via Points and Lines Optimization", arXiv:2404.08401.

**Yapılan değişiklikler:** Ağırlıklar ONNX biçimine dönüştürüldü (540×960 giriş) ve 16 bit kayan noktalı olarak saklandı (hesap 32 bit). Ağ yapısı ve öğrenilmiş değerler değiştirilmedi. Çıkarım ve son işlem kodu TacTech'e aittir; PnLCalib kodu kullanılmamıştır.
