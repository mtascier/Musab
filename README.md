# Okul Ders Programı

Okul müdürleri ve müdür yardımcıları için ders programı ve okul yönetimi uygulaması.
Bilgisayara kurulur; okul ağındaki diğer bilgisayarlar (ve telefon/tablet) tarayıcıdan aynı sisteme kullanıcı adı ve şifreyle girer.
Veriler okulun kendi bilgisayarında tutulur, her gün yedeklenir.

## Neler var?

**Ders programı**
- Çakışmasız otomatik ders programı: blok dersler, öğretmen müsaitliği, boş gün isteği, laboratuvar/spor salonu, ikili öğretim, öğle arası
- Sürükle-bırak ile düzenleme, kilitleme, geri al/yinele
- Şube, öğretmen, derslik programları ve okul geneli çarşaf liste (yazdırma / PDF, Excel)

**Yazarak işlem** — elle yapılan her şey cümleyle yapılabilir; uygulama önce ne yapacağını gösterir, onaylanınca uygular:
- "5-A pazartesi 3. saat ile salı 5. saati değiştir" · "5-A'nın çarşamba 2. saatteki dersini cuma 6. saate al"
- "İlk ders 08:30, ders 40 dakika, teneffüs 10 dakika, öğle arası 5. dersten sonra 40 dakika" · "1. ders 08:20-09:00 olsun"
- "Zeynep Arslan matematik öğretmeni olarak ekle" · "5-A matematiğini Ayşe Kaya versin" · "5-A'da Ayşe Kaya yerine Fatma Şahin girsin"
- "Ahmet Yılmaz salı bahçe nöbetçisi olsun" · "7-D şubesi ekle" · "Programı yeniden oluştur"
- Kurallar: "Ahmet Bey pazartesi ilk iki saat boş olsun", "Ayşe Hanım ile Mehmet Bey beraber gidip geliyorlar", "haftada 3 gün gelsin", "beden eğitimi son saatte olmasın"
- İnternetsiz çalışır; isteğe bağlı Claude yapay zekâ desteğiyle çok daha serbest cümleler anlaşılır. Mikrofonla sesli söylenebilir (tarayıcıda).

**Veri alma (e-Okul / MEBBİS)**
- PDF, Word (.docx), Excel, CSV belgeleri ve sayfadan kopyala-yapıştır; sütunlar otomatik tanınır
- Taranmış belge ve fotoğraflar için yapay zekâ ile okuma (isteğe bağlı)
- e-Okul'un *Haftalık Ders Dağıtım Programı Verileri İndir* (IOK09008) dosyası; hazırlanan program `mebeokuldangelendata_timetable.csv` olarak e-Okul'a geri yüklenir

**Günlük işler**
- Yoklama (ders saati / gün boyu; öğretmenler kendi hesabından telefondan alabilir), günlük özet, öğrenci devamsızlık toplamları
- e-Okul devamsızlık giriş listesi (tam / yarım gün, özürlü / özürsüz)
- Mesaj: velilere ve öğretmenlere SMS (Netgsm), WhatsApp bağlantıları veya Excel listesi; gelmeyen öğrencilerin velilerine otomatik SMS; her akşam ertesi günün nöbetçilerine otomatik hatırlatma
- Yerine görevlendirme (izin defterindeki izinliler otomatik görünür), nöbet çizelgesi, raporlar (ders yükü, ek ders, tebliğ listesi)

**Okul defterleri** — Ajanda/görevler, duyurular (öğretmenler kendi ekranında görür), öğretmen izinleri, ziyaretçi defteri, veli görüşmeleri, toplantı tutanakları, evrak kayıt, sınav takvimi, demirbaş. Hepsi aranabilir, yazdırılabilir, Excel'e aktarılabilir.

**Telefondan kullanım**
- Telefon ve tablete uygun arayüz (açılır menü); öğretmenler yoklamayı sınıfta telefondan alır
- **Android uygulaması**: okul sunucusunun adresi bir kez yazılır (Yönetim → Ağ bağlantısı'ndaki karekod/adres)
- iPhone ve diğerleri: tarayıcıdan okul adresine girip "Ana ekrana ekle"

**Güncelleme ve uzaktan destek**
- Program yeni sürümü kendisi denetler, indirir ve kapanırken kurar (Yönetim → Güncelleme); güncelleme adresi kendi sunucunuz olarak değiştirilebilir
- Uzaktan destek (Yönetim → Uzaktan destek): süreli destek hesabı, tanılama/destek paketi, sunucu günlüğü, uzak masaüstü yönlendirmesi

**Kullanıcılar ve yönetim**
- Roller: Yönetici (müdür), Müdür yardımcısı, Öğretmen
- Yönetim paneli: kullanıcı ekleme/şifre sıfırlama/kapatma, açık oturumlar, işlem kaydı (kim ne zaman ne yaptı), ağ adresi, SMS ayarları, günlük yedeklerden geri dönüş
- Değişiklikler tüm bilgisayarlarda anında görünür

## Kurulum (Windows)

1. Sürümler sayfasından **Okul-Ders-Programi-Kurulum-x.y.z.exe** dosyasını indirip çalıştırın. Windows uyarı verirse *Ek bilgi → Yine de çalıştır*.
2. İlk açılışta yönetici (müdür) hesabını oluşturun.
3. Diğer bilgisayarlar için: *Yönetim → Ağ bağlantısı*'nda yazan adresi (ör. `http://192.168.1.20:4780`) o bilgisayarların tarayıcısına yazın. Windows güvenlik duvarı sorarsa "Özel ağlar"a izin verin. Program kurulu bilgisayar açık olmalıdır.

Veriler `%APPDATA%/okul-ders-programi/okul-verisi` klasöründe durur (menü: *Ağ → Veri klasörünü aç*).

## Android uygulaması

Sürümler sayfasından **Okul-Ders-Programi-Android-x.y.z.apk** dosyasını telefona indirip kurun (bilinmeyen kaynaklardan yüklemeye izin vermeniz gerekebilir). Açılışta okul sunucusunun adresini yazın (ör. `192.168.1.20`). Telefon okulun Wi-Fi ağına bağlı olmalıdır.

## Web sitesi

`site/` klasöründeki tanıtım sitesi ve tarayıcıda denenebilen uygulama, varsayılan dala gönderildiğinde GitHub Pages'te yayınlanır (`https://mtascier.github.io/Musab/`). Depo ayarlarında *Pages → Source: GitHub Actions* seçilmelidir.

## e-Okul hakkında

e-Okul'un dışarıya açık bir bağlantı servisi (API) yoktur; şifreyle otomatik giriş yapmak güvenlik ve MEB kuralları gereği yapılmaz.
Bu yüzden veri alışverişi e-Okul'un kendi dosyaları/ekranları ve belgeler üzerinden yapılır. Ayrıntılar: [docs/ARASTIRMA.md](docs/ARASTIRMA.md).

## Geliştirme

```bash
npm install
npm run dev          # tarayıcıda (sunucusuz, tek kullanıcı)
npm run masaustu     # masaüstü programı (yerel sunucuyla)
npm test             # testler
npm run paket:win    # Windows kurulum dosyası (Windows'ta)
node electron/sunucu.cjs   # sadece sunucu (önce npm run build)
```

GitHub Actions: her gönderimde test/derleme (CI); gönderim mesajında `[sürüm]` geçtiğinde veya `v*` etiketiyle Windows kurulum dosyası (+ otomatik güncelleme için latest.yml) ve Android APK derlenip Sürümler sayfasına eklenir. Android projesi `mobil/` klasöründedir (Capacitor).

Teknik: React + TypeScript + Vite, Electron, Node.js yerleşik HTTP sunucusu (SSE ile anlık eşitleme, scrypt şifre özeti), pdf.js, mammoth, SheetJS, isteğe bağlı Anthropic Claude API.
