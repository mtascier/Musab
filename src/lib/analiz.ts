import type { Atama, VeriSeti, Yerlesim } from './types';
import { devreAraligi, indeksOlustur, ogretmenAdi, sinifAdi } from './util';

export interface Cakisma {
  tur: 'ogretmen' | 'sinif' | 'derslik' | 'kisit' | 'devre' | 'eksik' | 'fazla' | 'ogretmensiz' | 'ogle';
  mesaj: string;
  gun?: number;
  saat?: number;
}

export interface HucreIcerik {
  yerlesimIndex: number;
  yerlesim: Yerlesim;
  atama: Atama;
  ilkSaat: boolean; // bloğun ilk saati mi
}

/** Programdaki her (gün, saat) hücresini sınıf/öğretmen/derslik bazında haritalar */
export function hucreHaritasi(veri: VeriSeti) {
  const idx = indeksOlustur(veri);
  const sinif = new Map<string, HucreIcerik[]>();
  const ogretmen = new Map<string, HucreIcerik[]>();
  const derslik = new Map<string, HucreIcerik[]>();
  const ekle = (m: Map<string, HucreIcerik[]>, k: string, h: HucreIcerik) => {
    const arr = m.get(k);
    if (arr) arr.push(h);
    else m.set(k, [h]);
  };
  veri.yerlesimler.forEach((y, i) => {
    const a = idx.atamalar.get(y.atamaId);
    if (!a) return;
    for (let q = 0; q < y.uzunluk; q++) {
      const key = (id: string) => `${id}|${y.gun}|${y.saat + q}`;
      const h: HucreIcerik = { yerlesimIndex: i, yerlesim: y, atama: a, ilkSaat: q === 0 };
      ekle(sinif, key(a.sinifId), h);
      if (a.ogretmenId) ekle(ogretmen, key(a.ogretmenId), h);
      if (a.ikinciOgretmenId) ekle(ogretmen, key(a.ikinciOgretmenId), h);
      if (y.derslikId) ekle(derslik, key(y.derslikId), h);
    }
  });
  return { sinif, ogretmen, derslik };
}

export function cakismalariBul(veri: VeriSeti): Cakisma[] {
  const idx = indeksOlustur(veri);
  const { okul } = veri;
  const gunAd = (g: number) => okul.gunler[g] ?? `Gün ${g + 1}`;
  const out: Cakisma[] = [];
  const harita = hucreHaritasi(veri);

  const tekrar = (m: Map<string, HucreIcerik[]>, tur: Cakisma['tur'], ad: (id: string) => string) => {
    for (const [k, arr] of m) {
      const benzersiz = new Set(arr.map((h) => h.yerlesimIndex));
      if (benzersiz.size > 1) {
        const [id, g, s] = k.split('|');
        out.push({ tur, gun: +g, saat: +s, mesaj: `${ad(id)}: ${gunAd(+g)} ${+s + 1}. saatte ${benzersiz.size} ders çakışıyor` });
      }
    }
  };
  tekrar(harita.ogretmen, 'ogretmen', (id) => ogretmenAdi(idx.ogretmenler.get(id)));
  tekrar(harita.sinif, 'sinif', (id) => sinifAdi(idx.siniflar.get(id)));
  tekrar(harita.derslik, 'derslik', (id) => idx.derslikler.get(id)?.ad ?? '?');

  for (const y of veri.yerlesimler) {
    const a = idx.atamalar.get(y.atamaId);
    if (!a) continue;
    const s = idx.siniflar.get(a.sinifId);
    if (!s) continue;
    const [bas, bit] = devreAraligi(okul, s.devre);
    if (y.saat < bas || y.saat + y.uzunluk > bit)
      out.push({ tur: 'devre', gun: y.gun, saat: y.saat, mesaj: `${sinifAdi(s)}: ${gunAd(y.gun)} ${y.saat + 1}. saat sınıfın devre saatleri dışında` });
    if (okul.ogleArasiSonrasi > 0 && y.saat < okul.ogleArasiSonrasi && y.saat + y.uzunluk > okul.ogleArasiSonrasi)
      out.push({ tur: 'ogle', gun: y.gun, saat: y.saat, mesaj: `${sinifAdi(s)} – ${idx.dersler.get(a.dersId)?.ad}: blok öğle arasını bölüyor (${gunAd(y.gun)})` });
    for (const tid of [a.ogretmenId, a.ikinciOgretmenId]) {
      if (!tid) continue;
      const t = idx.ogretmenler.get(tid);
      if (!t) continue;
      for (let q = 0; q < y.uzunluk; q++)
        if (t.kisit?.[y.gun]?.[y.saat + q])
          out.push({ tur: 'kisit', gun: y.gun, saat: y.saat + q, mesaj: `${ogretmenAdi(t)}: ${gunAd(y.gun)} ${y.saat + q + 1}. saatte müsait değil ama dersi var` });
    }
  }

  const yerlesen = new Map<string, number>();
  for (const y of veri.yerlesimler) yerlesen.set(y.atamaId, (yerlesen.get(y.atamaId) ?? 0) + y.uzunluk);
  for (const a of veri.atamalar) {
    const s = idx.siniflar.get(a.sinifId);
    const d = idx.dersler.get(a.dersId);
    const n = yerlesen.get(a.id) ?? 0;
    if (!a.ogretmenId) out.push({ tur: 'ogretmensiz', mesaj: `${sinifAdi(s)} – ${d?.ad}: öğretmen atanmamış` });
    if (n < a.haftalikSaat) out.push({ tur: 'eksik', mesaj: `${sinifAdi(s)} – ${d?.ad}: ${a.haftalikSaat - n} saat programa yerleşmedi` });
    if (n > a.haftalikSaat) out.push({ tur: 'fazla', mesaj: `${sinifAdi(s)} – ${d?.ad}: programda ${n - a.haftalikSaat} saat fazla` });
  }
  return out;
}

/** Sürükle-bırak için: yerleşim (index) verilen gün/saate taşınabilir mi? Sorun listesi döner. */
export function tasimaKontrol(veri: VeriSeti, yerlesimIndex: number, gun: number, saat: number): string[] {
  const y = veri.yerlesimler[yerlesimIndex];
  return yeniYerKontrol(veri, y.atamaId, y.uzunluk, gun, saat, yerlesimIndex);
}

export function yeniYerKontrol(veri: VeriSeti, atamaId: string, uzunluk: number, gun: number, saat: number, haric = -1): string[] {
  const idx = indeksOlustur(veri);
  const { okul } = veri;
  const a = idx.atamalar.get(atamaId);
  if (!a) return ['Atama bulunamadı'];
  const sinif = idx.siniflar.get(a.sinifId);
  const sorunlar: string[] = [];
  if (saat + uzunluk > okul.gunlukDersSayisi) sorunlar.push('Gün sonunu aşıyor');
  if (sinif) {
    const [bas, bit] = devreAraligi(okul, sinif.devre);
    if (saat < bas || saat + uzunluk > bit) sorunlar.push('Sınıfın devre saatleri dışında');
  }
  const tids = [a.ogretmenId, a.ikinciOgretmenId].filter(Boolean) as string[];
  for (const tid of tids) {
    const t = idx.ogretmenler.get(tid);
    for (let q = 0; q < uzunluk; q++) if (t?.kisit?.[gun]?.[saat + q]) sorunlar.push(`${ogretmenAdi(t)} bu saatte müsait değil`);
  }
  veri.yerlesimler.forEach((o, i) => {
    if (i === haric || o.gun !== gun) return;
    if (o.saat >= saat + uzunluk || saat >= o.saat + o.uzunluk) return;
    const b = idx.atamalar.get(o.atamaId);
    if (!b) return;
    if (b.sinifId === a.sinifId) sorunlar.push(`Sınıfın bu saatte ${idx.dersler.get(b.dersId)?.ad ?? ''} dersi var`);
    const bt = [b.ogretmenId, b.ikinciOgretmenId].filter(Boolean);
    for (const tid of tids)
      if (bt.includes(tid)) sorunlar.push(`${ogretmenAdi(idx.ogretmenler.get(tid))} bu saatte ${sinifAdi(idx.siniflar.get(b.sinifId))} sınıfında`);
  });
  return [...new Set(sorunlar)];
}

export interface OgretmenYuk {
  ogretmenId: string;
  toplam: number;
  gunluk: number[];
  bosSaat: number;
  gunSayisi: number;
  ekDers: number;
  siniflar: string[];
  atananToplam: number; // atamalara göre (programda olmasa da)
}

export function ogretmenYukleri(veri: VeriSeti): OgretmenYuk[] {
  const D = veri.okul.gunler.length;
  const H = veri.okul.gunlukDersSayisi;
  const idx = indeksOlustur(veri);
  const harita = hucreHaritasi(veri);
  return veri.ogretmenler.map((t) => {
    const gunluk = Array(D).fill(0);
    let bosSaat = 0;
    for (let g = 0; g < D; g++) {
      let ilk = -1, son = -1;
      for (let s = 0; s < H; s++) {
        if (harita.ogretmen.has(`${t.id}|${g}|${s}`)) {
          gunluk[g]++;
          if (ilk < 0) ilk = s;
          son = s;
        }
      }
      if (ilk >= 0) bosSaat += son - ilk + 1 - gunluk[g];
    }
    const toplam = gunluk.reduce((x, y) => x + y, 0);
    const atamalar = veri.atamalar.filter((a) => a.ogretmenId === t.id || a.ikinciOgretmenId === t.id);
    const atananToplam = atamalar.reduce((x, a) => x + a.haftalikSaat, 0);
    const siniflar = [...new Set(atamalar.map((a) => sinifAdi(idx.siniflar.get(a.sinifId))))];
    const maas = t.gorev === 'ucretli' ? 0 : t.gorev === 'mudur' ? 0 : t.gorev === 'mudur-yardimcisi' ? 0 : veri.okul.maasKarsiligi;
    return {
      ogretmenId: t.id,
      toplam,
      gunluk,
      bosSaat,
      gunSayisi: gunluk.filter((x) => x > 0).length,
      ekDers: Math.max(0, atananToplam - maas),
      siniflar,
      atananToplam,
    };
  });
}
