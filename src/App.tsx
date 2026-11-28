import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Undo2, Redo2, LogOut, KeyRound, ChevronDown, Menu } from 'lucide-react';
import { useStore } from './lib/store';
import { cakismalariBul } from './lib/analiz';
import { api, ApiHatasi, baslangicKontrol, cikisYap, ROL_ADLARI, useOturum } from './lib/sunucu';
import { Rehber } from './components/Rehber';
import { Modal, Alan } from './components/ortak';
import { DEFTERLER } from './data/defterler';
import Panel from './pages/Panel';
import OkulAyarlari from './pages/OkulAyarlari';
import Derslikler from './pages/Derslikler';
import Siniflar from './pages/Siniflar';
import Ogretmenler from './pages/Ogretmenler';
import Dersler from './pages/Dersler';
import Atamalar from './pages/Atamalar';
import Program from './pages/Program';
import Carsaf from './pages/Carsaf';
import Nobet from './pages/Nobet';
import Gorevlendirme from './pages/Gorevlendirme';
import Raporlar from './pages/Raporlar';
import Aktarim from './pages/Aktarim';
import Ogrenciler from './pages/Ogrenciler';
import Talimatlar from './pages/Talimatlar';
import Yardim from './pages/Yardim';
import Giris from './pages/Giris';
import Yonetim, { masaustu } from './pages/Yonetim';
import Yoklama from './pages/Yoklama';
import Mesaj from './pages/Mesaj';
import Defter from './pages/Defter';
import OgretmenPanel from './pages/OgretmenPanel';

export type Sayfa =
  | 'panel' | 'talimatlar' | 'okul' | 'derslikler' | 'siniflar' | 'ogretmenler' | 'dersler' | 'ogrenciler' | 'atamalar'
  | 'program' | 'carsaf' | 'nobet' | 'gorevlendirme' | 'raporlar' | 'aktarim' | 'yardim' | 'yonetim' | 'yoklama' | 'mesaj'
  | 'ogretmen-panel' | `defter-${string}`;

type Grup = { ad: string; ogeler: [Sayfa, string][] };

const IDARE_MENU: Grup[] = [
  { ad: '', ogeler: [['panel', 'Bugün'], ['talimatlar', 'Yazarak İşlem']] },
  { ad: 'Ders Programı', ogeler: [['program', 'Ders Programı'], ['atamalar', 'Ders Dağılımı'], ['carsaf', 'Çarşaf Liste'], ['aktarim', 'Dosyadan Veri Al / e-Okul']] },
  { ad: 'Günlük İşler', ogeler: [['yoklama', 'Yoklama'], ['gorevlendirme', 'Yerine Görevlendirme'], ['nobet', 'Nöbet Çizelgesi'], ['mesaj', 'Mesaj Gönder']] },
  { ad: 'Okul Defterleri', ogeler: DEFTERLER.map((d) => [`defter-${d.id}` as Sayfa, d.ad]) },
  { ad: 'Tanımlar', ogeler: [['ogretmenler', 'Öğretmenler'], ['siniflar', 'Şubeler'], ['ogrenciler', 'Öğrenciler'], ['derslikler', 'Derslikler'], ['dersler', 'Dersler'], ['okul', 'Okul Ayarları']] },
  { ad: 'Diğer', ogeler: [['raporlar', 'Raporlar'], ['yonetim', 'Yönetim'], ['yardim', 'Yardım']] },
];
const OGRETMEN_MENU: Grup[] = [{ ad: '', ogeler: [['ogretmen-panel', 'Programım'], ['yoklama', 'Yoklama'], ['yardim', 'Yardım']] }];

const tumBasliklar = (): Record<string, string> => {
  const b: Record<string, string> = {};
  for (const g of IDARE_MENU) for (const [k, a] of g.ogeler) b[k] = a;
  b['ogretmen-panel'] = 'Programım';
  b.carsaf = 'Çarşaf Liste (Okul Geneli)';
  b.aktarim = 'Dosyadan Veri Al / e-Okul Aktarımı';
  return b;
};
const BASLIK = tumBasliklar();

export default function App() {
  const { mod, kullanici, baglanti, bildirim, sonGuncelleyen } = useOturum();
  useEffect(() => { baslangicKontrol(); }, []);

  if (mod === 'bilinmiyor') return <div className="yukleniyor">Yükleniyor…</div>;
  if (mod === 'sunucu' && !kullanici) return <Giris />;
  return <Kabuk baglanti={baglanti} bildirim={bildirim} sonGuncelleyen={sonGuncelleyen} />;
}

function Kabuk({ baglanti, bildirim, sonGuncelleyen }: { baglanti: string; bildirim: string | null; sonGuncelleyen: string | null }) {
  const { mod, kullanici } = useOturum();
  const ogretmen = kullanici?.rol === 'ogretmen';
  const menu = ogretmen ? OGRETMEN_MENU : IDARE_MENU.map((g) => ({ ...g, ogeler: g.ogeler.filter(([k]) => k !== 'yonetim' || mod !== 'sunucu' || kullanici?.rol === 'yonetici') }));
  const izinli = new Set(menu.flatMap((g) => g.ogeler.map(([k]) => k)));
  const ilk: Sayfa = ogretmen ? 'ogretmen-panel' : 'panel';
  const [sayfa, setSayfaH] = useState<Sayfa>(() => {
    const h = location.hash.slice(1) as Sayfa;
    return izinli.has(h) ? h : ilk;
  });
  const [menuAcik, setMenuAcik] = useState(false);
  const setSayfa = (s: Sayfa) => { setSayfaH(izinli.has(s) ? s : ilk); setMenuAcik(false); };
  const veri = useStore((s) => s.veri);
  const { geriAl, yinele, gecmis, ileri } = useStore();
  const cakismaSayisi = useMemo(() => cakismalariBul(veri).filter((c) => ['ogretmen', 'sinif', 'derslik', 'kisit', 'devre'].includes(c.tur)).length, [veri]);
  const [kullaniciMenu, setKullaniciMenu] = useState(false);
  const [sifreAcik, setSifreAcik] = useState(false);
  const [guncellemeHazir, setGuncellemeHazir] = useState<string | null>(null);
  useEffect(() => masaustu()?.guncellemeDinle((d) => setGuncellemeHazir(d.asama === 'hazir' ? d.yeniSurum : null)), []);

  useEffect(() => { location.hash = sayfa; window.scrollTo(0, 0); }, [sayfa]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const hedef = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(hedef.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? yinele() : geriAl(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); yinele(); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [geriAl, yinele]);

  const icerik = (): ReactNode => {
    if (sayfa.startsWith('defter-')) return <Defter key={sayfa} id={sayfa.slice(7)} />;
    switch (sayfa) {
      case 'panel': return <Panel git={setSayfa} />;
      case 'talimatlar': return <Talimatlar git={setSayfa} />;
      case 'okul': return <OkulAyarlari />;
      case 'derslikler': return <Derslikler />;
      case 'siniflar': return <Siniflar />;
      case 'ogretmenler': return <Ogretmenler />;
      case 'dersler': return <Dersler />;
      case 'ogrenciler': return <Ogrenciler />;
      case 'atamalar': return <Atamalar />;
      case 'program': return <Program />;
      case 'carsaf': return <Carsaf />;
      case 'nobet': return <Nobet />;
      case 'gorevlendirme': return <Gorevlendirme />;
      case 'raporlar': return <Raporlar />;
      case 'aktarim': return <Aktarim />;
      case 'yardim': return <Yardim />;
      case 'yonetim': return <Yonetim />;
      case 'yoklama': return <Yoklama git={setSayfa} />;
      case 'mesaj': return <Mesaj />;
      case 'ogretmen-panel': return <OgretmenPanel />;
      default: return null;
    }
  };

  const defter = sayfa.startsWith('defter-') ? DEFTERLER.find((d) => `defter-${d.id}` === sayfa) : undefined;

  return (
    <div className="uygulama">
      <header className="ustbar yazdirma">
        <div className="ustbar-sol">
          <button className="ustbar-btn ustbar-menu" aria-label="Menü" onClick={() => setMenuAcik(!menuAcik)}><Menu size={20} /></button>
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width={26} height={26} />
          <span className="urun">Okul Ders Programı</span>
          <span className="okul-adi">{veri.okul.ad || 'Okul adı girilmedi'}</span>
        </div>
        <div className="ustbar-sag">
          {mod === 'sunucu' && (
            <span className={`baglanti ${baglanti}`} title={sonGuncelleyen ? `Son değişiklik: ${sonGuncelleyen}` : ''}>
              {baglanti === 'kopuk' ? 'Bağlantı yok' : baglanti === 'kaydediliyor' ? 'Kaydediliyor…' : 'Kaydedildi'}
            </span>
          )}
          {!ogretmen && <>
            <button className="ustbar-btn" title="Geri al (Ctrl+Z)" disabled={!gecmis.length} onClick={geriAl}><Undo2 size={16} /></button>
            <button className="ustbar-btn" title="Yinele (Ctrl+Y)" disabled={!ileri.length} onClick={yinele}><Redo2 size={16} /></button>
          </>}
          {mod === 'sunucu' && kullanici && (
            <div className="kullanici-kutu">
              <button className="ustbar-btn" onClick={() => setKullaniciMenu(!kullaniciMenu)}>{kullanici.adSoyad || kullanici.kullaniciAdi} <ChevronDown size={14} /></button>
              {kullaniciMenu && (
                <div className="acilir" onMouseLeave={() => setKullaniciMenu(false)}>
                  <div className="soluk" style={{ padding: '6px 12px', fontSize: 12.5 }}>{ROL_ADLARI[kullanici.rol]}</div>
                  <button onClick={() => { setSifreAcik(true); setKullaniciMenu(false); }}><KeyRound size={14} /> Şifremi değiştir</button>
                  <button onClick={() => cikisYap()}><LogOut size={14} /> Çıkış</button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>
      {menuAcik && <div className="menu-perde" onClick={() => setMenuAcik(false)} />}
      <nav className={`yan yazdirma ${menuAcik ? 'acik' : ''}`}>
        {menu.map((g) => (
          <div key={g.ad || 'genel'} className="menu-grup">
            {g.ad && <div className="grup">{g.ad}</div>}
            {g.ogeler.map(([k, ad]) => (
              <button key={k} className={`menu ${sayfa === k ? 'aktif' : ''}`} onClick={() => setSayfa(k)}>
                {ad}
                {k === 'program' && cakismaSayisi > 0 && <span className="rozet">{cakismaSayisi}</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <main className="ana">
        <div className="sayfa-baslik yazdirma">
          <h1>{defter?.ad ?? BASLIK[sayfa] ?? ''}</h1>
          {defter ? <div className="sayfa-aciklama">{defter.aciklama}</div> : <Rehber key={sayfa} sayfa={sayfa} />}
        </div>
        {guncellemeHazir && <div className="bilgi yazdirma">Yeni sürüm ({guncellemeHazir}) indirildi. Program kapanınca kurulacak. <a href="#" onClick={(e) => { e.preventDefault(); masaustu()?.yenidenBaslatKur(); }}>Şimdi yeniden başlat</a></div>}
        {bildirim && <div className="uyari yazdirma" onClick={() => useOturum.setState({ bildirim: null })} style={{ cursor: 'pointer' }}>{bildirim} <span className="soluk">(kapat)</span></div>}
        {icerik()}
      </main>
      {sifreAcik && <SifreDegistir kapat={() => setSifreAcik(false)} />}
    </div>
  );
}

function SifreDegistir({ kapat }: { kapat: () => void }) {
  const [eski, setEski] = useState('');
  const [yeni, setYeni] = useState('');
  const [yeni2, setYeni2] = useState('');
  const [hata, setHata] = useState('');
  return (
    <Modal baslik="Şifremi değiştir" kapat={kapat} alt={<>
      <button className="btn" onClick={kapat}>Vazgeç</button>
      <button className="btn birincil" onClick={async () => {
        if (yeni !== yeni2) return setHata('Yeni şifreler aynı değil.');
        try { await api('/api/sifre', { govde: { eski, yeni } }); alert('Şifreniz değiştirildi.'); kapat(); } catch (e) { setHata((e as ApiHatasi).message); }
      }}>Kaydet</button>
    </>}>
      {hata && <div className="hata">{hata}</div>}
      <div className="form-izgara">
        <Alan etiket="Mevcut şifre"><input type="password" value={eski} onChange={(e) => setEski(e.target.value)} /></Alan>
        <Alan etiket="Yeni şifre (en az 6 karakter)"><input type="password" value={yeni} onChange={(e) => setYeni(e.target.value)} /></Alan>
        <Alan etiket="Yeni şifre (tekrar)"><input type="password" value={yeni2} onChange={(e) => setYeni2(e.target.value)} /></Alan>
      </div>
    </Modal>
  );
}
