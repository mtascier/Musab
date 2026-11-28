import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { useStore } from '../lib/store';
import { Alan, YazdirBaslik } from '../components/ortak';
import { hucreHaritasi, ogretmenYukleri } from '../lib/analiz';
import { DERSLIK_TURU_ADLARI } from '../data/meb';
import { indeksOlustur, ogretmenAdi, sinifAdi, sinifSirala, trSirala } from '../lib/util';
import { Imza } from './Program';

type Sekme = 'yuk' | 'bos' | 'mevcut' | 'teblig' | 'brans';

export default function Raporlar() {
  const veri = useStore((s) => s.veri);
  const [sekme, setSekme] = useState<Sekme>('yuk');
  const [gun, setGun] = useState(0);
  const [saat, setSaat] = useState(0);
  const idx = useMemo(() => indeksOlustur(veri), [veri]);
  const harita = useMemo(() => hucreHaritasi(veri), [veri]);
  const yukler = useMemo(() => ogretmenYukleri(veri), [veri]);
  const ogretmenler = trSirala(veri.ogretmenler, (t) => `${t.ad} ${t.soyad}`);
  const siniflar = [...veri.siniflar].sort(sinifSirala);
  const baslik = { yuk: 'Öğretmen Ders Yükü ve Ek Ders Çizelgesi', bos: 'Boş Öğretmen ve Derslik Listesi', mevcut: 'Şube Mevcutları', teblig: 'Ders Programı Tebliğ-Tebellüğ Listesi', brans: 'Branş Bazında Ders Saati İhtiyacı' }[sekme];

  return (
    <div className="kart">
      <div className="sekmeler yazdirma">
        {([['yuk', 'Ders Yükü / Ek Ders'], ['bos', 'Boş Öğretmen & Derslik'], ['mevcut', 'Şube Mevcutları'], ['brans', 'Branş İhtiyacı'], ['teblig', 'Tebliğ Listesi']] as [Sekme, string][]).map(([k, a]) => (
          <button key={k} className={sekme === k ? 'aktif' : ''} onClick={() => setSekme(k)}>{a}</button>
        ))}
        <span style={{ flex: 1 }} />
        <button className="btn kucuk" onClick={() => window.print()}><Printer size={13} /> Yazdır</button>
      </div>
      <YazdirBaslik ust={`${veri.okul.ad} — ${baslik}`} alt={`${veri.okul.egitimYili} Eğitim-Öğretim Yılı ${veri.okul.donem}. Dönem`} />

      {sekme === 'yuk' && (
        <div className="tablo-kap">
          <table className="liste">
            <thead><tr><th>#</th><th>Öğretmen</th><th>Branş</th>{veri.okul.gunler.map((g) => <th key={g}>{g.slice(0, 3)}</th>)}<th>Toplam</th><th>Boş Saat</th><th>Gün</th><th>Maaş Karş.</th><th>Ek Ders</th><th>Girdiği Şubeler</th></tr></thead>
            <tbody>
              {ogretmenler.map((t, i) => {
                const y = yukler.find((x) => x.ogretmenId === t.id)!;
                return (
                  <tr key={t.id}>
                    <td>{i + 1}</td><td>{ogretmenAdi(t)}</td><td>{t.brans}</td>
                    {y.gunluk.map((n, g) => <td key={g} style={{ color: n ? undefined : '#cbd5e1' }}>{n}</td>)}
                    <td><b>{y.toplam}</b>{y.toplam !== y.atananToplam && <small style={{ color: 'var(--turuncu)' }}> ({y.atananToplam})</small>}</td>
                    <td style={{ color: y.bosSaat > 4 ? 'var(--kirmizi)' : undefined }}>{y.bosSaat}</td>
                    <td>{y.gunSayisi}</td>
                    <td>{['mudur', 'mudur-yardimcisi', 'ucretli'].includes(t.gorev) ? '—' : veri.okul.maasKarsiligi}</td>
                    <td><b>{y.ekDers}</b></td>
                    <td style={{ fontSize: 12 }}>{y.siniflar.join(', ')}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><th colSpan={3}>Toplam</th>{veri.okul.gunler.map((_, g) => <th key={g}>{yukler.reduce((x, y) => x + y.gunluk[g], 0)}</th>)}<th>{yukler.reduce((x, y) => x + y.toplam, 0)}</th><th>{yukler.reduce((x, y) => x + y.bosSaat, 0)}</th><th></th><th></th><th>{yukler.reduce((x, y) => x + y.ekDers, 0)}</th><th></th></tr></tfoot>
          </table>
          <p className="soluk" style={{ fontSize: 12 }}>Ek ders tahmini = atanan haftalık ders saati − maaş karşılığı ({veri.okul.maasKarsiligi}). Rehberlik, nöbet, kurs, belleticilik gibi ek görevler ve yöneticilerin ek ders esasları dahil değildir; resmi hesaplama için MEBBİS ek ders modülünü kullanınız.</p>
        </div>
      )}

      {sekme === 'bos' && (
        <>
          <div className="araclar yazdirma">
            <Alan etiket="Gün"><select value={gun} onChange={(e) => setGun(+e.target.value)}>{veri.okul.gunler.map((g, i) => <option key={g} value={i}>{g}</option>)}</select></Alan>
            <Alan etiket="Ders saati"><select value={saat} onChange={(e) => setSaat(+e.target.value)}>{Array.from({ length: veri.okul.gunlukDersSayisi }, (_, i) => <option key={i} value={i}>{i + 1}. ders {veri.okul.dersSaatleri[i]?.baslangic}</option>)}</select></Alan>
          </div>
          <p><b>{veri.okul.gunler[gun]} — {saat + 1}. ders</b></p>
          <div className="izgara-2">
            <div>
              <h3>Boş öğretmenler</h3>
              <table className="liste"><thead><tr><th>Öğretmen</th><th>Branş</th><th>Durum</th></tr></thead><tbody>
                {ogretmenler.filter((t) => !harita.ogretmen.has(`${t.id}|${gun}|${saat}`)).map((t) => {
                  const okulda = Array.from({ length: veri.okul.gunlukDersSayisi }, (_, s) => harita.ogretmen.has(`${t.id}|${gun}|${s}`)).some(Boolean);
                  return <tr key={t.id}><td>{ogretmenAdi(t)}</td><td>{t.brans}</td><td className="soluk">{t.kisit[gun]?.[saat] ? 'Müsait değil' : okulda ? 'Okulda (boş saat)' : 'O gün dersi yok'}</td></tr>;
                })}
              </tbody></table>
            </div>
            <div>
              <h3>Boş derslikler</h3>
              <table className="liste"><thead><tr><th>Derslik</th><th>Tür</th><th>Kapasite</th></tr></thead><tbody>
                {veri.derslikler.filter((d) => !harita.derslik.has(`${d.id}|${gun}|${saat}`)).map((d) => <tr key={d.id}><td>{d.ad}</td><td>{DERSLIK_TURU_ADLARI[d.tur]}</td><td>{d.kapasite}</td></tr>)}
              </tbody></table>
            </div>
          </div>
        </>
      )}

      {sekme === 'mevcut' && (
        <table className="liste">
          <thead><tr><th>Şube</th><th>Kız</th><th>Erkek</th><th>Toplam</th><th>Sınıf Öğretmeni</th><th>Derslik</th><th>Haftalık Ders Saati</th></tr></thead>
          <tbody>
            {siniflar.map((s) => (
              <tr key={s.id}><td>{sinifAdi(s)}</td><td>{s.kizSayisi || ''}</td><td>{s.erkekSayisi || ''}</td><td><b>{s.ogrenciSayisi}</b></td><td>{ogretmenAdi(idx.ogretmenler.get(s.sinifOgretmeniId ?? ''))}</td><td>{idx.derslikler.get(s.derslikId ?? '')?.ad ?? '—'}</td><td>{veri.atamalar.filter((a) => a.sinifId === s.id).reduce((x, a) => x + a.haftalikSaat, 0)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><th>Toplam ({siniflar.length} şube)</th><th>{siniflar.reduce((x, s) => x + s.kizSayisi, 0)}</th><th>{siniflar.reduce((x, s) => x + s.erkekSayisi, 0)}</th><th>{siniflar.reduce((x, s) => x + s.ogrenciSayisi, 0)}</th><th colSpan={3}></th></tr></tfoot>
        </table>
      )}

      {sekme === 'brans' && (() => {
        const m = new Map<string, { saat: number; atanan: number }>();
        for (const a of veri.atamalar) {
          const d = idx.dersler.get(a.dersId)?.ad ?? '?';
          const r = m.get(d) ?? { saat: 0, atanan: 0 };
          r.saat += a.haftalikSaat;
          if (a.ogretmenId) r.atanan += a.haftalikSaat;
          m.set(d, r);
        }
        return (
          <table className="liste">
            <thead><tr><th>Ders</th><th>Toplam Haftalık Saat</th><th>Öğretmeni Atanmış</th><th>Açık (Atanmamış)</th><th>Norm İhtiyacı (≈ saat / {veri.okul.maasKarsiligi})</th></tr></thead>
            <tbody>
              {[...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'tr')).map(([d, r]) => (
                <tr key={d}><td>{d}</td><td>{r.saat}</td><td>{r.atanan}</td><td style={{ color: r.saat - r.atanan ? 'var(--kirmizi)' : undefined }}>{r.saat - r.atanan}</td><td>{(r.saat / veri.okul.maasKarsiligi).toFixed(1)}</td></tr>
              ))}
            </tbody>
          </table>
        );
      })()}

      {sekme === 'teblig' && (
        <>
          <p>{veri.okul.egitimYili} eğitim-öğretim yılı {veri.okul.donem}. dönem haftalık ders programım ve ders dağılımım tarafıma tebliğ edilmiştir.</p>
          <table className="liste">
            <thead><tr><th>#</th><th>Adı Soyadı</th><th>Branşı</th><th>Haftalık Ders</th><th>Tarih</th><th style={{ width: 160 }}>İmza</th></tr></thead>
            <tbody>
              {ogretmenler.map((t, i) => (
                <tr key={t.id} style={{ height: 34 }}><td>{i + 1}</td><td>{ogretmenAdi(t)}</td><td>{t.brans}</td><td>{yukler.find((y) => y.ogretmenId === t.id)?.toplam}</td><td></td><td></td></tr>
              ))}
            </tbody>
          </table>
          <Imza veri={veri} />
        </>
      )}
    </div>
  );
}
