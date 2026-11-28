import { useRef, useState } from 'react';
import { ClipboardPaste, Download, FileSpreadsheet, FileUp, RotateCcw, Upload, Database } from 'lucide-react';
import { useStore, veriDuzelt } from '../lib/store';
import { Alan } from '../components/ortak';
import { ALANLAR, dosyaOku, eslesmeTahmin, metinOku, sablonIndir, satirNesneleri, uygula, type AktarimRaporu, type AktarimTuru, type Eslesme, type Tablo } from '../lib/aktarim';
import { excelIndir, jsonYedekIndir } from '../lib/disaAktar';
import { ornekVeri } from '../lib/ornek';
import { bosVeri } from '../lib/varsayilan';
import { fetDosyasiYaz, fetIceAktar, fetZamanCizelgesiCsv, type FetRapor } from '../lib/fet';
import { cakismalariBul } from '../lib/analiz';
import { indir } from '../lib/util';
import { Rehber } from '../components/Rehber';

const TURLER: Record<AktarimTuru, { ad: string; kaynak: string }> = {
  ogretmen: { ad: 'Öğretmen / Personel Listesi', kaynak: 'MEBBİS → Personel Modülü → personel listesi raporunu Excel olarak alın. ya da e-Okul → Kurum İşlemleri → Personel bilgileri ekranındaki tabloyu kopyalayın.' },
  ogrenci: { ad: 'Öğrenci / Sınıf Listesi', kaynak: 'e-Okul → Öğrenci İşlemleri → Raporlar → Sınıf (şube) listesi raporunu Excel olarak indirin. Tüm şubeleri tek dosyada ya da tek tek yükleyebilirsiniz. Şubeler otomatik oluşturulur, mevcutlar güncellenir.' },
  atama: { ad: 'Ders Dağılımı (Şube–Ders–Öğretmen–Saat)', kaynak: 'e-Okul → Kurum İşlemleri → Ders/Öğretmen atama (ders dağılım) ekranındaki tabloyu kopyalayın veya ders dağılım raporunu Excel olarak alın. Dosyada şube, ders, öğretmen ve haftalık saat sütunları olmalı.' },
  derslik: { ad: 'Derslik Listesi', kaynak: 'Kendi hazırladığınız Excel listesi (şablonu aşağıdan indirebilirsiniz).' },
};

export default function Aktarim() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const degistir = useStore((s) => s.degistir);
  const [tur, setTur] = useState<AktarimTuru>('ogrenci');
  const [tablolar, setTablolar] = useState<Tablo[]>([]);
  const [sayfa, setSayfa] = useState(0);
  const [baslik, setBaslik] = useState(0);
  const [eslesme, setEslesme] = useState<Eslesme>({});
  const [yapistir, setYapistir] = useState('');
  const [rapor, setRapor] = useState<AktarimRaporu | null>(null);
  const [hata, setHata] = useState('');
  const dosyaRef = useRef<HTMLInputElement>(null);
  const yedekRef = useRef<HTMLInputElement>(null);
  const tablo = tablolar[sayfa];
  const fetRef = useRef<HTMLInputElement>(null);
  const [fetRapor, setFetRapor] = useState<FetRapor | null>(null);
  const [fetHata, setFetHata] = useState('');
  const fetSec = async (f: File) => {
    setFetHata('');
    setFetRapor(null);
    try {
      const xml = await f.text();
      if (veri.atamalar.length && !confirm('e-Okul verisi yüklenince mevcut ders dağılımı ve program, e-Okul\'daki bilgilerle değiştirilecek (öğretmen kısıtları ve talimatlar korunur). Devam edilsin mi?')) return;
      let r: FetRapor | null = null;
      let hata = '';
      guncelle((v) => { try { r = fetIceAktar(v, xml); } catch (e) { hata = (e as Error).message; } });
      if (hata) setFetHata(hata);
      else setFetRapor(r);
    } catch (e) { setFetHata((e as Error).message); }
  };
  const eokulaGonder = () => {
    if (!veri.yerlesimler.length) return alert('Önce "Ders Programı" ekranında programı oluşturun.');
    const ciddi = cakismalariBul(veri).filter((c) => ['ogretmen', 'sinif', 'derslik'].includes(c.tur)).length;
    if (ciddi && !confirm(`Programda ${ciddi} çakışma var. Yine de dosya oluşturulsun mu?`)) return;
    const { csv, eksikKimlik } = fetZamanCizelgesiCsv(veri);
    if (eksikKimlik && !confirm(`${eksikKimlik} ders e-Okul dosyasından gelmediği için e-Okul'da karşılığı olmayabilir. En sağlıklı yol: önce e-Okul dosyasını (Adım 1) yükleyip programı onunla oluşturmaktır. Yine de indirilsin mi?`)) return;
    indir('mebeokuldangelendata_timetable.csv', csv, 'text/csv;charset=utf-8');
  };

  const yukle = (t: Tablo[], tr = tur) => {
    setTablolar(t);
    setSayfa(0);
    setRapor(null);
    setHata('');
    if (t[0]) {
      const tahmin = eslesmeTahmin(t[0], tr);
      setBaslik(tahmin.baslikSatiri);
      setEslesme(tahmin.eslesme);
    }
  };

  const sayfaSec = (i: number) => {
    setSayfa(i);
    const tahmin = eslesmeTahmin(tablolar[i], tur);
    setBaslik(tahmin.baslikSatiri);
    setEslesme(tahmin.eslesme);
  };

  const uygulaTik = () => {
    if (!tablo) return;
    const eksik = ALANLAR[tur].filter((a) => a.zorunlu && (eslesme[a.anahtar] ?? -1) < 0);
    if (tur !== 'derslik' && (eslesme.adSoyad ?? -1) < 0 && (eslesme.ad ?? -1) < 0 && tur !== 'atama') eksik.push({ anahtar: 'ad', etiket: 'Adı veya Adı Soyadı', esanlamlar: [] });
    if (eksik.length) return setHata(`Şu sütunları eşleştirin: ${eksik.map((e) => e.etiket).join(', ')}`);
    // Birden fazla sayfa varsa (ör. her şube ayrı sayfa) hepsini aynı eşleşmeyle uygula
    let toplam: AktarimRaporu | null = null;
    guncelle((v) => {
      const hedef = tablolar.length > 1 && confirm(`Dosyada ${tablolar.length} sayfa var. Hepsi aktarılsın mı? (Hayır: sadece seçili sayfa)`) ? tablolar : [tablo];
      for (const t of hedef) {
        const e = t === tablo ? { baslikSatiri: baslik, eslesme } : eslesmeTahmin(t, tur);
        const r = uygula(v, tur, satirNesneleri(t, e.baslikSatiri, e.eslesme));
        toplam = toplam ? { eklenen: toplam.eklenen + r.eklenen, guncellenen: toplam.guncellenen + r.guncellenen, atlanan: toplam.atlanan + r.atlanan, yeniSinif: toplam.yeniSinif + r.yeniSinif, uyarilar: [...toplam.uyarilar, ...r.uyarilar].slice(0, 15) } : r;
      }
    });
    setRapor(toplam);
    setTablolar([]);
    setYapistir('');
  };

  return (
    <>
      <Rehber sayfa="aktarim" />
      <div className="kart">
        <h2>e-Okul ile otomatik aktarım (önerilen yol)</h2>
        <p className="soluk" style={{ marginTop: 0 }}>e-Okul'un okullara sunduğu "Haftalık Ders Dağıtım Programı" dosyası kullanılır. Öğretmenler, şubeler, dersler, ders saatleri ve kim hangi sınıfa hangi dersi veriyor — hepsi tek dosyayla gelir. Program hazırlanınca yine tek dosyayla e-Okul'a geri gönderilir.</p>
        <div className="izgara-2">
          <div className="adim-kart">
            <h3><span className="rozet-no">1</span>e-Okul'dan verileri al</h3>
            <ol style={{ paddingLeft: 20, lineHeight: 1.7 }}>
              <li>e-Okul Yönetim Bilgi Sistemi'ne okul yöneticisi olarak girin.</li>
              <li>Şu ekranların dolu olduğundan emin olun: <b>Ders başlangıç-bitiş saatleri</b> (IOK09001), <b>Şube oluşturma</b> (IOK03001), <b>Seçmeli dersler</b> (IOK09003), <b>Şube öğretmenleri</b> (IOK09004).</li>
              <li><b>"Haftalık Ders Dağıtım Programı Verileri İndir"</b> (IOK09008) ekranında <b>İndir</b>'e basıp dosyayı kaydedin (adı genelde <code>mebeokuldangelendata</code> olur).</li>
              <li>Kaydettiğiniz dosyayı aşağıdan seçin.</li>
            </ol>
            <input ref={fetRef} type="file" accept=".fet,.xml,application/xml,text/xml" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) fetSec(f); e.target.value = ''; }} />
            <button className="btn birincil buyuk" onClick={() => fetRef.current?.click()}><Upload size={18} /> e-Okul dosyasını seç</button>
            {fetHata && <div className="hata" style={{ marginTop: 10 }}>{fetHata}</div>}
            {fetRapor && (
              <div className="basari" style={{ marginTop: 10 }}>
                ✓ e-Okul verileri alındı: {fetRapor.ogretmen} yeni öğretmen, {fetRapor.sinif} yeni şube, {fetRapor.ders} yeni ders, <b>{fetRapor.atama} ders ataması</b>{fetRapor.kisit ? `, ${fetRapor.kisit} öğretmen kısıtı` : ''}{fetRapor.kilitli ? `, ${fetRapor.kilitli} sabit ders` : ''}.
                {fetRapor.uyarilar.length > 0 && <details><summary>{fetRapor.uyarilar.length} not</summary><ul style={{ margin: 0 }}>{fetRapor.uyarilar.map((u, i) => <li key={i}>{u}</li>)}</ul></details>}
              </div>
            )}
          </div>
          <div className="adim-kart">
            <h3><span className="rozet-no">2</span>Programı e-Okul'a geri yükle</h3>
            <ol style={{ paddingLeft: 20, lineHeight: 1.7 }}>
              <li>Programı oluşturup kontrol edin.</li>
              <li>Aşağıdaki düğmeyle <b>e-Okul yükleme dosyasını</b> indirin (<code>mebeokuldangelendata_timetable.csv</code>).</li>
              <li>e-Okul'daki ders programı yükleme ekranında <b>Gözat</b> ile dosyayı seçip <b>Yükle</b>'ye basın.</li>
              <li>Birkaç şubenin programını e-Okul'da kontrol edin, sonra <b>"Yeni oluşturulmuş ders programını kabul ediyorum"</b> ile onaylayın.</li>
            </ol>
            <div className="uyari" style={{ fontSize: 14 }}>⚠ e-Okul'da onayladığınızda <b>eski program silinir</b> ve geri alınamaz. Önce kontrol edin.</div>
            <div className="araclar">
              <button className="btn basari-btn buyuk" onClick={eokulaGonder}><Download size={18} /> e-Okul yükleme dosyasını indir</button>
              <button className="btn" onClick={() => indir(`${veri.okul.ad || 'okul'}.fet`, fetDosyasiYaz(veri), 'application/xml')} title="Ücretsiz FET programında açmak için">FET dosyası (.fet)</button>
            </div>
          </div>
        </div>
        <p className="soluk" style={{ fontSize: 13, marginBottom: 0 }}>Not: e-Okul'a şifrenizle otomatik giriş yapılmaz; bu, güvenlik ve MEB kullanım koşulları gereğidir. Ekran adları/kodları MEB tarafından değiştirilebilir — bulamazsanız okulunuzun e-Okul yetkilisine "ders dağıtım programı verileri indir" ekranını sorun.</p>
      </div>

      <div className="kart">
        <h2>Diğer yollar: Excel raporu veya kopyala-yapıştır</h2>
        <p className="soluk" style={{ marginTop: 0 }}>Öğrenci listeleri, MEBBİS personel listesi gibi raporlar için: e-Okul/MEBBİS'ten aldığınız <b>Excel</b> dosyasını yükleyin ya da sayfadaki tabloyu <b>seçip kopyalayarak</b> yapıştırın. Sütun başlıkları (Adı, Soyadı, T.C. Kimlik No, Branş, Sınıf/Şube…) otomatik tanınır.</p>
        <div className="araclar">
          {(Object.keys(TURLER) as AktarimTuru[]).map((k) => (
            <button key={k} className={`btn ${tur === k ? 'birincil' : ''}`} onClick={() => { setTur(k); if (tablolar.length) { const t = eslesmeTahmin(tablolar[sayfa], k); setBaslik(t.baslikSatiri); setEslesme(t.eslesme); } }}>{TURLER[k].ad}</button>
          ))}
        </div>
        <p className="soluk"><b>Kaynak:</b> {TURLER[tur].kaynak}</p>

        <div className="izgara-2">
          <div>
            <h3><FileUp size={15} /> 1) Excel / CSV dosyası yükle</h3>
            <input ref={dosyaRef} type="file" accept=".xls,.xlsx,.csv,.ods,.txt,.html,.htm" style={{ display: 'none' }} onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try { yukle(await dosyaOku(f)); } catch (err) { setHata('Dosya okunamadı: ' + (err as Error).message); }
              e.target.value = '';
            }} />
            <button className="btn birincil" onClick={() => dosyaRef.current?.click()}><Upload size={15} /> Dosya Seç</button>{' '}
            <button className="btn" onClick={() => sablonIndir(tur)}><Download size={15} /> Boş şablon indir</button>
          </div>
          <div>
            <h3><ClipboardPaste size={15} /> 2) veya e-Okul tablosunu yapıştır</h3>
            <textarea value={yapistir} onChange={(e) => setYapistir(e.target.value)} rows={4} style={{ width: '100%' }} placeholder="e-Okul sayfasındaki tabloyu fareyle seçip Ctrl+C ile kopyalayın, buraya Ctrl+V ile yapıştırın." />
            <button className="btn" disabled={!yapistir.trim()} onClick={() => yukle([metinOku(yapistir)])}>Yapıştırılanı Oku</button>
          </div>
        </div>

        {hata && <div className="hata" style={{ marginTop: 12 }}>{hata}</div>}
        {rapor && (
          <div className="basari" style={{ marginTop: 12 }}>
            ✓ Aktarım tamamlandı: <b>{rapor.eklenen}</b> eklendi, <b>{rapor.guncellenen}</b> güncellendi, {rapor.atlanan} satır atlandı{rapor.yeniSinif ? `, ${rapor.yeniSinif} yeni şube oluşturuldu` : ''}.
            {rapor.uyarilar.length > 0 && <ul style={{ margin: '6px 0 0' }}>{rapor.uyarilar.map((u, i) => <li key={i}>{u}</li>)}</ul>}
          </div>
        )}

        {tablo && (
          <div style={{ marginTop: 16 }}>
            <h3>3) Sütunları kontrol edin</h3>
            <div className="araclar">
              {tablolar.length > 1 && (
                <Alan etiket="Sayfa"><select value={sayfa} onChange={(e) => sayfaSec(+e.target.value)}>{tablolar.map((t, i) => <option key={i} value={i}>{t.ad} ({t.satirlar.length} satır)</option>)}</select></Alan>
              )}
              <Alan etiket="Başlık satırı"><select value={baslik} onChange={(e) => setBaslik(+e.target.value)}>{tablo.satirlar.slice(0, 20).map((r, i) => <option key={i} value={i}>{i + 1}: {r.filter(Boolean).slice(0, 4).join(' | ').slice(0, 60)}</option>)}</select></Alan>
            </div>
            <div className="izgara">
              {ALANLAR[tur].map((a) => (
                <Alan key={a.anahtar} etiket={`${a.etiket}${a.zorunlu ? ' *' : ''}`}>
                  <select value={eslesme[a.anahtar] ?? -1} onChange={(e) => setEslesme({ ...eslesme, [a.anahtar]: +e.target.value })} style={{ borderColor: (eslesme[a.anahtar] ?? -1) >= 0 ? 'var(--yesil)' : undefined }}>
                    <option value={-1}>— Yok —</option>
                    {(tablo.satirlar[baslik] ?? []).map((b, i) => <option key={i} value={i}>{b || `Sütun ${i + 1}`}</option>)}
                  </select>
                </Alan>
              ))}
            </div>
            <h3 style={{ marginTop: 14 }}>Önizleme ({tablo.satirlar.length - baslik - 1} satır)</h3>
            <div className="tablo-kap" style={{ maxHeight: 260 }}>
              <table className="liste">
                <thead><tr>{ALANLAR[tur].filter((a) => (eslesme[a.anahtar] ?? -1) >= 0).map((a) => <th key={a.anahtar}>{a.etiket}</th>)}</tr></thead>
                <tbody>
                  {satirNesneleri(tablo, baslik, eslesme).slice(0, 10).map((r, i) => (
                    <tr key={i}>{ALANLAR[tur].filter((a) => (eslesme[a.anahtar] ?? -1) >= 0).map((a) => <td key={a.anahtar}>{r[a.anahtar]}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="araclar" style={{ marginTop: 12 }}>
              <button className="btn birincil" onClick={uygulaTik}><Database size={15} /> İçe Aktar</button>
              <button className="btn" onClick={() => setTablolar([])}>Vazgeç</button>
            </div>
          </div>
        )}
      </div>

      <div className="izgara-2">
        <div className="kart">
          <h2>Dışa Aktar</h2>
          <p className="soluk">Excel dosyası: çarşaf liste, öğretmen çarşafı, ders yükü, <b>e-Okul giriş listesi</b> (her şube için gün/saat/ders/öğretmen; e-Okul Ders Programı ekranına girerken kolaylık sağlar), ders dağılımı ve her şube/öğretmen/derslik için ayrı sayfalar.</p>
          <div className="araclar">
            <button className="btn birincil" onClick={() => excelIndir(veri)}><FileSpreadsheet size={15} /> Excel Olarak İndir</button>
            <button className="btn" onClick={() => jsonYedekIndir(veri)}><Download size={15} /> Yedek Al (.json)</button>
          </div>
          <p className="soluk" style={{ fontSize: 12 }}>PDF için: ilgili ekranda "Yazdır" → yazıcı olarak "PDF olarak kaydet" seçin.</p>
        </div>
        <div className="kart">
          <h2>Yedekten Geri Yükle / Sıfırla</h2>
          <p className="soluk">Veriler bu bilgisayardaki tarayıcıda saklanır. Düzenli yedek alın; başka bilgisayara geçerken yedek dosyasını buradan yükleyin.</p>
          <input ref={yedekRef} type="file" accept=".json" style={{ display: 'none' }} onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const v = JSON.parse(await f.text());
              if (!v.okul || !Array.isArray(v.siniflar)) throw new Error('Geçerli bir yedek dosyası değil');
              if (confirm('Mevcut verilerin yerine yedek yüklensin mi?')) degistir(veriDuzelt(v));
            } catch (err) { alert('Yedek okunamadı: ' + (err as Error).message); }
            e.target.value = '';
          }} />
          <div className="araclar">
            <button className="btn" onClick={() => yedekRef.current?.click()}><Upload size={15} /> Yedek Yükle</button>
            <button className="btn" onClick={() => confirm('Örnek okul verisi yüklensin mi? Mevcut verilerin yerini alır (Geri Al ile dönülebilir).') && degistir(ornekVeri())}>Örnek Veri Yükle</button>
            <button className="btn tehlike" onClick={() => confirm('TÜM veriler silinsin mi? Önce yedek almanız önerilir.') && degistir(bosVeri())}><RotateCcw size={15} /> Tümünü Sıfırla</button>
          </div>
        </div>
      </div>
    </>
  );
}
