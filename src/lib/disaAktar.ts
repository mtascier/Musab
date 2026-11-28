import * as XLSX from 'xlsx';
import type { VeriSeti } from './types';
import { hucreHaritasi, ogretmenYukleri } from './analiz';
import { indeksOlustur, indir, ogretmenAdi, sinifAdi, sinifKisaAdi, sinifSirala, trSirala } from './util';

const saatEtiket = (v: VeriSeti, s: number) => {
  const d = v.okul.dersSaatleri[s];
  return d?.baslangic ? `${s + 1}. Ders (${d.baslangic}-${d.bitis})` : `${s + 1}. Ders`;
};

function programTablosu(v: VeriSeti, tur: 'sinif' | 'ogretmen' | 'derslik', id: string): string[][] {
  const idx = indeksOlustur(v);
  const harita = hucreHaritasi(v)[tur];
  const rows: string[][] = [['Saat', ...v.okul.gunler]];
  for (let s = 0; s < v.okul.gunlukDersSayisi; s++) {
    const r = [saatEtiket(v, s)];
    for (let g = 0; g < v.okul.gunler.length; g++) {
      const h = harita.get(`${id}|${g}|${s}`)?.[0];
      if (!h) { r.push(''); continue; }
      const ders = idx.dersler.get(h.atama.dersId)?.ad ?? '';
      if (tur === 'sinif') r.push(`${ders}\n${ogretmenAdi(idx.ogretmenler.get(h.atama.ogretmenId ?? ''))}`);
      else if (tur === 'ogretmen') r.push(`${sinifKisaAdi(idx.siniflar.get(h.atama.sinifId))} ${ders}`);
      else r.push(`${sinifKisaAdi(idx.siniflar.get(h.atama.sinifId))} ${ders}`);
    }
    rows.push(r);
  }
  return rows;
}

const sayfaAdi = (s: string, kullanilan: Set<string>) => {
  let ad = s.replace(/[\\/?*[\]:]/g, '-').slice(0, 31);
  let i = 2;
  while (kullanilan.has(ad)) ad = `${s.slice(0, 27)} (${i++})`;
  kullanilan.add(ad);
  return ad;
};

export function excelIndir(v: VeriSeti) {
  const idx = indeksOlustur(v);
  const wb = XLSX.utils.book_new();
  const ad = new Set<string>();
  const harita = hucreHaritasi(v);
  const siniflar = [...v.siniflar].sort(sinifSirala);
  const ogretmenler = trSirala(v.ogretmenler, (t) => `${t.ad} ${t.soyad}`);

  // 1) Çarşaf liste (okul geneli) – sınıflar satırda, gün/saat sütunda
  const ust = ['Sınıf'];
  for (const g of v.okul.gunler) for (let s = 0; s < v.okul.gunlukDersSayisi; s++) ust.push(`${g.slice(0, 3)} ${s + 1}`);
  const carsaf = [ust];
  for (const c of siniflar) {
    const r = [sinifAdi(c)];
    for (let g = 0; g < v.okul.gunler.length; g++)
      for (let s = 0; s < v.okul.gunlukDersSayisi; s++) {
        const h = harita.sinif.get(`${c.id}|${g}|${s}`)?.[0];
        r.push(h ? `${idx.dersler.get(h.atama.dersId)?.kisaAd ?? ''} ${idx.ogretmenler.get(h.atama.ogretmenId ?? '')?.kisaAd ?? ''}` : '');
      }
    carsaf.push(r);
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(carsaf), sayfaAdi('Çarşaf Liste', ad));

  // 2) Öğretmen çarşafı
  const ocarsaf = [['Öğretmen', 'Branş', ...ust.slice(1)]];
  for (const t of ogretmenler) {
    const r = [ogretmenAdi(t), t.brans];
    for (let g = 0; g < v.okul.gunler.length; g++)
      for (let s = 0; s < v.okul.gunlukDersSayisi; s++) {
        const h = harita.ogretmen.get(`${t.id}|${g}|${s}`)?.[0];
        r.push(h ? sinifKisaAdi(idx.siniflar.get(h.atama.sinifId)) : '');
      }
    ocarsaf.push(r);
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ocarsaf), sayfaAdi('Öğretmen Çarşaf', ad));

  // 3) Ders yükü / ek ders
  const yuk = ogretmenYukleri(v);
  const yukRows = [['Öğretmen', 'Branş', 'Görevi', 'Atanan Saat', 'Programdaki Saat', ...v.okul.gunler, 'Boş Saat (pencere)', 'Gün Sayısı', 'Ek Ders (tahmini)', 'Sınıflar']];
  for (const t of ogretmenler) {
    const y = yuk.find((x) => x.ogretmenId === t.id)!;
    yukRows.push([ogretmenAdi(t), t.brans, t.gorev, String(y.atananToplam), String(y.toplam), ...y.gunluk.map(String), String(y.bosSaat), String(y.gunSayisi), String(y.ekDers), y.siniflar.join(', ')]);
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(yukRows), sayfaAdi('Ders Yükü', ad));

  // 4) e-Okul giriş listesi (uzun format: her satır bir ders saati)
  const eokul = [['Sınıf/Şube', 'Gün', 'Ders Saati', 'Başlangıç', 'Bitiş', 'Ders', 'Öğretmen', 'Öğretmen TC', 'Derslik']];
  for (const c of siniflar)
    for (let g = 0; g < v.okul.gunler.length; g++)
      for (let s = 0; s < v.okul.gunlukDersSayisi; s++) {
        const h = harita.sinif.get(`${c.id}|${g}|${s}`)?.[0];
        if (!h) continue;
        const t = idx.ogretmenler.get(h.atama.ogretmenId ?? '');
        eokul.push([`${c.seviye}. Sınıf / ${c.sube} Şubesi`, v.okul.gunler[g], String(s + 1), v.okul.dersSaatleri[s]?.baslangic ?? '', v.okul.dersSaatleri[s]?.bitis ?? '', idx.dersler.get(h.atama.dersId)?.ad ?? '', ogretmenAdi(t), t?.tc ?? '', idx.derslikler.get(h.yerlesim.derslikId ?? '')?.ad ?? '']);
      }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(eokul), sayfaAdi('e-Okul Giriş Listesi', ad));

  // 5) Ders dağılım çizelgesi
  const dag = [['Sınıf/Şube', 'Ders', 'Haftalık Saat', 'Blok', 'Öğretmen', '2. Öğretmen']];
  for (const c of siniflar)
    for (const a of v.atamalar.filter((x) => x.sinifId === c.id))
      dag.push([sinifAdi(c), idx.dersler.get(a.dersId)?.ad ?? '', String(a.haftalikSaat), a.bloklar.join('+'), ogretmenAdi(idx.ogretmenler.get(a.ogretmenId ?? '')), a.ikinciOgretmenId ? ogretmenAdi(idx.ogretmenler.get(a.ikinciOgretmenId)) : '']);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dag), sayfaAdi('Ders Dağılımı', ad));

  // 6) Her sınıf ve öğretmen için ayrı sayfa
  for (const c of siniflar) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(programTablosu(v, 'sinif', c.id)), sayfaAdi(`Sınıf ${sinifKisaAdi(c)}`, ad));
  for (const t of ogretmenler) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(programTablosu(v, 'ogretmen', t.id)), sayfaAdi(`${t.ad} ${t.soyad}`, ad));
  for (const d of v.derslikler) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(programTablosu(v, 'derslik', d.id)), sayfaAdi(`D-${d.ad}`, ad));

  XLSX.writeFile(wb, `ders_programi_${v.okul.egitimYili || ''}.xlsx`);
}

export function nobetExcel(v: VeriSeti) {
  const idx = indeksOlustur(v);
  const rows = [['Nöbet Yeri', ...v.okul.gunler]];
  for (const y of v.nobetYerleri)
    rows.push([y.ad, ...v.okul.gunler.map((_, g) => v.nobetler.filter((n) => n.gun === g && n.yerId === y.id).map((n) => ogretmenAdi(idx.ogretmenler.get(n.ogretmenId))).join(', '))]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Nöbet Çizelgesi');
  XLSX.writeFile(wb, 'nobet_cizelgesi.xlsx');
}

export function jsonYedekIndir(v: VeriSeti) {
  const tarih = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  indir(`ders_programi_yedek_${tarih}.json`, JSON.stringify(v, null, 1), 'application/json');
}
