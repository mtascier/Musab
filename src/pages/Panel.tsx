import { useMemo, useState } from 'react';
import { ArrowLeftRight, CalendarDays, MessageSquareText, Printer, PlayCircle } from 'lucide-react';
import { useStore } from '../lib/store';
import { cakismalariBul } from '../lib/analiz';
import { ornekVeri } from '../lib/ornek';
import { VIDEOLAR, type Video } from '../data/rehber';
import { VideoOynatici } from '../components/Rehber';
import type { Sayfa } from '../App';

const selam = () => {
  const s = new Date().getHours();
  return s < 12 ? 'Günaydın' : s < 18 ? 'İyi günler' : 'İyi akşamlar';
};

export default function Panel({ git }: { git: (s: Sayfa) => void }) {
  const veri = useStore((s) => s.veri);
  const degistir = useStore((s) => s.degistir);
  const [video, setVideo] = useState<Video | null>(null);
  const cak = useMemo(() => cakismalariBul(veri), [veri]);
  const toplamSaat = veri.atamalar.reduce((x, a) => x + a.haftalikSaat, 0);
  const yerlesen = veri.yerlesimler.reduce((x, y) => x + y.uzunluk, 0);
  const ogretmensiz = veri.atamalar.filter((a) => !a.ogretmenId).length;
  const ciddi = cak.filter((c) => ['ogretmen', 'sinif', 'derslik', 'kisit', 'devre'].includes(c.tur)).length;
  const veriVar = veri.ogretmenler.length > 0 && veri.atamalar.length > 0;

  const adimlar: { baslik: string; aciklama: string; tamam: boolean; sayfa: Sayfa }[] = [
    { baslik: 'e-Okul\'dan verileri al', aciklama: 'Öğretmenler, şubeler, dersler ve ders dağılımı tek dosyayla gelir', tamam: veriVar, sayfa: 'aktarim' },
    { baslik: 'İsteklerinizi yazın (isteğe bağlı)', aciklama: '"Ahmet Bey salı gelmesin", "iki hoca beraber gelsin" gibi', tamam: veri.talimatlar.length > 0, sayfa: 'talimatlar' },
    { baslik: 'Programı oluşturun', aciklama: 'Tek düğme; sonra isterseniz sürükleyerek düzeltin', tamam: toplamSaat > 0 && yerlesen >= toplamSaat && ciddi === 0, sayfa: 'program' },
    { baslik: 'Yazdırın ve e-Okul\'a yükleyin', aciklama: 'Şube/öğretmen programları, çarşaf liste, e-Okul yükleme dosyası', tamam: false, sayfa: 'aktarim' },
  ];

  return (
    <>
      <div className="karsilama">
        <h2>{selam()}{veri.okul.mudur ? `, Sayın ${veri.okul.mudur}` : ''} 👋</h2>
        <p>{veri.okul.ad ? `${veri.okul.ad} · ${veri.okul.egitimYili} ${veri.okul.donem}. dönem` : 'Ders programını birkaç adımda hazırlayalım. Ne yapmak istersiniz?'}</p>
      </div>

      <div className="secenekler">
        <button className="secenek" onClick={() => git('aktarim')}>
          <div className="s-ikon"><ArrowLeftRight size={22} /></div>
          <b>e-Okul'dan verileri al</b>
          <span>Öğretmen, şube ve ders bilgilerini tek dosyayla getirin.</span>
        </button>
        <button className="secenek" onClick={() => git('talimatlar')}>
          <div className="s-ikon"><MessageSquareText size={22} /></div>
          <b>Yazarak talimat ver</b>
          <span>"Ayşe Hanım pazartesi ilk iki saat boş olsun" gibi.</span>
        </button>
        <button className="secenek" onClick={() => git('program')}>
          <div className="s-ikon"><CalendarDays size={22} /></div>
          <b>Programı oluştur / gör</b>
          <span>Çakışmasız program tek düğmeyle hazırlanır.</span>
        </button>
        <button className="secenek" onClick={() => git('carsaf')}>
          <div className="s-ikon"><Printer size={22} /></div>
          <b>Yazdır</b>
          <span>Şube, öğretmen programları ve okul geneli çarşaf liste.</span>
        </button>
      </div>

      {ciddi > 0 && <div className="hata">⚠ Programda <b>{ciddi}</b> çakışma var. <a href="#" onClick={(e) => { e.preventDefault(); git('program'); }}>Programa git</a></div>}
      {ogretmensiz > 0 && <div className="uyari">{ogretmensiz} dersin öğretmeni belli değil. <a href="#" onClick={(e) => { e.preventDefault(); git('atamalar'); }}>Ders dağılımına git</a></div>}

      <div className="izgara-2">
        <div className="kart">
          <h2>Yapılacaklar</h2>
          {adimlar.map((a, i) => (
            <div key={i} className={`adim ${a.tamam ? 'tamam' : ''}`}>
              <div className="no">{a.tamam ? '✓' : i + 1}</div>
              <div style={{ flex: 1 }}>
                <b>{a.baslik}</b>
                <div className="soluk" style={{ fontSize: 13.5 }}>{a.aciklama}</div>
              </div>
              <button className="btn kucuk" onClick={() => git(a.sayfa)}>Aç</button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 18, marginTop: 14, flexWrap: 'wrap' }}>
            {[['Şube', veri.siniflar.length], ['Öğretmen', veri.ogretmenler.length], ['Haftalık ders', toplamSaat], ['Yerleşen', `${toplamSaat ? Math.round((yerlesen / toplamSaat) * 100) : 0}%`]].map(([a, d]) => (
              <div key={a as string} className="istatistik"><b style={{ fontSize: 22 }}>{d}</b><span>{a}</span></div>
            ))}
          </div>
        </div>
        <div>
          <div className="kart">
            <h2>Nasıl kullanılır? (Videolu)</h2>
            {VIDEOLAR.map((v) => (
              <button key={v.id} className="btn" style={{ width: '100%', justifyContent: 'flex-start', marginBottom: 8 }} onClick={() => setVideo(v)}>
                <PlayCircle size={18} color="var(--vurgu)" /> {v.baslik} <span className="soluk" style={{ marginLeft: 'auto' }}>{v.sure}</span>
              </button>
            ))}
          </div>
          {!veriVar && (
            <div className="kart">
              <h2>Önce denemek ister misiniz?</h2>
              <p className="soluk">16 şubelik hayalî bir ortaokul yükleyip uygulamayı gönül rahatlığıyla deneyebilirsiniz. Sonra "Tümünü Sıfırla" ile silersiniz.</p>
              <button className="btn birincil" onClick={() => (!veri.siniflar.length || confirm('Mevcut verilerin yerini alacak. Devam?')) && degistir(ornekVeri())}>Örnek okulu yükle</button>
            </div>
          )}
        </div>
      </div>
      {video && <VideoOynatici video={video} kapat={() => setVideo(null)} />}
    </>
  );
}
