import { useMemo, useState } from 'react';
import { Printer, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { YazdirBaslik } from '../components/ortak';
import { normalize, ogretmenAdi, sinifAdi, sinifSirala } from '../lib/util';

export default function Ogrenciler() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const siniflar = useMemo(() => [...veri.siniflar].sort(sinifSirala), [veri.siniflar]);
  const [sinifId, setSinifId] = useState('');
  const [ara, setAra] = useState('');
  const sinif = veri.siniflar.find((s) => s.id === sinifId);
  const liste = veri.ogrenciler
    .filter((o) => (!sinifId || o.sinifId === sinifId) && (!ara || normalize(`${o.no}${o.ad}${o.soyad}`).includes(normalize(ara))))
    .sort((a, b) => (parseInt(a.no) || 0) - (parseInt(b.no) || 0));
  const sinifMap = new Map(veri.siniflar.map((s) => [s.id, s]));

  return (
    <div className="kart">
      <div className="araclar">
        <select value={sinifId} onChange={(e) => setSinifId(e.target.value)}>
          <option value="">Tüm şubeler ({veri.ogrenciler.length})</option>
          {siniflar.map((s) => <option key={s.id} value={s.id}>{sinifAdi(s)} ({veri.ogrenciler.filter((o) => o.sinifId === s.id).length})</option>)}
        </select>
        <input type="search" placeholder="Ara…" value={ara} onChange={(e) => setAra(e.target.value)} />
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => window.print()}><Printer size={15} /> Sınıf Listesi Yazdır</button>
      </div>
      <YazdirBaslik ust={`${veri.okul.ad} — ${sinif ? `${sinifAdi(sinif)} Sınıf Listesi` : 'Öğrenci Listesi'}`} alt={sinif ? `Sınıf Öğretmeni: ${ogretmenAdi(veri.ogretmenler.find((t) => t.id === sinif.sinifOgretmeniId))}` : ''} />
      {!veri.ogrenciler.length ? (
        <p className="soluk">Öğrenci kaydı yok. "Veri Aktarımı" ekranından e-Okul sınıf listelerini yükleyin.</p>
      ) : (
        <div className="tablo-kap">
          <table className="liste">
            <thead><tr><th>#</th><th>No</th><th>Adı</th><th>Soyadı</th><th>Cinsiyet</th>{!sinifId && <th>Şube</th>}<th>Veli</th><th>Veli Tel</th><th className="yazdirma"></th></tr></thead>
            <tbody>
              {liste.map((o, i) => (
                <tr key={o.id}>
                  <td>{i + 1}</td><td>{o.no}</td><td>{o.ad}</td><td>{o.soyad}</td><td>{o.cinsiyet}</td>
                  {!sinifId && <td>{sinifAdi(sinifMap.get(o.sinifId ?? ''))}</td>}
                  <td>{o.veliAd}</td><td>{o.veliTel}</td>
                  <td className="yazdirma"><button className="btn ikon tehlike" onClick={() => guncelle((v) => { v.ogrenciler = v.ogrenciler.filter((x) => x.id !== o.id); })}><Trash2 size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
