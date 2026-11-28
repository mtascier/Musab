import type { Kisit, OkulBilgisi, Sinif, Ogretmen, Ders, Derslik, VeriSeti } from './types';

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const GUNLER_TAM = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

export const RENKLER = [
  '#fde68a', '#bfdbfe', '#bbf7d0', '#fecaca', '#ddd6fe', '#fbcfe8', '#a5f3fc', '#fed7aa',
  '#d9f99d', '#c7d2fe', '#f5d0fe', '#99f6e4', '#fef08a', '#e9d5ff', '#bae6fd', '#fecdd3',
];

export const renkSec = (i: number) => RENKLER[i % RENKLER.length];

export const bosKisit = (gun: number, saat: number): Kisit =>
  Array.from({ length: gun }, () => Array.from({ length: saat }, () => false));

/** Kısıt matrisini okul gün/saat sayısına göre yeniden boyutlandırır */
export const kisitUyarla = (k: Kisit | undefined, gun: number, saat: number): Kisit =>
  Array.from({ length: gun }, (_, g) => Array.from({ length: saat }, (_, s) => !!k?.[g]?.[s]));

export const sinifAdi = (s: Pick<Sinif, 'seviye' | 'sube' | 'alan'> | undefined | null): string => {
  if (!s) return '—';
  const sev = s.seviye === 0 ? 'Ana' : `${s.seviye}`;
  return `${sev}-${s.sube}${s.alan ? ` (${s.alan})` : ''}`;
};

export const sinifKisaAdi = (s: Pick<Sinif, 'seviye' | 'sube'> | undefined | null): string =>
  s ? `${s.seviye === 0 ? 'Ana' : s.seviye}${s.sube}` : '—';

export const ogretmenAdi = (o: Pick<Ogretmen, 'ad' | 'soyad'> | undefined | null): string =>
  o ? `${o.ad} ${o.soyad}`.trim() : '—';

export const kisaAdUret = (ad: string, soyad: string): string => {
  const a = ad.trim().split(/\s+/).map((p) => p[0]?.toLocaleUpperCase('tr') ?? '').join('');
  return `${a}.${soyad.trim().toLocaleUpperCase('tr').slice(0, 5)}`;
};

export const trSirala = <T,>(arr: T[], key: (t: T) => string): T[] =>
  [...arr].sort((a, b) => key(a).localeCompare(key(b), 'tr'));

export const sinifSirala = (a: Sinif, b: Sinif) =>
  a.seviye - b.seviye || a.sube.localeCompare(b.sube, 'tr') || a.alan.localeCompare(b.alan, 'tr');

/** Bir sınıfın programda kullanabileceği saat aralığı [bas, bit) */
export const devreAraligi = (okul: OkulBilgisi, devre: Sinif['devre']): [number, number] => {
  if (!okul.ikiliOgretim || devre === 'tam') return [0, okul.gunlukDersSayisi];
  if (devre === 'sabahci') return [0, okul.sabahciDersSayisi];
  return [okul.sabahciDersSayisi, okul.gunlukDersSayisi];
};

export const normalize = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '');

export const indexle = <T extends { id: string }>(arr: T[]): Map<string, T> => new Map(arr.map((x) => [x.id, x]));

export interface Indeks {
  siniflar: Map<string, Sinif>;
  ogretmenler: Map<string, Ogretmen>;
  dersler: Map<string, Ders>;
  derslikler: Map<string, Derslik>;
  atamalar: Map<string, VeriSeti['atamalar'][number]>;
}

export const indeksOlustur = (v: VeriSeti): Indeks => ({
  siniflar: indexle(v.siniflar),
  ogretmenler: indexle(v.ogretmenler),
  dersler: indexle(v.dersler),
  derslikler: indexle(v.derslikler),
  atamalar: indexle(v.atamalar),
});

/** Blok yapısını otomatik öner: 5 → [2,2,1], 4 → [2,2], 3 → [2,1], 6 → [2,2,2] */
export const blokOner = (saat: number, gunSayisi = 5): number[] => {
  if (saat <= 0) return [];
  if (saat === 1) return [1];
  // Günde en çok bir blok olacak şekilde dağıt; gün sayısından fazlaysa 2'li bloklar
  if (saat <= 2) return [saat];
  const bloklar: number[] = [];
  let kalan = saat;
  while (kalan > 0) {
    const kalanGun = gunSayisi - bloklar.length;
    const b = kalanGun > 0 && kalan <= kalanGun ? 1 : Math.min(2, kalan);
    bloklar.push(b);
    kalan -= b;
  }
  return bloklar.sort((a, b) => b - a);
};

export const indir = (dosyaAdi: string, icerik: BlobPart, tip = 'application/octet-stream') => {
  const blob = new Blob([icerik], { type: tip });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = dosyaAdi;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const bugunISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** JS Date.getDay(): 0=Pazar. Okul gün index'ine çevirir (0=Pazartesi) */
export const tarihtenGun = (iso: string): number => {
  const d = new Date(iso + 'T12:00:00');
  return (d.getDay() + 6) % 7;
};

export const tarihFormat = (iso: string) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
};
