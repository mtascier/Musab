/**
 * Uygulamayı denemek için gerçekçi örnek ortaokul verisi üretir
 * (16 şube, ~30 öğretmen, derslikler, laboratuvarlar).
 */
import type { VeriSeti, Ogretmen, Atama } from './types';
import { bosVeri, cizelgedenAtamaUret, yeniDerslik, yeniOgretmen, yeniSinif } from './varsayilan';
import { BRANS_DERS } from '../data/meb';
import { renkSec, uid } from './util';

const ADLAR = ['Ahmet', 'Ayşe', 'Mehmet', 'Fatma', 'Mustafa', 'Zeynep', 'Ali', 'Elif', 'Hüseyin', 'Emine', 'Hasan', 'Hatice', 'İbrahim', 'Meryem', 'Murat', 'Esra', 'Ömer', 'Selin', 'Yusuf', 'Büşra', 'Kemal', 'Derya', 'Osman', 'Sevgi', 'Serkan', 'Gül', 'Emre', 'Merve', 'Burak', 'Özlem', 'Halil', 'Nur', 'Cem', 'Seda'];
const SOYADLAR = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Yıldırım', 'Öztürk', 'Aydın', 'Özdemir', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Kara', 'Koç', 'Kurt', 'Özkan', 'Şimşek', 'Polat', 'Korkmaz', 'Erdoğan', 'Güneş', 'Aksoy', 'Tekin', 'Acar', 'Bulut', 'Turan', 'Uçar', 'Karaca', 'Bozkurt', 'Ünal', 'Toprak'];

export function ornekVeri(subePerSeviye = 4): VeriSeti {
  const v = bosVeri();
  v.okul = { ...v.okul, ad: 'Atatürk Ortaokulu', kurumKodu: '700000', il: 'Ankara', ilce: 'Çankaya', mudur: 'Müdür Adı', tur: 'ortaokul', gunlukDersSayisi: 7, programTarihi: '2026-09-08' };

  const subeler = 'ABCDEFGH'.slice(0, subePerSeviye).split('');
  for (const seviye of [5, 6, 7, 8]) {
    for (const sube of subeler) {
      const d = yeniDerslik({ ad: `${seviye}-${sube} Dersliği`, tur: 'normal', kapasite: 32 });
      v.derslikler.push(d);
      v.siniflar.push(yeniSinif({ seviye, sube, derslikId: d.id, ogrenciSayisi: 26 + ((seviye * 7 + sube.charCodeAt(0)) % 8) }));
    }
  }
  v.derslikler.push(
    yeniDerslik({ ad: 'Fen Laboratuvarı', tur: 'fen-lab' }),
    yeniDerslik({ ad: 'BT Sınıfı', tur: 'bilisim' }),
    yeniDerslik({ ad: 'Spor Salonu', tur: 'spor', kapasite: 60 }),
    yeniDerslik({ ad: 'Spor Bahçesi', tur: 'spor', kapasite: 60 }),
    yeniDerslik({ ad: 'Müzik Sınıfı', tur: 'muzik' }),
    yeniDerslik({ ad: 'Resim Atölyesi', tur: 'resim' }),
    yeniDerslik({ ad: 'Teknoloji Tasarım Atölyesi', tur: 'teknoloji-tasarim' }),
  );

  // Seçmeli derslere ayrı ders adları ver (gerçek okullarda farklı dersler seçilir)
  for (const s of v.siniflar) {
    const r = cizelgedenAtamaUret(v, s);
    v.dersler = r.dersler;
    v.atamalar.push(...r.atamalar);
  }
  // Seçmeli Ders → Matematik Uygulamaları (2) + Okuma Becerileri (2) + Spor ve Fiziksel Etkinlikler (geri kalan)
  const secmeli = v.dersler.find((d) => d.ad === 'Seçmeli Ders')!;
  const yeniDers = (ad: string, kisaAd: string) => {
    const d = { id: uid(), ad, kisaAd, renk: renkSec(v.dersler.length), derslikTuru: null, gunlukMaks: 2 };
    v.dersler.push(d);
    return d;
  };
  const matUyg = yeniDers('Matematik Uygulamaları', 'MUY');
  const okuma = yeniDers('Okuma Becerileri', 'OKB');
  const fenUyg = yeniDers('Bilim Uygulamaları', 'BUY');
  const yeni: Atama[] = [];
  v.atamalar = v.atamalar.filter((a) => {
    if (a.dersId !== secmeli.id) return true;
    let kalan = a.haftalikSaat;
    for (const d of [matUyg, okuma, fenUyg]) {
      const saat = Math.min(2, kalan);
      if (saat <= 0) break;
      yeni.push({ ...a, id: uid(), dersId: d.id, haftalikSaat: saat, bloklar: saat === 2 ? [2] : [1] });
      kalan -= saat;
    }
    return false;
  });
  v.atamalar.push(...yeni);

  // Branş bazında gereken saatleri hesapla, öğretmen üret
  const dersAd = new Map(v.dersler.map((d) => [d.id, d.ad]));
  const bransIcin = (ders: string): string => {
    if (ders === 'Matematik Uygulamaları') return 'Matematik';
    if (ders === 'Okuma Becerileri') return 'Türkçe';
    if (ders === 'Bilim Uygulamaları') return 'Fen Bilimleri';
    for (const [b, dl] of Object.entries(BRANS_DERS)) if (b !== 'Sınıf Öğretmenliği' && dl.includes(ders)) return b;
    return 'Diğer';
  };
  const bransSaat = new Map<string, Atama[]>();
  for (const a of v.atamalar) {
    const b = bransIcin(dersAd.get(a.dersId)!);
    const arr = bransSaat.get(b) ?? [];
    arr.push(a);
    bransSaat.set(b, arr);
  }
  let ai = 0;
  const ogretmenler: Ogretmen[] = [];
  for (const [brans, atamalar] of bransSaat) {
    const toplam = atamalar.reduce((x, a) => x + a.haftalikSaat, 0);
    const kisi = Math.max(1, Math.ceil(toplam / 24));
    const grup: Ogretmen[] = [];
    for (let i = 0; i < kisi; i++) {
      const t = yeniOgretmen(v.okul, { ad: ADLAR[ai % ADLAR.length], soyad: SOYADLAR[(ai * 7) % SOYADLAR.length], brans, renk: renkSec(ai) });
      ai++;
      grup.push(t);
    }
    // sınıf bazında dağıt (aynı sınıfın aynı branş dersleri aynı öğretmene)
    const sinifGrup = new Map<string, Atama[]>();
    for (const a of atamalar) {
      const arr = sinifGrup.get(a.sinifId) ?? [];
      arr.push(a);
      sinifGrup.set(a.sinifId, arr);
    }
    const yuk = new Map(grup.map((t) => [t.id, 0]));
    for (const [, al] of sinifGrup) {
      const t = [...grup].sort((x, y) => yuk.get(x.id)! - yuk.get(y.id)!)[0];
      for (const a of al) {
        a.ogretmenId = t.id;
        yuk.set(t.id, yuk.get(t.id)! + a.haftalikSaat);
      }
    }
    ogretmenler.push(...grup);
  }
  // birkaç öğretmene gerçekçi kısıtlar
  ogretmenler.forEach((t, i) => {
    if (i % 5 === 0) t.bosGunIstegi = i % v.okul.gunler.length;
    if (i % 7 === 3) for (let s = 0; s < 2; s++) t.kisit[(i + 1) % 5][s] = true;
  });
  v.ogretmenler = ogretmenler;
  // örnek öğrenciler (veli telefonları hayalîdir)
  let no = 100;
  v.siniflar.forEach((s, si) => {
    for (let k = 0; k < s.ogrenciSayisi; k++) {
      const ad = ADLAR[(si * 13 + k * 7) % ADLAR.length];
      const soyad = SOYADLAR[(si * 5 + k * 11) % SOYADLAR.length];
      v.ogrenciler.push({
        id: uid(), sinifId: s.id, no: String(++no), ad, soyad, tc: '', cinsiyet: k % 2 ? 'K' : 'E',
        veliAd: `${ADLAR[(si + k * 3) % ADLAR.length]} ${soyad}`, veliTel: `0555${String(1000000 + si * 100 + k).slice(-7)}`,
      });
    }
    s.kizSayisi = Math.floor(s.ogrenciSayisi / 2);
    s.erkekSayisi = s.ogrenciSayisi - s.kizSayisi;
  });
  v.siniflar.forEach((s, i) => {
    const turkce = v.atamalar.find((a) => a.sinifId === s.id && dersAd.get(a.dersId) === 'Türkçe');
    s.sinifOgretmeniId = turkce?.ogretmenId ?? ogretmenler[i % ogretmenler.length].id;
  });
  return v;
}
