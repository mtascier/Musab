import { describe, expect, it } from 'vitest';
import { sinifCoz, metinOku, eslesmeTahmin, satirNesneleri, uygula } from './aktarim';
import { bosVeri } from './varsayilan';

describe('sinifCoz', () => {
  it.each([
    ['5. Sınıf / A Şubesi', 5, 'A', ''],
    ['5/A', 5, 'A', ''],
    ['7-C', 7, 'C', ''],
    ['8B', 8, 'B', ''],
    ['10. Sınıf / Sayısal / B Şubesi', 10, 'B', 'SAYISAL'],
    ['12-Ç', 12, 'Ç', ''],
  ])('%s', (metin, seviye, sube, alan) => {
    expect(sinifCoz(metin)).toEqual({ seviye, sube, alan });
  });
});

describe('e-Okul yapıştırma', () => {
  it('başlık satırını bulur ve öğrencileri sınıflarla ekler', () => {
    const metin = [
      'T.C. MİLLÎ EĞİTİM BAKANLIĞI',
      'Sınıf Listesi',
      'S.No\tÖğrenci No\tAdı\tSoyadı\tCinsiyeti\tSınıf/Şube',
      '1\t101\tAli\tDemir\tErkek\t5. Sınıf / A Şubesi',
      '2\t102\tAyşe\tKaya\tKız\t5. Sınıf / A Şubesi',
      '3\t201\tVeli\tŞahin\tErkek\t6. Sınıf / B Şubesi',
    ].join('\n');
    const t = metinOku(metin);
    const { baslikSatiri, eslesme } = eslesmeTahmin(t, 'ogrenci');
    expect(baslikSatiri).toBe(2);
    const v = bosVeri();
    const r = uygula(v, 'ogrenci', satirNesneleri(t, baslikSatiri, eslesme));
    expect(r.eklenen).toBe(3);
    expect(v.siniflar).toHaveLength(2);
    const a5 = v.siniflar.find((s) => s.seviye === 5)!;
    expect(a5.ogrenciSayisi).toBe(2);
    expect(a5.kizSayisi).toBe(1);
  });
});
