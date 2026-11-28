# Araştırma Notları (Kasım 2026)

## e-Okul ders programı
- e-Okul'da **IOK09008 – Haftalık Ders Dağıtım Programı Verileri İndir** ekranı; ders saatleri, öğretmenler, şubeler, dersler ve kısıtları tek dosya (FET biçimi) olarak verir. Öncesinde IOK09001 (ders saatleri), IOK03001 (şube), IOK09003 (seçmeli dersler), IOK09004 (şube öğretmenleri) doldurulmalı.
- Haziran 2026 haberine göre MEB, FET motorunu e-Okul'a entegre ederek "otomatik ders programı" sürecini başlattı; program yine tek dosya olarak e-Okul'a geri yüklenir ve onaylanınca eskisi silinir.
- Bazı bilgisayarlarda indirme sorun çıkarabiliyor (tarayıcı/indirme engeli; raporlama ekranlarında Java seçeneği geçiyor). **Bu yüzden uygulama artık PDF / Word / Excel / yapıştırma ile de veri alıyor.**

## e-Okul devamsızlık (yoklama)
- e-Okul'a devamsızlığı dosyayla toplu yükleyen resmî bir ekran bulunamadı. Ticari ürünler (ör. K12NET) MEB ile özel entegrasyonla çift yönlü aktarım yapıyor; bu, okul düzeyinde kullanılabilen açık bir yol değil.
- Uygulamanın yaklaşımı: yoklama okul içinde (öğretmen paneli/ağ) alınır; **e-Okul'a giriş listesi** (şube, gün, öğrenci no, ad, tam/yarım gün) çıkarılır ki e-Okul'daki devamsızlık ekranına hızlı girilsin. Otomatik giriş (şifreyle robot) güvenlik ve MEB kuralları gereği yapılmaz.

## SMS
- Netgsm REST v2: temel adres `https://api.netgsm.com.tr/sms/rest/v2`, HTTP Basic kimlik doğrulama, gövde `{ msgheader, encoding: "TR", messages: [{ msg, no }] }` (her alıcıya ayrı metin). Kullanıcı kodu + API şifresi + onaylı başlık gerekir; panelden API erişimi ve IP izni açılmalı. Kimlik bilgileri tarayıcıda değil **sunucuda** tutulmalı → uygulamanın yerel sunucusu üzerinden gönderilir.
- Ücretsiz yedek: WhatsApp bağlantıları (wa.me) ve yazdırılabilir liste.

## Piyasadaki benzer ürünlerin modülleri (fikir için)
- Yoklama (öğretmen sınıfta saniyeler içinde alır, devamsızlık sınırı uyarısı), veli SMS / devamsızlık bildirimi, nöbet bildirimi, yönetici yetkilendirme/vekâlet.
- Uygulamaya eklenenler: ajanda/görevler, duyurular, ziyaretçi kaydı, veli görüşme kaydı, öğretmen izin takibi, toplantı tutanakları, evrak (gelen/giden yazı) kayıt defteri.

## Kaynaklar
- MEB e-Okul–FET kılavuzu (2010): https://silo.tips/download/e-okul-sstem-haftalik-ders-daitim-programi
- e-Okul üzerinden otomatik ders programı haberi (28.06.2026): https://www.guncelegitim.com/haber/mebden-yeni-adim-e-okul-uzerinden-otomatik-ders-programi-donemi-basladi-iste-ders-programi-hazirlama-sureci-29088.html
- e-Okul raporlama yardım dokümanı: https://reporteokul.meb.gov.tr/e-okul_raporlama_sistemi_yardim_dokumani.pdf
- K12NET e-Okul aktarımları: https://dokuman.k12net.com/baslarken/eokul.doc
- Netgsm Node istemcisi: https://app.unpkg.com/@netgsm/sms@1.1.11/files/README.md , Go istemcisi: https://pkg.go.dev/github.com/YusufDrymz/go-netgsm
- Yoklama/SMS ürün örnekleri: https://apps.apple.com/us/app/omlet-yoklama/id1333078749 , https://apps.apple.com/us/app/id6446244204
