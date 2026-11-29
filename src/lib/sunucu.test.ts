import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { baslat } = require('../../electron/sunucu.cjs');

let kapat: () => Promise<void>;
let url = '';
const klasor = mkdtempSync(join(tmpdir(), 'okul-test-'));

const istek = async (yol: string, secenek: { yontem?: string; govde?: unknown; cerez?: string } = {}) => {
  const r = await fetch(url + yol, {
    method: secenek.yontem ?? (secenek.govde ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(secenek.cerez ? { Cookie: secenek.cerez } : {}) },
    body: secenek.govde ? JSON.stringify(secenek.govde) : undefined,
  });
  const cerez = (r.headers.get('set-cookie') ?? '').split(';')[0];
  return { durum: r.status, govde: (await r.json().catch(() => ({}))) as Record<string, any>, cerez };
};

beforeAll(async () => {
  const s = await baslat({ port: 0, veriKlasoru: klasor, statikKlasor: klasor, host: '127.0.0.1', gunluk: () => {} });
  url = `http://127.0.0.1:${s.sunucu.address().port}`;
  kapat = s.kapat;
});
afterAll(async () => { await kapat(); rmSync(klasor, { recursive: true, force: true }); });

describe('yerel ağ sunucusu', () => {
  let yonetici = '';
  let ogretmen = '';
  it('ilk kurulumda yönetici hesabı açılır, ikinci kurulum reddedilir', async () => {
    expect((await istek('/api/durum')).govde.kurulum).toBe(true);
    const r = await istek('/api/kurulum', { govde: { kullaniciAdi: 'Mudur', adSoyad: 'Müdür', sifre: 'gizli123', veri: { siniflar: [], atamalar: [{ id: 'a1', ogretmenId: 't1', sinifId: 's1' }, { id: 'a2', ogretmenId: 't2', sinifId: 's1' }] } } });
    expect(r.durum).toBe(200);
    expect(r.govde.kullanici.rol).toBe('yonetici');
    yonetici = r.cerez;
    expect((await istek('/api/kurulum', { govde: { kullaniciAdi: 'x', sifre: 'gizli123' } })).durum).toBe(403);
  });
  it('girişsiz veri okunamaz; yanlış şifre reddedilir', async () => {
    expect((await istek('/api/veri')).durum).toBe(401);
    expect((await istek('/api/giris', { govde: { kullaniciAdi: 'mudur', sifre: 'yanlis' } })).durum).toBe(401);
    expect((await istek('/api/giris', { govde: { kullaniciAdi: 'MUDUR', sifre: 'gizli123' } })).durum).toBe(200);
  });
  it('aynı anda değişiklikte çakışma koruması (409) çalışır', async () => {
    const v = await istek('/api/veri', { cerez: yonetici });
    const surum = v.govde.surum;
    expect((await istek('/api/veri', { yontem: 'PUT', cerez: yonetici, govde: { tabanSurum: surum, veri: { ...v.govde.veri, not: 1 } } })).durum).toBe(200);
    const eski = await istek('/api/veri', { yontem: 'PUT', cerez: yonetici, govde: { tabanSurum: surum, veri: { ...v.govde.veri, not: 2 } } });
    expect(eski.durum).toBe(409);
    expect(eski.govde.veri.not).toBe(1);
  });
  it('öğretmen tüm veriyi değiştiremez, sadece kendi dersinin yoklamasını gönderir', async () => {
    expect((await istek('/api/yonetim/kullanicilar', { cerez: yonetici, govde: { kullaniciAdi: 'ogr', adSoyad: 'Öğretmen', rol: 'ogretmen', ogretmenId: 't1', sifre: 'ogr12345' } })).durum).toBe(200);
    ogretmen = (await istek('/api/giris', { govde: { kullaniciAdi: 'ogr', sifre: 'ogr12345' } })).cerez;
    const v = await istek('/api/veri', { cerez: ogretmen });
    expect((await istek('/api/veri', { yontem: 'PUT', cerez: ogretmen, govde: { tabanSurum: v.govde.surum, veri: {} } })).durum).toBe(403);
    expect((await istek('/api/yonetim/kullanicilar', { cerez: ogretmen })).durum).toBe(403);
    const yoklama = { sinifId: 's1', tarih: '2026-12-01', saat: 0, yoklar: ['o1'], izinli: [], gec: [] };
    expect((await istek('/api/yoklama', { cerez: ogretmen, govde: { yoklama: { ...yoklama, atamaId: 'a1' } } })).durum).toBe(200);
    expect((await istek('/api/yoklama', { cerez: ogretmen, govde: { yoklama: { ...yoklama, atamaId: 'a2' } } })).durum).toBe(403);
    // kendi dersi ama başka şube
    expect((await istek('/api/yoklama', { cerez: ogretmen, govde: { yoklama: { ...yoklama, sinifId: 's9', atamaId: 'a1' } } })).durum).toBe(403);
  });
  it('şifre sıfırlanınca kullanıcının diğer oturumları kapanır', async () => {
    const liste = await istek('/api/yonetim/kullanicilar', { cerez: yonetici });
    const id = liste.govde.kullanicilar.find((k: { kullaniciAdi: string }) => k.kullaniciAdi === 'ogr').id;
    await istek(`/api/yonetim/kullanicilar/${id}`, { yontem: 'PUT', cerez: yonetici, govde: { sifre: 'yeni12345' } });
    expect((await istek('/api/ben', { cerez: ogretmen })).durum).toBe(401);
  });
  it('süreli destek hesabı açılır ve kapatılınca giriş yapamaz', async () => {
    const d = await istek('/api/yonetim/destek', { cerez: yonetici, govde: { saat: 2 } });
    expect(d.govde.kullaniciAdi).toBe('destek');
    expect((await istek('/api/giris', { govde: { kullaniciAdi: 'destek', sifre: d.govde.sifre } })).durum).toBe(200);
    await istek('/api/yonetim/destek', { yontem: 'DELETE', cerez: yonetici });
    expect((await istek('/api/giris', { govde: { kullaniciAdi: 'destek', sifre: d.govde.sifre } })).durum).toBe(401);
  });
  it('başka siteden gelen istek (CSRF) reddedilir', async () => {
    const r = await fetch(url + '/api/cikis', { method: 'POST', headers: { Origin: 'http://kotu.site', Cookie: yonetici } });
    expect(r.status).toBe(403);
  });
});
