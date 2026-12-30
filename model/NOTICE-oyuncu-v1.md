TacTech Video Analiz'de oyuncu etiketinin halkasını oyuncunun arkasından geçiren oyuncu ayırma modeli. Uygulama (0.7.8.2 ve sonrası) bu dosyayı ilk kullanımda kendisi indirir; elle kurmaya gerek yoktur.

- Dosya: `tt_oyuncu_seg_v1.onnx` (67.152.494 bayt)
- SHA-256: `fddd8e40f7d547f3eb03a50f2652b7302bfcf3ae2d15901ed9f329cb05b537a6`

**Kaynak ve lisans:** Bu model, Roboflow'un RF-DETR-Seg Medium ağırlıklarından (https://github.com/roboflow/rf-detr) türetilmiştir. Özgün ağırlıklar Apache License 2.0 lisanslıdır; bu dosya da aynı lisansla dağıtılır (`LICENSE-APACHE-2.0.txt`).

Atıf: I. Robinson, P. Robicheaux, M. Popov, D. Ramanan, N. Peri, "RF-DETR: Real-Time Detection Transformer", ICLR 2026, arXiv:2511.09554.

**Yapılan değişiklikler:** Ağırlıklar ONNX biçimine dönüştürüldü (432×432 giriş) ve 16 bit kayan noktalı olarak saklandı (hesap 32 bit). Öğrenilmiş değerler yeniden eğitilmedi. Roboflow bu değişiklikleri onaylamış ya da desteklemiş sayılmaz.
