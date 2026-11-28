import { useMemo, useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { Sayi } from '../components/ortak';
import { BRANS_DERS } from '../data/meb';
import { blokOner, indeksOlustur, normalize, ogretmenAdi, sinifAdi, sinifSirala, trSirala, uid } from '../lib/util';

export default function Atamalar() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const siniflar = useMemo(() => [...veri.siniflar].sort(sinifSirala), [veri.siniflar]);
  const [filtre, setFiltre] = useState<string>('');
  const [ogrFiltre, setOgrFiltre] = useState<string>('');
  const idx = useMemo(() => indeksOlustur(veri), [veri]);
  const ogretmenler = trSirala(veri.ogretmenler, (t) => `${t.brans} ${t.ad} ${t.soyad}`);
  const kapasite = veri.okul.gunler.length * veri.okul.gunlukDersSayisi;

  const sira = new Map(siniflar.map((s, i) => [s.id, i]));
  const liste = veri.atamalar
    .map((a, i) => ({ a, i }))
    .filter(({ a }) => (!filtre || a.sinifId === filtre) && (!ogrFiltre || a.ogretmenId === ogrFiltre || (ogrFiltre === '-' && !a.ogretmenId)))
    .sort((x, y) => (sira.get(x.a.sinifId) ?? 0) - (sira.get(y.a.sinifId) ?? 0));

  const yuk = new Map<string, number>();
  for (const a of veri.atamalar) {
    if (a.ogretmenId) yuk.set(a.ogretmenId, (yuk.get(a.ogretmenId) ?? 0) + a.haftalikSaat);
    if (a.ikinciOgretmenId) yuk.set(a.ikinciOgretmenId, (yuk.get(a.ikinciOgretmenId) ?? 0) + a.haftalikSaat);
  }
  const ogretmensiz = veri.atamalar.filter((a) => !a.ogretmenId).length;

  /** Branş-ders eşleşmesine göre öğretmeni olmayan derslere öğretmen önerir (yükü en az olana) */
  const otomatikAta = () =>
    guncelle((v) => {
      const yk = new Map<string, number>();
      for (const a of v.atamalar) if (a.ogretmenId) yk.set(a.ogretmenId, (yk.get(a.ogretmenId) ?? 0) + a.haftalikSaat);
      const dersAd = new Map(v.dersler.map((d) => [d.id, d.ad]));
      let n = 0;
      // aynı şubenin aynı dersi için önce mevcut öğretmeni tercih et
      for (const a of v.atamalar) {
        if (a.ogretmenId) continue;
        const ders = dersAd.get(a.dersId) ?? '';
        const uygun = v.ogretmenler.filter((t) => {
          const b = normalize(t.brans);
          if (!b) return false;
          for (const [brans, dl] of Object.entries(BRANS_DERS)) if (normalize(brans) === b && dl.includes(ders)) return true;
          return normalize(ders).includes(b) || b.includes(normalize(ders));
        });
        if (!uygun.length) continue;
        // sınıf öğretmenliği: şubenin sınıf öğretmeni varsa ona
        const sinif = v.siniflar.find((s) => s.id === a.sinifId);
        const sinifOgr = uygun.find((t) => t.id === sinif?.sinifOgretmeniId);
        const ayniSubeOgr = uygun.find((t) => v.atamalar.some((b) => b.sinifId === a.sinifId && b.ogretmenId === t.id));
        const sec = sinifOgr ?? ayniSubeOgr ?? [...uygun].sort((x, y) => (yk.get(x.id) ?? 0) - (yk.get(y.id) ?? 0))[0];
        if ((yk.get(sec.id) ?? 0) + a.haftalikSaat > 40) continue;
        a.ogretmenId = sec.id;
        yk.set(sec.id, (yk.get(sec.id) ?? 0) + a.haftalikSaat);
        n++;
      }
      setTimeout(() => alert(`${n} derse branşına uygun öğretmen atandı. Lütfen kontrol edin.`), 0);
    });

  return (
    <div className="izgara-2" style={{ gridTemplateColumns: 'minmax(0,3fr) minmax(260px,1fr)' }}>
      <div className="kart">
        <div className="araclar">
          <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
            <option value="">Tüm şubeler</option>
            {siniflar.map((s) => {
              const top = veri.atamalar.filter((a) => a.sinifId === s.id).reduce((x, a) => x + a.haftalikSaat, 0);
              return <option key={s.id} value={s.id}>{sinifAdi(s)} — {top}/{kapasite} saat</option>;
            })}
          </select>
          <select value={ogrFiltre} onChange={(e) => setOgrFiltre(e.target.value)}>
            <option value="">Tüm öğretmenler</option>
            <option value="-">— Öğretmeni atanmamış ({ogretmensiz})</option>
            {ogretmenler.map((t) => <option key={t.id} value={t.id}>{ogretmenAdi(t)}</option>)}
          </select>
          <button className="btn" disabled={!siniflar.length || !veri.dersler.length} onClick={() => guncelle((v) => {
            const sinifId = filtre || siniflar[0].id;
            v.atamalar.push({ id: uid(), sinifId, dersId: v.dersler[0].id, ogretmenId: null, haftalikSaat: 2, bloklar: [2], derslikId: null, ikinciOgretmenId: null });
          })}><Plus size={15} /> Ders Ekle</button>
          <button className="btn" disabled={!ogretmensiz} onClick={otomatikAta}><Sparkles size={15} /> Öğretmenleri otomatik öner</button>
        </div>
        <div className="tablo-kap">
          <table className="liste">
            <thead>
              <tr><th style={{ width: 110 }}>Şube</th><th>Ders</th><th style={{ width: 70 }}>Saat</th><th style={{ width: 90 }} title="Blok yapısı: 2+2+1 = iki tane 2 saatlik, bir tane 1 saatlik ders">Blok</th><th>Öğretmen</th><th>2. Öğretmen</th><th>Sabit Derslik</th><th style={{ width: 40 }}></th></tr>
            </thead>
            <tbody>
              {liste.map(({ a, i }) => {
                const blokOk = a.bloklar.reduce((x, y) => x + y, 0) === a.haftalikSaat;
                return (
                  <tr key={a.id}>
                    <td>
                      <select value={a.sinifId} onChange={(e) => guncelle((v) => { v.atamalar[i].sinifId = e.target.value; v.yerlesimler = v.yerlesimler.filter((y) => y.atamaId !== a.id); })}>
                        {siniflar.map((s) => <option key={s.id} value={s.id}>{sinifAdi(s)}</option>)}
                      </select>
                    </td>
                    <td>
                      <select value={a.dersId} onChange={(e) => guncelle((v) => { v.atamalar[i].dersId = e.target.value; })}>
                        {trSirala(veri.dersler, (d) => d.ad).map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
                      </select>
                    </td>
                    <td><Sayi deger={a.haftalikSaat} min={1} max={40} degis={(n) => guncelle((v) => { v.atamalar[i].haftalikSaat = n; v.atamalar[i].bloklar = blokOner(n, v.okul.gunler.length); })} /></td>
                    <td>
                      <input
                        defaultValue={a.bloklar.join('+')}
                        key={a.bloklar.join('+')}
                        style={{ borderColor: blokOk ? undefined : 'var(--kirmizi)' }}
                        title={blokOk ? '' : 'Blokların toplamı haftalık saate eşit olmalı'}
                        onBlur={(e) => {
                          const b = e.target.value.split(/[+, ]+/).map((x) => parseInt(x, 10)).filter((x) => x > 0);
                          if (b.reduce((x, y) => x + y, 0) === a.haftalikSaat) guncelle((v) => { v.atamalar[i].bloklar = b; v.yerlesimler = v.yerlesimler.filter((y) => y.atamaId !== a.id || y.kilitli); });
                          else e.target.value = a.bloklar.join('+');
                        }}
                      />
                    </td>
                    <td>
                      <select value={a.ogretmenId ?? ''} onChange={(e) => guncelle((v) => { v.atamalar[i].ogretmenId = e.target.value || null; })} style={{ borderColor: a.ogretmenId ? undefined : 'var(--turuncu)' }}>
                        <option value="">— Atanmadı —</option>
                        {ogretmenler.map((t) => <option key={t.id} value={t.id}>{ogretmenAdi(t)} · {t.brans} ({yuk.get(t.id) ?? 0})</option>)}
                      </select>
                    </td>
                    <td>
                      <select value={a.ikinciOgretmenId ?? ''} onChange={(e) => guncelle((v) => { v.atamalar[i].ikinciOgretmenId = e.target.value || null; })}>
                        <option value="">—</option>
                        {ogretmenler.map((t) => <option key={t.id} value={t.id}>{ogretmenAdi(t)}</option>)}
                      </select>
                    </td>
                    <td>
                      <select value={a.derslikId ?? ''} onChange={(e) => guncelle((v) => { v.atamalar[i].derslikId = e.target.value || null; })}>
                        <option value="">Otomatik</option>
                        {veri.derslikler.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
                      </select>
                    </td>
                    <td><button className="btn ikon tehlike" title="Sil" onClick={() => guncelle((v) => { v.atamalar.splice(i, 1); v.yerlesimler = v.yerlesimler.filter((y) => y.atamaId !== a.id); })}><Trash2 size={15} /></button></td>
                  </tr>
                );
              })}
              {!liste.length && <tr><td colSpan={8} className="soluk" style={{ textAlign: 'center', padding: 24 }}>Ders ataması yok. "Sınıflar" ekranından MEB çizelgesini uygulayın veya e-Okul ders dağılımını içe aktarın.</td></tr>}
            </tbody>
          </table>
        </div>
        {filtre && <p className="soluk">Bu şubenin toplam haftalık ders saati: <b>{veri.atamalar.filter((a) => a.sinifId === filtre).reduce((x, a) => x + a.haftalikSaat, 0)}</b> / {kapasite}</p>}
      </div>

      <div className="kart">
        <h3>Öğretmen Ders Yükleri</h3>
        <p className="soluk" style={{ fontSize: 12 }}>Maaş karşılığı: {veri.okul.maasKarsiligi} saat. Tıklayarak filtreleyin.</p>
        <div style={{ maxHeight: '65vh', overflow: 'auto' }}>
          {ogretmenler.map((t) => {
            const y = yuk.get(t.id) ?? 0;
            const renk = y === 0 ? '#9ca3af' : y < veri.okul.maasKarsiligi ? 'var(--turuncu)' : y > 30 ? 'var(--kirmizi)' : 'var(--yesil)';
            return (
              <div key={t.id} onClick={() => setOgrFiltre(ogrFiltre === t.id ? '' : t.id)} style={{ display: 'flex', gap: 8, padding: '5px 4px', cursor: 'pointer', borderBottom: '1px solid #f1f1f1', background: ogrFiltre === t.id ? 'var(--mavi-acik)' : undefined }}>
                <span style={{ flex: 1 }}>{ogretmenAdi(t)} <small className="soluk">{t.brans}</small></span>
                <b style={{ color: renk }}>{y}</b>
              </div>
            );
          })}
        </div>
        {idx.ogretmenler.size === 0 && <p className="soluk">Henüz öğretmen yok.</p>}
      </div>
    </div>
  );
}
