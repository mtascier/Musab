import { Fragment, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import type { VeriSeti } from '../lib/types';
import { hucreHaritasi, yeniYerKontrol } from '../lib/analiz';
import { devreAraligi, indeksOlustur, ogretmenAdi, sinifKisaAdi } from '../lib/util';

export type GorunumTuru = 'sinif' | 'ogretmen' | 'derslik';

/** Sürüklenen öğe: programdaki bir yerleşim ya da henüz yerleşmemiş bir blok */
export type Surukle = { tur: 'yerlesim'; index: number } | { tur: 'yeni'; atamaId: string; uzunluk: number };

interface Props {
  veri: VeriSeti;
  tur: GorunumTuru;
  id: string;
  duzenle?: boolean;
  surukle?: Surukle | null;
  setSurukle?: (s: Surukle | null) => void;
  birak?: (s: Surukle, gun: number, saat: number, sorunlar: string[]) => void;
  tikla?: (yerlesimIndex: number) => void;
  secili?: number | null;
  cakisanHucreler?: Set<string>;
}

export function ProgramIzgara({ veri, tur, id, duzenle, surukle, setSurukle, birak, tikla, secili, cakisanHucreler }: Props) {
  const idx = useMemo(() => indeksOlustur(veri), [veri]);
  const harita = useMemo(() => hucreHaritasi(veri)[tur], [veri, tur]);
  const { okul } = veri;
  const D = okul.gunler.length;
  const H = okul.gunlukDersSayisi;
  const [hedef, setHedef] = useState<string | null>(null);

  // Görünümdeki sınıfın devresi / öğretmenin kısıtları
  const sinif = tur === 'sinif' ? idx.siniflar.get(id) : undefined;
  const ogretmen = tur === 'ogretmen' ? idx.ogretmenler.get(id) : undefined;
  const [bas, bit] = sinif ? devreAraligi(okul, sinif.devre) : [0, H];

  // Sürükleme sırasında her hücre için uygunluk
  const uygunluk = useMemo(() => {
    if (!surukle) return null;
    const m = new Map<string, string[]>();
    const atamaId = surukle.tur === 'yerlesim' ? veri.yerlesimler[surukle.index]?.atamaId : surukle.atamaId;
    const uzunluk = surukle.tur === 'yerlesim' ? veri.yerlesimler[surukle.index]?.uzunluk : surukle.uzunluk;
    if (!atamaId) return null;
    const haric = surukle.tur === 'yerlesim' ? surukle.index : -1;
    for (let g = 0; g < D; g++) for (let s = 0; s < H; s++) m.set(`${g}|${s}`, yeniYerKontrol(veri, atamaId, uzunluk, g, s, haric));
    return m;
  }, [surukle, veri, D, H]);

  const satirlar = [];
  // rowSpan için: bloğun ilk saatinde hücre çizilir, devamında atlanır
  const atla = new Set<string>();
  for (let s = 0; s < H; s++) {
    const d = okul.dersSaatleri[s];
    satirlar.push(
      <tr key={s}>
        <th className="saat">
          {s + 1}. Ders
          {d?.baslangic && <small>{d.baslangic}–{d.bitis}</small>}
        </th>
        {Array.from({ length: D }, (_, g) => {
          const k = `${g}|${s}`;
          if (atla.has(k)) return null;
          const icerik = harita.get(`${id}|${g}|${s}`) ?? [];
          const h = icerik[0];
          const ogleSinir = okul.ogleArasiSonrasi > 0 && s === okul.ogleArasiSonrasi;
          const yasak = s < bas || s >= bit || !!ogretmen?.kisit?.[g]?.[s];
          let span = 1;
          if (h && h.ilkSaat && icerik.length === 1) {
            span = Math.min(h.yerlesim.uzunluk, H - s);
            // ara saatlerde başka bir ders yoksa birleştir
            for (let q = 1; q < span; q++) {
              const sonraki = harita.get(`${id}|${g}|${s + q}`) ?? [];
              if (sonraki.length !== 1 || sonraki[0].yerlesimIndex !== h.yerlesimIndex || (okul.ogleArasiSonrasi > 0 && s + q === okul.ogleArasiSonrasi)) {
                span = q;
                break;
              }
            }
            for (let q = 1; q < span; q++) atla.add(`${g}|${s + q}`);
          }
          const sorun = uygunluk?.get(k);
          const sinifCls = [
            'hucre',
            h ? 'dolu' : '',
            !h && yasak ? 'yasak' : '',
            sorun ? (sorun.length ? 'uygunsuz' : 'uygun') : '',
            hedef === k && sorun ? (sorun.length ? 'uygunsuz' : 'uygun') : '',
            icerik.length > 1 || cakisanHucreler?.has(`${g}|${s}`) ? 'cakisma' : '',
            h && secili === h.yerlesimIndex ? 'secili' : '',
          ].join(' ');
          const ders = h ? idx.dersler.get(h.atama.dersId) : undefined;
          let alt = '';
          if (h) {
            if (tur === 'sinif') alt = idx.ogretmenler.get(h.atama.ogretmenId ?? '')?.kisaAd || ogretmenAdi(idx.ogretmenler.get(h.atama.ogretmenId ?? ''));
            else alt = sinifKisaAdi(idx.siniflar.get(h.atama.sinifId));
          }
          const oda = h?.yerlesim.derslikId ? idx.derslikler.get(h.yerlesim.derslikId) : undefined;
          return (
            <td key={g} rowSpan={span} className={ogleSinir ? 'ogle-sonra' : undefined} style={{ height: 52 * span }}>
              <div
                className={sinifCls}
                style={h ? { background: ders?.renk } : undefined}
                draggable={!!(duzenle && h)}
                title={sorun?.length ? sorun.join('\n') : h ? `${ders?.ad}\n${ogretmenAdi(idx.ogretmenler.get(h.atama.ogretmenId ?? ''))}${oda ? `\n${oda.ad}` : ''}${icerik.length > 1 ? `\n⚠ ${icerik.length} ders çakışıyor` : ''}` : ''}
                onDragStart={(e) => {
                  if (!h) return;
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(h.yerlesimIndex));
                  setTimeout(() => setSurukle?.({ tur: 'yerlesim', index: h.yerlesimIndex }), 0);
                }}
                onDragEnd={() => { setSurukle?.(null); setHedef(null); }}
                onDragOver={(e) => { if (duzenle && surukle) { e.preventDefault(); setHedef(k); } }}
                onDragLeave={() => setHedef((x) => (x === k ? null : x))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (surukle && birak) birak(surukle, g, s, uygunluk?.get(k) ?? []);
                  setSurukle?.(null);
                  setHedef(null);
                }}
                onClick={() => h && tikla?.(h.yerlesimIndex)}
              >
                {h && (
                  <>
                    <span className="d">{ders && (ders.ad.length <= 18 || span > 1) ? ders.ad : ders?.kisaAd}</span>
                    <span className="k">{alt}</span>
                    {oda && tur !== 'derslik' && oda.tur !== 'normal' && <span className="k soluk">{oda.ad}</span>}
                    {h.yerlesim.kilitli && <Lock size={11} className="kilit" />}
                  </>
                )}
              </div>
            </td>
          );
        })}
      </tr>,
    );
  }

  return (
    <table className="program">
      <thead>
        <tr>
          <th className="saat">Saat</th>
          {okul.gunler.map((g) => (
            <th key={g}>{g}</th>
          ))}
        </tr>
      </thead>
      <tbody>{satirlar.map((r, i) => <Fragment key={i}>{r}</Fragment>)}</tbody>
    </table>
  );
}
