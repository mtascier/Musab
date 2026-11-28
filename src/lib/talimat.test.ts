import { describe, expect, it } from 'vitest';
import { ornekVeri } from './ornek';
import { talimatAyristir, talimatKontrol, talimatAcikla, saatleriBul } from './talimat';
import { programOlustur } from './scheduler';
import { cakismalariBul } from './analiz';

const v = ornekVeri(4);
const t0 = v.ogretmenler[0];
const t1 = v.ogretmenler[1];
const t2 = v.ogretmenler[2];

describe('talimat ayrıştırıcı', () => {
  it('öğretmen + günler + saatler', () => {
    const r = talimatAyristir(`${t0.ad} ${t0.soyad} pazartesi ve salı ilk üç saat boş olsun`, v);
    expect(r.talimatlar).toHaveLength(1);
    const t = r.talimatlar[0];
    expect(t.tur).toBe('ogretmen-bos');
    expect(t.ogretmenIds).toEqual([t0.id]);
    expect(t.gunler).toEqual([0, 1]);
    expect(t.saatler).toEqual([0, 1, 2]);
  });
  it('soyad ekleriyle ve "hoca" ile', () => {
    const r = talimatAyristir(`${t0.soyad} hocanın cuma günü dersi olmasın`, v);
    expect(r.talimatlar[0]?.ogretmenIds).toEqual([t0.id]);
    expect(r.talimatlar[0]?.gunler).toEqual([4]);
  });
  it('birlikte gidip gelme', () => {
    const r = talimatAyristir(`${t0.ad} ${t0.soyad} ile ${t1.ad} ${t1.soyad} beraber gidip geliyorlar`, v);
    expect(r.talimatlar[0].tur).toBe('birlikte');
    expect(r.talimatlar[0].ogretmenIds.sort()).toEqual([t0.id, t1.id].sort());
  });
  it('haftada N gün', () => {
    const r = talimatAyristir(`${t2.ad} ${t2.soyad} haftada üç gün gelsin`, v);
    expect(r.talimatlar[0]).toMatchObject({ tur: 'gun-sayisi', sayi: 3 });
  });
  it('ders saat yasağı', () => {
    const r = talimatAyristir('Beden eğitimi son saatte olmasın', v);
    expect(r.talimatlar[0].tur).toBe('ders-saat-yasak');
    expect(r.talimatlar[0].saatler).toEqual([6]);
  });
  it('olumlu ifade: sadece salı ve perşembe gelsin', () => {
    const r = talimatAyristir(`${t2.ad} ${t2.soyad} sadece salı ve perşembe gelsin`, v);
    expect(r.talimatlar[0]).toMatchObject({ tur: 'ogretmen-bos', gunler: [0, 2, 4] });
  });
  it('saat aralıkları', () => {
    expect(saatleriBul('2-4. saatler', v)).toEqual([1, 2, 3]);
    expect(saatleriBul('öğleden sonra', v)).toEqual([5, 6]);
    expect(saatleriBul('1. ve 3. saat', v)).toEqual([0, 2]);
  });
  it('anlaşılmayan cümle uyarı verir', () => {
    expect(talimatAyristir('bugün hava çok güzel', v).uyari).toBeTruthy();
  });
  it('açıklama üretir', () => {
    const r = talimatAyristir(`${t0.ad} ${t0.soyad} pazartesi gelmesin`, v);
    expect(talimatAcikla(r.talimatlar[0], v)).toContain('Pazartesi');
  });
});

describe('talimatlarla program', () => {
  it('kesin boş saat, gün sayısı ve birlikte talimatlarına uyar', () => {
    const w = ornekVeri(4);
    const [a, b, c] = w.ogretmenler;
    w.talimatlar = [
      ...talimatAyristir(`${a.ad} ${a.soyad} pazartesi ve salı ilk iki saat boş olsun`, w).talimatlar,
      ...talimatAyristir(`${b.ad} ${b.soyad} ile ${c.ad} ${c.soyad} beraber gidip geliyorlar`, w).talimatlar,
      ...talimatAyristir('Beden eğitimi ilk saatte olmasın', w).talimatlar,
    ];
    expect(w.talimatlar).toHaveLength(3);
    const s = programOlustur(w, { sureMs: 8000, tohum: 5, mevcutuKoru: false });
    w.yerlesimler = s.yerlesimler;
    expect(s.yerlesmeyen).toEqual([]);
    expect(cakismalariBul(w).filter((x) => ['ogretmen', 'sinif', 'derslik'].includes(x.tur))).toEqual([]);
    const k = talimatKontrol(w);
    expect(k.get(w.talimatlar[0].id)).toEqual([]);
    expect(k.get(w.talimatlar[2].id)).toEqual([]);
    console.log('birlikte sorunları:', k.get(w.talimatlar[1].id));
  }, 30000);
});
