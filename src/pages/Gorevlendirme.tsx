import { useMemo, useState } from 'react';
import { Printer, Send, Trash2, UserCheck } from 'lucide-react';
import { mesajKaydi, smsGonder, telefonDuzelt, waLink } from '../lib/mesaj';
import { useOturum } from '../lib/sunucu';
import { useStore } from '../lib/store';
import { Alan, YazdirBaslik } from '../components/ortak';
import { hucreHaritasi, ogretmenYukleri } from '../lib/analiz';
import { bugunISO, indeksOlustur, ogretmenAdi, sinifAdi, tarihFormat, tarihtenGun, trSirala, uid } from '../lib/util';

/** Gelmeyen öğretmenin derslerine yerine görevlendirme (boş geçen ders) */
export default function Gorevlendirme() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const [tarih, setTarih] = useState(bugunISO());
  const [gelmeyen, setGelmeyen] = useState('');
  const idx = useMemo(() => indeksOlustur(veri), [veri]);
  const harita = useMemo(() => hucreHaritasi(veri), [veri]);
  const yuk = useMemo(() => new Map(ogretmenYukleri(veri).map((y) => [y.ogretmenId, y])), [veri]);
  const gun = tarihtenGun(tarih);
  const okulGunu = gun < veri.okul.gunler.length;
  const ogretmenler = trSirala(veri.ogretmenler, (t) => `${t.ad} ${t.soyad}`);
  const gunlukKayit = veri.gorevlendirmeler.filter((g) => g.tarih === tarih);
  const gorevSay = new Map<string, number>();
  for (const g of veri.gorevlendirmeler) if (g.gorevliOgretmenId) gorevSay.set(g.gorevliOgretmenId, (gorevSay.get(g.gorevliOgretmenId) ?? 0) + 1);

  const dersleri = okulGunu && gelmeyen
    ? Array.from({ length: veri.okul.gunlukDersSayisi }, (_, s) => ({ s, h: harita.ogretmen.get(`${gelmeyen}|${gun}|${s}`)?.[0] })).filter((x) => x.h)
    : [];

  const mod = useOturum((x) => x.mod);
  /** Görevlendirilen öğretmenlere mesaj (SMS varsa SMS, yoksa WhatsApp bağlantıları) */
  const bildir = async () => {
    const kisiler = new Map<string, string[]>();
    for (const g of gunlukKayit) {
      if (!g.gorevliOgretmenId) continue;
      kisiler.set(g.gorevliOgretmenId, [...(kisiler.get(g.gorevliOgretmenId) ?? []), `${g.saat + 1}. ders ${sinifAdi(idx.siniflar.get(g.sinifId))}`]);
    }
    const mesajlar = [...kisiler].map(([id, dersler]) => {
      const t = idx.ogretmenler.get(id);
      return { ad: ogretmenAdi(t), no: telefonDuzelt(t?.telefon ?? ''), msg: `Sayın ${ogretmenAdi(t)}, ${tarihFormat(tarih)} günü yerine görevlendirme dersleriniz: ${dersler.join(', ')}. ${veri.okul.ad}` };
    });
    const telefonlu = mesajlar.filter((m) => m.no);
    if (!telefonlu.length) return alert('Görevlendirilen öğretmenlerin telefon numarası kayıtlı değil (Öğretmenler ekranı → takvim düğmesi).');
    if (mod === 'sunucu' && confirm(`${telefonlu.length} öğretmene SMS gönderilsin mi? (İptal: WhatsApp bağlantıları açılır)`)) {
      const r = await smsGonder(telefonlu.map((m) => ({ no: m.no, msg: m.msg })));
      guncelle((v) => { v.mesajlar.push(mesajKaydi('Yerine görevlendirme', telefonlu[0].msg, 'sms', telefonlu.map((m) => ({ ad: m.ad, no: m.no, degerler: {} })), r.basarili ? 'Gönderildi' : `Hata: ${r.hata ?? ''}`)); });
      alert(r.basarili ? 'SMS gönderildi.' : `SMS gönderilemedi: ${r.hata ?? ''}`);
    } else {
      for (const m of telefonlu) window.open(waLink(m.no, m.msg), '_blank');
    }
  };

  /** O saatte boş olan, o gün okulda olan öğretmenler; aynı branş ve o şubeye giren öncelikli */
  const oneriler = (s: number, sinifId: string, dersId: string) => {
    const gelmeyenT = idx.ogretmenler.get(gelmeyen);
    const mesgul = new Set(gunlukKayit.filter((g) => g.saat === s && g.gorevliOgretmenId).map((g) => g.gorevliOgretmenId!));
    return veri.ogretmenler
      .filter((t) => t.id !== gelmeyen && !harita.ogretmen.has(`${t.id}|${gun}|${s}`) && !mesgul.has(t.id) && !t.kisit[gun]?.[s])
      .map((t) => {
        const okulda = Array.from({ length: veri.okul.gunlukDersSayisi }, (_, q) => harita.ogretmen.has(`${t.id}|${gun}|${q}`)).some(Boolean);
        const subeyeGiriyor = veri.atamalar.some((a) => a.sinifId === sinifId && a.ogretmenId === t.id);
        const ayniBrans = !!gelmeyenT?.brans && t.brans === gelmeyenT.brans;
        const ayniDers = veri.atamalar.some((a) => a.dersId === dersId && a.ogretmenId === t.id);
        const puan = (okulda ? 100 : 0) + (ayniDers ? 30 : 0) + (ayniBrans ? 20 : 0) + (subeyeGiriyor ? 15 : 0) - (gorevSay.get(t.id) ?? 0) * 5 - (yuk.get(t.id)?.toplam ?? 0) * 0.5;
        return { t, okulda, subeyeGiriyor, ayniBrans, puan };
      })
      .sort((a, b) => b.puan - a.puan);
  };

  return (
    <>
      <div className="kart yazdirma">
        <div className="araclar">
          <Alan etiket="Tarih"><input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} /></Alan>
          <Alan etiket="Gelmeyen / izinli öğretmen">
            <select value={gelmeyen} onChange={(e) => setGelmeyen(e.target.value)} style={{ minWidth: 240 }}>
              <option value="">Seçin…</option>
              {ogretmenler.map((t) => <option key={t.id} value={t.id}>{ogretmenAdi(t)} ({t.brans})</option>)}
            </select>
          </Alan>
        </div>
        {(() => {
          const izinli = (veri.kayitlar.izin ?? []).filter((k) => String(k.baslangic) <= tarih && String(k.bitis) >= tarih);
          return izinli.length > 0 && (
            <div className="bilgi">
              İzin defterine göre bu tarihte izinli: {izinli.map((k, i) => (
                <span key={k.id}>{i > 0 && ', '}<a href="#" onClick={(e) => { e.preventDefault(); setGelmeyen(String(k.ogretmen)); }}>{ogretmenAdi(veri.ogretmenler.find((t) => t.id === k.ogretmen))}</a> <span className="soluk">({String(k.tur)})</span></span>
              ))}
            </div>
          );
        })()}
        {!okulGunu && <div className="uyari">Seçilen tarih ({tarihFormat(tarih)}) okul günü değil.</div>}
        {okulGunu && gelmeyen && !dersleri.length && <div className="bilgi">Bu öğretmenin {veri.okul.gunler[gun]} günü dersi yok.</div>}
        {dersleri.length > 0 && (
          <table className="liste">
            <thead><tr><th>Saat</th><th>Şube</th><th>Ders</th><th>Görevlendirilecek Öğretmen (öneri sırasıyla)</th><th></th></tr></thead>
            <tbody>
              {dersleri.map(({ s, h }) => {
                const a = h!.atama;
                const kayit = gunlukKayit.find((g) => g.gelmeyenOgretmenId === gelmeyen && g.saat === s);
                const on = oneriler(s, a.sinifId, a.dersId);
                return (
                  <tr key={s}>
                    <td>{s + 1}. ders {veri.okul.dersSaatleri[s]?.baslangic && <small className="soluk">({veri.okul.dersSaatleri[s].baslangic})</small>}</td>
                    <td>{sinifAdi(idx.siniflar.get(a.sinifId))}</td>
                    <td>{idx.dersler.get(a.dersId)?.ad}</td>
                    <td>
                      <select value={kayit?.gorevliOgretmenId ?? ''} onChange={(e) => guncelle((v) => {
                        v.gorevlendirmeler = v.gorevlendirmeler.filter((g) => !(g.tarih === tarih && g.gelmeyenOgretmenId === gelmeyen && g.saat === s));
                        v.gorevlendirmeler.push({ id: uid(), tarih, gelmeyenOgretmenId: gelmeyen, saat: s, sinifId: a.sinifId, dersId: a.dersId, gorevliOgretmenId: e.target.value || null, aciklama: '' });
                      })}>
                        <option value="">— Seçin ({on.length} müsait) —</option>
                        {on.map(({ t, okulda, ayniBrans, subeyeGiriyor }) => (
                          <option key={t.id} value={t.id}>{ogretmenAdi(t)} · {t.brans}{ayniBrans ? ' · aynı branş' : ''}{subeyeGiriyor ? ' · şubeye giriyor' : ''}{okulda ? '' : ' · (o gün dersi yok)'} · {gorevSay.get(t.id) ?? 0} görev</option>
                        ))}
                      </select>
                    </td>
                    <td>{!kayit && on[0] && <button className="btn kucuk" onClick={() => guncelle((v) => { v.gorevlendirmeler.push({ id: uid(), tarih, gelmeyenOgretmenId: gelmeyen, saat: s, sinifId: a.sinifId, dersId: a.dersId, gorevliOgretmenId: on[0].t.id, aciklama: '' }); })}><UserCheck size={13} /> Öneriyi ata</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="kart">
        <div className="araclar yazdirma">
          <h3 style={{ margin: 0 }}>{tarihFormat(tarih)} Görevlendirmeleri</h3>
          <span style={{ flex: 1 }} />
          <button className="btn" disabled={!gunlukKayit.some((g) => g.gorevliOgretmenId)} onClick={bildir}><Send size={15} /> Görevlilere bildir</button>
          <button className="btn" onClick={() => window.print()}><Printer size={15} /> Görevlendirme Çizelgesi Yazdır</button>
        </div>
        <YazdirBaslik ust={`${veri.okul.ad}`} alt={`${tarihFormat(tarih)} ${okulGunu ? veri.okul.gunler[gun] : ''} — Yerine Ders Görevlendirme Çizelgesi`} />
        <table className="liste">
          <thead><tr><th>Saat</th><th>Gelmeyen Öğretmen</th><th>Şube</th><th>Ders</th><th>Görevlendirilen</th><th>İmza</th><th className="yazdirma"></th></tr></thead>
          <tbody>
            {[...gunlukKayit].sort((a, b) => a.saat - b.saat).map((g) => (
              <tr key={g.id}>
                <td>{g.saat + 1}. ders</td>
                <td>{ogretmenAdi(idx.ogretmenler.get(g.gelmeyenOgretmenId))}</td>
                <td>{sinifAdi(idx.siniflar.get(g.sinifId))}</td>
                <td>{idx.dersler.get(g.dersId)?.ad}</td>
                <td><b>{g.gorevliOgretmenId ? ogretmenAdi(idx.ogretmenler.get(g.gorevliOgretmenId)) : '—'}</b></td>
                <td style={{ width: 120 }}></td>
                <td className="yazdirma"><button className="btn ikon tehlike" onClick={() => guncelle((v) => { v.gorevlendirmeler = v.gorevlendirmeler.filter((x) => x.id !== g.id); })}><Trash2 size={14} /></button></td>
              </tr>
            ))}
            {!gunlukKayit.length && <tr><td colSpan={7} className="soluk" style={{ textAlign: 'center' }}>Bu tarihte görevlendirme yok.</td></tr>}
          </tbody>
        </table>
        <div className="imza"><div></div><div>{veri.okul.mudur || '………………'}<br />Okul Müdürü</div></div>
      </div>
    </>
  );
}
