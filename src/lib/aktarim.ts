/**
 * e-Okul / MEBBİS / Excel veri aktarımı.
 *
 * e-Okul ve MEBBİS'in herkese açık bir API'si yoktur; otomatik giriş yapıp veri
 * çekmek (e-Devlet/MEBBİS şifresi + doğrulama kodu) kullanım koşullarına aykırıdır
 * ve güvenli değildir. Bunun yerine bu modül:
 *  - e-Okul / MEBBİS ekranlarından alınan Excel (.xls/.xlsx) ve CSV raporlarını,
 *  - e-Okul web sayfasındaki tablolardan kopyalanıp yapıştırılan metni
 * başlıkları otomatik tanıyarak içe aktarır.
 */
import * as XLSX from 'xlsx';
import type { Atama, Ogrenci, Ogretmen, Sinif, VeriSeti } from './types';
import { blokOner, kisaAdUret, normalize, renkSec, uid } from './util';
import { yeniOgretmen, yeniSinif } from './varsayilan';

export interface Tablo {
  ad: string;
  satirlar: string[][];
}

export async function dosyaOku(dosya: File): Promise<Tablo[]> {
  const ad = dosya.name.toLowerCase();
  if (ad.endsWith('.pdf')) return (await import('./belge')).pdfOku(dosya);
  if (ad.endsWith('.docx') || ad.endsWith('.doc')) return (await import('./belge')).wordOku(dosya);
  const buf = await dosya.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: false, codepage: 1254 });
  return wb.SheetNames.map((ad) => ({
    ad,
    satirlar: (XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[ad], { header: 1, raw: false, defval: '' }) as unknown[][])
      .map((r) => r.map((c) => String(c ?? '').trim()))
      .filter((r) => r.some((c) => c !== '')),
  }));
}

/** e-Okul sayfasından kopyalanan tablo (sekme ile ayrılmış) veya CSV metni */
export function metinOku(metin: string): Tablo {
  const satirlar = metin
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim() !== '');
  const ayirac = satirlar.some((l) => l.includes('\t')) ? '\t' : satirlar.some((l) => l.includes(';')) ? ';' : ',';
  return { ad: 'Yapıştırılan', satirlar: satirlar.map((l) => l.split(ayirac).map((c) => c.trim().replace(/^"|"$/g, ''))) };
}

export type AktarimTuru = 'ogretmen' | 'ogrenci' | 'atama' | 'derslik';

export interface Alan {
  anahtar: string;
  etiket: string;
  esanlamlar: string[];
  zorunlu?: boolean;
}

export const ALANLAR: Record<AktarimTuru, Alan[]> = {
  ogretmen: [
    { anahtar: 'adSoyad', etiket: 'Adı Soyadı (tek sütun)', esanlamlar: ['adisoyadi', 'adsoyad', 'adisoyad', 'personeladisoyadi', 'ogretmen', 'ogretmenadisoyadi', 'adisoyadı'] },
    { anahtar: 'ad', etiket: 'Adı', esanlamlar: ['adi', 'ad', 'isim'] },
    { anahtar: 'soyad', etiket: 'Soyadı', esanlamlar: ['soyadi', 'soyad'] },
    { anahtar: 'tc', etiket: 'T.C. Kimlik No', esanlamlar: ['tckimlikno', 'tckimlik', 'tcno', 'tc', 'kimlikno'] },
    { anahtar: 'brans', etiket: 'Branş', esanlamlar: ['brans', 'bransi', 'alan', 'alani', 'unvanbrans', 'bransadi'] },
    { anahtar: 'gorev', etiket: 'Görevi / Kadro', esanlamlar: ['gorev', 'gorevi', 'kadro', 'kadrounvani', 'unvan', 'unvani', 'gorevtipi'] },
    { anahtar: 'telefon', etiket: 'Telefon', esanlamlar: ['telefon', 'ceptelefonu', 'tel', 'gsm', 'ceptel'] },
    { anahtar: 'eposta', etiket: 'E-posta', esanlamlar: ['eposta', 'email', 'epostaadresi', 'mail'] },
  ],
  ogrenci: [
    { anahtar: 'no', etiket: 'Öğrenci No', esanlamlar: ['ogrencino', 'okulno', 'no', 'numara', 'ogrno'] },
    { anahtar: 'adSoyad', etiket: 'Adı Soyadı (tek sütun)', esanlamlar: ['adisoyadi', 'adsoyad', 'ogrenciadisoyadi', 'adisoyad'] },
    { anahtar: 'ad', etiket: 'Adı', esanlamlar: ['adi', 'ad'] },
    { anahtar: 'soyad', etiket: 'Soyadı', esanlamlar: ['soyadi', 'soyad'] },
    { anahtar: 'tc', etiket: 'T.C. Kimlik No', esanlamlar: ['tckimlikno', 'tcno', 'tc', 'kimlikno'] },
    { anahtar: 'cinsiyet', etiket: 'Cinsiyet', esanlamlar: ['cinsiyet', 'cinsiyeti'] },
    { anahtar: 'sinif', etiket: 'Sınıf / Şube', esanlamlar: ['sinifsube', 'sinif', 'sinifi', 'sube', 'subesi', 'sinifvesube', 'sinifsubesi'], zorunlu: true },
    { anahtar: 'veliAd', etiket: 'Veli Adı', esanlamlar: ['veliadi', 'veli', 'veliadisoyadi'] },
    { anahtar: 'veliTel', etiket: 'Veli Telefonu', esanlamlar: ['velitelefonu', 'velitel', 'veliceptelefonu'] },
  ],
  atama: [
    { anahtar: 'sinif', etiket: 'Sınıf / Şube', esanlamlar: ['sinifsube', 'sinif', 'sube', 'sinifi'], zorunlu: true },
    { anahtar: 'ders', etiket: 'Ders', esanlamlar: ['ders', 'dersadi', 'dersin adi', 'dersinadi'], zorunlu: true },
    { anahtar: 'ogretmen', etiket: 'Öğretmen (Adı Soyadı)', esanlamlar: ['ogretmen', 'ogretmenadisoyadi', 'adisoyadi', 'dersogretmeni', 'ogretmeni'] },
    { anahtar: 'saat', etiket: 'Haftalık Saat', esanlamlar: ['haftalikdersaati', 'haftalikderssaati', 'saat', 'hds', 'derssaati', 'haftaliksaat', 'saati'], zorunlu: true },
  ],
  derslik: [
    { anahtar: 'ad', etiket: 'Derslik Adı', esanlamlar: ['derslik', 'derslikadi', 'ad', 'adi', 'oda', 'mekan'], zorunlu: true },
    { anahtar: 'tur', etiket: 'Türü', esanlamlar: ['tur', 'turu', 'tip'] },
    { anahtar: 'kapasite', etiket: 'Kapasite', esanlamlar: ['kapasite', 'kapasitesi', 'kisi'] },
    { anahtar: 'kat', etiket: 'Kat', esanlamlar: ['kat', 'kati'] },
  ],
};

export type Eslesme = Record<string, number>; // alan anahtarı → sütun index (-1 yok)

/** Başlık satırını ve sütun eşleşmesini tahmin eder (e-Okul raporlarında üstte başlık satırları olur) */
export function eslesmeTahmin(tablo: Tablo, tur: AktarimTuru): { baslikSatiri: number; eslesme: Eslesme } {
  const alanlar = ALANLAR[tur];
  let enIyi = { baslikSatiri: 0, eslesme: {} as Eslesme, puan: -1 };
  const limit = Math.min(tablo.satirlar.length, 15);
  for (let r = 0; r < limit; r++) {
    const basliklar = tablo.satirlar[r].map(normalize);
    const eslesme: Eslesme = {};
    let puan = 0;
    const kullanilan = new Set<number>();
    for (const a of alanlar) {
      let idx = -1;
      // önce tam eşleşme, sonra içerme
      for (const e of a.esanlamlar) {
        const i = basliklar.findIndex((b, j) => !kullanilan.has(j) && b === normalize(e));
        if (i >= 0) { idx = i; break; }
      }
      if (idx < 0)
        for (const e of a.esanlamlar) {
          const ne = normalize(e);
          if (ne.length < 3) continue;
          const i = basliklar.findIndex((b, j) => !kullanilan.has(j) && b.includes(ne));
          if (i >= 0) { idx = i; break; }
        }
      eslesme[a.anahtar] = idx;
      if (idx >= 0) { puan++; kullanilan.add(idx); }
    }
    if (puan > enIyi.puan) enIyi = { baslikSatiri: r, eslesme, puan };
  }
  // ad+soyad ayrı varsa adSoyad'ı kullanma
  const e = enIyi.eslesme;
  if (e.ad >= 0 && e.soyad >= 0 && e.adSoyad >= 0 && (e.adSoyad === e.ad || e.adSoyad === e.soyad)) e.adSoyad = -1;
  return { baslikSatiri: enIyi.baslikSatiri, eslesme: enIyi.eslesme };
}

export const satirNesneleri = (tablo: Tablo, baslik: number, eslesme: Eslesme): Record<string, string>[] =>
  tablo.satirlar.slice(baslik + 1).map((r) => {
    const o: Record<string, string> = {};
    for (const [k, i] of Object.entries(eslesme)) o[k] = i >= 0 ? (r[i] ?? '').trim() : '';
    return o;
  });

/** "5. Sınıf / A Şubesi", "5/A", "5-A", "5A", "9. Sınıf Sayısal A" gibi metinleri çözer */
export function sinifCoz(metin: string): { seviye: number; sube: string; alan: string } | null {
  const t = metin.toLocaleUpperCase('tr').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  if (/ANA ?SINIF/.test(t)) {
    const m = t.match(/([A-ZÇĞİÖŞÜ])\s*(ŞUBES[İI])?\s*$/);
    return { seviye: 0, sube: m?.[1] ?? 'A', alan: '' };
  }
  const m = t.match(/(\d{1,2})\s*\.?\s*(?:SINIF(?:I)?)?\s*[/\-–.]?\s*(.*)$/);
  if (!m) return null;
  const seviye = parseInt(m[1], 10);
  if (seviye < 1 || seviye > 12) return null;
  let kalan = m[2].replace(/ŞUBES[İI]|ŞUBE/g, '').replace(/[()/\-–]/g, ' ').trim();
  const subeM = kalan.match(/(?:^|\s)([A-ZÇĞİÖŞÜ])$/) ?? kalan.match(/^([A-ZÇĞİÖŞÜ])(?:\s|$)/);
  const sube = subeM?.[1] ?? 'A';
  if (subeM) kalan = (kalan.slice(0, subeM.index) + kalan.slice((subeM.index ?? 0) + subeM[0].length)).trim();
  return { seviye, sube, alan: kalan.replace(/\s+/g, ' ').trim() };
}

const adAyir = (adSoyad: string): [string, string] => {
  const p = adSoyad.trim().split(/\s+/);
  if (p.length <= 1) return [p[0] ?? '', ''];
  return [p.slice(0, -1).join(' '), p[p.length - 1]];
};

const gorevCoz = (g: string): Ogretmen['gorev'] => {
  const n = normalize(g);
  if (n.includes('mudur') && n.includes('yardim')) return 'mudur-yardimcisi';
  if (n.includes('mudur')) return 'mudur';
  if (n.includes('ucretli')) return 'ucretli';
  if (n.includes('gorevlendirme')) return 'gorevlendirme';
  if (n.includes('normfazla')) return 'norm-fazlasi';
  return 'ogretmen';
};

const sinifBulVeyaOlustur = (v: VeriSeti, metin: string): Sinif | null => {
  const c = sinifCoz(metin);
  if (!c) return null;
  let s = v.siniflar.find((x) => x.seviye === c.seviye && x.sube === c.sube && (x.alan === c.alan || !c.alan || !x.alan));
  if (!s) {
    s = yeniSinif({ ...c });
    v.siniflar.push(s);
  }
  return s;
};

export interface AktarimRaporu {
  eklenen: number;
  guncellenen: number;
  atlanan: number;
  yeniSinif: number;
  uyarilar: string[];
}

export function uygula(v: VeriSeti, tur: AktarimTuru, satirlar: Record<string, string>[]): AktarimRaporu {
  const rapor: AktarimRaporu = { eklenen: 0, guncellenen: 0, atlanan: 0, yeniSinif: 0, uyarilar: [] };
  const ilkSinifSayisi = v.siniflar.length;

  if (tur === 'ogretmen') {
    for (const r of satirlar) {
      let [ad, soyad] = [r.ad, r.soyad];
      if ((!ad || !soyad) && r.adSoyad) [ad, soyad] = adAyir(r.adSoyad);
      if (!ad && !soyad) { rapor.atlanan++; continue; }
      const tc = (r.tc ?? '').replace(/\D/g, '');
      const mevcut = v.ogretmenler.find((t) => (tc && t.tc === tc) || (normalize(t.ad) === normalize(ad) && normalize(t.soyad) === normalize(soyad)));
      const alanlar: Partial<Ogretmen> = { ad, soyad, tc: tc || mevcut?.tc || '', brans: r.brans || mevcut?.brans || '', telefon: r.telefon || mevcut?.telefon || '', eposta: r.eposta || mevcut?.eposta || '' };
      if (r.gorev) alanlar.gorev = gorevCoz(r.gorev);
      if (mevcut) { Object.assign(mevcut, alanlar); rapor.guncellenen++; }
      else {
        v.ogretmenler.push(yeniOgretmen(v.okul, { ...alanlar, kisaAd: kisaAdUret(ad, soyad), renk: renkSec(v.ogretmenler.length) }));
        rapor.eklenen++;
      }
    }
  }

  if (tur === 'ogrenci') {
    for (const r of satirlar) {
      let [ad, soyad] = [r.ad, r.soyad];
      if ((!ad || !soyad) && r.adSoyad) [ad, soyad] = adAyir(r.adSoyad);
      if (!ad && !r.no) { rapor.atlanan++; continue; }
      const s = sinifBulVeyaOlustur(v, r.sinif ?? '');
      if (!s) { rapor.atlanan++; if (rapor.uyarilar.length < 10) rapor.uyarilar.push(`Sınıf anlaşılamadı: "${r.sinif}" (${ad} ${soyad})`); continue; }
      const cins = normalize(r.cinsiyet ?? '');
      const o: Ogrenci = {
        id: uid(), sinifId: s.id, no: r.no ?? '', ad: ad ?? '', soyad: soyad ?? '', tc: (r.tc ?? '').replace(/\D/g, ''),
        cinsiyet: cins.startsWith('k') ? 'K' : cins.startsWith('e') ? 'E' : '', veliAd: r.veliAd ?? '', veliTel: r.veliTel ?? '',
      };
      const mevcut = v.ogrenciler.find((x) => (o.tc && x.tc === o.tc) || (o.no && x.no === o.no && x.sinifId === o.sinifId));
      if (mevcut) { Object.assign(mevcut, { ...o, id: mevcut.id }); rapor.guncellenen++; }
      else { v.ogrenciler.push(o); rapor.eklenen++; }
    }
    // sınıf mevcutlarını güncelle
    for (const s of v.siniflar) {
      const ogr = v.ogrenciler.filter((o) => o.sinifId === s.id);
      if (!ogr.length) continue;
      s.ogrenciSayisi = ogr.length;
      s.kizSayisi = ogr.filter((o) => o.cinsiyet === 'K').length;
      s.erkekSayisi = ogr.filter((o) => o.cinsiyet === 'E').length;
    }
  }

  if (tur === 'atama') {
    for (const r of satirlar) {
      const saat = parseInt((r.saat ?? '').replace(/\D/g, ''), 10);
      if (!r.ders || !saat) { rapor.atlanan++; continue; }
      const s = sinifBulVeyaOlustur(v, r.sinif ?? '');
      if (!s) { rapor.atlanan++; if (rapor.uyarilar.length < 10) rapor.uyarilar.push(`Sınıf anlaşılamadı: "${r.sinif}"`); continue; }
      let ders = v.dersler.find((d) => normalize(d.ad) === normalize(r.ders));
      if (!ders) {
        ders = { id: uid(), ad: r.ders, kisaAd: r.ders.slice(0, 3).toLocaleUpperCase('tr'), renk: renkSec(v.dersler.length), derslikTuru: null, gunlukMaks: 2 };
        v.dersler.push(ders);
      }
      let ogretmenId: string | null = null;
      if (r.ogretmen) {
        const [ad, soyad] = adAyir(r.ogretmen);
        let t = v.ogretmenler.find((x) => normalize(`${x.ad}${x.soyad}`) === normalize(r.ogretmen));
        if (!t) {
          t = yeniOgretmen(v.okul, { ad, soyad, renk: renkSec(v.ogretmenler.length) });
          v.ogretmenler.push(t);
          rapor.uyarilar.length < 10 && rapor.uyarilar.push(`Yeni öğretmen eklendi: ${r.ogretmen}`);
        }
        ogretmenId = t.id;
      }
      const mevcut = v.atamalar.find((a) => a.sinifId === s.id && a.dersId === ders!.id);
      if (mevcut) {
        Object.assign(mevcut, { haftalikSaat: saat, bloklar: blokOner(saat, v.okul.gunler.length), ogretmenId: ogretmenId ?? mevcut.ogretmenId });
        rapor.guncellenen++;
      } else {
        const a: Atama = { id: uid(), sinifId: s.id, dersId: ders.id, ogretmenId, haftalikSaat: saat, bloklar: blokOner(saat, v.okul.gunler.length), derslikId: null, ikinciOgretmenId: null };
        v.atamalar.push(a);
        rapor.eklenen++;
      }
    }
  }

  if (tur === 'derslik') {
    for (const r of satirlar) {
      if (!r.ad) { rapor.atlanan++; continue; }
      const n = normalize(r.tur ?? '');
      const tur = n.includes('fen') || n.includes('lab') ? 'fen-lab' : n.includes('bilisim') || n.includes('bt') ? 'bilisim' : n.includes('spor') || n.includes('beden') ? 'spor' : n.includes('muzik') ? 'muzik' : n.includes('resim') || n.includes('gorsel') ? 'resim' : n.includes('teknoloji') ? 'teknoloji-tasarim' : 'normal';
      const mevcut = v.derslikler.find((d) => normalize(d.ad) === normalize(r.ad));
      const veri = { ad: r.ad, tur: tur as VeriSeti['derslikler'][number]['tur'], kapasite: parseInt(r.kapasite, 10) || 30, kat: r.kat ?? '' };
      if (mevcut) { Object.assign(mevcut, veri); rapor.guncellenen++; }
      else { v.derslikler.push({ id: uid(), notlar: '', ...veri }); rapor.eklenen++; }
    }
  }

  rapor.yeniSinif = v.siniflar.length - ilkSinifSayisi;
  return rapor;
}

/** Boş içe aktarma şablonları (Excel) */
export function sablonIndir(tur: AktarimTuru) {
  const basliklar: Record<AktarimTuru, string[][]> = {
    ogretmen: [['Adı', 'Soyadı', 'T.C. Kimlik No', 'Branş', 'Görevi', 'Cep Telefonu', 'E-posta'], ['Ayşe', 'Yılmaz', '', 'Matematik', 'Öğretmen', '', '']],
    ogrenci: [['Öğrenci No', 'Adı', 'Soyadı', 'T.C. Kimlik No', 'Cinsiyet', 'Sınıf/Şube', 'Veli Adı', 'Veli Telefonu'], ['101', 'Ali', 'Demir', '', 'Erkek', '5/A', '', '']],
    atama: [['Sınıf/Şube', 'Ders', 'Öğretmen', 'Haftalık Ders Saati'], ['5/A', 'Matematik', 'Ayşe Yılmaz', '5']],
    derslik: [['Derslik Adı', 'Türü', 'Kapasite', 'Kat'], ['Fen Laboratuvarı', 'Fen Lab', '30', 'Zemin']],
  };
  const ad: Record<AktarimTuru, string> = { ogretmen: 'Ogretmenler', ogrenci: 'Ogrenciler', atama: 'Ders_Dagilimi', derslik: 'Derslikler' };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(basliklar[tur]), ad[tur]);
  XLSX.writeFile(wb, `sablon_${ad[tur]}.xlsx`);
}
