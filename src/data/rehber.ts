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
  talimatlar: { baslik: '', metin: 'İsteğinizi cümle olarak yazın; uygulama ne yapacağını gösterir, onaylarsanız uygular. Ders taşıma, saat değiştirme, öğretmen ekleme, nöbet ve kurallar bu ekrandan yapılabilir.', video: 'talimat' },
  program: { baslik: '', metin: 'Programı oluşturmak için "Programı Oluştur"a basın. Bir dersi başka saate taşımak için fareyle sürükleyin.', video: 'baslangic' },
  aktarim: { baslik: '', metin: "Öğretmen, şube, ders, öğrenci ve ders dağılımı bilgileri e-Okul dosyasından ya da PDF, Word, Excel belgelerinden alınır.", video: 'eokul' },
  ogretmenler: { baslik: '', metin: 'Öğretmenlerin ders veremeyeceği saatler takvim düğmesinden işaretlenir.' },
  siniflar: { baslik: '', metin: 'Şubeler ve haftalık ders saatleri. "Toplu Şube Oluştur" ile MEB çizelgesi otomatik uygulanır.' },
  atamalar: { baslik: '', metin: 'Hangi şubeye hangi dersi hangi öğretmenin, haftada kaç saat verdiği.' },
  derslikler: { baslik: '', metin: 'Laboratuvar, spor salonu gibi ortak kullanılan yerler aynı anda tek şubeye verilir.' },
  okul: { baslik: '', metin: 'Okul adı, günler, günlük ders sayısı ve zil saatleri.' },
  dersler: { baslik: '', metin: 'Ders adları, kısaltmaları ve programdaki renkleri.' },
  nobet: { baslik: '', metin: '"Otomatik Dağıt" nöbetleri öğretmenlere eşit dağıtır.' },
  gorevlendirme: { baslik: '', metin: 'Gelmeyen öğretmenin dersleri için o saatte boş olan öğretmenler uygunluk sırasıyla listelenir.' },
  raporlar: { baslik: '', metin: 'Ders yükü, ek ders, boş öğretmen/derslik ve tebliğ listesi.' },
  carsaf: { baslik: '', metin: 'Tüm şubelerin veya öğretmenlerin programı tek tabloda; A4 yatay yazdırılır.' },
  ogrenciler: { baslik: '', metin: 'Öğrenci listesi e-Okul sınıf listesinden (Excel, PDF veya kopyala-yapıştır) alınır.' },
  yoklama: { baslik: '', metin: 'Ders saati veya gün boyu yoklama. Devamsızlıklar e-Okul giriş listesine ve veli mesajına dönüşür.' },
  mesaj: { baslik: '', metin: 'Velilere ve öğretmenlere SMS, WhatsApp veya liste olarak toplu mesaj.' },
  yonetim: { baslik: '', metin: 'Kullanıcılar, açık oturumlar, işlem kaydı, ağ bağlantısı ve yedekler.' },
};
