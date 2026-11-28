import { describe, expect, it } from 'vitest';
import { komutAyristir, islemUygula, zamanCiftleri } from './komut';
import { ornekVeri } from './ornek';
import { programOlustur } from './scheduler';
import { cakismalariBul } from './analiz';

const v = ornekVeri(2);
v.yerlesimler = programOlustur(v, { sureMs: 2500, tohum: 3, mevcutuKoru: false }).yerlesimler;
const [t0, t1] = v.ogretmenler;

const tek = (metin: string) => {
  const r = komutAyristir(metin, v);
  expect(r.anlasilmayan).toEqual([]);
  expect(r.islemler).toHaveLength(1);
  return r.islemler[0];
};

describe('komut ayrıştırıcı', () => {
  it('zaman çiftleri', () => {
    expect(zamanCiftleri('pazartesi 3. saat ile salı 5. saati', v.okul.gunler)).toEqual([{ gun: 0, saat: 2 }, { gun: 1, saat: 4 }]);
  });
  it('yer değiştirme', () => {
    expect(tek('5-A pazartesi 3. saat ile salı 5. saati değiştir')).toMatchObject({ tur: 'ders-tasi', gun: 0, saat: 2, hedefGun: 1, hedefSaat: 4 });
  });
  it('taşıma', () => {
    expect(tek("5-A'nın çarşamba 2. saatteki dersini cuma 6. saate al")).toMatchObject({ tur: 'ders-tasi', gun: 2, saat: 1, hedefGun: 4, hedefSaat: 5 });
  });
  it('zil saati', () => {
    expect(tek('1. ders 08:20-09:00 olsun')).toEqual({ tur: 'zil', saat: 0, baslangic: '08:20', bitis: '09:00' });
  });
  it('zil çizelgesi', () => {
    expect(tek('İlk ders 08:30, ders 40 dakika, teneffüs 10 dakika, öğle arası 5. dersten sonra 45 dakika')).toEqual({ tur: 'zil-cizelgesi', ilk: '08:30', sure: 40, teneffus: 10, ogleSonra: 5, ogleSure: 45 });
  });
  it('günlük ders sayısı', () => {
    expect(tek('Günlük ders sayısı 8 olsun')).toEqual({ tur: 'gunluk-ders-sayisi', sayi: 8 });
  });
  it('öğretmen ekle', () => {
    expect(tek('Zeynep Arslan matematik öğretmeni olarak ekle')).toMatchObject({ tur: 'ogretmen-ekle', ad: 'Zeynep', soyad: 'ARSLAN' });
  });
  it('ders ata', () => {
    expect(tek(`5-A matematiğini ${t1.ad} ${t1.soyad} versin`)).toMatchObject({ tur: 'ders-ata', ogretmenId: t1.id });
  });
  it('haftalık saat', () => {
    expect(tek('5-A matematik haftada 6 saat olsun')).toMatchObject({ tur: 'ders-ata', saat: 6 });
  });
  it('öğretmen değiştir', () => {
    expect(tek(`5-A'da ${t0.ad} ${t0.soyad} yerine ${t1.ad} ${t1.soyad} girsin`)).toMatchObject({ tur: 'ogretmen-degistir', eskiId: t0.id, yeniId: t1.id });
  });
  it('nöbet', () => {
    expect(tek(`${t0.ad} ${t0.soyad} salı bahçe nöbetçisi olsun`)).toMatchObject({ tur: 'nobet', ogretmenId: t0.id, gun: 1, yer: 'Bahçe' });
  });
  it('şube ekle', () => {
    expect(tek('7-D şubesi ekle')).toMatchObject({ tur: 'sube-ekle', seviye: 7, sube: 'D' });
  });
  it('kural cümlesi talimata gider', () => {
    expect(tek(`${t0.ad} ${t0.soyad} cuma günü gelmesin`)).toMatchObject({ tur: 'talimat' });
  });
  it('program oluştur', () => {
    expect(tek('Programı yeniden oluştur')).toEqual({ tur: 'program-olustur' });
  });
});

describe('komut uygulama', () => {
  it('yer değiştirme çakışma yaratmadan uygulanır (aynı uzunluktaki dersler)', () => {
    const w = structuredClone(v);
    const sinif = w.siniflar[0];
    // aynı şubede 1 saatlik iki ders bul
    const tekler = w.yerlesimler.filter((y) => y.uzunluk === 1 && w.atamalar.find((a) => a.id === y.atamaId)?.sinifId === sinif.id);
    const [a, b] = tekler;
    const r = komutAyristir(`${sinif.seviye}-${sinif.sube} ${w.okul.gunler[a.gun]} ${a.saat + 1}. saat ile ${w.okul.gunler[b.gun]} ${b.saat + 1}. saati değiştir`, w);
    const onceA = { ...a };
    islemUygula(w, r.islemler[0]);
    expect([a.gun, a.saat]).toEqual([onceA.gun === a.gun && onceA.saat === a.saat ? -1 : a.gun, a.saat]);
    expect(cakismalariBul(w).filter((c) => c.tur === 'sinif')).toEqual([]);
  });
  it('zil çizelgesi saatleri hesaplar', () => {
    const w = structuredClone(v);
    islemUygula(w, { tur: 'zil-cizelgesi', ilk: '08:30', sure: 40, teneffus: 10, ogleSonra: 5, ogleSure: 45 });
    expect(w.okul.dersSaatleri[0]).toEqual({ baslangic: '08:30', bitis: '09:10' });
    expect(w.okul.dersSaatleri[1]).toEqual({ baslangic: '09:20', bitis: '10:00' });
    expect(w.okul.dersSaatleri[5].baslangic).toBe('13:15');
  });
});
