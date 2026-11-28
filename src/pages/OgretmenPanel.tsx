import { useStore } from '../lib/store';
import { useOturum } from '../lib/sunucu';
import { ProgramIzgara } from '../components/ProgramIzgara';
import { bugunISO, ogretmenAdi, sinifAdi, tarihFormat } from '../lib/util';

/** Öğretmen rolüyle girenlerin ekranı: kendi programı, görevlendirmeleri, nöbetleri, duyurular */
export default function OgretmenPanel() {
  const veri = useStore((s) => s.veri);
  const kullanici = useOturum((s) => s.kullanici);
  const t = veri.ogretmenler.find((x) => x.id === kullanici?.ogretmenId);
  const bugun = bugunISO();
  if (!t) return <div className="kart"><p>Hesabınız henüz bir öğretmen kaydına bağlanmamış. Okul yöneticisinden Yönetim → Kullanıcılar bölümünden bağlamasını isteyin.</p></div>;

  const gorevler = veri.gorevlendirmeler.filter((g) => g.gorevliOgretmenId === t.id && g.tarih >= bugun).sort((a, b) => a.tarih.localeCompare(b.tarih) || a.saat - b.saat);
  const nobetler = veri.nobetler.filter((n) => n.ogretmenId === t.id);
  const duyurular = (veri.kayitlar.duyuru ?? []).filter((k) => k.hedef !== 'Sadece idare' && (!k.sonTarih || String(k.sonTarih) >= bugun)).sort((a, b) => String(b.tarih).localeCompare(String(a.tarih)));

  return (
    <>
      {duyurular.length > 0 && (
        <div className="kart">
          <h3>Duyurular</h3>
          {duyurular.map((k) => (
            <div key={k.id} className="duyuru">
              <b>{String(k.baslik)}</b> <span className="soluk">{tarihFormat(String(k.tarih))}</span>
              <div style={{ whiteSpace: 'pre-wrap' }}>{String(k.metin)}</div>
            </div>
          ))}
        </div>
      )}
      {(gorevler.length > 0 || nobetler.length > 0) && (
        <div className="kart">
          {gorevler.length > 0 && (
            <>
              <h3>Yerine görevlendirmelerim</h3>
              <table className="liste kucuk"><tbody>{gorevler.map((g) => <tr key={g.id}><td>{tarihFormat(g.tarih)}</td><td>{g.saat + 1}. ders</td><td>{sinifAdi(veri.siniflar.find((s) => s.id === g.sinifId))}</td><td className="soluk">{ogretmenAdi(veri.ogretmenler.find((x) => x.id === g.gelmeyenOgretmenId))} yerine</td></tr>)}</tbody></table>
            </>
          )}
          {nobetler.length > 0 && <p><b>Nöbetlerim:</b> {nobetler.map((n) => `${veri.okul.gunler[n.gun]} – ${veri.nobetYerleri.find((y) => y.id === n.yerId)?.ad}`).join(' · ')}</p>}
        </div>
      )}
      <div className="kart">
        <h3>Haftalık ders programım — {ogretmenAdi(t)}</h3>
        <ProgramIzgara veri={veri} tur="ogretmen" id={t.id} />
        <div className="araclar yazdirma" style={{ marginTop: 10 }}><button className="btn" onClick={() => window.print()}>Yazdır</button></div>
      </div>
    </>
  );
}
