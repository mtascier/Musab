import { describe, expect, it } from 'vitest';
import { parcalardanTablo } from './belge';
import { eslesmeTahmin, satirNesneleri, uygula } from './aktarim';
import { bosVeri } from './varsayilan';

// e-Okul PDF raporuna benzer: başlık + tablo; parçalar konumlu
const satir = (y: number, hucreler: [number, string][]) => hucreler.map(([x, s]) => ({ x, y, w: s.length * 5, s }));
const PARCALAR = [
  ...satir(800, [[200, 'T.C. MİLLÎ EĞİTİM BAKANLIĞI']]),
  ...satir(780, [[220, 'Sınıf Listesi']]),
  ...satir(750, [[40, 'S.No'], [80, 'Öğrenci No'], [160, 'Adı'], [260, 'Soyadı'], [360, 'Cinsiyeti'], [440, 'Sınıf/Şube']]),
  ...satir(735, [[40, '1'], [80, '101'], [160, 'Ali'], [260, 'Demir'], [360, 'Erkek'], [440, '5. Sınıf / A Şubesi']]),
  ...satir(720, [[40, '2'], [80, '102'], [160, 'Ayşe'], [260, 'Kaya'], [360, 'Kız'], [440, '5. Sınıf / A Şubesi']]),
  ...satir(705, [[40, '3'], [80, '201'], [160, 'Mehmet Can'], [260, 'Şahin'], [360, 'Erkek'], [440, '6. Sınıf / B Şubesi']]),
];

describe('PDF tablosu', () => {
  it('konumlu yazılardan sütunları hizalı tablo kurar ve içe aktarılır', () => {
    const t = parcalardanTablo(PARCALAR);
    const baslik = t.find((r) => r.includes('Adı'))!;
    expect(baslik).toContain('Soyadı');
    const tablo = { ad: 'pdf', satirlar: t };
    const e = eslesmeTahmin(tablo, 'ogrenci');
    const v = bosVeri();
    const r = uygula(v, 'ogrenci', satirNesneleri(tablo, e.baslikSatiri, e.eslesme));
    expect(r.eklenen).toBe(3);
    expect(v.ogrenciler.find((o) => o.no === '201')?.ad).toBe('Mehmet Can');
    expect(v.siniflar).toHaveLength(2);
  });
});
