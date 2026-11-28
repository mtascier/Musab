import type { Atama, Ders, Derslik, OkulBilgisi, Ogretmen, Sinif, VeriSeti } from './types';
import { STANDART_DERSLER, cizelgeGetir } from '../data/meb';
import { blokOner, bosKisit, kisaAdUret, renkSec, uid } from './util';

export const VERI_SURUMU = 1;

export const varsayilanOkul = (): OkulBilgisi => ({
  ad: '',
  kurumKodu: '',
  il: '',
  ilce: '',
  tur: 'ortaokul',
  mudur: '',
  mudurYardimcilari: [],
  egitimYili: '2026-2027',
  donem: 1,
  gunler: ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'],
  gunlukDersSayisi: 7,
  ikiliOgretim: false,
  sabahciDersSayisi: 6,
  dersSaatleri: [
    { baslangic: '08:30', bitis: '09:10' },
    { baslangic: '09:20', bitis: '10:00' },
    { baslangic: '10:10', bitis: '10:50' },
    { baslangic: '11:00', bitis: '11:40' },
    { baslangic: '11:50', bitis: '12:30' },
    { baslangic: '13:20', bitis: '14:00' },
    { baslangic: '14:10', bitis: '14:50' },
    { baslangic: '15:00', bitis: '15:40' },
    { baslangic: '15:50', bitis: '16:30' },
    { baslangic: '16:40', bitis: '17:20' },
  ],
  ogleArasiSonrasi: 5,
  maasKarsiligi: 15,
  programTarihi: '',
});

export const standartDersleriOlustur = (): Ders[] =>
  STANDART_DERSLER.map((d, i) => ({
    id: uid(),
    ad: d.ad,
    kisaAd: d.kisaAd,
    renk: renkSec(i),
    derslikTuru: d.derslikTuru ?? null,
    gunlukMaks: d.gunlukMaks ?? 2,
  }));

export const bosVeri = (): VeriSeti => ({
  surum: VERI_SURUMU,
  okul: varsayilanOkul(),
  derslikler: [],
  siniflar: [],
  ogrenciler: [],
  ogretmenler: [],
  dersler: standartDersleriOlustur(),
  atamalar: [],
  yerlesimler: [],
  nobetYerleri: [
    { id: uid(), ad: 'Bahçe' },
    { id: uid(), ad: 'Zemin Kat Koridor' },
    { id: uid(), ad: '1. Kat Koridor' },
    { id: uid(), ad: '2. Kat Koridor' },
  ],
  nobetler: [],
  gorevlendirmeler: [],
  talimatlar: [],
  yoklamalar: [],
  mesajlar: [],
  kayitlar: {},
});

export const yeniOgretmen = (okul: OkulBilgisi, p: Partial<Ogretmen> = {}): Ogretmen => {
  const ad = p.ad ?? '';
  const soyad = p.soyad ?? '';
  return {
    id: uid(),
    ad,
    soyad,
    kisaAd: p.kisaAd ?? kisaAdUret(ad, soyad),
    tc: p.tc ?? '',
    brans: p.brans ?? '',
    telefon: p.telefon ?? '',
    eposta: p.eposta ?? '',
    gorev: p.gorev ?? 'ogretmen',
    maksGunlukDers: p.maksGunlukDers ?? 8,
    minGunlukDers: p.minGunlukDers ?? 0,
    bosGunIstegi: p.bosGunIstegi ?? null,
    kisit: p.kisit ?? bosKisit(okul.gunler.length, okul.gunlukDersSayisi),
    renk: p.renk ?? renkSec(Math.floor(Math.random() * 16)),
  };
};

export const yeniSinif = (p: Partial<Sinif> = {}): Sinif => ({
  id: uid(),
  seviye: p.seviye ?? 5,
  sube: p.sube ?? 'A',
  alan: p.alan ?? '',
  ogrenciSayisi: p.ogrenciSayisi ?? 0,
  kizSayisi: p.kizSayisi ?? 0,
  erkekSayisi: p.erkekSayisi ?? 0,
  sinifOgretmeniId: p.sinifOgretmeniId ?? null,
  derslikId: p.derslikId ?? null,
  devre: p.devre ?? 'tam',
});

export const yeniDerslik = (p: Partial<Derslik> = {}): Derslik => ({
  id: uid(),
  ad: p.ad ?? '',
  tur: p.tur ?? 'normal',
  kapasite: p.kapasite ?? 30,
  kat: p.kat ?? '',
  notlar: p.notlar ?? '',
});

/**
 * Bir sınıf için MEB çizelgesine göre ders atamalarını üretir.
 * Eksik dersler ders listesine eklenir. Mevcut atamalara dokunmaz.
 */
export function cizelgedenAtamaUret(veri: VeriSeti, sinif: Sinif): { dersler: Ders[]; atamalar: Atama[] } {
  const dersler = [...veri.dersler];
  const atamalar: Atama[] = [];
  const satirlar = cizelgeGetir(veri.okul.tur, sinif.seviye);
  for (const [ad, saat] of satirlar) {
    let ders = dersler.find((d) => d.ad === ad);
    if (!ders) {
      const std = STANDART_DERSLER.find((s) => s.ad === ad);
      ders = { id: uid(), ad, kisaAd: std?.kisaAd ?? ad.slice(0, 3).toLocaleUpperCase('tr'), renk: renkSec(dersler.length), derslikTuru: std?.derslikTuru ?? null, gunlukMaks: std?.gunlukMaks ?? 2 };
      dersler.push(ders);
    }
    if (veri.atamalar.some((a) => a.sinifId === sinif.id && a.dersId === ders!.id)) continue;
    atamalar.push({
      id: uid(),
      sinifId: sinif.id,
      dersId: ders.id,
      ogretmenId: null,
      haftalikSaat: saat,
      bloklar: blokOner(saat, veri.okul.gunler.length),
      derslikId: null,
      ikinciOgretmenId: null,
    });
  }
  return { dersler, atamalar };
}
