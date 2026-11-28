/**
 * TALİMATLAR — müdürün düz yazıyla verdiği kurallar.
 *
 * Örnekler:
 *   "Ahmet Yılmaz pazartesi ve salı ilk üç saat boş olsun"
 *   "Ayşe Kaya ile Mehmet Demir beraber gidip geliyor"
 *   "Fatma hoca haftada 3 gün gelsin"
 *   "Beden eğitimi son saatte olmasın"
 *   "Ali Şahin'in boş saati olmasın"
 *
 * Yazılan metin önce bu dosyadaki yerel (internetsiz) ayrıştırıcı ile anlaşılır.
 * Ayarlarda Claude API anahtarı girilmişse yapay zekâ ile de yorumlanabilir
 * (bkz. yapayZeka.ts). Her iki yol da aynı Talimat yapısını üretir.
 */
import type { Ogretmen, Talimat, TalimatTuru, VeriSeti } from './types';
import { normalize, ogretmenAdi, sinifAdi, uid, devreAraligi } from './util';

export const TALIMAT_TURU_ADLARI: Record<TalimatTuru, string> = {
  'ogretmen-bos': 'Öğretmen bu saatlerde boş olsun',
  'birlikte': 'Öğretmenler birlikte gelip gitsin',
  'gun-sayisi': 'Haftada en fazla şu kadar gün gelsin',
  'gunluk-maks': 'Günde en fazla şu kadar ders',
  'bosluk-yok': 'Boş saati (pencere) olmasın',
  'ders-saat-yasak': 'Ders bu saatlerde olmasın',
};

export const yeniTalimat = (p: Partial<Talimat> & { tur: TalimatTuru }): Talimat => ({
  id: uid(),
  metin: '',
  aktif: true,
  ogretmenIds: [],
  gunler: [],
  saatler: [],
  dersId: null,
  sinifId: null,
  sayi: 0,
  kesin: true,
  ...p,
});

// ---------------------------------------------------------------------------
// Açıklama (talimatı insan diliyle geri anlatmak)
// ---------------------------------------------------------------------------

const listele = (a: string[]) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} ve ${a[a.length - 1]}`);

const saatMetni = (saatler: number[]): string => {
  if (!saatler.length) return 'tüm gün';
  const s = [...saatler].sort((a, b) => a - b);
  const ardisik = s.every((x, i) => i === 0 || x === s[i - 1] + 1);
  if (ardisik && s.length > 1) return `${s[0] + 1}.–${s[s.length - 1] + 1}. saatler`;
  return `${s.map((x) => x + 1).join(', ')}. saat${s.length > 1 ? 'ler' : ''}`;
};

export function talimatAcikla(t: Talimat, v: VeriSeti): string {
  const og = t.ogretmenIds.map((id) => ogretmenAdi(v.ogretmenler.find((x) => x.id === id))).filter((x) => x !== '—');
  const gun = t.gunler.length ? listele([...t.gunler].sort().map((g) => v.okul.gunler[g])) : 'her gün';
  const ders = t.dersId ? v.dersler.find((d) => d.id === t.dersId)?.ad : null;
  const sinif = t.sinifId ? sinifAdi(v.siniflar.find((s) => s.id === t.sinifId)) : null;
  switch (t.tur) {
    case 'ogretmen-bos':
      return `${listele(og)} → ${gun}, ${saatMetni(t.saatler)} ders verilmeyecek${t.kesin ? '' : ' (mümkünse)'}.`;
    case 'birlikte':
      return `${listele(og)} aynı günlerde okula gelip aynı saatlerde ayrılacak şekilde ayarlanacak${t.kesin ? '' : ' (mümkünse)'}.`;
    case 'gun-sayisi':
      return `${listele(og)} haftada en fazla ${t.sayi} gün okula gelecek.`;
    case 'gunluk-maks':
      return `${listele(og)} günde en fazla ${t.sayi} ders saati girecek.`;
    case 'bosluk-yok':
      return `${listele(og)} için dersler arasında boş saat bırakılmamaya çalışılacak.`;
    case 'ders-saat-yasak': {
      const kim = [ders && `${ders} dersi`, sinif && `${sinif} şubesi`, og.length ? `${listele(og)}` : null].filter(Boolean).join(', ') || 'Hiçbir ders';
      return `${kim} → ${gun}, ${saatMetni(t.saatler)} programa konmayacak.`;
    }
  }
}

// ---------------------------------------------------------------------------
// Yerel (kural tabanlı) Türkçe ayrıştırıcı
// ---------------------------------------------------------------------------

const SAYILAR: Record<string, number> = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
const SIRA: Record<string, number> = { birinci: 1, ilk: 1, ikinci: 2, ucuncu: 3, dorduncu: 4, besinci: 5, altinci: 6, yedinci: 7, sekizinci: 8, dokuzuncu: 9, onuncu: 10 };
const sayiOku = (s: string): number | null => (/^\d+$/.test(s) ? parseInt(s, 10) : SAYILAR[s] ?? null);

/** Metni normalize edilmiş kelimelere böler (Türkçe ekleri kökten ayırmadan) */
const kelimeler = (m: string) =>
  m
    .toLocaleLowerCase('tr')
    .replace(/[’'`]/g, ' ')
    .split(/[^a-zçğıöşü0-9.\-/]+/i)
    .map((k) => k.replace(/\.$/, ''))
    .filter(Boolean)
    .map((k) => ({ ham: k, n: normalize(k) }));

/** Kelime, verilen kökle başlıyor mu? ("ahmetin" ~ "ahmet", "yılmaz'ın" ~ "yilmaz") */
const kokUyar = (kelime: string, kok: string) => kelime === kok || (kok.length >= 3 && kelime.startsWith(kok) && kelime.length - kok.length <= 4);

export function ogretmenleriBul(metin: string, ogretmenler: Ogretmen[]): Ogretmen[] {
  const k = kelimeler(metin).map((x) => x.n);
  const bulunan: { t: Ogretmen; puan: number; konum: number }[] = [];
  for (const t of ogretmenler) {
    const ad = normalize(t.ad.split(/\s+/)[0] ?? '');
    const adlar = t.ad.split(/\s+/).map(normalize).filter(Boolean);
    const soyad = normalize(t.soyad);
    let puan = 0;
    let konum = -1;
    for (let i = 0; i < k.length; i++) {
      if (soyad && kokUyar(k[i], soyad)) {
        const oncekiAd = i > 0 && adlar.some((a) => k[i - 1] === a || kokUyar(k[i - 1], a));
        const p = oncekiAd ? 3 : 2;
        if (p > puan) { puan = p; konum = oncekiAd ? i - 1 : i; }
      } else if (ad && kokUyar(k[i], ad) && puan < 1) {
        puan = 1;
        konum = i;
      }
    }
    if (puan) bulunan.push({ t, puan, konum });
  }
  // Aynı ada sahip birden fazla öğretmen varsa sadece soyadla eşleşenleri al
  const sonuc = bulunan.filter((b) => b.puan > 1 || !bulunan.some((x) => x !== b && x.puan > 1 && normalize(x.t.ad) === normalize(b.t.ad)));
  // sadece adla eşleşen ve o adı taşıyan birden fazla öğretmen varsa belirsiz → hepsini bırakma
  const adSayac = new Map<string, number>();
  for (const b of sonuc) if (b.puan === 1) adSayac.set(normalize(b.t.ad), (adSayac.get(normalize(b.t.ad)) ?? 0) + 1);
  return sonuc
    .filter((b) => b.puan > 1 || (adSayac.get(normalize(b.t.ad)) ?? 0) === 1)
    .sort((a, b) => a.konum - b.konum)
    .map((b) => b.t);
}

export function gunleriBul(metin: string, gunler: string[]): number[] {
  const n = normalize(metin);
  const set = new Set<number>();
  gunler.forEach((g, i) => {
    const gn = normalize(g);
    if (n.includes(gn)) set.add(i);
  });
  // "pazartesi" içinde "sali" yok; "carsamba" ve "persembe" ayrık — güvenli.
  if (/hafta ?ici|her gun|butun gunler|tum gunler/.test(metin.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ü/g, 'u'))) {
    gunler.forEach((_, i) => i < 5 && set.add(i));
  }
  return [...set].sort((a, b) => a - b);
}

/** Saat ifadelerini çözer: "3. saat", "1-3. saatler", "ilk iki saat", "son saat", "öğleden sonra"… */
export function saatleriBul(metin: string, v: VeriSeti): number[] {
  const H = v.okul.gunlukDersSayisi;
  const ogle = v.okul.ogleArasiSonrasi || Math.ceil(H / 2);
  const m = metin.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c');
  const set = new Set<number>();
  const ekle = (a: number, b: number) => { for (let s = Math.max(1, a); s <= Math.min(H, b); s++) set.add(s - 1); };
  let r: RegExpExecArray | null;
  // aralık: "1-3. saat", "2 ile 4. saatler", "3.-5. dersler", "1. ve 2. saat"
  const aralik = /(\d{1,2})\s*\.?\s*(?:-|–|ile|ila|den|dan|ten|tan)\s*(\d{1,2})\s*\.?\s*(?:saat|ders)/g;
  while ((r = aralik.exec(m))) ekle(+r[1], +r[2]);
  const veListe = /((?:\d{1,2}\s*\.?\s*(?:,|ve)\s*)+\d{1,2})\s*\.?\s*(?:saat|ders)/g;
  while ((r = veListe.exec(m))) for (const x of r[1].split(/,|ve/)) { const n = parseInt(x, 10); if (n) ekle(n, n); }
  const tek = /(\d{1,2})\s*\.\s*(?:saat|ders)/g;
  while ((r = tek.exec(m))) ekle(+r[1], +r[1]);
  const sirali = /(birinci|ikinci|ucuncu|dorduncu|besinci|altinci|yedinci|sekizinci|dokuzuncu|onuncu)\s+(?:saat|ders)/g;
  while ((r = sirali.exec(m))) ekle(SIRA[r[1]], SIRA[r[1]]);
  // ilk N saat / son N saat
  const ilkSon = /(ilk|son)\s+(\d+|bir|iki|uc|dort|bes|alti)?\s*(?:saat|ders)/g;
  while ((r = ilkSon.exec(m))) {
    const n = r[2] ? sayiOku(r[2]) ?? 1 : 1;
    if (r[1] === 'ilk') ekle(1, n);
    else ekle(H - n + 1, H);
  }
  if (/ogleden sonra|ogle sonra|oglen sonra|ogleden sonraki/.test(m)) ekle(ogle + 1, H);
  if (/ogleden once|sabah(?!ci)|ogle oncesi/.test(m)) ekle(1, ogle);
  return [...set].sort((a, b) => a - b);
}

export const dersBul = (metin: string, v: VeriSeti) => {
  const n = normalize(metin);
  // en uzun eşleşmeyi tercih et ("Fen Bilimleri" > "Fen")
  const adaylar = v.dersler
    .map((d) => ({ d, k: [normalize(d.ad), normalize(d.kisaAd)].filter((x) => x.length >= 3) }))
    .filter(({ k }) => k.some((x) => n.includes(x)))
    .sort((a, b) => b.d.ad.length - a.d.ad.length);
  if (adaylar.length) return adaylar[0].d;
  // yaygın kısaltmalar
  const kisa: [RegExp, string][] = [[/beden|bes\b|spor/, 'beden'], [/mat(?:ematik)?\b/, 'matematik'], [/ingilizce|ing\b/, 'ingilizce'], [/din\b|din kult/, 'din'], [/fen\b/, 'fen'], [/muzik/, 'muzik'], [/resim|gorsel/, 'gorsel']];
  const m = metin.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g');
  for (const [re, kok] of kisa) if (re.test(m)) {
    const d = v.dersler.find((x) => normalize(x.ad).startsWith(kok));
    if (d) return d;
  }
  return null;
};

export const sinifBul = (metin: string, v: VeriSeti) => {
  const r = metin.toLocaleUpperCase('tr').match(/\b(\d{1,2})\s*[-/ ]?\s*([A-ZÇĞİÖŞÜ])\b(?!\.)/);
  if (!r) return null;
  return v.siniflar.find((s) => s.seviye === +r[1] && s.sube === r[2]) ?? null;
};

export interface AyristirmaSonucu {
  talimatlar: Talimat[];
  uyari: string | null;
}

/** Bir veya birden çok cümleyi talimatlara çevirir */
export function talimatAyristir(metin: string, v: VeriSeti): AyristirmaSonucu {
  const cumleler = metin.split(/(?<=[.!?\n])\s+|\n+|;/).map((c) => c.trim()).filter((c) => c.length > 3);
  const talimatlar: Talimat[] = [];
  const anlasilmayan: string[] = [];
  for (const c of cumleler) {
    const r = cumleAyristir(c, v);
    if (r.length) talimatlar.push(...r);
    else anlasilmayan.push(c);
  }
  return {
    talimatlar,
    uyari: anlasilmayan.length ? `Şu ifadeleri anlayamadım: “${anlasilmayan.join('”, “')}”. Öğretmen adını (ad soyad), günü ve saati açıkça yazmayı deneyin.` : null,
  };
}

function cumleAyristir(c: string, v: VeriSeti): Talimat[] {
  const m = c.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c');
  const ogretmenler = ogretmenleriBul(c, v.ogretmenler);
  const ids = ogretmenler.map((t) => t.id);
  const gunler = gunleriBul(c, v.okul.gunler);
  const saatler = saatleriBul(c, v);
  const kesin = !/mumkunse|mumkun oldugunca|tercihen|olabilirse|imkan varsa|mumkunse/.test(m);
  const t = (p: Partial<Talimat> & { tur: TalimatTuru }) => yeniTalimat({ metin: c, kesin, ...p });

  // 1) Birlikte gidip gelme
  if (/beraber|birlikte|ayni araba|ayni arac|ayni servis|gidip gel|ortak (?:arac|araba)|ayni gunler/.test(m) && ids.length >= 2) {
    return [t({ tur: 'birlikte', ogretmenIds: ids })];
  }
  // 2) Haftada N gün
  const hg = m.match(/haftada\s+(?:en fazla\s+|sadece\s+|yalnizca\s+)?(\d|bir|iki|uc|dort|bes)\s+gun/);
  if (hg && ids.length) return [t({ tur: 'gun-sayisi', ogretmenIds: ids, sayi: sayiOku(hg[1]) ?? 3 })];
  // 3) Günde en fazla N ders
  const gm = m.match(/gunde\s+(?:en fazla|en cok|maksimum|max)?\s*(\d+|bir|iki|uc|dort|bes|alti|yedi|sekiz)\s*(?:saat|ders)/);
  if (gm && ids.length) return [t({ tur: 'gunluk-maks', ogretmenIds: ids, sayi: sayiOku(gm[1]) ?? 6 })];
  // 4) Boş saat / pencere olmasın
  if (/(bos saat|pencere|aralik)[a-z]*\s+(olmasin|kalmasin|birakma|bulunmasin|istemiyor)|arka arkaya|ard arda|pes pese|bosluksuz/.test(m) && ids.length && !gunler.length) {
    return [t({ tur: 'bosluk-yok', ogretmenIds: ids })];
  }
  const olumsuz = /bos olsun|bos kalsin|bos birak|gelmesin|gelemez|gelemiyor|gelmeyecek|ders verme|ders olmasin|ders koyma|ders konmasin|musait degil|uygun degil|izinli|olmasin|olmayacak|istemiyor|bos gun|disinda|haric/.test(m);
  const olumlu = /olsun|gelsin|konsun|koyun|yerlestir/.test(m) && !olumsuz;

  // 5) Ders zaman kısıtı (öğretmen adı geçmeyen ya da ders adı geçen)
  const ders = dersBul(c, v);
  const sinif = sinifBul(c, v);
  if ((ders || (sinif && !ids.length)) && (saatler.length || gunler.length) && (olumsuz || olumlu)) {
    let yasak = saatler;
    let yasakGun = gunler;
    if (olumlu) {
      // "Beden eğitimi öğleden sonra olsun" → diğer saatler yasak
      const H = v.okul.gunlukDersSayisi;
      if (saatler.length) yasak = Array.from({ length: H }, (_, i) => i).filter((s) => !saatler.includes(s));
      else { yasakGun = v.okul.gunler.map((_, i) => i).filter((g) => !gunler.includes(g)); yasak = []; }
      if (saatler.length) yasakGun = gunler.length ? gunler : [];
    }
    return [t({ tur: 'ders-saat-yasak', dersId: ders?.id ?? null, sinifId: sinif?.id ?? null, ogretmenIds: ids, gunler: yasakGun, saatler: yasak })];
  }

  // 6) Öğretmen boş / müsait değil
  if (ids.length && (olumsuz || gunler.length || saatler.length)) {
    if (olumlu && !olumsuz) {
      // "Ahmet sadece salı ve perşembe gelsin" → diğer günler boş
      if (gunler.length) {
        const digerGun = v.okul.gunler.map((_, i) => i).filter((g) => !gunler.includes(g));
        return ogretmenler.map((o) => t({ tur: 'ogretmen-bos', ogretmenIds: [o.id], gunler: digerGun, saatler: [] }));
      }
      if (saatler.length) {
        const diger = Array.from({ length: v.okul.gunlukDersSayisi }, (_, i) => i).filter((s) => !saatler.includes(s));
        return ogretmenler.map((o) => t({ tur: 'ogretmen-bos', ogretmenIds: [o.id], gunler: [], saatler: diger }));
      }
    }
    if (!gunler.length && !saatler.length) return [];
    return ogretmenler.map((o) => t({ tur: 'ogretmen-bos', ogretmenIds: [o.id], gunler, saatler }));
  }
  return [];
}

// ---------------------------------------------------------------------------
// Talimatların programa uygulanması
// ---------------------------------------------------------------------------

export interface DerlenmisTalimatlar {
  /** öğretmen id → [gün][saat] KESİN yasak */
  kesinKisit: Map<string, boolean[][]>;
  /** öğretmen id → [gün][saat] mümkünse boş (yumuşak) */
  yumusakKisit: Map<string, boolean[][]>;
  gunSayisiMaks: Map<string, number>;
  gunlukMaks: Map<string, number>;
  bosluksuz: Set<string>;
  birlikte: { ids: string[]; kesin: boolean }[];
  /** atama id → yasak (gün*H + saat) slot kümesi */
  atamaYasak: Map<string, Set<number>>;
}

export function talimatlariDerle(v: VeriSeti): DerlenmisTalimatlar {
  const D = v.okul.gunler.length;
  const H = v.okul.gunlukDersSayisi;
  const bos = () => Array.from({ length: D }, () => Array(H).fill(false) as boolean[]);
  const d: DerlenmisTalimatlar = { kesinKisit: new Map(), yumusakKisit: new Map(), gunSayisiMaks: new Map(), gunlukMaks: new Map(), bosluksuz: new Set(), birlikte: [], atamaYasak: new Map() };
  for (const t of v.talimatlar ?? []) {
    if (!t.aktif) continue;
    const gunler = t.gunler.length ? t.gunler : Array.from({ length: D }, (_, i) => i);
    const saatler = t.saatler.length ? t.saatler : Array.from({ length: H }, (_, i) => i);
    switch (t.tur) {
      case 'ogretmen-bos':
        for (const id of t.ogretmenIds) {
          const map = t.kesin ? d.kesinKisit : d.yumusakKisit;
          const k = map.get(id) ?? bos();
          for (const g of gunler) for (const s of saatler) if (g < D && s < H) k[g][s] = true;
          map.set(id, k);
        }
        break;
      case 'gun-sayisi':
        for (const id of t.ogretmenIds) d.gunSayisiMaks.set(id, Math.min(t.sayi, d.gunSayisiMaks.get(id) ?? 99));
        break;
      case 'gunluk-maks':
        for (const id of t.ogretmenIds) d.gunlukMaks.set(id, Math.min(t.sayi, d.gunlukMaks.get(id) ?? 99));
        break;
      case 'bosluk-yok':
        for (const id of t.ogretmenIds) d.bosluksuz.add(id);
        break;
      case 'birlikte':
        if (t.ogretmenIds.length >= 2) d.birlikte.push({ ids: t.ogretmenIds, kesin: t.kesin });
        break;
      case 'ders-saat-yasak':
        for (const a of v.atamalar) {
          if (t.dersId && a.dersId !== t.dersId) continue;
          if (t.sinifId && a.sinifId !== t.sinifId) continue;
          if (t.ogretmenIds.length && !t.ogretmenIds.includes(a.ogretmenId ?? '') && !t.ogretmenIds.includes(a.ikinciOgretmenId ?? '')) continue;
          if (!t.dersId && !t.sinifId && !t.ogretmenIds.length) continue;
          const set = d.atamaYasak.get(a.id) ?? new Set<number>();
          for (const g of gunler) for (const s of saatler) set.add(g * H + s);
          d.atamaYasak.set(a.id, set);
        }
        break;
    }
  }
  return d;
}

/** Programın talimatlara uyup uymadığını kontrol eder */
export function talimatKontrol(v: VeriSeti): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const D = v.okul.gunler.length;
  const H = v.okul.gunlukDersSayisi;
  const atama = new Map(v.atamalar.map((a) => [a.id, a]));
  // öğretmen → gün → saatler
  const dolu = new Map<string, boolean[][]>();
  const isaretle = (id: string, g: number, s: number) => {
    const m = dolu.get(id) ?? Array.from({ length: D }, () => Array(H).fill(false));
    if (g < D && s < H) m[g][s] = true;
    dolu.set(id, m);
  };
  for (const y of v.yerlesimler) {
    const a = atama.get(y.atamaId);
    if (!a) continue;
    for (let q = 0; q < y.uzunluk; q++) {
      if (a.ogretmenId) isaretle(a.ogretmenId, y.gun, y.saat + q);
      if (a.ikinciOgretmenId) isaretle(a.ikinciOgretmenId, y.gun, y.saat + q);
    }
  }
  const gunVar = (id: string, g: number) => !!dolu.get(id)?.[g]?.some(Boolean);
  const ad = (id: string) => ogretmenAdi(v.ogretmenler.find((t) => t.id === id));
  for (const t of v.talimatlar ?? []) {
    if (!t.aktif) continue;
    const sorun: string[] = [];
    const gunler = t.gunler.length ? t.gunler : Array.from({ length: D }, (_, i) => i);
    const saatler = t.saatler.length ? t.saatler : Array.from({ length: H }, (_, i) => i);
    if (t.tur === 'ogretmen-bos')
      for (const id of t.ogretmenIds) for (const g of gunler) for (const s of saatler) if (dolu.get(id)?.[g]?.[s]) sorun.push(`${ad(id)}: ${v.okul.gunler[g]} ${s + 1}. saatte dersi var`);
    if (t.tur === 'gun-sayisi')
      for (const id of t.ogretmenIds) { const n = Array.from({ length: D }, (_, g) => gunVar(id, g)).filter(Boolean).length; if (n > t.sayi) sorun.push(`${ad(id)} haftada ${n} gün geliyor`); }
    if (t.tur === 'gunluk-maks')
      for (const id of t.ogretmenIds) for (let g = 0; g < D; g++) { const n = dolu.get(id)?.[g]?.filter(Boolean).length ?? 0; if (n > t.sayi) sorun.push(`${ad(id)}: ${v.okul.gunler[g]} ${n} ders`); }
    if (t.tur === 'bosluk-yok')
      for (const id of t.ogretmenIds) for (let g = 0; g < D; g++) {
        const r = dolu.get(id)?.[g] ?? [];
        const i = r.indexOf(true), j = r.lastIndexOf(true);
        if (i >= 0) { const gap = j - i + 1 - r.filter(Boolean).length; if (gap) sorun.push(`${ad(id)}: ${v.okul.gunler[g]} ${gap} boş saat`); }
      }
    if (t.tur === 'birlikte') {
      const [ilk, ...diger] = t.ogretmenIds;
      for (let g = 0; g < D; g++) {
        const durum = t.ogretmenIds.map((id) => gunVar(id, g));
        if (durum.some(Boolean) && !durum.every(Boolean)) sorun.push(`${v.okul.gunler[g]}: ${t.ogretmenIds.filter((_, i) => !durum[i]).map(ad).join(', ')} o gün gelmiyor`);
        else if (durum.every(Boolean)) {
          const sinir = (id: string) => { const r = dolu.get(id)![g]; return [r.indexOf(true), r.lastIndexOf(true)]; };
          const [a0, a1] = sinir(ilk);
          for (const id of diger) { const [b0, b1] = sinir(id); if (a0 !== b0 || a1 !== b1) sorun.push(`${v.okul.gunler[g]}: geliş/çıkış saatleri farklı (${ad(ilk)} ${a0 + 1}–${a1 + 1}, ${ad(id)} ${b0 + 1}–${b1 + 1})`); }
        }
      }
    }
    if (t.tur === 'ders-saat-yasak') {
      const yasak = talimatlariDerle({ ...v, talimatlar: [t] }).atamaYasak;
      for (const y of v.yerlesimler) {
        const set = yasak.get(y.atamaId);
        if (!set) continue;
        for (let q = 0; q < y.uzunluk; q++) if (set.has(y.gun * H + y.saat + q)) {
          const a = atama.get(y.atamaId)!;
          sorun.push(`${sinifAdi(v.siniflar.find((s) => s.id === a.sinifId))} ${v.dersler.find((x) => x.id === a.dersId)?.ad}: ${v.okul.gunler[y.gun]} ${y.saat + q + 1}. saat`);
        }
      }
    }
    out.set(t.id, sorun);
  }
  return out;
}

/** Talimatın uygulanabilir olup olmadığına dair ön uyarılar (ör. öğretmenin tüm saatleri kapanıyor) */
export function talimatOnKontrol(t: Talimat, v: VeriSeti): string | null {
  if (!t.ogretmenIds.length && t.tur !== 'ders-saat-yasak') return 'Öğretmen bulunamadı.';
  if (t.tur === 'ders-saat-yasak' && !t.dersId && !t.sinifId && !t.ogretmenIds.length) return 'Hangi ders/şube olduğu anlaşılamadı.';
  if (t.tur === 'ogretmen-bos' || t.tur === 'gun-sayisi') {
    for (const id of t.ogretmenIds) {
      const og = v.ogretmenler.find((x) => x.id === id);
      const yuk = v.atamalar.filter((a) => a.ogretmenId === id).reduce((x, a) => x + a.haftalikSaat, 0);
      const D = v.okul.gunler.length;
      const H = v.okul.gunlukDersSayisi;
      let kapali = 0;
      if (t.tur === 'ogretmen-bos') kapali = (t.gunler.length || D) * (t.saatler.length || H);
      const acik = t.tur === 'gun-sayisi' ? t.sayi * Math.min(H, og?.maksGunlukDers || H) : D * H - kapali;
      if (yuk > acik) return `${ogretmenAdi(og)} haftada ${yuk} saat derse giriyor; bu kuralla en fazla ${acik} saat yerleşebilir.`;
    }
  }
  void devreAraligi;
  return null;
}
