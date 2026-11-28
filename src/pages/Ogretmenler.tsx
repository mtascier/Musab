import { useState } from 'react';
import { CalendarX, Plus, Search, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { Alan, Modal, Sayi } from '../components/ortak';
import { yeniOgretmen } from '../lib/varsayilan';
import type { Ogretmen } from '../lib/types';
import { kisaAdUret, normalize, ogretmenAdi, trSirala } from '../lib/util';
import { ogretmenYukleri } from '../lib/analiz';

const GOREVLER: Record<Ogretmen['gorev'], string> = {
  ogretmen: 'Kadrolu Öğretmen',
  mudur: 'Müdür',
  'mudur-yardimcisi': 'Müdür Yardımcısı',
  ucretli: 'Ücretli Öğretmen',
  gorevlendirme: 'Görevlendirme',
  'norm-fazlasi': 'Norm Fazlası',
};

export default function Ogretmenler() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const [ara, setAra] = useState('');
  const [kisitId, setKisitId] = useState<string | null>(null);
  const yukler = new Map(ogretmenYukleri(veri).map((y) => [y.ogretmenId, y]));
  const liste = trSirala(veri.ogretmenler, (t) => `${t.ad} ${t.soyad}`).filter((t) => !ara || normalize(`${t.ad}${t.soyad}${t.brans}`).includes(normalize(ara)));
  const duzenlenen = veri.ogretmenler.find((t) => t.id === kisitId);

  const set = (id: string, fn: (t: Ogretmen) => void) => guncelle((v) => { const t = v.ogretmenler.find((x) => x.id === id); if (t) fn(t); });

  return (
    <div className="kart">
      <div className="araclar">
        <button className="btn birincil" onClick={() => guncelle((v) => { v.ogretmenler.push(yeniOgretmen(v.okul, { ad: 'Yeni', soyad: 'Öğretmen' })); })}><Plus size={15} /> Öğretmen Ekle</button>
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 8, top: 9, color: '#9ca3af' }} />
          <input type="search" placeholder="Ara (ad, branş)…" value={ara} onChange={(e) => setAra(e.target.value)} style={{ paddingLeft: 26 }} />
        </div>
        <span className="soluk">{veri.ogretmenler.length} öğretmen · Müsait olunmayan saatleri <CalendarX size={13} /> ile işaretleyin.</span>
      </div>
      <div className="tablo-kap">
        <table className="liste">
          <thead>
            <tr><th>Adı</th><th>Soyadı</th><th style={{ width: 90 }}>Kısa Ad</th><th>Branş</th><th>Görev</th><th style={{ width: 70 }}>Maks/Gün</th><th>Boş Gün İsteği</th><th style={{ width: 80 }}>Ders Yükü</th><th style={{ width: 80 }}></th></tr>
          </thead>
          <tbody>
            {liste.map((t) => {
              const y = yukler.get(t.id);
              const kisitSayi = t.kisit.flat().filter(Boolean).length;
              return (
                <tr key={t.id}>
                  <td><input value={t.ad} onChange={(e) => set(t.id, (x) => { x.ad = e.target.value; x.kisaAd = kisaAdUret(x.ad, x.soyad); })} /></td>
                  <td><input value={t.soyad} onChange={(e) => set(t.id, (x) => { x.soyad = e.target.value; x.kisaAd = kisaAdUret(x.ad, x.soyad); })} /></td>
                  <td><input value={t.kisaAd} onChange={(e) => set(t.id, (x) => { x.kisaAd = e.target.value; })} /></td>
                  <td><input value={t.brans} list="branslar" onChange={(e) => set(t.id, (x) => { x.brans = e.target.value; })} /></td>
                  <td>
                    <select value={t.gorev} onChange={(e) => set(t.id, (x) => { x.gorev = e.target.value as Ogretmen['gorev']; })}>
                      {Object.entries(GOREVLER).map(([k, a]) => <option key={k} value={k}>{a}</option>)}
                    </select>
                  </td>
                  <td><Sayi deger={t.maksGunlukDers} max={14} degis={(n) => set(t.id, (x) => { x.maksGunlukDers = n; })} /></td>
                  <td>
                    <select value={t.bosGunIstegi ?? ''} onChange={(e) => set(t.id, (x) => { x.bosGunIstegi = e.target.value === '' ? null : +e.target.value; })}>
                      <option value="">Yok</option>
                      {veri.okul.gunler.map((g, i) => <option key={g} value={i}>{g}</option>)}
                    </select>
                  </td>
                  <td title={y ? `Programda ${y.toplam} saat` : ''}><b>{y?.atananToplam ?? 0}</b> saat</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn ikon" title="Müsaitlik / kısıtlar" onClick={() => setKisitId(t.id)} style={kisitSayi ? { color: 'var(--kirmizi)' } : undefined}><CalendarX size={15} />{kisitSayi > 0 && <small>{kisitSayi}</small>}</button>{' '}
                    <button className="btn ikon tehlike" title="Sil" onClick={() => confirm(`${ogretmenAdi(t)} silinsin mi? Derslerindeki öğretmen bilgisi boşaltılır.`) && guncelle((v) => {
                      v.ogretmenler = v.ogretmenler.filter((x) => x.id !== t.id);
                      v.atamalar.forEach((a) => { if (a.ogretmenId === t.id) a.ogretmenId = null; if (a.ikinciOgretmenId === t.id) a.ikinciOgretmenId = null; });
                      v.siniflar.forEach((s) => s.sinifOgretmeniId === t.id && (s.sinifOgretmeniId = null));
                      v.nobetler = v.nobetler.filter((n) => n.ogretmenId !== t.id);
                    })}><Trash2 size={15} /></button>
                  </td>
                </tr>
              );
            })}
            {!liste.length && <tr><td colSpan={9} className="soluk" style={{ textAlign: 'center', padding: 24 }}>Öğretmen bulunamadı. MEBBİS personel listesini "Veri Aktarımı" ekranından yükleyebilirsiniz.</td></tr>}
          </tbody>
        </table>
        <datalist id="branslar">
          {[...new Set(veri.ogretmenler.map((t) => t.brans).filter(Boolean))].map((b) => <option key={b} value={b} />)}
        </datalist>
      </div>

      {duzenlenen && <KisitModal t={duzenlenen} kapat={() => setKisitId(null)} set={(fn) => set(duzenlenen.id, fn)} />}
    </div>
  );
}

function KisitModal({ t, kapat, set }: { t: Ogretmen; kapat: () => void; set: (fn: (t: Ogretmen) => void) => void }) {
  const okul = useStore((s) => s.veri.okul);
  const [surukleDeger, setSurukleDeger] = useState<boolean | null>(null);
  return (
    <Modal baslik={`${ogretmenAdi(t)} — Müsaitlik ve Tercihler`} kapat={kapat} alt={<button className="btn birincil" onClick={kapat}>Tamam</button>}>
      <p className="soluk">Kırmızı hücreler öğretmenin <b>ders veremeyeceği</b> saatlerdir (ör. başka okulda görev, kurs, sağlık). Tıklayın veya fareyle sürükleyin. Gün/saat başlığına tıklayarak tüm satırı/sütunu değiştirebilirsiniz.</p>
      <table className="kisit" onMouseLeave={() => setSurukleDeger(null)} onMouseUp={() => setSurukleDeger(null)}>
        <thead>
          <tr>
            <th></th>
            {Array.from({ length: okul.gunlukDersSayisi }, (_, s) => (
              <th key={s} style={{ cursor: 'pointer' }} onClick={() => set((x) => { const hepsi = x.kisit.every((g) => g[s]); x.kisit.forEach((g) => (g[s] = !hepsi)); })}>{s + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {okul.gunler.map((g, gi) => (
            <tr key={g}>
              <th style={{ textAlign: 'right', cursor: 'pointer' }} onClick={() => set((x) => { const hepsi = x.kisit[gi].every(Boolean); x.kisit[gi] = x.kisit[gi].map(() => !hepsi); })}>{g}</th>
              {Array.from({ length: okul.gunlukDersSayisi }, (_, s) => (
                <td
                  key={s}
                  className={t.kisit[gi]?.[s] ? 'k' : 'm'}
                  onMouseDown={() => { const yeni = !t.kisit[gi][s]; setSurukleDeger(yeni); set((x) => { x.kisit[gi][s] = yeni; }); }}
                  onMouseEnter={() => surukleDeger !== null && set((x) => { x.kisit[gi][s] = surukleDeger; })}
                >{t.kisit[gi]?.[s] ? '✕' : ''}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="izgara" style={{ marginTop: 14 }}>
        <Alan etiket="Günlük en fazla ders"><Sayi deger={t.maksGunlukDers} max={14} degis={(n) => set((x) => { x.maksGunlukDers = n; })} /></Alan>
        <Alan etiket="Okula geldiği gün en az ders (tercih)"><Sayi deger={t.minGunlukDers} max={14} degis={(n) => set((x) => { x.minGunlukDers = n; })} /></Alan>
        <Alan etiket="Boş gün isteği">
          <select value={t.bosGunIstegi ?? ''} onChange={(e) => set((x) => { x.bosGunIstegi = e.target.value === '' ? null : +e.target.value; })}>
            <option value="">Yok</option>
            {okul.gunler.map((g, i) => <option key={g} value={i}>{g}</option>)}
          </select>
        </Alan>
        <Alan etiket="T.C. Kimlik No"><input value={t.tc} onChange={(e) => set((x) => { x.tc = e.target.value.replace(/\D/g, '').slice(0, 11); })} /></Alan>
        <Alan etiket="Telefon"><input value={t.telefon} onChange={(e) => set((x) => { x.telefon = e.target.value; })} /></Alan>
        <Alan etiket="E-posta"><input value={t.eposta} onChange={(e) => set((x) => { x.eposta = e.target.value; })} /></Alan>
      </div>
    </Modal>
  );
}
