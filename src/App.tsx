import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  LayoutDashboard, School, DoorOpen, Users, GraduationCap, BookOpen, ListChecks, CalendarDays, Sheet, ShieldCheck,
  UserCog, BarChart3, ArrowLeftRight, Undo2, Redo2, UserRound, MessageSquareText, HelpCircle, ChevronDown, ChevronRight,
} from 'lucide-react';
import { useStore } from './lib/store';
import { cakismalariBul } from './lib/analiz';
import { Rehber } from './components/Rehber';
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

export type Sayfa =
  | 'panel' | 'talimatlar' | 'okul' | 'derslikler' | 'siniflar' | 'ogretmenler' | 'dersler' | 'ogrenciler' | 'atamalar'
  | 'program' | 'carsaf' | 'nobet' | 'gorevlendirme' | 'raporlar' | 'aktarim' | 'yardim';

type MenuOge = [Sayfa, string, ReactNode];
const ANA: MenuOge[] = [
  ['panel', 'Ana Sayfa', <LayoutDashboard size={18} />],
  ['aktarim', 'e-Okul Aktarımı', <ArrowLeftRight size={18} />],
  ['talimatlar', 'Talimat Ver', <MessageSquareText size={18} />],
  ['program', 'Ders Programı', <CalendarDays size={18} />],
];
const GRUPLAR: { ad: string; ogeler: MenuOge[] }[] = [
  {
    ad: 'Günlük İşler',
    ogeler: [
      ['gorevlendirme', 'Yerine Görevlendirme', <UserCog size={17} />],
      ['nobet', 'Nöbet Çizelgesi', <ShieldCheck size={17} />],
      ['carsaf', 'Çarşaf Liste', <Sheet size={17} />],
      ['raporlar', 'Raporlar', <BarChart3 size={17} />],
    ],
  },
  {
    ad: 'Okul Bilgileri',
    ogeler: [
      ['ogretmenler', 'Öğretmenler', <Users size={17} />],
      ['siniflar', 'Şubeler', <GraduationCap size={17} />],
      ['atamalar', 'Ders Dağılımı', <ListChecks size={17} />],
      ['derslikler', 'Derslikler', <DoorOpen size={17} />],
      ['dersler', 'Dersler', <BookOpen size={17} />],
      ['ogrenciler', 'Öğrenciler', <UserRound size={17} />],
      ['okul', 'Okul Ayarları', <School size={17} />],
    ],
  },
];

const BASLIK: Record<Sayfa, string> = {
  panel: 'Ana Sayfa', talimatlar: 'Talimat Ver', okul: 'Okul Ayarları', derslikler: 'Derslikler', siniflar: 'Şubeler', ogretmenler: 'Öğretmenler',
  dersler: 'Dersler', ogrenciler: 'Öğrenciler', atamalar: 'Ders Dağılımı', program: 'Ders Programı', carsaf: 'Çarşaf Liste (Okul Geneli)',
  nobet: 'Nöbet Çizelgesi', gorevlendirme: 'Yerine Ders Görevlendirme', raporlar: 'Raporlar', aktarim: 'e-Okul Aktarımı', yardim: 'Yardım ve Videolar',
};

const KENDI_REHBERI: Sayfa[] = ['panel', 'talimatlar', 'program', 'aktarim', 'yardim'];

export default function App() {
  const [sayfa, setSayfa] = useState<Sayfa>(() => (location.hash.slice(1) as Sayfa) in BASLIK ? (location.hash.slice(1) as Sayfa) : 'panel');
  const veri = useStore((s) => s.veri);
  const { geriAl, yinele, gecmis, ileri } = useStore();
  const cakismaSayisi = useMemo(() => cakismalariBul(veri).filter((c) => ['ogretmen', 'sinif', 'derslik', 'kisit', 'devre'].includes(c.tur)).length, [veri]);
  const [acik, setAcik] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem('menu-acik') ?? '{"Günlük İşler":true}'); } catch { return { 'Günlük İşler': true }; }
  });

  useEffect(() => { location.hash = sayfa; window.scrollTo(0, 0); }, [sayfa]);
  useEffect(() => { try { localStorage.setItem('menu-acik', JSON.stringify(acik)); } catch { /* */ } }, [acik]);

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

  const icerik: Record<Sayfa, ReactNode> = {
    panel: <Panel git={setSayfa} />, talimatlar: <Talimatlar git={setSayfa} />, okul: <OkulAyarlari />, derslikler: <Derslikler />, siniflar: <Siniflar />,
    ogretmenler: <Ogretmenler />, dersler: <Dersler />, ogrenciler: <Ogrenciler />, atamalar: <Atamalar />, program: <Program />, carsaf: <Carsaf />,
    nobet: <Nobet />, gorevlendirme: <Gorevlendirme />, raporlar: <Raporlar />, aktarim: <Aktarim />, yardim: <Yardim />,
  };

  const menuDugme = ([k, ad, ikon]: MenuOge, oncelikli = false) => (
    <button key={k} className={`menu ${sayfa === k ? 'aktif' : ''} ${oncelikli ? 'oncelikli' : ''}`} onClick={() => setSayfa(k)}>
      {ikon} {ad}
      {k === 'program' && cakismaSayisi > 0 && <span className="rozet">{cakismaSayisi}</span>}
      {k === 'talimatlar' && veri.talimatlar.length > 0 && <span className="rozet" style={{ background: 'var(--mavi)' }}>{veri.talimatlar.length}</span>}
    </button>
  );

  return (
    <div className="uygulama">
      <nav className="yan">
        <div className="logo">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" />
          <div>Ders Programı<small>Okul Yönetimi</small></div>
        </div>
        {ANA.map((m) => menuDugme(m, true))}
        {GRUPLAR.map((g) => {
          const grupAcik = acik[g.ad] || g.ogeler.some(([k]) => k === sayfa);
          return (
            <div key={g.ad}>
              <div className="grup" onClick={() => setAcik({ ...acik, [g.ad]: !acik[g.ad] })}>
                <span>{g.ad}</span>{grupAcik ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </div>
              {grupAcik && g.ogeler.map((m) => menuDugme(m))}
            </div>
          );
        })}
        <div style={{ borderTop: '1px solid var(--kenar)', marginTop: 12, paddingTop: 8 }}>
          {menuDugme(['yardim', 'Yardım ve Videolar', <HelpCircle size={18} />])}
        </div>
      </nav>
      <main className="ana">
        <header className="ust">
          <h1>{BASLIK[sayfa]}</h1>
          <span className="bosluk" />
          <span className="okul">{veri.okul.ad || 'Okul adı girilmedi'} · {veri.okul.egitimYili}</span>
          <button className="btn ikon" title="Geri al (Ctrl+Z)" disabled={!gecmis.length} onClick={geriAl}><Undo2 size={17} /></button>
          <button className="btn ikon" title="Yinele (Ctrl+Y)" disabled={!ileri.length} onClick={yinele}><Redo2 size={17} /></button>
        </header>
        {!KENDI_REHBERI.includes(sayfa) && <Rehber key={sayfa} sayfa={sayfa} />}
        {icerik[sayfa]}
      </main>
    </div>
  );
}
