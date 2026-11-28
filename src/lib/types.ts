// Uygulamanın tüm veri modeli. Her şey tarayıcıda (localStorage) saklanır,
// JSON yedek dosyası olarak dışa/içe aktarılabilir.

export type ID = string;

export type OkulTuru = 'ilkokul' | 'ortaokul' | 'imam-hatip-ortaokulu' | 'anadolu-lisesi' | 'fen-lisesi' | 'meslek-lisesi' | 'diger';

export type Devre = 'tam' | 'sabahci' | 'oglenci';

export interface DersSaati {
  baslangic: string; // "08:30"
  bitis: string; // "09:10"
}

export interface OkulBilgisi {
  ad: string;
  kurumKodu: string;
  il: string;
  ilce: string;
  tur: OkulTuru;
  mudur: string;
  mudurYardimcilari: string[];
  egitimYili: string; // "2026-2027"
  donem: 1 | 2;
  gunler: string[]; // ["Pazartesi", ...]
  gunlukDersSayisi: number; // tam gün öğretimde günlük toplam ders saati
  ikiliOgretim: boolean;
  sabahciDersSayisi: number; // ikili öğretimde sabahçı devrenin ilk N saati
  dersSaatleri: DersSaati[];
  ogleArasiSonrasi: number; // bu ders saatinden sonra öğle arası (0 = yok)
  maasKarsiligi: number; // öğretmen için maaş karşılığı ders saati (varsayılan 15)
  programTarihi: string; // "Programın geçerli olduğu tarih"
  /** e-Okul'dan (FET dosyası) gelen gün/saat adları — geri yüklerken aynen kullanılır */
  fetGunAdlari?: string[];
  fetSaatAdlari?: string[];
  /** Yoklama kaydedilince gelmeyenlerin velilerine otomatik SMS */
  otomatikDevamsizlikSms?: boolean;
  /** Özürsüz devamsızlık uyarı sınırı (gün) */
  devamsizlikSiniri?: number;
}

export type DerslikTuru =
  | 'normal'
  | 'fen-lab'
  | 'bilisim'
  | 'spor'
  | 'muzik'
  | 'resim'
  | 'teknoloji-tasarim'
  | 'kutuphane'
  | 'atolye'
  | 'diger';

export interface Derslik {
  id: ID;
  ad: string;
  tur: DerslikTuru;
  kapasite: number;
  kat: string;
  notlar: string;
}

export interface Sinif {
  id: ID;
  seviye: number; // 1..12 (0 = anasınıfı)
  sube: string; // "A"
  alan: string; // lise alanı / dal (ör. "Sayısal"), boş olabilir
  ogrenciSayisi: number;
  kizSayisi: number;
  erkekSayisi: number;
  sinifOgretmeniId: ID | null;
  derslikId: ID | null; // sınıfın kendi dersliği
  devre: Devre;
  fetAd?: string; // e-Okul'daki adı (ör. "5-A")
}

export interface Ogrenci {
  id: ID;
  sinifId: ID | null;
  no: string;
  ad: string;
  soyad: string;
  tc: string;
  cinsiyet: 'K' | 'E' | '';
  veliAd: string;
  veliTel: string;
}

/** Bir öğretmenin [gün][saat] müsaitlik durumu. true = müsait DEĞİL */
export type Kisit = boolean[][];

export interface Ogretmen {
  id: ID;
  ad: string;
  soyad: string;
  kisaAd: string;
  tc: string;
  brans: string;
  telefon: string;
  eposta: string;
  gorev: 'ogretmen' | 'mudur' | 'mudur-yardimcisi' | 'ucretli' | 'gorevlendirme' | 'norm-fazlasi';
  maksGunlukDers: number;
  minGunlukDers: number; // o gün okula geliyorsa en az kaç ders
  bosGunIstegi: number | null; // gün index'i
  kisit: Kisit;
  renk: string;
  fetAd?: string;
}

export interface Ders {
  id: ID;
  ad: string;
  kisaAd: string;
  renk: string;
  derslikTuru: DerslikTuru | null; // bu ders için özel derslik gerekiyor mu
  gunlukMaks: number; // aynı sınıfa günde en fazla kaç saat
  fetAd?: string;
}

/**
 * Ders ataması: hangi sınıfa, hangi dersi, hangi öğretmen, haftada kaç saat ve
 * hangi blok yapısında (ör. [2,2,1]) verecek.
 */
export interface Atama {
  id: ID;
  sinifId: ID;
  dersId: ID;
  ogretmenId: ID | null;
  haftalikSaat: number;
  bloklar: number[]; // toplamı haftalikSaat olmalı
  derslikId: ID | null; // sabit derslik (ör. Fen Lab-1). null => sınıfın dersliği/uygun tür
  ikinciOgretmenId: ID | null; // ortak ders / grup dersi
  /** e-Okul FET etkinlik numaraları (her blok için bir tane, bloklar ile aynı sırada) */
  fetIdler?: number[];
  /** FET'teki öğrenci grubu metni (birleştirilmiş şubeler için "5-A+5-B" gibi) */
  fetOgrenci?: string;
}

/** Programa yerleştirilmiş tek bir ders saati */
export interface Yerlesim {
  atamaId: ID;
  gun: number;
  saat: number;
  uzunluk: number; // blok uzunluğu
  derslikId: ID | null;
  kilitli: boolean;
  fetId?: number;
}

export interface NobetYeri {
  id: ID;
  ad: string;
}

export interface NobetAtama {
  gun: number;
  yerId: ID;
  ogretmenId: ID;
}

export interface YerineGorevlendirme {
  id: ID;
  tarih: string; // YYYY-MM-DD
  gelmeyenOgretmenId: ID;
  saat: number;
  sinifId: ID;
  dersId: ID;
  gorevliOgretmenId: ID | null;
  aciklama: string;
}

export type TalimatTuru = 'ogretmen-bos' | 'birlikte' | 'gun-sayisi' | 'gunluk-maks' | 'bosluk-yok' | 'ders-saat-yasak';

/** Müdürün düz yazıyla verdiği, programa uygulanan kural */
export interface Talimat {
  id: ID;
  metin: string; // yazılan orijinal cümle
  aktif: boolean;
  tur: TalimatTuru;
  ogretmenIds: ID[];
  gunler: number[]; // boş = her gün
  saatler: number[]; // boş = tüm gün
  dersId: ID | null;
  sinifId: ID | null;
  sayi: number;
  kesin: boolean; // false = "mümkünse"
}

/** Bir ders saatinde alınan yoklama */
export interface Yoklama {
  id: ID;
  tarih: string; // YYYY-MM-DD
  saat: number; // ders saati index'i
  sinifId: ID;
  atamaId: ID | null;
  yoklar: ID[]; // gelmeyen öğrenciler
  izinli: ID[]; // raporlu/izinli/görevli
  gec: ID[]; // geç gelenler
  alan?: string;
  zaman?: string;
  eokulaGirildi?: boolean;
}

export interface MesajKaydi {
  id: ID;
  zaman: string;
  kanal: 'sms' | 'whatsapp' | 'liste';
  konu: string;
  metin: string;
  alicilar: { ad: string; no: string }[];
  durum: string;
  gonderen?: string;
}

/** Ek modüllerdeki (ziyaretçi, izin, evrak…) genel kayıt */
export interface Kayit {
  id: ID;
  [alan: string]: string | number | boolean | null;
}

export interface VeriSeti {
  surum: number;
  okul: OkulBilgisi;
  derslikler: Derslik[];
  siniflar: Sinif[];
  ogrenciler: Ogrenci[];
  ogretmenler: Ogretmen[];
  dersler: Ders[];
  atamalar: Atama[];
  yerlesimler: Yerlesim[];
  nobetYerleri: NobetYeri[];
  nobetler: NobetAtama[];
  gorevlendirmeler: YerineGorevlendirme[];
  talimatlar: Talimat[];
  yoklamalar: Yoklama[];
  mesajlar: MesajKaydi[];
  kayitlar: Record<string, Kayit[]>;
}
