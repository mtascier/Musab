# Yol Haritası (çalışma planı)

Bu dosya, uzun süren geliştirmede kaldığım yeri takip etmek içindir.
Her oturum dönüşünde buradan devam edilir. [x] = bitti, [ ] = yapılacak, [~] = yarım.

## Kullanıcının istekleri (28.11.2026 gece)

1. e-Okul'dan dosya indirmek her bilgisayarda olmuyor (Java vb.) → **PDF, Excel, Word** dosyalarını anlayıp öğretmen/şube/ders/ders dağılımı ekleyebilmeli.
2. **Yazıyla her şey yapılabilmeli**: saatleri düzeltmek, dersi taşımak, öğretmen eklemek… elle yapılabilen her şey komutla.
3. Arayüz karmaşık ve "yapay zekâ yapmış gibi" duruyor → sade, düzenli, resmî/kurumsal görünüm.
4. Araştırmayı iyi yap (e-Okul yönetim modülleri, entegrasyon yolları).
5. **Mesaj sistemi** (veli/öğretmene otomatik mesaj) ve **yoklama** (alıp e-Okul'a aktarma).
6. **Ağ üzerinden çalışma**: bir bilgisayarda açılan sistem okul ağındaki diğer bilgisayarlardan da açılabilmeli; kullanıcı adı/şifre; **yönetici paneli**.
7. e-Okul yönetim kısmını incele, entegre ol.
8. Müdür/müdür yardımcılarının işine yarayacak **ek modüller** (okula özel).
9. İleride: öğretmen ve öğrenci paneli (konuşulacak; altyapı hazırlanabilir).

## Plan

### A. Araştırma
- [ ] e-Okul yönetim modülleri, devamsızlık girişi, veli bilgilendirme/SMS, dışa/içe aktarma imkânları
- [ ] Türkiye SMS sağlayıcı API'leri (Netgsm, İleti Merkezi vb.), WhatsApp seçenekleri
- [ ] Bulguları docs/ARASTIRMA.md'ye yaz

### B. Dosyadan veri alma (PDF / Word / Excel)
- [ ] PDF metin + tablo çıkarma (pdfjs-dist), Word (.docx, mammoth)
- [ ] Çıkan tabloyu mevcut sütun eşleştirme ekranına bağla
- [ ] Tablosuz metinden (ör. e-Okul çıktısı PDF) satır tanıma: öğretmen listesi, şube listesi, ders dağılımı
- [ ] İsteğe bağlı: Claude ile belgeyi okuma (PDF doğrudan gönderilir)

### C. Yazıyla her şey (komut sistemi)
- [ ] Komut motoru: ders taşı/değiştir, saat ekle/sil, zil saatleri, öğretmen/şube/ders ekle-sil, atama yap, nöbet, kural…
- [ ] Yerel Türkçe ayrıştırıcı (yaygın komutlar) + Claude araç kullanımı (her şey)
- [ ] Her komutun önizlemesi ve geri alma

### D. Arayüz sadeleştirme
- [ ] Emoji, gradyan, "çip" kalabalığını kaldır; düz, kurumsal tasarım
- [ ] Menü: az ve net başlıklar; sayfa düzeni tutarlı
- [ ] Açıklama kutuları kısa ve sakin

### E. Ağ (çok bilgisayar) + kullanıcılar
- [ ] Masaüstü uygulaması içinde yerel sunucu (okul ağında http://IP:port)
- [ ] Veri sunucuda (dosya), tüm bilgisayarlarda aynı veri, anlık eşitleme
- [ ] Giriş ekranı, kullanıcı/şifre (güvenli özet), roller (yönetici, müdür yrd., öğretmen)
- [ ] Yönetici paneli: kullanıcı ekle/sil/şifre sıfırla, oturumlar, işlem kaydı

### F. Mesaj + yoklama
- [ ] Yoklama ekranı (ders/gün bazında), öğretmen girişi
- [ ] e-Okul'a aktarım için çıktı (araştırmaya göre)
- [ ] Mesaj: şablonlar, toplu gönderim, SMS sağlayıcı ayarı; sağlayıcı yoksa WhatsApp/yazdırma
- [ ] Otomatik mesajlar: devamsızlık bildirimi, görevlendirme bildirimi, nöbet hatırlatma

### G. Okula özel ek modüller
- [ ] Ajanda / görev takibi, duyurular
- [ ] Ziyaretçi kaydı, veli görüşme kaydı
- [ ] Öğretmen izin takibi
- [ ] Toplantı tutanakları, resmî yazı/evrak kayıt defteri
- [ ] Sınav takvimi, nöbet, demirbaş (değerlendir)

### H. Teslim
- [ ] Testler, ekran kontrolleri, yeni sürüm (Windows kurulum), README, kullanıcıya özet
