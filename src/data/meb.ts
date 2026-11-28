import type { DerslikTuru, OkulTuru } from '../lib/types';

/**
 * MEB haftalık ders çizelgesi ŞABLONLARI.
 *
 * Not: Talim ve Terbiye Kurulu çizelgeleri yıllara göre değişebilir
 * (ör. Türkiye Yüzyılı Maarif Modeli geçişi). Bu değerler başlangıç noktasıdır;
 * uygulamada "Ders Atamaları" ekranından okulunuzun güncel çizelgesine göre
 * düzenleyebilirsiniz. Seçmeli dersler okul tarafından seçildiği için
 * "Seçmeli" satırları ayrıca eklenmelidir.
 */

export interface StandartDers {
  ad: string;
  kisaAd: string;
  derslikTuru?: DerslikTuru;
  gunlukMaks?: number;
}

export const STANDART_DERSLER: StandartDers[] = [
  { ad: 'Türkçe', kisaAd: 'TÜR' },
  { ad: 'Matematik', kisaAd: 'MAT' },
  { ad: 'Hayat Bilgisi', kisaAd: 'HAY' },
  { ad: 'Fen Bilimleri', kisaAd: 'FEN' },
  { ad: 'Sosyal Bilgiler', kisaAd: 'SOS' },
  { ad: 'İngilizce', kisaAd: 'İNG' },
  { ad: 'Din Kültürü ve Ahlak Bilgisi', kisaAd: 'DİN' },
  { ad: 'Görsel Sanatlar', kisaAd: 'GÖR', derslikTuru: 'resim' },
  { ad: 'Müzik', kisaAd: 'MÜZ', derslikTuru: 'muzik' },
  { ad: 'Beden Eğitimi ve Spor', kisaAd: 'BED', derslikTuru: 'spor' },
  { ad: 'Oyun ve Fiziki Etkinlikler', kisaAd: 'OYN' },
  { ad: 'Serbest Etkinlikler', kisaAd: 'SRB' },
  { ad: 'Trafik Güvenliği', kisaAd: 'TRF' },
  { ad: 'İnsan Hakları, Yurttaşlık ve Demokrasi', kisaAd: 'İHY' },
  { ad: 'Bilişim Teknolojileri ve Yazılım', kisaAd: 'BİL', derslikTuru: 'bilisim' },
  { ad: 'Teknoloji ve Tasarım', kisaAd: 'TTA', derslikTuru: 'teknoloji-tasarim' },
  { ad: 'T.C. İnkılap Tarihi ve Atatürkçülük', kisaAd: 'İNK' },
  { ad: 'Rehberlik ve Yönlendirme', kisaAd: 'REH', gunlukMaks: 1 },
  { ad: 'Seçmeli Ders', kisaAd: 'SEÇ' },
  { ad: 'Kur\'an-ı Kerim', kisaAd: 'KUR' },
  { ad: 'Peygamberimizin Hayatı', kisaAd: 'PHY' },
  { ad: 'Arapça', kisaAd: 'ARP' },
  { ad: 'Türk Dili ve Edebiyatı', kisaAd: 'EDB' },
  { ad: 'Tarih', kisaAd: 'TAR' },
  { ad: 'Coğrafya', kisaAd: 'COĞ' },
  { ad: 'Fizik', kisaAd: 'FİZ', derslikTuru: 'fen-lab' },
  { ad: 'Kimya', kisaAd: 'KİM', derslikTuru: 'fen-lab' },
  { ad: 'Biyoloji', kisaAd: 'BİY', derslikTuru: 'fen-lab' },
  { ad: 'Felsefe', kisaAd: 'FEL' },
  { ad: 'Almanca', kisaAd: 'ALM' },
  { ad: 'Sağlık Bilgisi ve Trafik Kültürü', kisaAd: 'SAĞ' },
  { ad: 'Görsel Sanatlar / Müzik', kisaAd: 'G/M' },
];

/** [ders adı, haftalık saat] */
export type CizelgeSatiri = [string, number];

const ILKOKUL: Record<number, CizelgeSatiri[]> = {
  1: [['Türkçe', 10], ['Matematik', 5], ['Hayat Bilgisi', 4], ['Görsel Sanatlar', 1], ['Müzik', 1], ['Oyun ve Fiziki Etkinlikler', 5], ['Serbest Etkinlikler', 4]],
  2: [['Türkçe', 8], ['Matematik', 5], ['Hayat Bilgisi', 4], ['İngilizce', 2], ['Görsel Sanatlar', 1], ['Müzik', 1], ['Oyun ve Fiziki Etkinlikler', 5], ['Serbest Etkinlikler', 4]],
  3: [['Türkçe', 8], ['Matematik', 5], ['Hayat Bilgisi', 3], ['Fen Bilimleri', 3], ['İngilizce', 2], ['Görsel Sanatlar', 1], ['Müzik', 1], ['Oyun ve Fiziki Etkinlikler', 5], ['Serbest Etkinlikler', 2]],
  4: [['Türkçe', 8], ['Matematik', 5], ['Fen Bilimleri', 3], ['Sosyal Bilgiler', 3], ['İngilizce', 2], ['Din Kültürü ve Ahlak Bilgisi', 2], ['Görsel Sanatlar', 1], ['Müzik', 1], ['Oyun ve Fiziki Etkinlikler', 2], ['Trafik Güvenliği', 1], ['İnsan Hakları, Yurttaşlık ve Demokrasi', 2]],
};

const ORTAOKUL: Record<number, CizelgeSatiri[]> = {
  5: [['Türkçe', 6], ['Matematik', 5], ['Fen Bilimleri', 4], ['Sosyal Bilgiler', 3], ['İngilizce', 3], ['Din Kültürü ve Ahlak Bilgisi', 2], ['Görsel Sanatlar', 1], ['Müzik', 1], ['Beden Eğitimi ve Spor', 2], ['Bilişim Teknolojileri ve Yazılım', 2], ['Rehberlik ve Yönlendirme', 1], ['Seçmeli Ders', 5]],
  6: [['Türkçe', 6], ['Matematik', 5], ['Fen Bilimleri', 4], ['Sosyal Bilgiler', 3], ['İngilizce', 3], ['Din Kültürü ve Ahlak Bilgisi', 2], ['Görsel Sanatlar', 1], ['Müzik', 1], ['Beden Eğitimi ve Spor', 2], ['Bilişim Teknolojileri ve Yazılım', 2], ['Rehberlik ve Yönlendirme', 1], ['Seçmeli Ders', 5]],
  7: [['Türkçe', 5], ['Matematik', 5], ['Fen Bilimleri', 4], ['Sosyal Bilgiler', 3], ['İngilizce', 4], ['Din Kültürü ve Ahlak Bilgisi', 2], ['Görsel Sanatlar', 1], ['Müzik', 1], ['Beden Eğitimi ve Spor', 2], ['Teknoloji ve Tasarım', 2], ['Rehberlik ve Yönlendirme', 1], ['Seçmeli Ders', 5]],
  8: [['Türkçe', 5], ['Matematik', 5], ['Fen Bilimleri', 4], ['T.C. İnkılap Tarihi ve Atatürkçülük', 2], ['İngilizce', 4], ['Din Kültürü ve Ahlak Bilgisi', 2], ['Görsel Sanatlar', 1], ['Müzik', 1], ['Beden Eğitimi ve Spor', 2], ['Teknoloji ve Tasarım', 2], ['Rehberlik ve Yönlendirme', 1], ['Seçmeli Ders', 6]],
};

const IHO_EK: CizelgeSatiri[] = [['Kur\'an-ı Kerim', 2], ['Peygamberimizin Hayatı', 2], ['Arapça', 2]];

const ANADOLU_LISESI: Record<number, CizelgeSatiri[]> = {
  9: [['Türk Dili ve Edebiyatı', 5], ['Din Kültürü ve Ahlak Bilgisi', 2], ['Tarih', 2], ['Coğrafya', 2], ['Matematik', 6], ['Fizik', 2], ['Kimya', 2], ['Biyoloji', 2], ['İngilizce', 4], ['Almanca', 2], ['Beden Eğitimi ve Spor', 2], ['Görsel Sanatlar / Müzik', 2], ['Sağlık Bilgisi ve Trafik Kültürü', 1], ['Rehberlik ve Yönlendirme', 1]],
  10: [['Türk Dili ve Edebiyatı', 5], ['Din Kültürü ve Ahlak Bilgisi', 2], ['Tarih', 2], ['Coğrafya', 2], ['Matematik', 6], ['Fizik', 2], ['Kimya', 2], ['Biyoloji', 2], ['Felsefe', 2], ['İngilizce', 4], ['Almanca', 2], ['Beden Eğitimi ve Spor', 2], ['Görsel Sanatlar / Müzik', 2], ['Rehberlik ve Yönlendirme', 1]],
  11: [['Türk Dili ve Edebiyatı', 5], ['Din Kültürü ve Ahlak Bilgisi', 2], ['Tarih', 2], ['Felsefe', 2], ['İngilizce', 4], ['Almanca', 2], ['Beden Eğitimi ve Spor', 2], ['Rehberlik ve Yönlendirme', 1], ['Seçmeli Ders', 20]],
  12: [['Türk Dili ve Edebiyatı', 5], ['Din Kültürü ve Ahlak Bilgisi', 2], ['T.C. İnkılap Tarihi ve Atatürkçülük', 2], ['İngilizce', 4], ['Almanca', 2], ['Beden Eğitimi ve Spor', 2], ['Rehberlik ve Yönlendirme', 1], ['Seçmeli Ders', 22]],
};

export const cizelgeGetir = (tur: OkulTuru, seviye: number): CizelgeSatiri[] => {
  if (seviye >= 1 && seviye <= 4) return ILKOKUL[seviye];
  if (seviye >= 5 && seviye <= 8) {
    const base = ORTAOKUL[seviye];
    if (tur === 'imam-hatip-ortaokulu') {
      // İHO: seçmeli saatlerinin bir kısmı zorunlu meslek dersleri ile doldurulur
      return [...base.map(([a, s]): CizelgeSatiri => (a === 'Seçmeli Ders' ? [a, Math.max(0, s - 6)] : [a, s])).filter(([, s]) => s > 0), ...IHO_EK];
    }
    return base;
  }
  if (seviye >= 9 && seviye <= 12) return ANADOLU_LISESI[seviye];
  return [];
};

export const OKUL_TURU_ADLARI: Record<OkulTuru, string> = {
  ilkokul: 'İlkokul',
  ortaokul: 'Ortaokul',
  'imam-hatip-ortaokulu': 'İmam Hatip Ortaokulu',
  'anadolu-lisesi': 'Anadolu Lisesi',
  'fen-lisesi': 'Fen Lisesi',
  'meslek-lisesi': 'Mesleki ve Teknik Anadolu Lisesi',
  diger: 'Diğer',
};

export const DERSLIK_TURU_ADLARI: Record<DerslikTuru, string> = {
  normal: 'Normal Derslik',
  'fen-lab': 'Fen Laboratuvarı',
  bilisim: 'Bilişim Sınıfı',
  spor: 'Spor Salonu / Bahçe',
  muzik: 'Müzik Sınıfı',
  resim: 'Resim / Görsel Sanatlar',
  'teknoloji-tasarim': 'Teknoloji Tasarım Atölyesi',
  kutuphane: 'Kütüphane',
  atolye: 'Atölye',
  diger: 'Diğer',
};

/** Branş adlarından ders eşleştirme (öğretmen ataması önerisi için) */
export const BRANS_DERS: Record<string, string[]> = {
  'Sınıf Öğretmenliği': ['Türkçe', 'Matematik', 'Hayat Bilgisi', 'Fen Bilimleri', 'Sosyal Bilgiler', 'Görsel Sanatlar', 'Müzik', 'Oyun ve Fiziki Etkinlikler', 'Serbest Etkinlikler', 'Trafik Güvenliği', 'İnsan Hakları, Yurttaşlık ve Demokrasi'],
  'Türkçe': ['Türkçe'],
  'Matematik': ['Matematik'],
  'İlköğretim Matematik': ['Matematik'],
  'Fen Bilimleri': ['Fen Bilimleri'],
  'Fen Bilimleri/Fen ve Teknoloji': ['Fen Bilimleri'],
  'Sosyal Bilgiler': ['Sosyal Bilgiler', 'T.C. İnkılap Tarihi ve Atatürkçülük'],
  'İngilizce': ['İngilizce'],
  'Din Kültürü ve Ahlak Bilgisi': ['Din Kültürü ve Ahlak Bilgisi', "Kur'an-ı Kerim", 'Peygamberimizin Hayatı'],
  'Görsel Sanatlar': ['Görsel Sanatlar', 'Görsel Sanatlar / Müzik'],
  'Müzik': ['Müzik', 'Görsel Sanatlar / Müzik'],
  'Beden Eğitimi': ['Beden Eğitimi ve Spor'],
  'Bilişim Teknolojileri': ['Bilişim Teknolojileri ve Yazılım'],
  'Teknoloji ve Tasarım': ['Teknoloji ve Tasarım'],
  'Rehberlik': ['Rehberlik ve Yönlendirme'],
  'Türk Dili ve Edebiyatı': ['Türk Dili ve Edebiyatı'],
  'Tarih': ['Tarih', 'T.C. İnkılap Tarihi ve Atatürkçülük'],
  'Coğrafya': ['Coğrafya'],
  'Fizik': ['Fizik'],
  'Kimya': ['Kimya'],
  'Biyoloji': ['Biyoloji'],
  'Felsefe': ['Felsefe'],
  'Almanca': ['Almanca'],
  'Arapça': ['Arapça'],
};
