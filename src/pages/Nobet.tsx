import { useMemo } from 'react';
import { FileSpreadsheet, Plus, Printer, Shuffle, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { YazdirBaslik } from '../components/ortak';
import { hucreHaritasi } from '../lib/analiz';
import { nobetExcel } from '../lib/disaAktar';
import { ogretmenAdi, trSirala, uid } from '../lib/util';
import { Imza } from './Program';

export default function Nobet() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const ogretmenler = trSirala(veri.ogretmenler.filter((t) => t.gorev !== 'mudur'), (t) => `${t.ad} ${t.soyad}`);
  const harita = useMemo(() => hucreHaritasi(veri), [veri]);
  const dersVar = (tid: string, g: number) => Array.from({ length: veri.okul.gunlukDersSayisi }, (_, s) => harita.ogretmen.has(`${tid}|${g}|${s}`)).some(Boolean);
  const sayac = new Map<string, number>();
  for (const n of veri.nobetler) sayac.set(n.ogretmenId, (sayac.get(n.ogretmenId) ?? 0) + 1);

  /** Nöbetleri otomatik dağıt: öğretmen o gün dersi olan günde, en az nöbeti olana, haftada 1 nöbet hedefli */
  const otomatik = () =>
    guncelle((v) => {
      v.nobetler = [];
      const say = new Map<string, number>();
      const adaylar = v.ogretmenler.filter((t) => t.gorev !== 'mudur' && t.gorev !== 'mudur-yardimcisi');
      const karisik = [...adaylar].sort(() => Math.random() - 0.5);
      for (let g = 0; g < v.okul.gunler.length; g++)
        for (const yer of v.nobetYerleri) {
          const gunluk = new Set(v.nobetler.filter((n) => n.gun === g).map((n) => n.ogretmenId));
          const uygun = karisik
            .filter((t) => !gunluk.has(t.id) && t.bosGunIstegi !== g)
            .sort((a, b) => (say.get(a.id) ?? 0) - (say.get(b.id) ?? 0) || Number(dersVar(b.id, g)) - Number(dersVar(a.id, g)));
          const t = uygun[0];
          if (!t) continue;
          v.nobetler.push({ gun: g, yerId: yer.id, ogretmenId: t.id });
          say.set(t.id, (say.get(t.id) ?? 0) + 1);
        }
    });

  return (
    <>
      <div className="kart yazdirma">
        <div className="araclar">
          <button className="btn birincil" onClick={otomatik} disabled={!veri.ogretmenler.length}><Shuffle size={15} /> Otomatik Dağıt</button>
          <button className="btn" onClick={() => guncelle((v) => { v.nobetYerleri.push({ id: uid(), ad: `Nöbet Yeri ${v.nobetYerleri.length + 1}` }); })}><Plus size={15} /> Nöbet Yeri Ekle</button>
          <button className="btn" onClick={() => window.print()}><Printer size={15} /> Yazdır</button>
          <button className="btn" onClick={() => nobetExcel(veri)}><FileSpreadsheet size={15} /> Excel</button>
          <button className="btn tehlike" onClick={() => confirm('Tüm nöbetler silinsin mi?') && guncelle((v) => { v.nobetler = []; })}>Temizle</button>
        </div>
        <p className="soluk" style={{ margin: 0 }}>Otomatik dağıtım; nöbetleri öğretmenlere eşit dağıtır, öğretmenin dersi olan günleri ve boş gün isteğini dikkate alır. (Müdür ve müdür yardımcıları hariç)</p>
      </div>
      <div className="kart">
        <YazdirBaslik ust={`${veri.okul.ad} — Öğretmen Nöbet Çizelgesi`} alt={`${veri.okul.egitimYili} Eğitim-Öğretim Yılı ${veri.okul.donem}. Dönem`} />
        <div className="tablo-kap">
          <table className="liste">
            <thead><tr><th>Nöbet Yeri</th>{veri.okul.gunler.map((g) => <th key={g}>{g}</th>)}<th className="yazdirma" style={{ width: 40 }}></th></tr></thead>
            <tbody>
              {veri.nobetYerleri.map((y, yi) => (
                <tr key={y.id}>
                  <td><input value={y.ad} onChange={(e) => guncelle((v) => { v.nobetYerleri[yi].ad = e.target.value; })} /></td>
                  {veri.okul.gunler.map((_, g) => {
                    const n = veri.nobetler.find((x) => x.gun === g && x.yerId === y.id);
                    const uyari = n && !dersVar(n.ogretmenId, g);
                    return (
                      <td key={g}>
                        <select value={n?.ogretmenId ?? ''} style={{ borderColor: uyari ? 'var(--turuncu)' : undefined }} title={uyari ? 'Öğretmenin bu gün dersi yok' : ''}
                          onChange={(e) => guncelle((v) => {
                            v.nobetler = v.nobetler.filter((x) => !(x.gun === g && x.yerId === y.id));
                            if (e.target.value) v.nobetler.push({ gun: g, yerId: y.id, ogretmenId: e.target.value });
                          })}>
                          <option value="">—</option>
                          {ogretmenler.map((t) => <option key={t.id} value={t.id}>{ogretmenAdi(t)}{dersVar(t.id, g) ? '' : ' (dersi yok)'}</option>)}
                        </select>
                      </td>
                    );
                  })}
                  <td className="yazdirma"><button className="btn ikon tehlike" onClick={() => guncelle((v) => { v.nobetYerleri.splice(yi, 1); v.nobetler = v.nobetler.filter((n) => n.yerId !== y.id); })}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Imza veri={veri} />
      </div>
      <div className="kart yazdirma">
        <h3>Nöbet Sayıları</h3>
        <div style={{ columns: 3, fontSize: 13 }}>
          {ogretmenler.map((t) => <div key={t.id}>{ogretmenAdi(t)}: <b>{sayac.get(t.id) ?? 0}</b></div>)}
        </div>
      </div>
    </>
  );
}
