import { useMemo, useState } from 'react';
import { Check, FileSpreadsheet, Printer, Save, Send } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useStore } from '../lib/store';
import { useOturum, yoklamaGonder } from '../lib/sunucu';
import { Alan, YazdirBaslik } from '../components/ortak';
import type { Yoklama as YoklamaT } from '../lib/types';
import { hucreHaritasi } from '../lib/analiz';
import { devamsizlikHesapla, devamsizVelileri, doldur, gunDegeri, mesajKaydi, SABLONLAR, smsGonder } from '../lib/mesaj';
import { bugunISO, sinifAdi, sinifSirala, tarihFormat, tarihtenGun, uid } from '../lib/util';
import type { Sayfa } from '../App';

type Durum = 'var' | 'yok' | 'izinli' | 'gec';

export default function Yoklama({ git }: { git?: (s: Sayfa) => void }) {
  const kullanici = useOturum((s) => s.kullanici);
  const ogretmenModu = kullanici?.rol === 'ogretmen';
  const [sekme, setSekme] = useState<'al' | 'gunluk' | 'eokul' | 'toplam'>('al');
  return (
    <>
      {!ogretmenModu && (
        <div className="sekmeler">
          {([['al', 'Yoklama al'], ['gunluk', 'Günlük özet'], ['eokul', "e-Okul'a giriş listesi"], ['toplam', 'Öğrenci toplamları']] as const).map(([k, a]) => (
            <button key={k} className={sekme === k ? 'aktif' : ''} onClick={() => setSekme(k)}>{a}</button>
          ))}
        </div>
      )}
      {sekme === 'al' && <YoklamaAl git={git} />}
      {sekme === 'gunluk' && <GunlukOzet git={git} />}
      {sekme === 'eokul' && <EokulListesi />}
      {sekme === 'toplam' && <Toplamlar />}
    </>
  );
}

function YoklamaAl({ git }: { git?: (s: Sayfa) => void }) {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const { kullanici, mod } = useOturum();
  const ogretmenModu = kullanici?.rol === 'ogretmen';
  const [tarih, setTarih] = useState(bugunISO());
  const gun = tarihtenGun(tarih);
  const harita = useMemo(() => hucreHaritasi(veri), [veri]);
  const siniflar = useMemo(() => [...veri.siniflar].sort(sinifSirala), [veri.siniflar]);
  const [sinifId, setSinifId] = useState(siniflar[0]?.id ?? '');
  const [saat, setSaat] = useState<number | 'gun'>(0);
  const [durumlar, setDurumlar] = useState<Record<string, Durum>>({});
  const [mesaj, setMesaj] = useState('');

  // Öğretmen: bugünkü kendi dersleri
  const benimDerslerim = useMemo(() => {
    if (!kullanici?.ogretmenId) return [];
    const out: { saat: number; sinifId: string; atamaId: string; ders: string }[] = [];
    for (let s = 0; s < veri.okul.gunlukDersSayisi; s++) {
      const h = harita.ogretmen.get(`${kullanici.ogretmenId}|${gun}|${s}`)?.[0];
      if (h) out.push({ saat: s, sinifId: h.atama.sinifId, atamaId: h.atama.id, ders: veri.dersler.find((d) => d.id === h.atama.dersId)?.ad ?? '' });
    }
    return out;
  }, [kullanici, harita, gun, veri]);

  const ogrenciler = veri.ogrenciler.filter((o) => o.sinifId === sinifId).sort((a, b) => (parseInt(a.no) || 0) - (parseInt(b.no) || 0));
  const sinifDersleri = Array.from({ length: veri.okul.gunlukDersSayisi }, (_, s) => ({ s, h: harita.sinif.get(`${sinifId}|${gun}|${s}`)?.[0] })).filter((x) => x.h);
  const mevcut = saat === 'gun' ? null : veri.yoklamalar.find((y) => y.sinifId === sinifId && y.tarih === tarih && y.saat === saat);

  const sec = (sId: string, s: number | 'gun') => {
    setSinifId(sId);
    setSaat(s);
    const m = s === 'gun' ? null : veri.yoklamalar.find((y) => y.sinifId === sId && y.tarih === tarih && y.saat === s);
    const d: Record<string, Durum> = {};
    if (m) { m.yoklar.forEach((id) => (d[id] = 'yok')); m.izinli.forEach((id) => (d[id] = 'izinli')); m.gec.forEach((id) => (d[id] = 'gec')); }
    setDurumlar(d);
    setMesaj('');
  };

  const kaydet = async () => {
    const saatler = saat === 'gun' ? (sinifDersleri.length ? sinifDersleri.map((x) => x.s) : Array.from({ length: veri.okul.gunlukDersSayisi }, (_, i) => i)) : [saat];
    const kayitlar: YoklamaT[] = saatler.map((s) => ({
      id: uid(), tarih, saat: s, sinifId,
      atamaId: harita.sinif.get(`${sinifId}|${gun}|${s}`)?.[0]?.atama.id ?? null,
      yoklar: Object.entries(durumlar).filter(([, d]) => d === 'yok').map(([id]) => id),
      izinli: Object.entries(durumlar).filter(([, d]) => d === 'izinli').map(([id]) => id),
      gec: Object.entries(durumlar).filter(([, d]) => d === 'gec').map(([id]) => id),
      alan: kullanici?.adSoyad,
      zaman: new Date().toISOString(),
    }));
    try {
      if (ogretmenModu && mod === 'sunucu') {
        for (const y of kayitlar) await yoklamaGonder(y);
      } else {
        guncelle((v) => {
          v.yoklamalar = v.yoklamalar.filter((y) => !(y.sinifId === sinifId && y.tarih === tarih && saatler.includes(y.saat)));
          v.yoklamalar.push(...kayitlar);
        });
      }
      const yok = kayitlar[0].yoklar.length;
      setMesaj(`Kaydedildi. ${yok ? `${yok} öğrenci yok.` : 'Tüm öğrenciler var.'}`);
      // Otomatik veli SMS'i
      if (yok && veri.okul.otomatikDevamsizlikSms && !ogretmenModu && mod === 'sunucu') {
        const sablon = SABLONLAR[0].metin;
        const alicilar = devamsizVelileri({ ...veri, yoklamalar: [...veri.yoklamalar, ...kayitlar] }, tarih).filter((a) => kayitlar[0].yoklar.includes(a.degerler.ogrenciId));
        if (alicilar.length) {
          const r = await smsGonder(alicilar.map((a) => ({ no: a.no, msg: doldur(sablon, a.degerler) })));
          guncelle((v) => { v.mesajlar.push(mesajKaydi('Devamsızlık bildirimi (otomatik)', sablon, 'sms', alicilar, r.basarili ? 'Gönderildi' : `Hata: ${r.hata ?? ''}`)); });
          setMesaj((m) => `${m} ${r.basarili ? `${alicilar.length} veliye SMS gönderildi.` : `SMS gönderilemedi: ${r.hata ?? ''}`}`);
        }
      }
    } catch (e) {
      setMesaj(`Kaydedilemedi: ${(e as Error).message}`);
    }
  };

  const say = (d: Durum) => Object.values(durumlar).filter((x) => x === d).length;

  return (
    <div className="kart">
      <div className="araclar">
        <Alan etiket="Tarih"><input type="date" value={tarih} onChange={(e) => { setTarih(e.target.value); setDurumlar({}); }} /></Alan>
        {!ogretmenModu && (
          <>
            <Alan etiket="Şube">
              <select value={sinifId} onChange={(e) => sec(e.target.value, saat)}>{siniflar.map((s) => <option key={s.id} value={s.id}>{sinifAdi(s)}</option>)}</select>
            </Alan>
            <Alan etiket="Ders saati">
              <select value={String(saat)} onChange={(e) => sec(sinifId, e.target.value === 'gun' ? 'gun' : +e.target.value)}>
                <option value="gun">Gün boyu (tüm dersler)</option>
                {Array.from({ length: veri.okul.gunlukDersSayisi }, (_, s) => {
                  const h = harita.sinif.get(`${sinifId}|${gun}|${s}`)?.[0];
                  return <option key={s} value={s}>{s + 1}. ders{h ? ` — ${veri.dersler.find((d) => d.id === h.atama.dersId)?.ad}` : ''}{veri.yoklamalar.some((y) => y.sinifId === sinifId && y.tarih === tarih && y.saat === s) ? ' ✓' : ''}</option>;
                })}
              </select>
            </Alan>
          </>
        )}
      </div>

      {ogretmenModu && (
        <div style={{ marginBottom: 12 }}>
          <b>{veri.okul.gunler[gun] ?? 'Hafta sonu'} derslerim:</b>{' '}
          {benimDerslerim.length ? benimDerslerim.map((d) => (
            <button key={d.saat} className={`btn ${sinifId === d.sinifId && saat === d.saat ? 'birincil' : ''}`} style={{ margin: 4 }} onClick={() => sec(d.sinifId, d.saat)}>
              {d.saat + 1}. ders · {sinifAdi(veri.siniflar.find((s) => s.id === d.sinifId))} · {d.ders}
              {veri.yoklamalar.some((y) => y.sinifId === d.sinifId && y.tarih === tarih && y.saat === d.saat) && <Check size={14} />}
            </button>
          )) : <span className="soluk">Bu gün dersiniz yok.</span>}
        </div>
      )}

      {sinifId && (!ogretmenModu || benimDerslerim.some((d) => d.sinifId === sinifId && d.saat === saat)) && (
        <>
          <h3 style={{ marginTop: 8 }}>
            {sinifAdi(veri.siniflar.find((s) => s.id === sinifId))} — {tarihFormat(tarih)} {saat === 'gun' ? 'gün boyu' : `${saat + 1}. ders`}
            {mevcut && <span className="etiket" style={{ marginLeft: 8 }}>Daha önce alındı ({mevcut.alan ?? ''})</span>}
          </h3>
          {!ogrenciler.length ? (
            <p className="uyari">Bu şubede öğrenci kaydı yok. Öğrenci listesini e-Okul'dan (Excel, PDF veya kopyala-yapıştır) "Dosyadan Veri Al" ekranından yükleyin.</p>
          ) : (
            <>
              <table className="liste yoklama-tablo">
                <thead><tr><th style={{ width: 70 }}>No</th><th>Adı Soyadı</th><th style={{ width: 340 }}>Durum</th></tr></thead>
                <tbody>
                  {ogrenciler.map((o) => {
                    const d = durumlar[o.id] ?? 'var';
                    return (
                      <tr key={o.id} className={d === 'yok' ? 'satir-yok' : d === 'izinli' ? 'satir-izinli' : undefined}>
                        <td>{o.no}</td>
                        <td>{o.ad} {o.soyad}</td>
                        <td>
                          <div className="segment">
                            {(['var', 'yok', 'izinli', 'gec'] as Durum[]).map((x) => (
                              <button key={x} className={d === x ? `secili ${x}` : ''} onClick={() => setDurumlar({ ...durumlar, [o.id]: x })}>{x === 'var' ? 'Var' : x === 'yok' ? 'Yok' : x === 'izinli' ? 'İzinli/Raporlu' : 'Geç'}</button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="araclar" style={{ marginTop: 12 }}>
                <button className="btn birincil buyuk" onClick={kaydet}><Save size={17} /> Yoklamayı kaydet</button>
                <span>Mevcut: <b>{ogrenciler.length - say('yok') - say('izinli')}</b> · Yok: <b style={{ color: 'var(--kirmizi)' }}>{say('yok')}</b> · İzinli: <b>{say('izinli')}</b> · Geç: <b>{say('gec')}</b></span>
                {mesaj && <span className="basari" style={{ margin: 0, padding: '6px 10px' }}>{mesaj}</span>}
              </div>
              {!ogretmenModu && git && say('yok') > 0 && <p className="soluk" style={{ fontSize: 13 }}>Velilere mesaj göndermek için "Günlük özet" sekmesini veya <a href="#" onClick={(e) => { e.preventDefault(); git('mesaj'); }}>Mesaj Gönder</a> ekranını kullanın.</p>}
            </>
          )}
        </>
      )}
    </div>
  );
}

function GunlukOzet({ git }: { git?: (s: Sayfa) => void }) {
  const veri = useStore((s) => s.veri);
  const [tarih, setTarih] = useState(bugunISO());
  const liste = useMemo(() => devamsizlikHesapla(veri, tarih, tarih), [veri, tarih]);
  const alinanlar = veri.yoklamalar.filter((y) => y.tarih === tarih);
  const siniflar = [...veri.siniflar].sort(sinifSirala);
  return (
    <div className="kart">
      <div className="araclar yazdirma">
        <Alan etiket="Tarih"><input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} /></Alan>
        <span style={{ flex: 1 }} />
        {git && liste.length > 0 && <button className="btn" onClick={() => { sessionStorage.setItem('mesaj-hazir', JSON.stringify({ hedef: 'devamsiz', tarih })); git('mesaj'); }}><Send size={15} /> Velilere devamsızlık mesajı</button>}
        <button className="btn" onClick={() => window.print()}><Printer size={15} /> Yazdır</button>
      </div>
      <YazdirBaslik ust={`${veri.okul.ad} — Günlük Devamsızlık`} alt={tarihFormat(tarih)} />
      <p className="soluk">Yoklaması alınan ders: {alinanlar.length}. Şube bazında yoklama durumu:</p>
      <div className="yoklama-durum">
        {siniflar.map((s) => {
          const n = new Set(alinanlar.filter((y) => y.sinifId === s.id).map((y) => y.saat)).size;
          return <span key={s.id} className={`etiket ${n ? 'tamam' : ''}`}>{sinifAdi(s)}: {n} saat</span>;
        })}
      </div>
      <table className="liste" style={{ marginTop: 12 }}>
        <thead><tr><th>Şube</th><th>No</th><th>Adı Soyadı</th><th>Gelmediği saatler</th><th>İzinli saatler</th><th>Durum</th><th>Veli tel.</th></tr></thead>
        <tbody>
          {liste.map((d) => {
            const o = veri.ogrenciler.find((x) => x.id === d.ogrenciId);
            return (
              <tr key={d.ogrenciId}>
                <td>{sinifAdi(veri.siniflar.find((s) => s.id === d.sinifId))}</td>
                <td>{o?.no}</td><td>{o?.ad} {o?.soyad}</td>
                <td>{d.saatler.map((s) => s + 1).join(', ')}</td>
                <td>{d.izinliSaatler.map((s) => s + 1).join(', ')}</td>
                <td><b>{d.durum}</b>{d.ozurlu ? ' (özürlü)' : ''}</td>
                <td>{o?.veliTel}</td>
              </tr>
            );
          })}
          {!liste.length && <tr><td colSpan={7} className="soluk">Bu tarihte devamsız öğrenci yok.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function EokulListesi() {
  const veri = useStore((s) => s.veri);
  const [bas, setBas] = useState(bugunISO());
  const [bit, setBit] = useState(bugunISO());
  const liste = useMemo(() => devamsizlikHesapla(veri, bas, bit).filter((d) => d.durum !== 'Ders saati'), [veri, bas, bit]);
  const satirlar = liste.map((d) => {
    const o = veri.ogrenciler.find((x) => x.id === d.ogrenciId);
    return [tarihFormat(d.tarih), sinifAdi(veri.siniflar.find((s) => s.id === d.sinifId)), o?.no ?? '', `${o?.ad ?? ''} ${o?.soyad ?? ''}`, d.durum, d.ozurlu ? 'Özürlü' : 'Özürsüz'];
  });
  return (
    <div className="kart">
      <p className="yazdirma">e-Okul'a devamsızlık dosyayla yüklenemediği için, giriş yaparken kolaylık olsun diye <b>tam gün</b> ve <b>yarım gün</b> devamsızlıklar şube ve öğrenci numarasına göre listelenir. e-Okul'daki devamsızlık giriş ekranında bu listeyi sırayla işleyebilirsiniz.</p>
      <div className="araclar yazdirma">
        <Alan etiket="Başlangıç"><input type="date" value={bas} onChange={(e) => setBas(e.target.value)} /></Alan>
        <Alan etiket="Bitiş"><input type="date" value={bit} onChange={(e) => setBit(e.target.value)} /></Alan>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => window.print()}><Printer size={15} /> Yazdır</button>
        <button className="btn" onClick={() => {
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Tarih', 'Şube', 'Öğrenci No', 'Adı Soyadı', 'Devamsızlık', 'Türü'], ...satirlar]), 'e-Okul Devamsızlık');
          XLSX.writeFile(wb, `devamsizlik_${bas}_${bit}.xlsx`);
        }}><FileSpreadsheet size={15} /> Excel</button>
      </div>
      <YazdirBaslik ust={`${veri.okul.ad} — e-Okul Devamsızlık Giriş Listesi`} alt={`${tarihFormat(bas)} – ${tarihFormat(bit)}`} />
      <table className="liste">
        <thead><tr><th>Tarih</th><th>Şube</th><th>Öğrenci No</th><th>Adı Soyadı</th><th>Devamsızlık</th><th>Türü</th><th className="yazdirma">Girildi</th></tr></thead>
        <tbody>
          {satirlar.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}<td className="yazdirma"><input type="checkbox" /></td></tr>)}
          {!satirlar.length && <tr><td colSpan={7} className="soluk">Bu aralıkta tam/yarım gün devamsızlık yok.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function Toplamlar() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const sinir = veri.okul.devamsizlikSiniri ?? 10;
  const tum = useMemo(() => devamsizlikHesapla(veri, '0000-01-01', '9999-12-31'), [veri]);
  const toplam = new Map<string, { ozursuz: number; ozurlu: number }>();
  for (const d of tum) {
    const t = toplam.get(d.ogrenciId) ?? { ozursuz: 0, ozurlu: 0 };
    if (d.ozurlu) t.ozurlu += gunDegeri(d); else t.ozursuz += gunDegeri(d);
    toplam.set(d.ogrenciId, t);
  }
  const liste = [...toplam.entries()].filter(([, t]) => t.ozursuz + t.ozurlu > 0).sort((a, b) => b[1].ozursuz - a[1].ozursuz);
  return (
    <div className="kart">
      <div className="araclar">
        <Alan etiket="Özürsüz devamsızlık uyarı sınırı (gün)"><input type="number" value={sinir} min={1} onChange={(e) => guncelle((v) => { v.okul.devamsizlikSiniri = +e.target.value || 10; })} style={{ width: 90 }} /></Alan>
        <label className="onay"><input type="checkbox" checked={!!veri.okul.otomatikDevamsizlikSms} onChange={(e) => guncelle((v) => { v.okul.otomatikDevamsizlikSms = e.target.checked; })} /> Yoklama kaydedilince gelmeyenlerin velilerine otomatik SMS gönder</label>
      </div>
      <p className="soluk" style={{ fontSize: 13 }}>Sınırları güncel MEB yönetmeliğine göre kontrol ediniz. Hesap, bu uygulamada alınan yoklamalara göredir (tam gün = 1, yarım gün = 0,5).</p>
      <table className="liste">
        <thead><tr><th>Şube</th><th>No</th><th>Adı Soyadı</th><th>Özürsüz (gün)</th><th>Özürlü (gün)</th><th>Toplam</th><th>Veli</th></tr></thead>
        <tbody>
          {liste.map(([id, t]) => {
            const o = veri.ogrenciler.find((x) => x.id === id);
            return (
              <tr key={id} style={t.ozursuz >= sinir ? { background: '#fdecec' } : t.ozursuz >= sinir * 0.7 ? { background: '#fff7e6' } : undefined}>
                <td>{sinifAdi(veri.siniflar.find((s) => s.id === o?.sinifId))}</td><td>{o?.no}</td><td>{o?.ad} {o?.soyad}</td>
                <td><b>{t.ozursuz}</b></td><td>{t.ozurlu}</td><td>{t.ozursuz + t.ozurlu}</td><td>{o?.veliAd} {o?.veliTel}</td>
              </tr>
            );
          })}
          {!liste.length && <tr><td colSpan={7} className="soluk">Henüz devamsızlık yok.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
