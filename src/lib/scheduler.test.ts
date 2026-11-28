import { describe, expect, it } from 'vitest';
import { programOlustur } from './scheduler';
import { ornekVeri } from './ornek';
import { cakismalariBul } from './analiz';

describe('programOlustur', () => {
  it('örnek ortaokul için çakışmasız tam program üretir', () => {
    const v = ornekVeri(4);
    const sonuc = programOlustur(v, { sureMs: 8000, tohum: 42, mevcutuKoru: false });
    v.yerlesimler = sonuc.yerlesimler;
    const cak = cakismalariBul(v).filter((c) => ['ogretmen', 'sinif', 'derslik', 'kisit', 'devre', 'ogle'].includes(c.tur));
    expect(cak).toEqual([]);
    expect(sonuc.yerlesmeyen).toEqual([]);
    const toplamSaat = v.atamalar.reduce((x, a) => x + a.haftalikSaat, 0);
    expect(sonuc.yerlesimler.reduce((x, y) => x + y.uzunluk, 0)).toBe(toplamSaat);
    console.log('istatistik', sonuc.istatistik);
  }, 30000);

  it('kilitli dersleri yerinde tutar', () => {
    const v = ornekVeri(2);
    const a = v.atamalar[0];
    v.yerlesimler = [{ atamaId: a.id, gun: 2, saat: 3, uzunluk: a.bloklar[0], derslikId: null, kilitli: true }];
    const s = programOlustur(v, { sureMs: 3000, tohum: 7, mevcutuKoru: false });
    expect(s.yerlesimler.some((y) => y.atamaId === a.id && y.gun === 2 && y.saat === 3 && y.kilitli)).toBe(true);
  }, 30000);

  it('öğretmen müsaitlik kısıtına uyar', () => {
    const v = ornekVeri(2);
    const t = v.ogretmenler[0];
    t.kisit = t.kisit.map((g, gi) => g.map(() => gi === 0)); // pazartesi tamamen müsait değil
    const s = programOlustur(v, { sureMs: 3000, tohum: 3, mevcutuKoru: false });
    v.yerlesimler = s.yerlesimler;
    expect(cakismalariBul(v).filter((c) => c.tur === 'kisit')).toEqual([]);
  }, 30000);
});
