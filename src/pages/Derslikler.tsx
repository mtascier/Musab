import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { Sayi } from '../components/ortak';
import { DERSLIK_TURU_ADLARI } from '../data/meb';
import type { DerslikTuru } from '../lib/types';
import { yeniDerslik } from '../lib/varsayilan';
import { sinifAdi } from '../lib/util';

export default function Derslikler() {
  const { derslikler, siniflar } = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);

  return (
    <div className="kart">
      <div className="araclar">
        <button className="btn birincil" onClick={() => guncelle((v) => { v.derslikler.push(yeniDerslik({ ad: `Derslik ${v.derslikler.length + 1}` })); })}><Plus size={15} /> Derslik Ekle</button>
        <button className="btn" onClick={() => guncelle((v) => {
          for (const s of v.siniflar) {
            if (s.derslikId) continue;
            const d = yeniDerslik({ ad: `${sinifAdi(s)} Dersliği` });
            v.derslikler.push(d);
            s.derslikId = d.id;
          }
        })}>Her şubeye derslik oluştur</button>
        <span className="soluk">Özel derslikler (laboratuvar, spor salonu…) aynı anda tek sınıfa verilir; dersin türüyle eşleşen derslik otomatik seçilir.</span>
      </div>
      <div className="tablo-kap">
        <table className="liste">
          <thead><tr><th>Ad</th><th>Tür</th><th style={{ width: 90 }}>Kapasite</th><th style={{ width: 110 }}>Kat</th><th>Kullanan Şube</th><th>Not</th><th style={{ width: 40 }}></th></tr></thead>
          <tbody>
            {derslikler.map((d, i) => (
              <tr key={d.id}>
                <td><input value={d.ad} onChange={(e) => guncelle((v) => { v.derslikler[i].ad = e.target.value; })} /></td>
                <td>
                  <select value={d.tur} onChange={(e) => guncelle((v) => { v.derslikler[i].tur = e.target.value as DerslikTuru; })}>
                    {Object.entries(DERSLIK_TURU_ADLARI).map(([k, a]) => <option key={k} value={k}>{a}</option>)}
                  </select>
                </td>
                <td><Sayi deger={d.kapasite} degis={(n) => guncelle((v) => { v.derslikler[i].kapasite = n; })} /></td>
                <td><input value={d.kat} onChange={(e) => guncelle((v) => { v.derslikler[i].kat = e.target.value; })} /></td>
                <td className="soluk">{siniflar.filter((s) => s.derslikId === d.id).map(sinifAdi).join(', ')}</td>
                <td><input value={d.notlar} onChange={(e) => guncelle((v) => { v.derslikler[i].notlar = e.target.value; })} /></td>
                <td>
                  <button className="btn ikon tehlike" title="Sil" onClick={() => confirm(`${d.ad} silinsin mi?`) && guncelle((v) => {
                    v.derslikler.splice(i, 1);
                    v.siniflar.forEach((s) => s.derslikId === d.id && (s.derslikId = null));
                    v.atamalar.forEach((a) => a.derslikId === d.id && (a.derslikId = null));
                    v.yerlesimler.forEach((y) => y.derslikId === d.id && (y.derslikId = null));
                  })}><Trash2 size={15} /></button>
                </td>
              </tr>
            ))}
            {!derslikler.length && <tr><td colSpan={7} className="soluk" style={{ textAlign: 'center', padding: 24 }}>Henüz derslik yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
