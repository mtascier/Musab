import { useMemo } from 'react';
import { useStore } from '../lib/store';
import { cakismalariBul, hucreHaritasi } from '../lib/analiz';
import { ornekVeri } from '../lib/ornek';
import { bugunISO, ogretmenAdi, sinifAdi, tarihFormat, tarihtenGun } from '../lib/util';
import type { Sayfa } from '../App';

/** Açılış ekranı: bugünün özeti */
export default function Panel({ git }: { git: (s: Sayfa) => void }) {
  const veri = useStore((s) => s.veri);
  const degistir = useStore((s) => s.degistir);
  const bugun = bugunISO();
  const gun = tarihtenGun(bugun);
  const okulGunu = gun < veri.okul.gunler.length;
  const harita = useMemo(() => hucreHaritasi(veri), [veri]);
  const cak = useMemo(() => cakismalariBul(veri).filter((c) => ['ogretmen', 'sinif', 'derslik', 'kisit', 'devre'].includes(c.tur)).length, [veri]);

  const izinliler = (veri.kayitlar.izin ?? []).filter((k) => String(k.baslangic) <= bugun && String(k.bitis) >= bugun);
  const gorevler = veri.gorevlendirmeler.filter((g) => g.tarih === bugun);
  const nobetciler = okulGunu ? veri.nobetler.filter((n) => n.gun === gun) : [];
  const ajanda = (veri.kayitlar.ajanda ?? []).filter((k) => k.durum !== 'Tamamlandı' && String(k.tarih) <= bugun).sort((a, b) => String(a.tarih).localeCompare(String(b.tarih)));
  const duyurular = (veri.kayitlar.duyuru ?? []).filter((k) => !k.sonTarih || String(k.sonTarih) >= bugun).sort((a, b) => String(b.tarih).localeCompare(String(a.tarih))).slice(0, 5);
  const yoklamalar = veri.yoklamalar.filter((y) => y.tarih === bugun);
  const devamsiz = new Set(yoklamalar.flatMap((y) => y.yoklar)).size;

  // izinli öğretmenlerin bugünkü dersleri ve görevlendirme durumu
  const bosDersler = okulGunu
    ? izinliler.flatMap((k) => Array.from({ length: veri.okul.gunlukDersSayisi }, (_, s) => ({ s, h: harita.ogretmen.get(`${k.ogretmen}|${gun}|${s}`)?.[0], og: String(k.ogretmen) })).filter((x) => x.h))
    : [];
  const atanmamis = bosDersler.filter((d) => !gorevler.some((g) => g.gelmeyenOgretmenId === d.og && g.saat === d.s && g.gorevliOgretmenId));

  const veriYok = !veri.ogretmenler.length && !veri.siniflar.length;
  const toplamSaat = veri.atamalar.reduce((x, a) => x + a.haftalikSaat, 0);
  const yerlesen = veri.yerlesimler.reduce((x, y) => x + y.uzunluk, 0);

  if (veriYok) {
    return (
      <div className="kart" style={{ maxWidth: 760 }}>
        <h2>Başlarken</h2>
        <ol className="adim-listesi">
          <li><b>Okul bilgilerini alın.</b> e-Okul'dan indirdiğiniz ders dağıtım dosyasını, ya da öğretmen/şube/ders listelerini <b>PDF, Word veya Excel</b> olarak yükleyin. <a href="#" onClick={(e) => { e.preventDefault(); git('aktarim'); }}>Dosyadan veri al</a></li>
          <li><b>İsteklerinizi yazın.</b> "Ahmet Bey cuma gelmesin", "iki öğretmen beraber gelsin" gibi. <a href="#" onClick={(e) => { e.preventDefault(); git('talimatlar'); }}>Yazarak işlem</a></li>
          <li><b>Programı oluşturun</b> ve yazdırın. <a href="#" onClick={(e) => { e.preventDefault(); git('program'); }}>Ders programı</a></li>
        </ol>
        <p className="soluk">Önce denemek isterseniz hayalî bir okul yükleyebilirsiniz; sonra Ayarlar → Tümünü sıfırla ile silinir.</p>
        <button className="btn" onClick={() => degistir(ornekVeri())}>Örnek okul yükle</button>
      </div>
    );
  }

  return (
    <>
      <div className="bugun-baslik">
        <b>{tarihFormat(bugun)}</b> {okulGunu ? veri.okul.gunler[gun] : 'Hafta sonu'}
        {cak > 0 && <span className="durum-hata"> · Programda {cak} çakışma var — <a href="#" onClick={(e) => { e.preventDefault(); git('program'); }}>göster</a></span>}
      </div>
      <div className="pano">
        <section className="kart">
          <h3>İzinli / raporlu öğretmenler</h3>
          {izinliler.length ? (
            <table className="liste kucuk"><tbody>{izinliler.map((k) => <tr key={k.id}><td>{ogretmenAdi(veri.ogretmenler.find((t) => t.id === k.ogretmen))}</td><td className="soluk">{String(k.tur)}</td><td className="soluk">{tarihFormat(String(k.bitis))}'e kadar</td></tr>)}</tbody></table>
          ) : <p className="soluk">Bugün izinli öğretmen yok.</p>}
          {atanmamis.length > 0 && <p className="durum-hata">{atanmamis.length} ders saatine görevlendirme yapılmadı. <a href="#" onClick={(e) => { e.preventDefault(); git('gorevlendirme'); }}>Görevlendir</a></p>}
          <div className="kart-alt"><a href="#" onClick={(e) => { e.preventDefault(); git('defter-izin'); }}>İzin kaydı ekle</a></div>
        </section>

        <section className="kart">
          <h3>Yerine görevlendirmeler</h3>
          {gorevler.length ? (
            <table className="liste kucuk"><tbody>{[...gorevler].sort((a, b) => a.saat - b.saat).map((g) => <tr key={g.id}><td>{g.saat + 1}. ders</td><td>{sinifAdi(veri.siniflar.find((s) => s.id === g.sinifId))}</td><td>{g.gorevliOgretmenId ? ogretmenAdi(veri.ogretmenler.find((t) => t.id === g.gorevliOgretmenId)) : <span className="durum-hata">atanmadı</span>}</td></tr>)}</tbody></table>
          ) : <p className="soluk">Bugün görevlendirme yok.</p>}
          <div className="kart-alt"><a href="#" onClick={(e) => { e.preventDefault(); git('gorevlendirme'); }}>Görevlendirme ekranı</a></div>
        </section>

        <section className="kart">
          <h3>Nöbetçi öğretmenler</h3>
          {nobetciler.length ? (
            <table className="liste kucuk"><tbody>{nobetciler.map((n, i) => <tr key={i}><td>{veri.nobetYerleri.find((y) => y.id === n.yerId)?.ad}</td><td>{ogretmenAdi(veri.ogretmenler.find((t) => t.id === n.ogretmenId))}</td></tr>)}</tbody></table>
          ) : <p className="soluk">{okulGunu ? 'Nöbet çizelgesi hazırlanmamış.' : '—'}</p>}
          <div className="kart-alt"><a href="#" onClick={(e) => { e.preventDefault(); git('nobet'); }}>Nöbet çizelgesi</a></div>
        </section>

        <section className="kart">
          <h3>Yoklama</h3>
          {okulGunu ? (
            <p>{yoklamalar.length ? <>Bugün <b>{yoklamalar.length}</b> ders saatinde yoklama alındı, <b>{devamsiz}</b> öğrenci gelmedi.</> : 'Bugün henüz yoklama alınmadı.'}</p>
          ) : <p className="soluk">—</p>}
          <div className="kart-alt"><a href="#" onClick={(e) => { e.preventDefault(); git('yoklama'); }}>Yoklama</a></div>
        </section>

        <section className="kart">
          <h3>Ajanda</h3>
          {ajanda.length ? (
            <table className="liste kucuk"><tbody>{ajanda.slice(0, 8).map((k) => <tr key={k.id}><td style={{ whiteSpace: 'nowrap' }} className={String(k.tarih) < bugun ? 'durum-hata' : ''}>{tarihFormat(String(k.tarih))}</td><td>{String(k.konu)}</td><td className="soluk">{String(k.sorumlu ?? '')}</td></tr>)}</tbody></table>
          ) : <p className="soluk">Bekleyen iş yok.</p>}
          <div className="kart-alt"><a href="#" onClick={(e) => { e.preventDefault(); git('defter-ajanda'); }}>Ajanda</a></div>
        </section>

        <section className="kart">
          <h3>Duyurular</h3>
          {duyurular.length ? (
            <ul className="duz-liste">{duyurular.map((k) => <li key={k.id}><b>{String(k.baslik)}</b> <span className="soluk">{tarihFormat(String(k.tarih))}</span></li>)}</ul>
          ) : <p className="soluk">Yayında duyuru yok.</p>}
          <div className="kart-alt"><a href="#" onClick={(e) => { e.preventDefault(); git('defter-duyuru'); }}>Duyurular</a></div>
        </section>
      </div>

      <div className="kart">
        <h3>Ders programı durumu</h3>
        <p style={{ margin: 0 }}>
          {veri.siniflar.length} şube · {veri.ogretmenler.length} öğretmen · haftalık {toplamSaat} ders saati · programa yerleşen: <b>{toplamSaat ? Math.round((yerlesen / toplamSaat) * 100) : 0}%</b>
          {' · '}<a href="#" onClick={(e) => { e.preventDefault(); git('program'); }}>Programa git</a>
        </p>
      </div>
    </>
  );
}
