# Okul Ders Programı

Okul müdürleri ve müdür yardımcıları için **ders programı hazırlama** uygulaması.
Tarayıcıda çalışır, kurulum gerektirmez, internetsiz de çalışır. Veriler yalnızca kullanılan bilgisayarda saklanır.

## Neler yapar?

| | |
|---|---|
| **e-Okul ile veri alışverişi** | e-Okul'un *Haftalık Ders Dağıtım Programı Verileri İndir* (IOK09008) dosyasını okur: öğretmenler, şubeler, dersler, ders saatleri ve ders dağılımı tek seferde gelir. Hazırlanan program `mebeokuldangelendata_timetable.csv` olarak e-Okul'a geri yüklenir. |
| **Yazıyla (veya sesle) talimat** | "Ahmet Yılmaz pazartesi ve salı ilk iki saat boş olsun", "Ayşe Kaya ile Mehmet Demir beraber gidip geliyorlar", "Fatma hoca haftada 3 gün gelsin", "Beden eğitimi son saatte olmasın" gibi cümleleri anlar ve programı buna göre yapar. İsteğe bağlı olarak Claude yapay zekâsı ile daha serbest cümleler de anlaşılır. |
| **Otomatik program** | Öğretmen/şube/derslik çakışması olmadan saniyeler içinde program. Blok dersler (2+2+1), öğretmen müsaitliği, boş gün isteği, laboratuvar/spor salonu, ikili öğretim (sabahçı/öğlenci), öğle arası. |
| **Elle düzenleme** | Sürükle-bırak, kilitleme, uygun saatlerin yeşil gösterilmesi, geri al / yinele. |
| **Çıktılar** | Şube, öğretmen ve derslik programları, okul geneli çarşaf liste (A4 yatay), Excel paketi, PDF (yazdır → PDF olarak kaydet). |
| **Günlük işler** | Yerine ders görevlendirme (en uygun boş öğretmen önerisi), nöbet çizelgesi (otomatik dağıtım), ders yükü / ek ders raporu, boş derslik/öğretmen bulma, tebliğ-tebellüğ listesi. |
| **Diğer veri aktarımı** | e-Okul/MEBBİS Excel raporları (öğrenci listesi, personel listesi, ders dağılımı) ve e-Okul sayfasından kopyala-yapıştır; başlıklar otomatik tanınır. |
| **Anlatıcı arayüz** | Her ekranda sade açıklama, videolu anlatımlar, sık sorulan sorular. |

## e-Okul ile kullanım

1. e-Okul'da şu ekranların dolu olduğundan emin olun: ders başlangıç-bitiş saatleri (IOK09001), şube oluşturma (IOK03001), seçmeli dersler (IOK09003), şube öğretmenleri (IOK09004).
2. **IOK09008 – Haftalık Ders Dağıtım Programı Verileri İndir** ekranından dosyayı indirin.
3. Uygulamada **e-Okul Aktarımı → e-Okul dosyasını seç**.
4. İsteğe bağlı: **Talimat Ver** ekranında isteklerinizi yazın.
5. **Ders Programı → Programı Oluştur**.
6. **e-Okul Aktarımı → e-Okul yükleme dosyasını indir** ve e-Okul'daki yükleme ekranından *Gözat → Yükle* yapın, kontrol edip onaylayın.

> e-Okul'a şifreyle otomatik giriş yapılmaz (güvenlik ve MEB kullanım koşulları). Ekran adları/kodları MEB tarafından değiştirilebilir.
> Bu bilgiler, MEB'in e-Okul–FET ders dağıtım kılavuzuna dayanır; okulunuzdaki güncel ekranlarla teyit ediniz.

## Bilgisayara program olarak kurma (Windows)

- **Kurulum sihirbazı:** GitHub'da *Actions → "Windows Programı" → Run workflow* çalıştırın; bitince sayfanın altındaki **Okul-Ders-Programi-Windows** dosyasını indirin. Ya da `v1.0.0` gibi bir etiket gönderin, kurulum dosyası **Releases** sayfasına eklenir.
- **Taşınabilir sürüm:** `Okul-Ders-Programi-Tasinabilir-x.y.z.exe` kurulum istemez; çift tıklayıp çalıştırın.
- Program imzasız olduğu için Windows "kişisel bilgisayarınızı korudu" diyebilir: **Ek bilgi → Yine de çalıştır**.
- Masaüstü sürümünde de veriler yalnızca o bilgisayarda saklanır; başka bilgisayara geçerken "Yedek Al / Yedek Yükle" kullanın.

Kendi bilgisayarınızda derlemek için: `npm run paket:win` (Windows'ta), `npm run paket:mac`, `npm run paket:linux`. Denemek için: `npm run masaustu`.

## Çalıştırma

```bash
npm install
npm run dev       # geliştirme: http://localhost:5173
npm run build     # dist/ klasörüne üretim çıktısı
npm test          # algoritma, talimat ve e-Okul testleri
```

`main` dalına gönderildiğinde GitHub Actions uygulamayı **GitHub Pages**'te yayınlar (depo ayarlarında *Pages → Source: GitHub Actions* seçilmelidir; özel depolarda ücretli GitHub planı gerekir).
Açılan sayfada tarayıcının adres çubuğundaki "Uygulamayı yükle" simgesiyle masaüstüne kurulabilir.

## Teknik

- React 19 + TypeScript + Vite, PWA (internetsiz çalışma)
- Programlama motoru: `src/lib/scheduler.ts` (çakışma yönelimli onarım + yerel arama, Web Worker'da çalışır)
- Talimat anlama: `src/lib/talimat.ts` (internetsiz kural tabanlı Türkçe) ve `src/lib/yapayZeka.ts` (isteğe bağlı Claude API)
- e-Okul/FET köprüsü: `src/lib/fet.ts`; Excel: SheetJS
- GitHub: CI (tip kontrolü, test, derleme), Pages yayını, Dependabot, hata/özellik şablonları, önerilen VS Code eklentileri

MEB haftalık ders çizelgeleri şablon olarak eklenmiştir; okulunuzun güncel çizelgesiyle kontrol ediniz.
