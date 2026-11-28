import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { Sayi } from '../components/ortak';
import { DERSLIK_TURU_ADLARI } from '../data/meb';
import type { DerslikTuru } from '../lib/types';
import { renkSec, uid } from '../lib/util';

export default function Dersler() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const kullanim = (id: string) => veri.atamalar.filter((a) => a.dersId === id);

  return (
    <div className="kart">
      <div className="araclar">
        <button className="btn birincil" onClick={() => guncelle((v) => { v.dersler.push({ id: uid(), ad: 'Yeni Ders', kisaAd: 'YEN', renk: renkSec(v.dersler.length), derslikTuru: null, gunlukMaks: 2 }); })}><Plus size={15} /> Ders Ekle</button>
        <button className="btn" onClick={() => guncelle((v) => { v.dersler = v.dersler.filter((d) => v.atamalar.some((a) => a.dersId === d.id)); })}>Kullanılmayan dersleri temizle</button>
        <span className="soluk">"Günlük maks." bir şubenin bu dersten aynı gün en fazla kaç saat alabileceğidir. "Derslik türü" seçilirse ders o türdeki dersliğe yerleştirilir.</span>
      </div>
      <div className="tablo-kap">
        <table className="liste">
          <thead><tr><th style={{ width: 50 }}>Renk</th><th>Ders Adı</th><th style={{ width: 100 }}>Kısa Ad</th><th>Gerekli Derslik Türü</th><th style={{ width: 90 }}>Günlük Maks.</th><th style={{ width: 120 }}>Kullanım</th><th style={{ width: 40 }}></th></tr></thead>
          <tbody>
            {veri.dersler.map((d, i) => {
              const k = kullanim(d.id);
              return (
                <tr key={d.id}>
                  <td><input type="color" value={d.renk} onChange={(e) => guncelle((v) => { v.dersler[i].renk = e.target.value; })} style={{ width: 36, height: 28, padding: 0, border: 0 }} /></td>
                  <td><input value={d.ad} onChange={(e) => guncelle((v) => { v.dersler[i].ad = e.target.value; })} /></td>
                  <td><input value={d.kisaAd} onChange={(e) => guncelle((v) => { v.dersler[i].kisaAd = e.target.value; })} /></td>
                  <td>
                    <select value={d.derslikTuru ?? ''} onChange={(e) => guncelle((v) => { v.dersler[i].derslikTuru = (e.target.value || null) as DerslikTuru | null; })}>
                      <option value="">Şubenin kendi dersliği</option>
                      {Object.entries(DERSLIK_TURU_ADLARI).filter(([x]) => x !== 'normal').map(([x, a]) => <option key={x} value={x}>{a}</option>)}
                    </select>
                  </td>
                  <td><Sayi deger={d.gunlukMaks} min={1} max={10} degis={(n) => guncelle((v) => { v.dersler[i].gunlukMaks = n; })} /></td>
                  <td className="soluk">{k.length ? `${k.length} şube, ${k.reduce((x, a) => x + a.haftalikSaat, 0)} saat` : '—'}</td>
                  <td>
                    <button className="btn ikon tehlike" disabled={k.length > 0} title={k.length ? 'Atamalarda kullanılıyor' : 'Sil'} onClick={() => guncelle((v) => { v.dersler.splice(i, 1); })}><Trash2 size={15} /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
