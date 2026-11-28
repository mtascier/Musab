/** Mesaj (SMS / WhatsApp) yardımcıları */
import type { VeriSeti, Yoklama } from './types';
import { ogretmenAdi, sinifAdi, tarihFormat, uid } from './util';
import { api, useOturum } from './sunucu';

export interface Alici {
  ad: string;
  no: string;
  degerler: Record<string, string>;
}

export const SABLONLAR: { ad: string; hedef: 'veli' | 'ogretmen' | 'devamsiz'; metin: string }[] = [
  { ad: 'Devamsızlık bildirimi', hedef: 'devamsiz', metin: 'Sayın {veli}, öğrenciniz {ogrenci} ({sinif}) {tarih} tarihinde {saatler} okula gelmemiştir. Bilgilerinize. {okul}' },
  { ad: 'Veli toplantısı', hedef: 'veli', metin: 'Sayın {veli}, {tarih} günü saat 15.00\'te okulumuzda veli toplantısı yapılacaktır. Katılımınızı rica ederiz. {okul}' },
  { ad: 'Genel duyuru (veli)', hedef: 'veli', metin: 'Sayın {veli}, ' },
  { ad: 'Öğretmenlere duyuru', hedef: 'ogretmen', metin: 'Sayın {ogretmen}, ' },
  { ad: 'Nöbet hatırlatma', hedef: 'ogretmen', metin: 'Sayın {ogretmen}, yarın ({tarih}) {nobet} nöbetçisisiniz. {okul}' },
];

export const DEGISKENLER: Record<string, string> = {
  '{veli}': 'Veli adı',
  '{ogrenci}': 'Öğrenci adı',
  '{sinif}': 'Şube',
  '{tarih}': 'Tarih',
  '{saatler}': 'Gelmediği saatler',
  '{ogretmen}': 'Öğretmen adı',
  '{nobet}': 'Nöbet yeri',
  '{okul}': 'Okul adı',
};

export const doldur = (metin: string, d: Record<string, string>) => metin.replace(/\{(\w+)\}/g, (_, k) => d[k] ?? '');

export const telefonDuzelt = (no: string) => {
  const r = no.replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '');
  return r.length === 10 && r.startsWith('5') ? r : '';
};

/** SMS adedi (Türkçe karakterli mesajlar için yaklaşık) */
export const smsAdedi = (metin: string) => (metin.length <= 155 ? 1 : Math.ceil(metin.length / 150));

export function veliAlicilari(v: VeriSeti, sinifIds: string[] | null): Alici[] {
  return v.ogrenciler
    .filter((o) => (!sinifIds || sinifIds.includes(o.sinifId ?? '')) && telefonDuzelt(o.veliTel))
    .map((o) => ({
      ad: o.veliAd || `${o.ad} ${o.soyad} velisi`,
      no: telefonDuzelt(o.veliTel),
      degerler: { veli: o.veliAd || 'Veli', ogrenci: `${o.ad} ${o.soyad}`, sinif: sinifAdi(v.siniflar.find((s) => s.id === o.sinifId)), okul: v.okul.ad },
    }));
}

export function ogretmenAlicilari(v: VeriSeti, ids: string[] | null): Alici[] {
  return v.ogretmenler
    .filter((t) => (!ids || ids.includes(t.id)) && telefonDuzelt(t.telefon))
    .map((t) => ({ ad: ogretmenAdi(t), no: telefonDuzelt(t.telefon), degerler: { ogretmen: ogretmenAdi(t), okul: v.okul.ad } }));
}

/** Belli bir günde gelmeyen öğrencilerin velileri (izinliler hariç) */
export function devamsizVelileri(v: VeriSeti, tarih: string): Alici[] {
  const gun = v.yoklamalar.filter((y) => y.tarih === tarih);
  const saatler = new Map<string, number[]>();
  for (const y of gun) for (const id of y.yoklar) saatler.set(id, [...(saatler.get(id) ?? []), y.saat]);
  const out: Alici[] = [];
  for (const [id, s] of saatler) {
    const o = v.ogrenciler.find((x) => x.id === id);
    if (!o || !telefonDuzelt(o.veliTel)) continue;
    const sirali = [...new Set(s)].sort((a, b) => a - b);
    out.push({
      ad: o.veliAd || `${o.ad} ${o.soyad} velisi`,
      no: telefonDuzelt(o.veliTel),
      degerler: { ogrenciId: o.id, veli: o.veliAd || 'Veli', ogrenci: `${o.ad} ${o.soyad}`, sinif: sinifAdi(v.siniflar.find((x) => x.id === o.sinifId)), tarih: tarihFormat(tarih), saatler: `${sirali.map((x) => x + 1).join(', ')}. ders saatlerinde`, okul: v.okul.ad },
    });
  }
  return out;
}

export const waLink = (no: string, metin: string) => `https://wa.me/90${no}?text=${encodeURIComponent(metin)}`;

export async function smsGonder(mesajlar: { no: string; msg: string }[]): Promise<{ basarili: boolean; hata?: string; yanit?: unknown }> {
  if (useOturum.getState().mod !== 'sunucu') return { basarili: false, hata: 'SMS göndermek için masaüstü programı (sunucu) gerekir.' };
  return api('/api/sms', { govde: { mesajlar } });
}

export const mesajKaydi = (konu: string, metin: string, kanal: 'sms' | 'whatsapp' | 'liste', alicilar: Alici[], durum: string) => ({
  id: uid(),
  zaman: new Date().toISOString(),
  kanal,
  konu,
  metin,
  alicilar: alicilar.map((a) => ({ ad: a.ad, no: a.no })),
  durum,
  gonderen: useOturum.getState().kullanici?.adSoyad,
});

// ---------------------------------------------------------------------------
// Devamsızlık hesapları (e-Okul'a giriş için)
// ---------------------------------------------------------------------------

export interface GunlukDevamsizlik {
  tarih: string;
  ogrenciId: string;
  sinifId: string;
  saatler: number[]; // gelmediği ders saatleri
  izinliSaatler: number[];
  dersSayisi: number; // o gün şubenin ders saati
  durum: 'Tam gün' | 'Yarım gün' | 'Ders saati';
  ozurlu: boolean;
}

/** Bir şubenin belli bir gündeki ders saati sayısı */
export function gunDersSayisi(v: VeriSeti, sinifId: string, tarih: string): number {
  const gun = (new Date(tarih + 'T12:00:00').getDay() + 6) % 7;
  const saatler = new Set<number>();
  for (const y of v.yerlesimler) {
    const a = v.atamalar.find((x) => x.id === y.atamaId);
    if (a?.sinifId === sinifId && y.gun === gun) for (let q = 0; q < y.uzunluk; q++) saatler.add(y.saat + q);
  }
  return saatler.size || v.okul.gunlukDersSayisi;
}

export function devamsizlikHesapla(v: VeriSeti, bas: string, bit: string): GunlukDevamsizlik[] {
  const kayitlar = v.yoklamalar.filter((y) => y.tarih >= bas && y.tarih <= bit);
  const anahtar = new Map<string, { y: Yoklama[]; ogr: string }>();
  for (const y of kayitlar) {
    for (const id of [...y.yoklar, ...y.izinli]) {
      const k = `${y.tarih}|${id}`;
      const e = anahtar.get(k) ?? { y: [], ogr: id };
      e.y.push(y);
      anahtar.set(k, e);
    }
  }
  const out: GunlukDevamsizlik[] = [];
  for (const [k, e] of anahtar) {
    const tarih = k.split('|')[0];
    const saatler = e.y.filter((y) => y.yoklar.includes(e.ogr)).map((y) => y.saat);
    const izinliSaatler = e.y.filter((y) => y.izinli.includes(e.ogr)).map((y) => y.saat);
    const sinifId = e.y[0].sinifId;
    const toplam = gunDersSayisi(v, sinifId, tarih);
    const gelmedi = new Set([...saatler, ...izinliSaatler]).size;
    out.push({
      tarih, ogrenciId: e.ogr, sinifId, saatler: [...new Set(saatler)].sort((a, b) => a - b), izinliSaatler: [...new Set(izinliSaatler)].sort((a, b) => a - b), dersSayisi: toplam,
      durum: gelmedi >= toplam ? 'Tam gün' : gelmedi * 2 >= toplam ? 'Yarım gün' : 'Ders saati',
      ozurlu: izinliSaatler.length > 0 && saatler.length === 0,
    });
  }
  return out.sort((a, b) => a.tarih.localeCompare(b.tarih));
}

export const gunDegeri = (d: GunlukDevamsizlik) => (d.durum === 'Tam gün' ? 1 : d.durum === 'Yarım gün' ? 0.5 : 0);
