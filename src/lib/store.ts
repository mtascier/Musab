import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { VeriSeti } from './types';
import { bosVeri, VERI_SURUMU } from './varsayilan';
import { kisitUyarla } from './util';

interface Durum {
  veri: VeriSeti;
  gecmis: VeriSeti[];
  ileri: VeriSeti[];
  /** Veriyi değiştirir; geri alma geçmişine ekler */
  guncelle: (fn: (v: VeriSeti) => VeriSeti | void, geriAlinabilir?: boolean) => void;
  degistir: (v: VeriSeti) => void;
  geriAl: () => void;
  yinele: () => void;
  /** Sunucudan gelen veriyi uygular (geçmişe eklemez, sunucuya geri göndermez) */
  uzaktanUygula: (v: VeriSeti) => void;
}

/** Son değişiklik sunucudan mı geldi? (eşitleme döngüsünü önlemek için) */
export const esitleme = { uzaktan: false };

const kopya = <T,>(x: T): T => structuredClone(x);

/** Eski/eksik verileri güncel modele tamamlar */
export const veriDuzelt = (v: Partial<VeriSeti>): VeriSeti => {
  const b = bosVeri();
  const okul = { ...b.okul, ...(v.okul ?? {}) };
  const D = okul.gunler.length;
  const H = okul.gunlukDersSayisi;
  while (okul.dersSaatleri.length < H) okul.dersSaatleri.push({ baslangic: '', bitis: '' });
  return {
    ...b,
    ...v,
    surum: VERI_SURUMU,
    okul,
    ogretmenler: (v.ogretmenler ?? []).map((t) => ({ ...t, kisit: kisitUyarla(t.kisit, D, H) })),
    nobetYerleri: v.nobetYerleri ?? b.nobetYerleri,
    talimatlar: v.talimatlar ?? [],
    yoklamalar: v.yoklamalar ?? [],
    mesajlar: v.mesajlar ?? [],
    kayitlar: v.kayitlar ?? {},
    dersler: v.dersler?.length ? v.dersler : b.dersler,
  } as VeriSeti;
};

export const useStore = create<Durum>()(
  persist(
    (set, get) => ({
      veri: bosVeri(),
      gecmis: [],
      ileri: [],
      guncelle: (fn, geriAlinabilir = true) => {
        const once = get().veri;
        const taslak = kopya(once);
        const sonuc = fn(taslak) ?? taslak;
        set({
          veri: sonuc,
          gecmis: geriAlinabilir ? [...get().gecmis.slice(-49), once] : get().gecmis,
          ileri: geriAlinabilir ? [] : get().ileri,
        });
      },
      degistir: (v) => set({ veri: veriDuzelt(v), gecmis: [...get().gecmis.slice(-49), get().veri], ileri: [] }),
      geriAl: () => {
        const { gecmis, veri, ileri } = get();
        if (!gecmis.length) return;
        set({ veri: gecmis[gecmis.length - 1], gecmis: gecmis.slice(0, -1), ileri: [veri, ...ileri] });
      },
      uzaktanUygula: (v) => {
        esitleme.uzaktan = true;
        set({ veri: veriDuzelt(v) });
        esitleme.uzaktan = false;
      },
      yinele: () => {
        const { gecmis, veri, ileri } = get();
        if (!ileri.length) return;
        set({ veri: ileri[0], ileri: ileri.slice(1), gecmis: [...gecmis, veri] });
      },
    }),
    {
      name: 'okul-ders-programi',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ veri: s.veri }) as Partial<Durum>,
      merge: (kalici, mevcut) => ({ ...mevcut, veri: veriDuzelt((kalici as { veri?: VeriSeti })?.veri ?? {}) }),
    },
  ),
);
