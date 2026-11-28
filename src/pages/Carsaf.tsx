import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { useStore } from '../lib/store';
import { hucreHaritasi } from '../lib/analiz';
import { YazdirBaslik } from '../components/ortak';
import { indeksOlustur, ogretmenAdi, sinifAdi, sinifKisaAdi, sinifSirala, trSirala } from '../lib/util';

/** Okul geneli "çarşaf" liste: tüm şubeler / öğretmenler tek tabloda */
export default function Carsaf() {
  const veri = useStore((s) => s.veri);
  const [tur, setTur] = useState<'sinif' | 'ogretmen'>('sinif');
  const idx = useMemo(() => indeksOlustur(veri), [veri]);
  const harita = useMemo(() => hucreHaritasi(veri), [veri]);
  const { gunler, gunlukDersSayisi: H } = veri.okul;
  const satirlar =
    tur === 'sinif'
      ? [...veri.siniflar].sort(sinifSirala).map((s) => ({ id: s.id, ad: sinifAdi(s), alt: '' }))
      : trSirala(veri.ogretmenler, (t) => `${t.brans} ${t.ad} ${t.soyad}`).map((t) => ({ id: t.id, ad: `${ogretmenAdi(t)}`, alt: t.brans }));

  return (
    <div className="kart">
      <div className="araclar">
        <div className="sekmeler" style={{ margin: 0, border: 0 }}>
          <button className={tur === 'sinif' ? 'aktif' : ''} onClick={() => setTur('sinif')}>Şubeler</button>
          <button className={tur === 'ogretmen' ? 'aktif' : ''} onClick={() => setTur('ogretmen')}>Öğretmenler</button>
        </div>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => window.print()}><Printer size={15} /> Yazdır (A4 yatay)</button>
      </div>
      <YazdirBaslik ust={`${veri.okul.ad} — Okul Geneli ${tur === 'sinif' ? 'Şube' : 'Öğretmen'} Ders Programı (Çarşaf Liste)`} alt={`${veri.okul.egitimYili} Eğitim-Öğretim Yılı ${veri.okul.donem}. Dönem`} />
      <div className="tablo-kap" style={{ maxHeight: '75vh' }}>
        <table className="program" style={{ fontSize: 10, minWidth: 60 + gunler.length * H * 34 }}>
          <thead>
            <tr>
              <th rowSpan={2} style={{ width: 110, position: 'sticky', left: 0, zIndex: 2 }}>{tur === 'sinif' ? 'Şube' : 'Öğretmen'}</th>
              {gunler.map((g) => <th key={g} colSpan={H}>{g}</th>)}
            </tr>
            <tr>
              {gunler.map((g) => Array.from({ length: H }, (_, s) => <th key={`${g}${s}`} style={{ fontWeight: 400 }}>{s + 1}</th>))}
            </tr>
          </thead>
          <tbody>
            {satirlar.map((r) => (
              <tr key={r.id}>
                <th style={{ textAlign: 'left', position: 'sticky', left: 0, background: '#f1f5f9', zIndex: 1 }}>
                  {r.ad}
                  {r.alt && <small style={{ display: 'block', fontWeight: 400, color: '#6b7280' }}>{r.alt}</small>}
                </th>
                {gunler.map((_, g) =>
                  Array.from({ length: H }, (_, s) => {
                    const h = harita[tur].get(`${r.id}|${g}|${s}`);
                    const a = h?.[0]?.atama;
                    const d = a ? idx.dersler.get(a.dersId) : undefined;
                    return (
                      <td key={`${g}-${s}`} style={{ height: 34, background: d?.renk, borderLeft: s === 0 ? '2px solid #64748b' : undefined, outline: h && h.length > 1 ? '2px solid red' : undefined }} title={a ? `${d?.ad} · ${sinifAdi(idx.siniflar.get(a.sinifId))} · ${ogretmenAdi(idx.ogretmenler.get(a.ogretmenId ?? ''))}` : ''}>
                        {a && (
                          <div style={{ lineHeight: 1.1 }}>
                            <b>{tur === 'sinif' ? d?.kisaAd : sinifKisaAdi(idx.siniflar.get(a.sinifId))}</b>
                            <div style={{ fontSize: 9 }}>{tur === 'sinif' ? idx.ogretmenler.get(a.ogretmenId ?? '')?.kisaAd : d?.kisaAd}</div>
                          </div>
                        )}
                      </td>
                    );
                  }),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
