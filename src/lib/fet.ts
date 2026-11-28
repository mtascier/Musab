/**
 * e-Okul ⇄ FET dosya köprüsü.
 *
 * e-Okul, okulların ders programı hazırlaması için resmi bir yol sunar:
 *  1) e-Okul → "IOK09008 – Haftalık Ders Dağıtım Programı Verileri İndir" ekranı
 *     okulun ders saatlerini, öğretmenlerini, şubelerini, derslerini ve
 *     şube–ders–öğretmen eşleşmelerini FET programının dosya biçiminde (.fet, XML)
 *     verir (varsayılan ad: mebeokuldangelendata.fet).
 *  2) Hazırlanan program, FET'in "virgülle ayrılmış (CSV)" sonuç biçiminde
 *     (…_timetable.csv) e-Okul'daki yükleme ekranından ("Gözat" → "Yükle")
 *     geri yüklenir; ardından "Yeni oluşturulmuş ders programını kabul ediyorum"
 *     ile onaylanır.
 *
 * Bu modül bu iki dosyayı okur/yazar. Önce IOK09001 (ders saatleri), IOK03001
 * (şubeler), IOK09003 (seçmeli dersler) ve IOK09004 (şube öğretmenleri)
 * ekranlarının e-Okul'da doldurulmuş olması gerekir.
 */
import type { Atama, VeriSeti, Yerlesim } from './types';
import { normalize, uid, renkSec, kisaAdUret, bosKisit, blokOner } from './util';
import { sinifCoz } from './aktarim';
import { yeniOgretmen, yeniSinif } from './varsayilan';

// ---------------------------------------------------------------------------
// İçe aktarma (.fet)
// ---------------------------------------------------------------------------

const metin = (el: Element | null | undefined, ad: string): string => el?.getElementsByTagName(ad)[0]?.textContent?.trim() ?? '';
const cocuklar = (el: Element | null | undefined, ad: string): Element[] => (el ? Array.from(el.children).filter((c) => c.tagName === ad) : []);
/** FET sürümlerine göre <Day><Name>X</Name></Day> veya <Day>X</Day> olabilir */
const adOku = (el: Element) => (el.getElementsByTagName('Name')[0]?.textContent ?? el.textContent ?? '').trim();

export interface FetRapor {
  ogretmen: number;
  sinif: number;
  ders: number;
  atama: number;
  kisit: number;
  kilitli: number;
  uyarilar: string[];
}

export function fetIceAktar(v: VeriSeti, xml: string): FetRapor {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length || !doc.getElementsByTagName('fet').length) throw new Error('Bu dosya geçerli bir FET/e-Okul ders dağıtım dosyası değil.');
  const kok = doc.documentElement;
  const rapor: FetRapor = { ogretmen: 0, sinif: 0, ders: 0, atama: 0, kisit: 0, kilitli: 0, uyarilar: [] };

  const kurum = metin(kok, 'Institution_Name');
  if (kurum && !v.okul.ad) v.okul.ad = kurum;

  // Günler ve saatler
  const gunAdlari = cocuklar(kok.getElementsByTagName('Days_List')[0], 'Day').map(adOku).filter(Boolean);
  const saatAdlari = cocuklar(kok.getElementsByTagName('Hours_List')[0], 'Hour').map(adOku).filter(Boolean);
  if (gunAdlari.length) {
    v.okul.fetGunAdlari = gunAdlari;
    v.okul.gunler = gunAdlari.map((g) => g.charAt(0).toLocaleUpperCase('tr') + g.slice(1).toLocaleLowerCase('tr'));
  }
  if (saatAdlari.length) {
    v.okul.fetSaatAdlari = saatAdlari;
    v.okul.gunlukDersSayisi = saatAdlari.length;
    v.okul.dersSaatleri = saatAdlari.map((h, i) => {
      const m = h.match(/(\d{1,2})[:.](\d{2})(?:\s*[-–]\s*(\d{1,2})[:.](\d{2}))?/);
      if (!m) return v.okul.dersSaatleri[i] ?? { baslangic: '', bitis: '' };
      return { baslangic: `${m[1].padStart(2, '0')}:${m[2]}`, bitis: m[3] ? `${m[3].padStart(2, '0')}:${m[4]}` : v.okul.dersSaatleri[i]?.bitis ?? '' };
    });
    if (v.okul.ogleArasiSonrasi > v.okul.gunlukDersSayisi) v.okul.ogleArasiSonrasi = 0;
  }
  const D = v.okul.gunler.length;
  const H = v.okul.gunlukDersSayisi;
  const gunIdx = (ad: string) => (v.okul.fetGunAdlari ?? v.okul.gunler).findIndex((g) => normalize(g) === normalize(ad));
  const saatIdx = (ad: string) => (v.okul.fetSaatAdlari ?? []).findIndex((h) => normalize(h) === normalize(ad));
  v.ogretmenler.forEach((t) => (t.kisit = Array.from({ length: D }, (_, g) => Array.from({ length: H }, (_, s) => !!t.kisit?.[g]?.[s]))));

  // Dersler
  const dersMap = new Map<string, string>();
  for (const el of kok.getElementsByTagName('Subjects_List')[0]?.getElementsByTagName('Subject') ?? []) {
    const ad = adOku(el);
    if (!ad) continue;
    let d = v.dersler.find((x) => x.fetAd === ad || normalize(x.ad) === normalize(ad));
    if (!d) {
      d = { id: uid(), ad, kisaAd: ad.slice(0, 3).toLocaleUpperCase('tr'), renk: renkSec(v.dersler.length), derslikTuru: null, gunlukMaks: 2 };
      v.dersler.push(d);
      rapor.ders++;
    }
    d.fetAd = ad;
    dersMap.set(ad, d.id);
  }

  // Öğretmenler
  const ogrMap = new Map<string, string>();
  for (const el of kok.getElementsByTagName('Teachers_List')[0]?.getElementsByTagName('Teacher') ?? []) {
    const ad = adOku(el);
    if (!ad) continue;
    let t = v.ogretmenler.find((x) => x.fetAd === ad || normalize(`${x.ad}${x.soyad}`) === normalize(ad));
    if (!t) {
      const p = ad.split(/\s+/);
      const soyad = p.length > 1 ? p[p.length - 1] : '';
      const isim = p.length > 1 ? p.slice(0, -1).join(' ') : p[0];
      const duzelt = (s: string) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1).toLocaleLowerCase('tr');
      const adD = isim.split(' ').map(duzelt).join(' ');
      const soyadD = soyad.toLocaleUpperCase('tr') === soyad ? soyad : soyad;
      t = yeniOgretmen(v.okul, { ad: adD, soyad: soyadD, kisaAd: kisaAdUret(adD, soyadD), renk: renkSec(v.ogretmenler.length), kisit: bosKisit(D, H) });
      v.ogretmenler.push(t);
      rapor.ogretmen++;
    }
    t.fetAd = ad;
    ogrMap.set(ad, t.id);
  }

  // Şubeler (Students_List: Year > Group > Subgroup)
  const sinifMap = new Map<string, string>();
  const sinifEkle = (ad: string, ogrenci: number) => {
    const c = sinifCoz(ad.replace(/_/g, ' '));
    let s = v.siniflar.find((x) => x.fetAd === ad) ?? (c ? v.siniflar.find((x) => x.seviye === c.seviye && x.sube === c.sube && (!c.alan || x.alan === c.alan)) : undefined);
    if (!s) {
      if (!c) return;
      s = yeniSinif({ ...c, ogrenciSayisi: ogrenci });
      v.siniflar.push(s);
      rapor.sinif++;
    }
    s.fetAd = ad;
    if (ogrenci && !s.ogrenciSayisi) s.ogrenciSayisi = ogrenci;
    sinifMap.set(ad, s.id);
  };
  for (const y of kok.getElementsByTagName('Students_List')[0]?.getElementsByTagName('Year') ?? []) {
    const gruplar = cocuklar(y, 'Group');
    if (!gruplar.length) sinifEkle(metin(y, 'Name'), +metin(y, 'Number_of_Students') || 0);
    for (const g of gruplar) {
      sinifEkle(cocuklar(g, 'Name')[0]?.textContent?.trim() ?? '', +(cocuklar(g, 'Number_of_Students')[0]?.textContent ?? 0) || 0);
      for (const sg of cocuklar(g, 'Subgroup')) {
        const ad = cocuklar(sg, 'Name')[0]?.textContent?.trim() ?? '';
        if (ad && !sinifMap.has(ad)) {
          const ust = cocuklar(g, 'Name')[0]?.textContent?.trim() ?? '';
          if (sinifMap.has(ust)) sinifMap.set(ad, sinifMap.get(ust)!);
        }
      }
    }
  }
  // Year adı da (ör. tüm 5. sınıflar) bir şubeye eşlenemezse ilk grubuna eşlenir
  for (const y of kok.getElementsByTagName('Students_List')[0]?.getElementsByTagName('Year') ?? []) {
    const ad = cocuklar(y, 'Name')[0]?.textContent?.trim() ?? '';
    if (ad && !sinifMap.has(ad)) {
      const ilk = cocuklar(y, 'Group')[0];
      const ia = ilk ? cocuklar(ilk, 'Name')[0]?.textContent?.trim() ?? '' : '';
      if (sinifMap.has(ia)) sinifMap.set(ad, sinifMap.get(ia)!);
    }
  }

  // Etkinlikler → ders atamaları (Activity_Group_Id aynı olanlar tek atamanın blokları)
  interface Grup { ders: string; ogretmenler: string[]; ogrenciler: string[]; bloklar: { id: number; sure: number }[] }
  const gruplar = new Map<string, Grup>();
  for (const el of kok.getElementsByTagName('Activities_List')[0]?.getElementsByTagName('Activity') ?? []) {
    if (metin(el, 'Active') === 'false') continue;
    const id = +metin(el, 'Id');
    const grupId = +metin(el, 'Activity_Group_Id') || id;
    const sure = +metin(el, 'Duration') || 1;
    const ders = metin(el, 'Subject');
    const ogretmenler = cocuklar(el, 'Teacher').map((x) => x.textContent?.trim() ?? '').filter(Boolean);
    const ogrenciler = cocuklar(el, 'Students').map((x) => x.textContent?.trim() ?? '').filter(Boolean);
    const k = `${grupId}`;
    const g = gruplar.get(k) ?? { ders, ogretmenler, ogrenciler, bloklar: [] };
    g.bloklar.push({ id, sure });
    gruplar.set(k, g);
  }
  if (gruplar.size) {
    // e-Okul kaynak alınır: mevcut atamalar ve program yenilenir (kilitliler korunmaz)
    v.atamalar = [];
    v.yerlesimler = [];
  }
  const fetIdAtama = new Map<number, { atama: Atama; blok: number }>();
  for (const g of gruplar.values()) {
    const sinifId = g.ogrenciler.map((o) => sinifMap.get(o)).find(Boolean);
    const dersId = dersMap.get(g.ders);
    if (!sinifId || !dersId) {
      if (rapor.uyarilar.length < 15) rapor.uyarilar.push(`Eşleşmeyen etkinlik atlandı: ${g.ders} – ${g.ogrenciler.join('+') || '(şube yok)'}`);
      continue;
    }
    if (g.ogrenciler.length > 1 && rapor.uyarilar.length < 15) rapor.uyarilar.push(`Birleştirilmiş ders: ${g.ders} (${g.ogrenciler.join(' + ')}) — ilk şubeye bağlandı, diğer şubeler o saatte boş bırakılmalı.`);
    const bloklar = g.bloklar.sort((a, b) => a.id - b.id);
    const toplam = bloklar.reduce((x, b) => x + b.sure, 0);
    const a: Atama = {
      id: uid(),
      sinifId,
      dersId,
      ogretmenId: g.ogretmenler[0] ? ogrMap.get(g.ogretmenler[0]) ?? null : null,
      ikinciOgretmenId: g.ogretmenler[1] ? ogrMap.get(g.ogretmenler[1]) ?? null : null,
      haftalikSaat: toplam,
      bloklar: bloklar.map((b) => b.sure),
      derslikId: null,
      fetIdler: bloklar.map((b) => b.id),
      fetOgrenci: g.ogrenciler.join('+'),
    };
    if (bloklar.length === 1 && toplam > 2) {
      // e-Okul bazen dersi tek parça verir: bloklara bölmeyi öner ama kimliği koru
      a.bloklar = blokOner(toplam, D);
      a.fetIdler = undefined;
      rapor.uyarilar.length < 15 && rapor.uyarilar.push(`${g.ders} (${g.ogrenciler.join('+')}) tek parça (${toplam} saat) geldi; bloklara bölündü.`);
    }
    v.atamalar.push(a);
    bloklar.forEach((b, i) => fetIdAtama.set(b.id, { atama: a, blok: i }));
    rapor.atama++;
  }

  // Zaman kısıtları
  const zk = kok.getElementsByTagName('Time_Constraints_List')[0];
  for (const c of zk?.getElementsByTagName('ConstraintTeacherNotAvailableTimes') ?? []) {
    if (metin(c, 'Active') === 'false' || (+metin(c, 'Weight_Percentage') || 100) < 100) continue;
    const t = v.ogretmenler.find((x) => x.id === ogrMap.get(metin(c, 'Teacher')));
    if (!t) continue;
    for (const n of c.getElementsByTagName('Not_Available_Time')) {
      const g = gunIdx(metin(n, 'Day'));
      const s = saatIdx(metin(n, 'Hour'));
      if (g >= 0 && s >= 0) { t.kisit[g][s] = true; rapor.kisit++; }
    }
  }
  for (const c of zk?.getElementsByTagName('ConstraintActivityPreferredStartingTime') ?? []) {
    if (metin(c, 'Active') === 'false') continue;
    const f = fetIdAtama.get(+metin(c, 'Activity_Id'));
    const g = gunIdx(metin(c, 'Preferred_Day'));
    const s = saatIdx(metin(c, 'Preferred_Hour'));
    if (!f || g < 0 || s < 0) continue;
    v.yerlesimler.push({ atamaId: f.atama.id, gun: g, saat: s, uzunluk: f.atama.bloklar[f.blok] ?? 1, derslikId: null, kilitli: true, fetId: f.atama.fetIdler?.[f.blok] });
    rapor.kilitli++;
  }
  return rapor;
}

// ---------------------------------------------------------------------------
// Dışa aktarma
// ---------------------------------------------------------------------------

const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;

const fetGun = (v: VeriSeti, g: number) => v.okul.fetGunAdlari?.[g] ?? v.okul.gunler[g];
const fetSaat = (v: VeriSeti, s: number) => v.okul.fetSaatAdlari?.[s] ?? (v.okul.dersSaatleri[s]?.baslangic || `${s + 1}`);

/** Her yerleşime FET etkinlik numarası verir (e-Okul'dan gelenler korunur) */
export function etkinlikNumaralari(v: VeriSeti): { id: Map<Yerlesim, number>; eksikKimlik: number } {
  const id = new Map<Yerlesim, number>();
  let enBuyuk = 0;
  for (const a of v.atamalar) for (const x of a.fetIdler ?? []) enBuyuk = Math.max(enBuyuk, x);
  let eksikKimlik = 0;
  for (const a of v.atamalar) {
    const yer = v.yerlesimler.filter((y) => y.atamaId === a.id).sort((x, y) => x.gun - y.gun || x.saat - y.saat);
    const kullanildi = new Set<number>();
    for (const y of yer) {
      let i = a.bloklar.findIndex((b, j) => b === y.uzunluk && !kullanildi.has(j));
      if (i < 0) i = a.bloklar.findIndex((_, j) => !kullanildi.has(j));
      if (i >= 0) kullanildi.add(i);
      const fid = y.fetId ?? (i >= 0 ? a.fetIdler?.[i] : undefined);
      if (fid) id.set(y, fid);
      else { id.set(y, ++enBuyuk); eksikKimlik++; }
    }
  }
  return { id, eksikKimlik };
}

/** e-Okul'a geri yüklenecek FET sonuç dosyası (…_timetable.csv) */
export function fetZamanCizelgesiCsv(v: VeriSeti): { csv: string; eksikKimlik: number; satir: number } {
  const { id, eksikKimlik } = etkinlikNumaralari(v);
  const atama = new Map(v.atamalar.map((a) => [a.id, a]));
  const sinif = new Map(v.siniflar.map((s) => [s.id, s]));
  const ders = new Map(v.dersler.map((d) => [d.id, d]));
  const ogr = new Map(v.ogretmenler.map((t) => [t.id, t]));
  const derslik = new Map(v.derslikler.map((d) => [d.id, d]));
  const satirlar = ['"Activity Id","Day","Hour","Students Sets","Subject","Teachers","Activity Tags","Room","Comments"'];
  const sirali = [...v.yerlesimler].sort((a, b) => (id.get(a) ?? 0) - (id.get(b) ?? 0));
  for (const y of sirali) {
    const a = atama.get(y.atamaId);
    if (!a) continue;
    const s = sinif.get(a.sinifId);
    const ogrenci = a.fetOgrenci ?? s?.fetAd ?? (s ? `${s.seviye}-${s.sube}` : '');
    const d = ders.get(a.dersId);
    const ogretmenler = [a.ogretmenId, a.ikinciOgretmenId].filter(Boolean).map((x) => { const t = ogr.get(x!); return t?.fetAd ?? `${t?.ad} ${t?.soyad}`; }).join('+');
    for (let k = 0; k < y.uzunluk; k++) {
      satirlar.push([String(id.get(y)), q(fetGun(v, y.gun)), q(fetSaat(v, y.saat + k)), q(ogrenci), q(d?.fetAd ?? d?.ad ?? ''), q(ogretmenler), q(''), q(y.derslikId ? derslik.get(y.derslikId)?.ad ?? '' : ''), q('')].join(','));
    }
  }
  return { csv: satirlar.join('\r\n') + '\r\n', eksikKimlik, satir: satirlar.length - 1 };
}

/** Tüm veriyi FET dosyası (.fet) olarak yazar; programdaki dersler sabitlenmiş başlangıç zamanı olarak eklenir */
export function fetDosyasiYaz(v0: VeriSeti): string {
  // Kimliği olmayan bloklara sıralı FET kimliği ver (yerleşimlerle tutarlı olsun diye önce)
  let sayac = Math.max(0, ...v0.atamalar.flatMap((a) => a.fetIdler ?? []));
  const atamalar = v0.atamalar.map((a) => (a.fetIdler?.length === a.bloklar.length ? a : { ...a, fetIdler: a.bloklar.map(() => ++sayac) }));
  const v: VeriSeti = { ...v0, atamalar };
  const x = (s: string | number) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const ders = new Map(v.dersler.map((d) => [d.id, d]));
  const ogr = new Map(v.ogretmenler.map((t) => [t.id, t]));
  const ogrAd = (id: string | null) => { const t = id ? ogr.get(id) : undefined; return t ? t.fetAd ?? `${t.ad} ${t.soyad}` : ''; };
  const sinifAd = (id: string) => { const s = v.siniflar.find((c) => c.id === id); return s ? s.fetAd ?? `${s.seviye}-${s.sube}` : ''; };
  const D = v.okul.gunler.length;
  const H = v.okul.gunlukDersSayisi;
  const { id } = etkinlikNumaralari(v);
  const o: string[] = ['<?xml version="1.0" encoding="UTF-8"?>', '<fet version="6.0.0">', `<Institution_Name>${x(v.okul.ad)}</Institution_Name>`, '<Comments>Okul Ders Programı uygulamasından aktarıldı</Comments>'];
  o.push('<Days_List>', `<Number_of_Days>${D}</Number_of_Days>`, ...Array.from({ length: D }, (_, g) => `<Day><Name>${x(fetGun(v, g))}</Name></Day>`), '</Days_List>');
  o.push('<Hours_List>', `<Number_of_Hours>${H}</Number_of_Hours>`, ...Array.from({ length: H }, (_, s) => `<Hour><Name>${x(fetSaat(v, s))}</Name></Hour>`), '</Hours_List>');
  o.push('<Subjects_List>', ...v.dersler.filter((d) => v.atamalar.some((a) => a.dersId === d.id)).map((d) => `<Subject><Name>${x(d.fetAd ?? d.ad)}</Name><Comments></Comments></Subject>`), '</Subjects_List>');
  o.push('<Activity_Tags_List></Activity_Tags_List>');
  o.push('<Teachers_List>', ...v.ogretmenler.map((t) => `<Teacher><Name>${x(t.fetAd ?? `${t.ad} ${t.soyad}`)}</Name><Target_Number_of_Hours>0</Target_Number_of_Hours><Qualified_Subjects></Qualified_Subjects><Comments></Comments></Teacher>`), '</Teachers_List>');
  const seviyeler = [...new Set(v.siniflar.map((s) => s.seviye))].sort((a, b) => a - b);
  o.push('<Students_List>');
  for (const sv of seviyeler) {
    o.push(`<Year><Name>${sv}</Name><Number_of_Students>0</Number_of_Students><Comments></Comments>`);
    for (const s of v.siniflar.filter((c) => c.seviye === sv)) o.push(`<Group><Name>${x(s.fetAd ?? `${s.seviye}-${s.sube}`)}</Name><Number_of_Students>${s.ogrenciSayisi}</Number_of_Students><Comments></Comments></Group>`);
    o.push('</Year>');
  }
  o.push('</Students_List>');
  // Etkinlikler
  o.push('<Activities_List>');
  const kilitler: string[] = [];
  for (const a of v.atamalar) {
    const ids = a.fetIdler!;
    const grup = a.bloklar.length > 1 ? ids[0] : 0;
    a.bloklar.forEach((sure, i) => {
      const og = [a.ogretmenId, a.ikinciOgretmenId].filter(Boolean).map((t) => `<Teacher>${x(ogrAd(t))}</Teacher>`).join('');
      const ogrenci = (a.fetOgrenci ?? sinifAd(a.sinifId)).split('+').map((s) => `<Students>${x(s)}</Students>`).join('');
      o.push(`<Activity>${og}<Subject>${x(ders.get(a.dersId)?.fetAd ?? ders.get(a.dersId)?.ad ?? '')}</Subject>${ogrenci}<Duration>${sure}</Duration><Total_Duration>${a.haftalikSaat}</Total_Duration><Id>${ids[i]}</Id><Activity_Group_Id>${grup}</Activity_Group_Id><Active>true</Active><Comments></Comments></Activity>`);
    });
    // yerleşimler sabit başlangıç olarak
    const yer = v.yerlesimler.filter((y) => y.atamaId === a.id);
    for (const y of yer) {
      const fid = id.get(y);
      if (fid) kilitler.push(`<ConstraintActivityPreferredStartingTime><Weight_Percentage>100</Weight_Percentage><Activity_Id>${fid}</Activity_Id><Preferred_Day>${x(fetGun(v, y.gun))}</Preferred_Day><Preferred_Hour>${x(fetSaat(v, y.saat))}</Preferred_Hour><Permanently_Locked>${y.kilitli}</Permanently_Locked><Active>true</Active><Comments></Comments></ConstraintActivityPreferredStartingTime>`);
    }
  }
  o.push('</Activities_List>', '<Buildings_List></Buildings_List>', '<Rooms_List></Rooms_List>');
  o.push('<Time_Constraints_List>', '<ConstraintBasicCompulsoryTime><Weight_Percentage>100</Weight_Percentage><Active>true</Active><Comments></Comments></ConstraintBasicCompulsoryTime>');
  for (const t of v.ogretmenler) {
    const kapali: string[] = [];
    for (let g = 0; g < D; g++) for (let s = 0; s < H; s++) if (t.kisit?.[g]?.[s]) kapali.push(`<Not_Available_Time><Day>${x(fetGun(v, g))}</Day><Hour>${x(fetSaat(v, s))}</Hour></Not_Available_Time>`);
    if (kapali.length) o.push(`<ConstraintTeacherNotAvailableTimes><Weight_Percentage>100</Weight_Percentage><Teacher>${x(ogrAd(t.id))}</Teacher><Number_of_Not_Available_Times>${kapali.length}</Number_of_Not_Available_Times>${kapali.join('')}<Active>true</Active><Comments></Comments></ConstraintTeacherNotAvailableTimes>`);
  }
  o.push(...kilitler, '</Time_Constraints_List>');
  o.push('<Space_Constraints_List>', '<ConstraintBasicCompulsorySpace><Weight_Percentage>100</Weight_Percentage><Active>true</Active><Comments></Comments></ConstraintBasicCompulsorySpace>', '</Space_Constraints_List>');
  o.push('</fet>');
  return o.join('\n');
}
