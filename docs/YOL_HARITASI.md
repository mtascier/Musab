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
- [x] e-Okul yönetim modülleri, devamsızlık girişi, veli bilgilendirme/SMS, dışa/içe aktarma imkânları
- [x] Türkiye SMS sağlayıcı API'leri (Netgsm), WhatsApp seçenekleri
- [x] Bulguları docs/ARASTIRMA.md'ye yaz

### B. Dosyadan veri alma (PDF / Word / Excel)
- [x] PDF metin + tablo çıkarma (pdfjs-dist), Word (.docx, mammoth)
- [x] Çıkan tabloyu mevcut sütun eşleştirme ekranına bağla
- [x] Tablosuz metinden (ör. e-Okul çıktısı PDF) satır tanıma: öğretmen listesi, şube listesi, ders dağılımı
- [x] İsteğe bağlı: Claude ile belgeyi okuma (PDF doğrudan gönderilir)

### C. Yazıyla her şey (komut sistemi)
- [x] Komut motoru: ders taşı/değiştir, saat ekle/sil, zil saatleri, öğretmen/şube/ders ekle-sil, atama yap, nöbet, kural…
- [x] Yerel Türkçe ayrıştırıcı (yaygın komutlar) + Claude araç kullanımı (her şey)
- [x] Her komutun önizlemesi ve geri alma

### D. Arayüz sadeleştirme
- [x] Emoji, gradyan, "çip" kalabalığını kaldır; düz, kurumsal tasarım
- [x] Menü: az ve net başlıklar; sayfa düzeni tutarlı
- [x] Açıklama kutuları kısa ve sakin

### E. Ağ (çok bilgisayar) + kullanıcılar
- [x] Masaüstü uygulaması içinde yerel sunucu (okul ağında http://IP:port)
- [x] Veri sunucuda (dosya), tüm bilgisayarlarda aynı veri, anlık eşitleme
- [x] Giriş ekranı, kullanıcı/şifre (güvenli özet), roller (yönetici, müdür yrd., öğretmen)
- [x] Yönetici paneli: kullanıcı ekle/sil/şifre sıfırla, oturumlar, işlem kaydı

### F. Mesaj + yoklama
- [x] Yoklama ekranı (ders/gün bazında), öğretmen girişi
- [x] e-Okul'a aktarım için çıktı (araştırmaya göre)
- [x] Mesaj: şablonlar, toplu gönderim, SMS sağlayıcı ayarı; sağlayıcı yoksa WhatsApp/yazdırma
- [~] Otomatik mesajlar: devamsızlık bildirimi (tamam); görevlendirme/nöbet hatırlatma şablonları var, zamanlanmış gönderim yok

### G. Okula özel ek modüller
- [x] Ajanda / görev takibi, duyurular
- [x] Ziyaretçi kaydı, veli görüşme kaydı
- [x] Öğretmen izin takibi
- [x] Toplantı tutanakları, resmî yazı/evrak kayıt defteri
- [ ] Sınav takvimi, demirbaş (sonraya)

### H. Teslim
- [x] Testler, ekran kontrolleri, yeni sürüm v1.1.0 (Windows kurulum), README, kullanıcıya özet

## Durum (29.11.2026 gece)
- A–G büyük ölçüde tamamlandı; H (sürüm) yapılıyor: videolar yeni arayüzle yeniden kaydedildi, README güncellendi, v1.1.0 yayını.

---

## İkinci tur istekler (29.11.2026, 00:35 — sabah 07:00'ye kadar çalışılacak)

1. **Uzaktan güncelleme**: program sunucu üzerinden kendini güncelleyebilmeli.
2. **Uzaktan destek**: geliştirici okula uzaktan yardım edebilmeli.
3. **Mobil uygulama** (öğretmen/idare telefondan kullanabilsin).
4. **Web sitesi** (ürün tanıtım sayfası, indirme bağlantıları).

### Plan
- [x] I. Telefona uygun arayüz (açılır menü, dar ekran düzenleri, yoklama telefondan rahat)
- [x] J. Otomatik güncelleme: electron-updater; güncelleme adresi ayarlanabilir (varsayılan GitHub Sürümler); "Güncellemeleri denetle", indir, yeniden başlatıp kur; iş akışı latest.yml yükler
- [x] K. Uzaktan destek: Yönetim → Destek: sürüm/sistem bilgisi, sunucu günlüğü, süreli destek hesabı (ör. 24 saat), destek paketi (tanılama dosyası), uzak masaüstü (AnyDesk vb.) yönlendirmesi; güncelleme sunucusundan duyuru/sürüm notu
- [x] L. Android uygulaması (Capacitor): okul sunucu adresi girilir, uygulama içinde açılır; GitHub Actions APK derler ve sürüme ekler. iPhone: Safari → Ana ekrana ekle (PWA)
- [x] M. Web sitesi (site/): tanıtım, özellikler, ekran görüntüleri, videolar, indirme; GitHub Pages iş akışı (site + deneme uygulaması)
- [x] N. Testler, sürüm v1.2.0, README, özet

## Durum (29.11.2026, 04:50)
- İkinci tur tamamlandı. Yayınlanan son sürüm: **v1.2.2** (Windows kurulum + taşınabilir + otomatik güncelleme dosyası + Android APK).
- Ek olarak: sınav takvimi ve demirbaş defterleri, otomatik nöbet hatırlatma SMS'i, sunucu testleri, güvenlik düzeltmeleri.
- Bekleyen (kullanıcı kararı): web sitesinin yayını için dalın `main` ile birleştirilmesi ve Pages'in açılması; öğretmen/öğrenci paneli ayrıntıları.
