/**
 * Yerel ağ sunucusu ile iletişim.
 *
 * Uygulama iki şekilde çalışır:
 *  - "yerel": sunucu yok (ör. GitHub Pages veya geliştirme); veriler tarayıcıda.
 *  - "sunucu": masaüstü programının sunucusu var; kullanıcı girişi gerekir,
 *    veriler sunucuda, tüm bilgisayarlar anlık eşitlenir.
 */
import { create } from 'zustand';
import { useStore, esitleme } from './store';
import type { VeriSeti } from './types';

export type Rol = 'yonetici' | 'idareci' | 'ogretmen';

export interface Kullanici {
  id: string;
  kullaniciAdi: string;
  adSoyad: string;
  rol: Rol;
  ogretmenId: string | null;
  aktif: boolean;
  sonGiris: string | null;
}

export const ROL_ADLARI: Record<Rol, string> = {
  yonetici: 'Yönetici (Müdür)',
  idareci: 'Müdür Yardımcısı',
  ogretmen: 'Öğretmen',
};

interface OturumDurumu {
  mod: 'bilinmiyor' | 'yerel' | 'sunucu';
  kurulum: boolean;
  kullanici: Kullanici | null;
  baglanti: 'bagli' | 'kopuk' | 'kaydediliyor';
  adresler: { ad: string; adres: string }[];
  bildirim: string | null;
  sonGuncelleyen: string | null;
}

export const useOturum = create<OturumDurumu>(() => ({
  mod: 'bilinmiyor',
  kurulum: false,
  kullanici: null,
  baglanti: 'bagli',
  adresler: [],
  bildirim: null,
  sonGuncelleyen: null,
}));

export class ApiHatasi extends Error {
  durum: number;
  govde: Record<string, unknown>;
  constructor(durum: number, govde: Record<string, unknown>) {
    super(String(govde.hata ?? `Hata ${durum}`));
    this.durum = durum;
    this.govde = govde;
  }
}

export async function api<T = Record<string, unknown>>(yol: string, secenek: { yontem?: string; govde?: unknown } = {}): Promise<T> {
  const r = await fetch(yol, {
    method: secenek.yontem ?? (secenek.govde !== undefined ? 'POST' : 'GET'),
    headers: secenek.govde !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: secenek.govde !== undefined ? JSON.stringify(secenek.govde) : undefined,
    credentials: 'same-origin',
  });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) {
    if (r.status === 401 && yol !== '/api/giris') useOturum.setState({ kullanici: null });
    throw new ApiHatasi(r.status, j);
  }
  return j as T;
}

/** Uygulama açılırken: sunucu var mı, giriş yapılmış mı? */
export async function baslangicKontrol(): Promise<void> {
  try {
    const kontrol = new AbortController();
    const zaman = setTimeout(() => kontrol.abort(), 2500);
    const r = await fetch('/api/durum', { signal: kontrol.signal, credentials: 'same-origin' });
    clearTimeout(zaman);
    if (!r.ok) throw new Error();
    const d = await r.json();
    if (!d.sunucu) throw new Error();
    useOturum.setState({ mod: 'sunucu', kurulum: !!d.kurulum, adresler: d.adresler ?? [] });
    if (d.girisli) {
      const ben = await api<{ kullanici: Kullanici }>('/api/ben');
      await girisSonrasi(ben.kullanici);
    }
  } catch {
    useOturum.setState({ mod: 'yerel' });
  }
}

let sunucuSurumu = 0;
let olayKaynagi: EventSource | null = null;
let gonderZamanlayici: ReturnType<typeof setTimeout> | null = null;
let gonderiliyor = false;
let bekleyenVar = false;
const istemciId = Math.random().toString(36).slice(2);

async function sunucudanYukle() {
  const d = await api<{ surum: number; veri: VeriSeti | null; guncelleyen: string | null }>('/api/veri');
  sunucuSurumu = d.surum;
  if (d.veri) useStore.getState().uzaktanUygula(d.veri);
  useOturum.setState({ sonGuncelleyen: d.guncelleyen });
  return d;
}

async function gonder() {
  if (gonderiliyor) { bekleyenVar = true; return; }
  const k = useOturum.getState().kullanici;
  if (!k || k.rol === 'ogretmen') return;
  gonderiliyor = true;
  bekleyenVar = false;
  useOturum.setState({ baglanti: 'kaydediliyor' });
  try {
    const d = await api<{ surum: number }>('/api/veri', { yontem: 'PUT', govde: { tabanSurum: sunucuSurumu, veri: useStore.getState().veri, istemci: istemciId } });
    sunucuSurumu = d.surum;
    useOturum.setState({ baglanti: 'bagli' });
  } catch (e) {
    if (e instanceof ApiHatasi && e.durum === 409) {
      // Başka bir bilgisayar araya girdi: en güncel veriyi al
      sunucuSurumu = Number(e.govde.surum);
      if (e.govde.veri) useStore.getState().uzaktanUygula(e.govde.veri as VeriSeti);
      useOturum.setState({ baglanti: 'bagli', bildirim: `Veriler ${e.govde.guncelleyen ?? 'başka bir kullanıcı'} tarafından aynı anda değiştirildi. En güncel hâli yüklendi; son değişikliğinizi kontrol edip gerekirse tekrar yapın.` });
    } else {
      useOturum.setState({ baglanti: 'kopuk' });
      bekleyenVar = true;
      setTimeout(() => bekleyenVar && gonder(), 5000);
    }
  } finally {
    gonderiliyor = false;
    if (bekleyenVar) gonder();
  }
}

function olaylariDinle() {
  olayKaynagi?.close();
  const es = new EventSource('/api/olaylar', { withCredentials: true });
  es.addEventListener('veri', (e) => {
    const d = JSON.parse((e as MessageEvent).data) as { surum: number; guncelleyen: string; istemci: string | null };
    if (d.istemci === istemciId || d.surum <= sunucuSurumu) return;
    if (gonderiliyor || gonderZamanlayici) return; // kendi kaydımız bitince çakışma kontrolü yapılır
    sunucudanYukle().then(() => useOturum.setState({ sonGuncelleyen: d.guncelleyen }));
  });
  es.addEventListener('merhaba', (e) => {
    const d = JSON.parse((e as MessageEvent).data) as { surum: number };
    useOturum.setState({ baglanti: 'bagli' });
    if (d.surum > sunucuSurumu && !gonderZamanlayici) sunucudanYukle();
  });
  es.onerror = () => useOturum.setState({ baglanti: 'kopuk' });
  olayKaynagi = es;
}

let abonelik: (() => void) | null = null;

export async function girisSonrasi(k: Kullanici) {
  useOturum.setState({ kullanici: k, kurulum: false });
  const d = await sunucudanYukle();
  // Sunucuda henüz veri yoksa ve bu bilgisayarda varsa onu gönder
  if (!d.veri && k.rol !== 'ogretmen') await gonder();
  olaylariDinle();
  abonelik?.();
  abonelik = useStore.subscribe((s, once) => {
    if (s.veri === once.veri || esitleme.uzaktan) return;
    if (gonderZamanlayici) clearTimeout(gonderZamanlayici);
    gonderZamanlayici = setTimeout(() => { gonderZamanlayici = null; gonder(); }, 500);
  });
}

export async function girisYap(kullaniciAdi: string, sifre: string) {
  const d = await api<{ kullanici: Kullanici }>('/api/giris', { govde: { kullaniciAdi, sifre } });
  await girisSonrasi(d.kullanici);
}

export async function kurulumYap(kullaniciAdi: string, adSoyad: string, sifre: string) {
  // Bu bilgisayarda önceden girilmiş veri varsa sunucuya taşınır
  const yerel = useStore.getState().veri;
  const veriVar = yerel.ogretmenler.length || yerel.siniflar.length;
  const d = await api<{ kullanici: Kullanici }>('/api/kurulum', { govde: { kullaniciAdi, adSoyad, sifre, veri: veriVar ? yerel : undefined } });
  await girisSonrasi(d.kullanici);
}

export async function cikisYap() {
  try { await api('/api/cikis', { yontem: 'POST' }); } catch { /* yok say */ }
  olayKaynagi?.close();
  abonelik?.();
  abonelik = null;
  useOturum.setState({ kullanici: null });
}

/** Öğretmen rolü tüm veriyi değiştiremez; yoklama ayrı uçtan gönderilir */
export async function yoklamaGonder(yoklama: unknown) {
  await api<{ surum: number }>('/api/yoklama', { govde: { yoklama, istemci: istemciId } });
  await sunucudanYukle();
}

export const yetkili = (...roller: Rol[]) => {
  const { mod, kullanici } = useOturum.getState();
  if (mod !== 'sunucu') return true;
  return !!kullanici && roller.includes(kullanici.rol);
};
