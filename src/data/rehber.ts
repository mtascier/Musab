/** Her sayfanın üstünde görünen sade açıklamalar ve ilgili tanıtım videoları */

export interface Video {
  id: string;
  baslik: string;
  aciklama: string;
  dosya: string; // public/videolar altındaki dosya
  sure: string;
}

export const VIDEOLAR: Video[] = [
  { id: 'baslangic', baslik: '1. İlk program: 2 dakikada başlangıç', aciklama: 'Örnek okulla programın nasıl oluşturulduğunu görün.', dosya: 'baslangic.webm', sure: '≈1 dk' },
  { id: 'eokul', baslik: '2. e-Okul\'dan verileri almak ve geri yüklemek', aciklama: 'e-Okul dosyasını yükleme, programı e-Okul\'a geri gönderme.', dosya: 'eokul.webm', sure: '≈1 dk' },
  { id: 'talimat', baslik: '3. Yazarak talimat vermek', aciklama: '"Ahmet Bey pazartesi gelmesin" gibi cümlelerle kural koymak.', dosya: 'talimat.webm', sure: '≈1 dk' },
  { id: 'duzenleme', baslik: '4. Programı elle düzeltmek ve yazdırmak', aciklama: 'Sürükle-bırak, kilitleme, yazdırma ve PDF.', dosya: 'duzenleme.webm', sure: '≈1 dk' },
];

export interface RehberMetni {
  baslik: string;
  metin: string;
  adimlar?: string[];
  video?: string;
}

export const REHBER: Record<string, RehberMetni> = {
  talimatlar: {
    baslik: 'Bilgisayara konuşur gibi yazın',
    metin: 'Programla ilgili isteklerinizi normal cümlelerle yazın; uygulama anlayıp programı buna göre hazırlar. Mikrofon düğmesiyle sesli de söyleyebilirsiniz.',
    adimlar: ['İsteğinizi kutuya yazın (örneklerden birine tıklayabilirsiniz).', '"Anla" düğmesine basın, uygulamanın ne anladığını okuyun.', 'Doğruysa "Ekle" deyin. Sonra "Programı Oluştur".'],
    video: 'talimat',
  },
  program: {
    baslik: 'Ders programı burada hazırlanır',
    metin: '"Programı Oluştur" düğmesine basmanız yeterli. Çakışma (aynı öğretmenin iki sınıfta olması gibi) asla olmaz. Beğenmediğiniz bir dersi fareyle tutup başka saate sürükleyebilirsiniz.',
    video: 'baslangic',
  },
  aktarim: {
    baslik: 'e-Okul ile veri alışverişi',
    metin: 'Öğretmen, şube, ders ve ders dağılımı bilgilerini e-Okul\'dan tek dosyayla alabilir, hazırlanan programı yine tek dosyayla e-Okul\'a geri yükleyebilirsiniz.',
    video: 'eokul',
  },
  ogretmenler: {
    baslik: 'Öğretmen listesi',
    metin: 'Öğretmenler genellikle e-Okul\'dan otomatik gelir. Bir öğretmenin gelemeyeceği saatleri kırmızı takvim düğmesinden işaretleyebilir ya da "Talimat Ver" ekranına yazabilirsiniz.',
  },
  siniflar: {
    baslik: 'Şubeler',
    metin: 'Şubeler e-Okul\'dan otomatik gelir. Elle oluşturmak isterseniz "Toplu Şube Oluştur" ile tüm seviyeleri tek seferde ekleyebilir, MEB haftalık ders çizelgesini otomatik uygulayabilirsiniz.',
  },
  atamalar: {
    baslik: 'Hangi öğretmen hangi sınıfa hangi dersi veriyor?',
    metin: 'Bu bilgiler e-Okul\'daki "Şube Öğretmenleri" ekranından otomatik gelir. Turuncu çerçeveli satırların öğretmeni atanmamıştır. "Öğretmenleri otomatik öner" branşa göre doldurur.',
  },
  derslikler: {
    baslik: 'Derslikler',
    metin: 'Laboratuvar, spor salonu gibi ortak kullanılan yerleri ekleyin; uygulama iki sınıfı aynı anda aynı yere koymaz. Normal sınıflar için "Her şubeye derslik oluştur" yeterlidir.',
  },
  okul: {
    baslik: 'Okulunuzun temel bilgileri',
    metin: 'Okul adı, haftanın günleri, günlük ders sayısı ve zil saatleri. e-Okul dosyası yüklendiğinde bunlar otomatik dolar.',
  },
  dersler: { baslik: 'Ders listesi', metin: 'Genellikle değiştirmeniz gerekmez. Renkler programdaki görünümü belirler.' },
  nobet: { baslik: 'Nöbet çizelgesi', metin: '"Otomatik Dağıt" ile nöbetler öğretmenlere eşit olarak, dersi olan günlerine dağıtılır. İsterseniz tek tek değiştirebilirsiniz.' },
  gorevlendirme: { baslik: 'Gelmeyen öğretmenin yerine görevlendirme', metin: 'Tarihi ve gelmeyen öğretmeni seçin. O saatte boş olan öğretmenler en uygundan başlayarak listelenir.' },
  raporlar: { baslik: 'Raporlar', metin: 'Ders yükü, ek ders, boş derslik/öğretmen ve tebliğ-tebellüğ listesi. Her rapor yazdırılabilir.' },
  carsaf: { baslik: 'Okulun tamamı tek sayfada', metin: 'Tüm şubelerin veya öğretmenlerin programını tek tabloda görürsünüz. A4 yatay yazdırılır.' },
  ogrenciler: { baslik: 'Öğrenci listesi', metin: 'e-Okul sınıf listesi Excel\'i yüklendiğinde öğrenciler burada görünür.' },
};
