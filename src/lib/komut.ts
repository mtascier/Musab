/**
 * YAZIYLA İŞLEM — elle yapılabilen işlerin cümleyle yapılması.
 *
 * Örnekler:
 *   "5-A pazartesi 3. saat ile salı 5. saati değiştir"
 *   "5-A'nın pazartesi 2. saatteki dersini çarşamba 4. saate al"
 *   "1. ders 08:30-09:10 olsun"   /   "ilk ders 08:20, ders 40 dakika, teneffüs 10 dakika"
 *   "günlük ders sayısı 8 olsun"   /   "öğle arası 5. dersten sonra"
 *   "Zeynep Arslan matematik öğretmeni olarak ekle"
 *   "5-A matematiğini Ayşe Kaya versin"   /   "5-A'da Ayşe Kaya yerine Fatma Şahin girsin"
 *   "5-A matematik haftada 6 saat olsun"
 *   "Ahmet Yılmaz salı bahçe nöbetçisi olsun"
 *   "7-D şubesi ekle"   /   "programı yeniden oluştur"
 * Kural niteliğindeki cümleler (boş saat, birlikte gelme…) talimat.ts'ye gider.
 */
import type { Talimat, VeriSeti, Yerlesim } from './types';
import { dersBul, gunleriBul, ogretmenleriBul, sinifBul, talimatAcikla, talimatAyristir, yeniTalimat } from './talimat';
import { yeniYerKontrol } from './analiz';
import { blokOner, normalize, ogretmenAdi, sinifAdi, uid, kisaAdUret, kisitUyarla } from './util';
import { yeniOgretmen, yeniSinif, cizelgedenAtamaUret } from './varsayilan';
import { BRANS_DERS } from '../data/meb';

export type Islem =
  | { tur: 'ders-tasi'; sinifId: string; gun: number; saat: number; hedefGun: number; hedefSaat: number }
  | { tur: 'ders-kaldir'; sinifId: string; gun: number; saat: number }
  | { tur: 'zil'; saat: number; baslangic: string; bitis: string }
  | { tur: 'zil-cizelgesi'; ilk: string; sure: number; teneffus: number; ogleSonra: number; ogleSure: number }
  | { tur: 'gunluk-ders-sayisi'; sayi: number }
  | { tur: 'ogle-arasi'; sonra: number }
  | { tur: 'ogretmen-ekle'; ad: string; soyad: string; brans: string }
  | { tur: 'ogretmen-sil'; ogretmenId: string }
  | { tur: 'sube-ekle'; seviye: number; sube: string; cizelge: boolean }
  | { tur: 'ders-ata'; sinifId: string; dersId: string; ogretmenId: string | null; saat: number | null }
  | { tur: 'ogretmen-degistir'; eskiId: string; yeniId: string; sinifId: string | null }
  | { tur: 'nobet'; ogretmenId: string; gun: number; yer: string }
  | { tur: 'okul-adi'; ad: string }
  | { tur: 'program-olustur' }
  | { tur: 'talimat'; talimat: Talimat };

export interface KomutSonucu {
  islemler: Islem[];
  anlasilmayan: string[];
}

const kucuk = (s: string) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c');
const SAYILAR: Record<string, number> = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, onbir: 11, oniki: 12 };
const sayi = (s: string | undefined) => (s === undefined ? NaN : /^\d+$/.test(s) ? +s : SAYILAR[s] ?? NaN);
const saatBicim = (s: string) => {
  const m = s.match(/(\d{1,2})[:.](\d{2})/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
};
const dakikaEkle = (hhmm: string, dk: number) => {
  const [h, m] = hhmm.split(':').map(Number);
  const t = h * 60 + m + dk;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

/** Metindeki (gün, saat) çiftlerini sırasıyla bulur: "pazartesi 3. saat ile salı 5. saat" */
export function zamanCiftleri(metin: string, gunler: string[]): { gun: number; saat: number }[] {
  const m = kucuk(metin);
  const gunKok = gunler.map((g) => kucuk(g));
  const olaylar: { konum: number; gun?: number; saat?: number }[] = [];
  gunKok.forEach((g, i) => {
    let k = m.indexOf(g);
    while (k >= 0) { olaylar.push({ konum: k, gun: i }); k = m.indexOf(g, k + 1); }
  });
  const re = /(\d{1,2})\s*\.?\s*(?:-?\s*(?:inci|nci|uncu|üncü|ıncı)\s*)?(?:saat|ders)/g;
  let r: RegExpExecArray | null;
  while ((r = re.exec(m))) olaylar.push({ konum: r.index, saat: +r[1] - 1 });
  olaylar.sort((a, b) => a.konum - b.konum);
  const ciftler: { gun: number; saat: number }[] = [];
  let sonGun: number | undefined;
  for (const o of olaylar) {
    if (o.gun !== undefined) sonGun = o.gun;
    else if (o.saat !== undefined && sonGun !== undefined) ciftler.push({ gun: sonGun, saat: o.saat });
  }
  return ciftler;
}

const bransBul = (metin: string, v: VeriSeti): string => {
  const n = normalize(metin);
  const adaylar = [...Object.keys(BRANS_DERS), ...v.dersler.map((d) => d.ad), ...new Set(v.ogretmenler.map((t) => t.brans).filter(Boolean))];
  const bulunan = adaylar.filter((a) => normalize(a).length >= 3 && n.includes(normalize(a))).sort((a, b) => b.length - a.length)[0];
  return bulunan ?? '';
};

/** Tek cümleyi işlemlere çevirir */
function cumle(c: string, v: VeriSeti): Islem[] {
  const m = kucuk(c);
  const sinif = sinifBul(c, v);
  const ogretmenler = ogretmenleriBul(c, v.ogretmenler);
  const ciftler = zamanCiftleri(c, v.okul.gunler);

  // Program oluştur
  if (/program(i|ı)?\s+(yeniden\s+)?(olustur|hazirla|yap|yeniden yap)/.test(m)) return [{ tur: 'program-olustur' }];

  // Okul adı
  const oa = c.match(/okul(?:un)?\s+ad[ıi]\s*[:=]?\s*(.+?)\s*(?:olsun|olarak|$)/i);
  if (oa) return [{ tur: 'okul-adi', ad: oa[1].replace(/["']/g, '').trim() }];

  // Zil çizelgesi (ilk ders + süre + teneffüs)
  if (/(ilk ders|derse|derslere|dersler)\b.*\d{1,2}[:.]\d{2}/.test(m) && /(dakika|dk)/.test(m)) {
    const ilk = saatBicim(m.match(/(\d{1,2}[:.]\d{2})/)?.[1] ?? '');
    const sure = sayi(m.match(/ders(?:ler)?\s*(?:suresi)?\s*(\d+)\s*(?:dakika|dk)/)?.[1] ?? m.match(/(\d+)\s*(?:dakika|dk)\s*ders/)?.[1]) || 40;
    const ten = sayi(m.match(/teneff[uü]s(?:ler)?\s*(\d+)\s*(?:dakika|dk)/)?.[1] ?? m.match(/(\d+)\s*(?:dakika|dk)\s*teneff/)?.[1]) || 10;
    const ogleSonra = sayi(m.match(/(\d+)\s*\.?\s*(?:dersten|saatten)\s*sonra/)?.[1]) || v.okul.ogleArasiSonrasi;
    const ogleSure = sayi(m.match(/ogle\s*arasi\s*(\d+)\s*(?:dakika|dk)/)?.[1] ?? m.match(/ogle\s*arasi[^\d]*\d+\s*\.?\s*(?:dersten|saatten)\s*sonra\s*(\d+)\s*(?:dakika|dk)/)?.[1] ?? m.match(/(\d+)\s*(?:dakika|dk)\s*ogle/)?.[1]) || 40;
    if (ilk) return [{ tur: 'zil-cizelgesi', ilk, sure, teneffus: ten, ogleSonra, ogleSure }];
  }
  // Tek ders saati: "1. ders 08:30-09:10"
  const zil = m.match(/(\d{1,2})\s*\.?\s*(?:ders|saat)\w*\s*(?:saati)?\s*[:]?\s*(\d{1,2}[:.]\d{2})\s*(?:-|–|ile|ila|den|dan)?\s*(\d{1,2}[:.]\d{2})?/);
  if (zil && !sinif) {
    const s = +zil[1] - 1;
    const bas = saatBicim(zil[2]);
    const bit = zil[3] ? saatBicim(zil[3]) : dakikaEkle(bas, 40);
    if (s >= 0) return [{ tur: 'zil', saat: s, baslangic: bas, bitis: bit }];
  }
  // Günlük ders sayısı
  const gds = m.match(/(?:gunluk ders sayisi|gunde|her gun)\s*(\d+|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on)\s*(?:ders|saat)?/);
  if (gds && !ogretmenler.length && !sinif && /(olsun|yap|ayarla|sayisi)/.test(m)) return [{ tur: 'gunluk-ders-sayisi', sayi: sayi(gds[1]) }];
  // Öğle arası
  const oga = m.match(/[oö]gle\s*aras[ıi].*?(\d+)\s*\.?\s*(?:dersten|saatten)\s*sonra/);
  if (oga) return [{ tur: 'ogle-arasi', sonra: +oga[1] }];

  // Şube ekle
  if (sinif === null && /(sube|sinif)\w*\s*(ekle|olustur|ac)|yeni\s+(sube|sinif)/.test(m)) {
    const r = c.toLocaleUpperCase('tr').match(/\b(\d{1,2})\s*[-/ ]?\s*([A-ZÇĞİÖŞÜ])\b/);
    if (r) return [{ tur: 'sube-ekle', seviye: +r[1], sube: r[2], cizelge: !/cizelgesiz|derssiz/.test(m) }];
  }

  // Öğretmen ekle
  if (/(ogretmen\w*\s+(olarak\s+)?ekle|yeni ogretmen|ogretmeni ekle|kadroya ekle)/.test(m)) {
    const temiz = c.replace(/yeni öğretmen[:\s]*/i, '').replace(/[,;:]/g, ' ');
    const brans = bransBul(temiz, v);
    // Ad soyad: büyük harfle başlayan, branş olmayan kelimeler
    const kelimeler = temiz.split(/\s+/).filter((k) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ]+$/.test(k) && !normalize(brans).includes(normalize(k)) && !/^(Yeni|Öğretmen|Ekle)$/i.test(k));
    if (kelimeler.length >= 2) {
      const ad = kelimeler.slice(0, -1).join(' ');
      const soyad = kelimeler[kelimeler.length - 1];
      const zatenVar = v.ogretmenler.some((t) => normalize(t.ad + t.soyad) === normalize(ad + soyad));
      if (!zatenVar) return [{ tur: 'ogretmen-ekle', ad, soyad: soyad.toLocaleUpperCase('tr'), brans }];
    }
  }
  // Öğretmen sil
  if (ogretmenler.length === 1 && /\b(sil|cikar|kaldir)\b/.test(m) && !/ders/.test(m) && !ciftler.length) return [{ tur: 'ogretmen-sil', ogretmenId: ogretmenler[0].id }];

  // Öğretmen değiştir: "X yerine Y girsin"
  if (ogretmenler.length >= 2 && /yerine|devret|gecsin|verilsin/.test(m)) {
    // "X yerine Y" → ilk geçen eski
    let [eski, yeni] = ogretmenler;
    const yi = m.indexOf('yerine');
    if (yi >= 0) {
      const once = ogretmenler.find((t) => m.indexOf(kucuk(t.soyad)) < yi);
      const sonra = ogretmenler.find((t) => m.indexOf(kucuk(t.soyad)) > yi);
      if (once && sonra) { eski = once; yeni = sonra; }
    }
    return [{ tur: 'ogretmen-degistir', eskiId: eski.id, yeniId: yeni.id, sinifId: sinif?.id ?? null }];
  }

  // Nöbet
  if (ogretmenler.length && /nobet/.test(m)) {
    const gunler = gunleriBul(c, v.okul.gunler);
    const yer = v.nobetYerleri.find((y) => m.includes(kucuk(y.ad).split(' ')[0])) ?? null;
    const yerAd = yer?.ad ?? (c.match(/([A-ZÇĞİÖŞÜa-zçğıöşü0-9. ]+?)\s+nöbet/i)?.[1]?.split(' ').slice(-2).join(' ') ?? 'Nöbet');
    if (gunler.length) return gunler.map((g) => ({ tur: 'nobet' as const, ogretmenId: ogretmenler[0].id, gun: g, yer: yerAd }));
  }

  // Ders saati (haftalık) değiştir: "5-A matematik haftada 6 saat"
  const ders = dersBul(c, v);
  const hs = m.match(/haftada\s*(\d+)\s*saat/);
  if (sinif && ders && hs) return [{ tur: 'ders-ata', sinifId: sinif.id, dersId: ders.id, ogretmenId: ogretmenler[0]?.id ?? null, saat: +hs[1] }];

  // Ders ata: "5-A matematiğini Ayşe Kaya versin / girsin / ata"
  if (sinif && ders && ogretmenler.length === 1 && /(versin|girsin|ata|verecek|girecek|okutsun|olsun|ver\b)/.test(m)) {
    return [{ tur: 'ders-ata', sinifId: sinif.id, dersId: ders.id, ogretmenId: ogretmenler[0].id, saat: null }];
  }

  // Ders taşıma / yer değiştirme (şube programında)
  if (sinif && ciftler.length >= 2 && /(degistir|takas|yer degis|al\b|alin|tasi|koy|kaydir|gecir|cek)/.test(m)) {
    const [a, b] = ciftler;
    return [{ tur: 'ders-tasi', sinifId: sinif.id, gun: a.gun, saat: a.saat, hedefGun: b.gun, hedefSaat: b.saat }];
  }
  // Ders adıyla: "5-A'nın pazartesi matematiğini çarşamba 2. saate al"
  if (sinif && ders && ciftler.length === 1 && /(al\b|alin|tasi|koy|kaydir|gecir|cek)/.test(m)) {
    const gunler = gunleriBul(c, v.okul.gunler);
    const kaynakGun = gunler.find((g) => g !== ciftler[0].gun) ?? gunler[0];
    const y = v.yerlesimler.find((y) => y.gun === kaynakGun && v.atamalar.find((a) => a.id === y.atamaId && a.sinifId === sinif.id && a.dersId === ders.id));
    if (y) return [{ tur: 'ders-tasi', sinifId: sinif.id, gun: y.gun, saat: y.saat, hedefGun: ciftler[0].gun, hedefSaat: ciftler[0].saat }];
  }
  // Ders kaldır
  if (sinif && ciftler.length === 1 && /(bos birak|kaldir|sil|cikar)/.test(m)) return [{ tur: 'ders-kaldir', sinifId: sinif.id, gun: ciftler[0].gun, saat: ciftler[0].saat }];

  // Kural (talimat) olabilir
  const t = talimatAyristir(c, v);
  return t.talimatlar.map((x) => ({ tur: 'talimat' as const, talimat: x }));
}

export function komutAyristir(metin: string, v: VeriSeti): KomutSonucu {
  const cumleler = metin.split(/(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ0-9])|\n+|;/).map((c) => c.trim()).filter((c) => c.length > 2);
  const islemler: Islem[] = [];
  const anlasilmayan: string[] = [];
  for (const c of cumleler) {
    const r = cumle(c, v);
    if (r.length) islemler.push(...r);
    else anlasilmayan.push(c);
  }
  return { islemler, anlasilmayan };
}

// ---------------------------------------------------------------------------
// Açıklama ve uygulama
// ---------------------------------------------------------------------------

const blokBul = (v: VeriSeti, sinifId: string, gun: number, saat: number): number =>
  v.yerlesimler.findIndex((y) => y.gun === gun && saat >= y.saat && saat < y.saat + y.uzunluk && v.atamalar.find((a) => a.id === y.atamaId)?.sinifId === sinifId);

export function islemAcikla(i: Islem, v: VeriSeti): string {
  const g = (n: number) => v.okul.gunler[n] ?? `${n + 1}. gün`;
  const s = (id: string | null) => sinifAdi(v.siniflar.find((x) => x.id === id));
  const o = (id: string | null) => ogretmenAdi(v.ogretmenler.find((x) => x.id === id));
  const d = (id: string) => v.dersler.find((x) => x.id === id)?.ad ?? '?';
  switch (i.tur) {
    case 'ders-tasi': {
      const k = blokBul(v, i.sinifId, i.gun, i.saat);
      const h = blokBul(v, i.sinifId, i.hedefGun, i.hedefSaat);
      const ad = (idx: number) => (idx >= 0 ? d(v.atamalar.find((a) => a.id === v.yerlesimler[idx].atamaId)!.dersId) : 'boş saat');
      return h >= 0
        ? `${s(i.sinifId)}: ${g(i.gun)} ${i.saat + 1}. saat (${ad(k)}) ile ${g(i.hedefGun)} ${i.hedefSaat + 1}. saat (${ad(h)}) yer değiştirecek.`
        : `${s(i.sinifId)}: ${g(i.gun)} ${i.saat + 1}. saatteki ${ad(k)} dersi ${g(i.hedefGun)} ${i.hedefSaat + 1}. saate taşınacak.`;
    }
    case 'ders-kaldir': return `${s(i.sinifId)}: ${g(i.gun)} ${i.saat + 1}. saatteki ders programdan çıkarılacak.`;
    case 'zil': return `${i.saat + 1}. ders ${i.baslangic}–${i.bitis} olacak.`;
    case 'zil-cizelgesi': return `Zil saatleri: ilk ders ${i.ilk}, ders ${i.sure} dk, teneffüs ${i.teneffus} dk, öğle arası ${i.ogleSonra}. dersten sonra ${i.ogleSure} dk.`;
    case 'gunluk-ders-sayisi': return `Günlük ders sayısı ${i.sayi} olacak.`;
    case 'ogle-arasi': return `Öğle arası ${i.sonra}. dersten sonra olacak.`;
    case 'ogretmen-ekle': return `Yeni öğretmen eklenecek: ${i.ad} ${i.soyad}${i.brans ? ` (${i.brans})` : ''}.`;
    case 'ogretmen-sil': return `${o(i.ogretmenId)} silinecek; dersleri öğretmensiz kalacak.`;
    case 'sube-ekle': return `${i.seviye}-${i.sube} şubesi eklenecek${i.cizelge ? ' (MEB ders çizelgesiyle)' : ''}.`;
    case 'ders-ata': return `${s(i.sinifId)} ${d(i.dersId)}${i.ogretmenId ? ` dersini ${o(i.ogretmenId)} verecek` : ''}${i.saat ? `${i.ogretmenId ? ',' : ''} haftada ${i.saat} saat olacak` : ''}.`;
    case 'ogretmen-degistir': return `${i.sinifId ? `${s(i.sinifId)} şubesinde ` : ''}${o(i.eskiId)}'in dersleri ${o(i.yeniId)}'e geçecek.`;
    case 'nobet': return `${o(i.ogretmenId)} ${g(i.gun)} günü "${i.yer}" nöbetçisi olacak.`;
    case 'okul-adi': return `Okul adı "${i.ad}" olacak.`;
    case 'program-olustur': return 'Ders programı yeniden oluşturulacak (kilitli dersler yerinde kalır).';
    case 'talimat': return `Kural: ${talimatAcikla(i.talimat, v)}`;
  }
}

/** Uygulamadan önce uyarılar (çakışma vb.) */
export function islemUyari(i: Islem, v: VeriSeti): string | null {
  if (i.tur === 'ders-tasi') {
    const k = blokBul(v, i.sinifId, i.gun, i.saat);
    if (k < 0) return 'Bu saatte o şubenin dersi yok.';
    const y = v.yerlesimler[k];
    const h = blokBul(v, i.sinifId, i.hedefGun, i.hedefSaat);
    const haric = new Set([k, h]);
    const kopya = { ...v, yerlesimler: v.yerlesimler.filter((_, j) => !haric.has(j)) };
    const sorun = yeniYerKontrol(kopya, y.atamaId, y.uzunluk, i.hedefGun, i.hedefSaat);
    if (h >= 0) {
      const hy = v.yerlesimler[h];
      sorun.push(...yeniYerKontrol(kopya, hy.atamaId, hy.uzunluk, i.gun, i.saat - (i.saat - y.saat)));
    }
    return sorun.length ? sorun.join('; ') : null;
  }
  if (i.tur === 'ders-kaldir' && blokBul(v, i.sinifId, i.gun, i.saat) < 0) return 'Bu saatte ders yok.';
  if (i.tur === 'ders-ata' && i.ogretmenId) {
    const t = v.ogretmenler.find((x) => x.id === i.ogretmenId);
    const d = v.dersler.find((x) => x.id === i.dersId);
    if (t && d && t.brans && !normalize(d.ad).includes(normalize(t.brans).slice(0, 4)) && !(BRANS_DERS[t.brans] ?? []).includes(d.ad)) return `${ogretmenAdi(t)} branşı (${t.brans}) bu dersle uyuşmuyor olabilir.`;
  }
  if (i.tur === 'sube-ekle' && v.siniflar.some((s) => s.seviye === i.seviye && s.sube === i.sube)) return 'Bu şube zaten var.';
  return null;
}

/** İşlemi veriye uygular (veri kopyası üzerinde çalışır). Program oluşturma arayüzde yapılır. */
export function islemUygula(v: VeriSeti, i: Islem): void {
  switch (i.tur) {
    case 'ders-tasi': {
      const k = blokBul(v, i.sinifId, i.gun, i.saat);
      if (k < 0) return;
      const h = blokBul(v, i.sinifId, i.hedefGun, i.hedefSaat);
      const y: Yerlesim = v.yerlesimler[k];
      if (h >= 0 && h !== k) {
        const hy = v.yerlesimler[h];
        const [gg, ss] = [y.gun, y.saat];
        y.gun = hy.gun; y.saat = hy.saat;
        hy.gun = gg; hy.saat = ss;
        hy.kilitli = true;
      } else {
        y.gun = i.hedefGun; y.saat = i.hedefSaat;
      }
      y.kilitli = true;
      return;
    }
    case 'ders-kaldir': {
      const k = blokBul(v, i.sinifId, i.gun, i.saat);
      if (k >= 0) v.yerlesimler.splice(k, 1);
      return;
    }
    case 'zil':
      while (v.okul.dersSaatleri.length <= i.saat) v.okul.dersSaatleri.push({ baslangic: '', bitis: '' });
      v.okul.dersSaatleri[i.saat] = { baslangic: i.baslangic, bitis: i.bitis };
      return;
    case 'zil-cizelgesi': {
      let t = i.ilk;
      v.okul.dersSaatleri = Array.from({ length: Math.max(v.okul.gunlukDersSayisi, 8) }, (_, s) => {
        const bas = t;
        const bit = dakikaEkle(bas, i.sure);
        t = dakikaEkle(bit, s + 1 === i.ogleSonra ? i.ogleSure : i.teneffus);
        return { baslangic: bas, bitis: bit };
      });
      if (i.ogleSonra) v.okul.ogleArasiSonrasi = i.ogleSonra;
      return;
    }
    case 'gunluk-ders-sayisi':
      v.okul.gunlukDersSayisi = i.sayi;
      while (v.okul.dersSaatleri.length < i.sayi) v.okul.dersSaatleri.push({ baslangic: '', bitis: '' });
      v.ogretmenler.forEach((t) => (t.kisit = kisitUyarla(t.kisit, v.okul.gunler.length, i.sayi)));
      v.yerlesimler = v.yerlesimler.filter((y) => y.saat + y.uzunluk <= i.sayi);
      return;
    case 'ogle-arasi':
      v.okul.ogleArasiSonrasi = i.sonra;
      return;
    case 'ogretmen-ekle':
      v.ogretmenler.push(yeniOgretmen(v.okul, { ad: i.ad, soyad: i.soyad, brans: i.brans, kisaAd: kisaAdUret(i.ad, i.soyad) }));
      return;
    case 'ogretmen-sil':
      v.ogretmenler = v.ogretmenler.filter((t) => t.id !== i.ogretmenId);
      v.atamalar.forEach((a) => { if (a.ogretmenId === i.ogretmenId) a.ogretmenId = null; if (a.ikinciOgretmenId === i.ogretmenId) a.ikinciOgretmenId = null; });
      v.nobetler = v.nobetler.filter((n) => n.ogretmenId !== i.ogretmenId);
      return;
    case 'sube-ekle': {
      if (v.siniflar.some((s) => s.seviye === i.seviye && s.sube === i.sube)) return;
      const s = yeniSinif({ seviye: i.seviye, sube: i.sube });
      v.siniflar.push(s);
      if (i.cizelge) {
        const r = cizelgedenAtamaUret(v, s);
        v.dersler = r.dersler;
        v.atamalar.push(...r.atamalar);
      }
      return;
    }
    case 'ders-ata': {
      let a = v.atamalar.find((x) => x.sinifId === i.sinifId && x.dersId === i.dersId);
      if (!a) {
        const saat = i.saat ?? 2;
        a = { id: uid(), sinifId: i.sinifId, dersId: i.dersId, ogretmenId: null, haftalikSaat: saat, bloklar: blokOner(saat, v.okul.gunler.length), derslikId: null, ikinciOgretmenId: null };
        v.atamalar.push(a);
      }
      if (i.ogretmenId) a.ogretmenId = i.ogretmenId;
      if (i.saat && i.saat !== a.haftalikSaat) {
        const id = a.id;
        a.haftalikSaat = i.saat;
        a.bloklar = blokOner(i.saat, v.okul.gunler.length);
        a.fetIdler = undefined;
        v.yerlesimler = v.yerlesimler.filter((y) => y.atamaId !== id);
      }
      return;
    }
    case 'ogretmen-degistir':
      v.atamalar.forEach((a) => {
        if (i.sinifId && a.sinifId !== i.sinifId) return;
        if (a.ogretmenId === i.eskiId) a.ogretmenId = i.yeniId;
        if (a.ikinciOgretmenId === i.eskiId) a.ikinciOgretmenId = i.yeniId;
      });
      return;
    case 'nobet': {
      let yer = v.nobetYerleri.find((y) => normalize(y.ad) === normalize(i.yer)) ?? v.nobetYerleri.find((y) => normalize(y.ad).includes(normalize(i.yer)));
      if (!yer) { yer = { id: uid(), ad: i.yer }; v.nobetYerleri.push(yer); }
      const yerId = yer.id;
      v.nobetler = v.nobetler.filter((n) => !(n.gun === i.gun && n.yerId === yerId));
      v.nobetler.push({ gun: i.gun, yerId, ogretmenId: i.ogretmenId });
      return;
    }
    case 'okul-adi':
      v.okul.ad = i.ad;
      return;
    case 'talimat':
      v.talimatlar.push(i.talimat);
      return;
    case 'program-olustur':
      return;
  }
}

/** Yapay zekâdan gelen düz nesneyi işleme çevirir (bkz. yapayZeka.ts) */
export function islemDuzelt(x: Record<string, unknown>, v: VeriSeti): Islem | null {
  const s = (k: string) => (typeof x[k] === 'string' ? (x[k] as string) : '');
  const n = (k: string) => (typeof x[k] === 'number' ? (x[k] as number) : NaN);
  const varMi = (dizi: { id: string }[], id: string) => dizi.some((d) => d.id === id);
  switch (x.tur) {
    case 'ders-tasi': return varMi(v.siniflar, s('sinifId')) ? { tur: 'ders-tasi', sinifId: s('sinifId'), gun: n('gun'), saat: n('saat'), hedefGun: n('gun2'), hedefSaat: n('saat2') } : null;
    case 'ders-kaldir': return varMi(v.siniflar, s('sinifId')) ? { tur: 'ders-kaldir', sinifId: s('sinifId'), gun: n('gun'), saat: n('saat') } : null;
    case 'zil': return { tur: 'zil', saat: n('saat'), baslangic: s('baslangic'), bitis: s('bitis') };
    case 'zil-cizelgesi': return { tur: 'zil-cizelgesi', ilk: s('baslangic'), sure: n('sayi') || 40, teneffus: n('sayi2') || 10, ogleSonra: n('saat') + 1 || v.okul.ogleArasiSonrasi, ogleSure: n('saat2') || 40 };
    case 'gunluk-ders-sayisi': return { tur: 'gunluk-ders-sayisi', sayi: n('sayi') };
    case 'ogle-arasi': return { tur: 'ogle-arasi', sonra: n('sayi') };
    case 'ogretmen-ekle': return { tur: 'ogretmen-ekle', ad: s('ad'), soyad: s('soyad'), brans: s('brans') };
    case 'ogretmen-sil': return varMi(v.ogretmenler, s('ogretmenId')) ? { tur: 'ogretmen-sil', ogretmenId: s('ogretmenId') } : null;
    case 'sube-ekle': return { tur: 'sube-ekle', seviye: n('sayi'), sube: s('ad').toLocaleUpperCase('tr'), cizelge: true };
    case 'ders-ata': return varMi(v.siniflar, s('sinifId')) && varMi(v.dersler, s('dersId')) ? { tur: 'ders-ata', sinifId: s('sinifId'), dersId: s('dersId'), ogretmenId: varMi(v.ogretmenler, s('ogretmenId')) ? s('ogretmenId') : null, saat: n('sayi') || null } : null;
    case 'ogretmen-degistir': return varMi(v.ogretmenler, s('ogretmenId')) && varMi(v.ogretmenler, s('ogretmen2Id')) ? { tur: 'ogretmen-degistir', eskiId: s('ogretmenId'), yeniId: s('ogretmen2Id'), sinifId: varMi(v.siniflar, s('sinifId')) ? s('sinifId') : null } : null;
    case 'nobet': return varMi(v.ogretmenler, s('ogretmenId')) ? { tur: 'nobet', ogretmenId: s('ogretmenId'), gun: n('gun'), yer: s('ad') || 'Nöbet' } : null;
    case 'okul-adi': return { tur: 'okul-adi', ad: s('ad') };
    case 'program-olustur': return { tur: 'program-olustur' };
    default:
      if (['ogretmen-bos', 'birlikte', 'gun-sayisi', 'gunluk-maks', 'bosluk-yok', 'ders-saat-yasak'].includes(String(x.tur))) {
        return {
          tur: 'talimat',
          talimat: yeniTalimat({
            tur: x.tur as Talimat['tur'],
            metin: s('metin'),
            ogretmenIds: ([s('ogretmenId'), s('ogretmen2Id')].filter((id) => varMi(v.ogretmenler, id)) as string[]).concat(((x.ogretmenIds as string[]) ?? []).filter((id) => varMi(v.ogretmenler, id))).filter((a, i, arr) => arr.indexOf(a) === i),
            gunler: ((x.gunler as number[]) ?? []).filter((g) => g >= 0 && g < v.okul.gunler.length),
            saatler: ((x.saatler as number[]) ?? []).filter((h) => h >= 0 && h < v.okul.gunlukDersSayisi),
            dersId: varMi(v.dersler, s('dersId')) ? s('dersId') : null,
            sinifId: varMi(v.siniflar, s('sinifId')) ? s('sinifId') : null,
            sayi: n('sayi') || 0,
            kesin: x.kesin !== false,
          }),
        };
      }
      return null;
  }
}
