/** Okul defterleri: her biri aynı tablo/form yapısıyla çalışan kayıt modülleri */

export type AlanTuru = 'metin' | 'uzun' | 'tarih' | 'saat' | 'sayi' | 'secim' | 'ogretmen' | 'ogrenci' | 'sinif' | 'onay';

export interface DefterAlani {
  ad: string;
  etiket: string;
  tur: AlanTuru;
  secenekler?: string[];
  zorunlu?: boolean;
  listede?: boolean; // tabloda sütun olarak görünsün mü
  varsayilan?: string | boolean;
}

export interface Defter {
  id: string;
  ad: string;
  aciklama: string;
  alanlar: DefterAlani[];
  siralama: string; // hangi alana göre (tarih) azalan
}

export const DEFTERLER: Defter[] = [
  {
    id: 'ajanda',
    ad: 'Ajanda ve Görevler',
    aciklama: 'Yapılacak işler, son tarihler ve kimin sorumlu olduğu.',
    siralama: 'tarih',
    alanlar: [
      { ad: 'tarih', etiket: 'Tarih', tur: 'tarih', zorunlu: true, listede: true, varsayilan: 'bugun' },
      { ad: 'saat', etiket: 'Saat', tur: 'saat', listede: true },
      { ad: 'konu', etiket: 'İş / Konu', tur: 'metin', zorunlu: true, listede: true },
      { ad: 'sorumlu', etiket: 'Sorumlu', tur: 'metin', listede: true },
      { ad: 'durum', etiket: 'Durum', tur: 'secim', secenekler: ['Yapılacak', 'Devam ediyor', 'Tamamlandı'], listede: true, varsayilan: 'Yapılacak' },
      { ad: 'not', etiket: 'Not', tur: 'uzun' },
    ],
  },
  {
    id: 'duyuru',
    ad: 'Duyurular',
    aciklama: 'Öğretmenlere duyurular. Ağ üzerinden giren öğretmenler kendi ekranlarında görür.',
    siralama: 'tarih',
    alanlar: [
      { ad: 'tarih', etiket: 'Tarih', tur: 'tarih', zorunlu: true, listede: true, varsayilan: 'bugun' },
      { ad: 'baslik', etiket: 'Başlık', tur: 'metin', zorunlu: true, listede: true },
      { ad: 'metin', etiket: 'Duyuru metni', tur: 'uzun', zorunlu: true },
      { ad: 'sonTarih', etiket: 'Yayından kalkış', tur: 'tarih', listede: true },
      { ad: 'hedef', etiket: 'Kimler görsün', tur: 'secim', secenekler: ['Tüm öğretmenler', 'Sadece idare'], listede: true, varsayilan: 'Tüm öğretmenler' },
    ],
  },
  {
    id: 'izin',
    ad: 'Öğretmen İzinleri',
    aciklama: 'Yıllık, mazeret, sağlık raporu ve görevlendirme kayıtları. Yerine görevlendirme ekranında otomatik görünür.',
    siralama: 'baslangic',
    alanlar: [
      { ad: 'ogretmen', etiket: 'Öğretmen', tur: 'ogretmen', zorunlu: true, listede: true },
      { ad: 'tur', etiket: 'İzin türü', tur: 'secim', secenekler: ['Mazeret izni', 'Sağlık raporu', 'Yıllık izin', 'Görevlendirme', 'Doğum / süt izni', 'Ücretsiz izin', 'Diğer'], listede: true, varsayilan: 'Mazeret izni' },
      { ad: 'baslangic', etiket: 'Başlangıç', tur: 'tarih', zorunlu: true, listede: true, varsayilan: 'bugun' },
      { ad: 'bitis', etiket: 'Bitiş', tur: 'tarih', zorunlu: true, listede: true, varsayilan: 'bugun' },
      { ad: 'gun', etiket: 'Gün sayısı', tur: 'sayi', listede: true },
      { ad: 'aciklama', etiket: 'Açıklama', tur: 'uzun' },
    ],
  },
  {
    id: 'ziyaretci',
    ad: 'Ziyaretçi Defteri',
    aciklama: 'Okula gelen ziyaretçilerin kaydı.',
    siralama: 'tarih',
    alanlar: [
      { ad: 'tarih', etiket: 'Tarih', tur: 'tarih', zorunlu: true, listede: true, varsayilan: 'bugun' },
      { ad: 'giris', etiket: 'Giriş', tur: 'saat', listede: true, varsayilan: 'simdi' },
      { ad: 'cikis', etiket: 'Çıkış', tur: 'saat', listede: true },
      { ad: 'adSoyad', etiket: 'Adı soyadı', tur: 'metin', zorunlu: true, listede: true },
      { ad: 'telefon', etiket: 'Telefon', tur: 'metin' },
      { ad: 'kime', etiket: 'Kimi ziyaret etti', tur: 'metin', listede: true },
      { ad: 'amac', etiket: 'Ziyaret amacı', tur: 'metin', listede: true },
    ],
  },
  {
    id: 'veliGorusme',
    ad: 'Veli Görüşmeleri',
    aciklama: 'Velilerle yapılan görüşmelerin kaydı.',
    siralama: 'tarih',
    alanlar: [
      { ad: 'tarih', etiket: 'Tarih', tur: 'tarih', zorunlu: true, listede: true, varsayilan: 'bugun' },
      { ad: 'ogrenci', etiket: 'Öğrenci', tur: 'ogrenci', listede: true },
      { ad: 'veli', etiket: 'Veli adı', tur: 'metin', listede: true },
      { ad: 'gorusen', etiket: 'Görüşen', tur: 'metin', listede: true },
      { ad: 'konu', etiket: 'Konu', tur: 'metin', zorunlu: true, listede: true },
      { ad: 'sonuc', etiket: 'Sonuç / alınan karar', tur: 'uzun' },
    ],
  },
  {
    id: 'toplanti',
    ad: 'Toplantı Tutanakları',
    aciklama: 'Öğretmenler kurulu, zümre, şube öğretmenler kurulu ve veli toplantıları.',
    siralama: 'tarih',
    alanlar: [
      { ad: 'tarih', etiket: 'Tarih', tur: 'tarih', zorunlu: true, listede: true, varsayilan: 'bugun' },
      { ad: 'tur', etiket: 'Toplantı', tur: 'secim', secenekler: ['Öğretmenler kurulu', 'Zümre öğretmenler kurulu', 'Şube öğretmenler kurulu', 'Okul-aile birliği', 'Veli toplantısı', 'Diğer'], listede: true, varsayilan: 'Öğretmenler kurulu' },
      { ad: 'yer', etiket: 'Yer', tur: 'metin', listede: true },
      { ad: 'gundem', etiket: 'Gündem maddeleri', tur: 'uzun', zorunlu: true },
      { ad: 'kararlar', etiket: 'Alınan kararlar', tur: 'uzun' },
      { ad: 'katilanlar', etiket: 'Katılanlar', tur: 'uzun' },
    ],
  },
  {
    id: 'evrak',
    ad: 'Evrak Kayıt',
    aciklama: 'Gelen ve giden resmî yazıların kayıt defteri.',
    siralama: 'tarih',
    alanlar: [
      { ad: 'tarih', etiket: 'Tarih', tur: 'tarih', zorunlu: true, listede: true, varsayilan: 'bugun' },
      { ad: 'yon', etiket: 'Gelen / Giden', tur: 'secim', secenekler: ['Gelen', 'Giden'], listede: true, varsayilan: 'Gelen' },
      { ad: 'sayi', etiket: 'Sayı', tur: 'metin', listede: true },
      { ad: 'kurum', etiket: 'Kurum', tur: 'metin', listede: true },
      { ad: 'konu', etiket: 'Konu', tur: 'metin', zorunlu: true, listede: true },
      { ad: 'dosya', etiket: 'Dosya no', tur: 'metin' },
      { ad: 'sorumlu', etiket: 'Havale edilen', tur: 'metin', listede: true },
      { ad: 'durum', etiket: 'Durum', tur: 'secim', secenekler: ['Bekliyor', 'Cevaplandı', 'Dosyalandı'], listede: true, varsayilan: 'Bekliyor' },
    ],
  },
  {
    id: 'sinav',
    ad: 'Sınav Takvimi',
    aciklama: 'Ortak sınavlar ve yazılı tarihleri. Şube ve ders bazında planlanır.',
    siralama: 'tarih',
    alanlar: [
      { ad: 'tarih', etiket: 'Tarih', tur: 'tarih', zorunlu: true, listede: true, varsayilan: 'bugun' },
      { ad: 'saat', etiket: 'Ders saati', tur: 'metin', listede: true },
      { ad: 'ders', etiket: 'Ders', tur: 'metin', zorunlu: true, listede: true },
      { ad: 'subeler', etiket: 'Şubeler', tur: 'metin', listede: true },
      { ad: 'tur', etiket: 'Sınav türü', tur: 'secim', secenekler: ['1. yazılı', '2. yazılı', 'Ortak sınav', 'Proje teslimi', 'Deneme sınavı', 'Diğer'], listede: true, varsayilan: '1. yazılı' },
      { ad: 'gozetmen', etiket: 'Gözetmen', tur: 'metin', listede: true },
      { ad: 'not', etiket: 'Not', tur: 'uzun' },
    ],
  },
  {
    id: 'demirbas',
    ad: 'Demirbaş',
    aciklama: 'Okulun demirbaş eşyaları: nerede, kimde, durumu ne.',
    siralama: 'tarih',
    alanlar: [
      { ad: 'tarih', etiket: 'Kayıt tarihi', tur: 'tarih', listede: true, varsayilan: 'bugun' },
      { ad: 'no', etiket: 'Demirbaş no', tur: 'metin', listede: true },
      { ad: 'ad', etiket: 'Eşya', tur: 'metin', zorunlu: true, listede: true },
      { ad: 'adet', etiket: 'Adet', tur: 'sayi', listede: true },
      { ad: 'yer', etiket: 'Bulunduğu yer', tur: 'metin', listede: true },
      { ad: 'zimmet', etiket: 'Zimmetli kişi', tur: 'metin', listede: true },
      { ad: 'durum', etiket: 'Durum', tur: 'secim', secenekler: ['Kullanılıyor', 'Arızalı', 'Depoda', 'Hurdaya ayrıldı'], listede: true, varsayilan: 'Kullanılıyor' },
      { ad: 'not', etiket: 'Not', tur: 'uzun' },
    ],
  },
];
