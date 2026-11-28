import { useMemo, useRef, useState } from 'react';
import { Check, Mic, MicOff, Play, Plus, Settings2, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { Modal } from '../components/ortak';
import { Rehber } from '../components/Rehber';
import type { Talimat } from '../lib/types';
import { talimatAcikla, talimatAyristir, talimatKontrol, talimatOnKontrol, TALIMAT_TURU_ADLARI } from '../lib/talimat';
import { apiAnahtariGetir, apiAnahtariKaydet, hataMetni, yapayZekaIleAyristir } from '../lib/yapayZeka';
import type { Sayfa } from '../App';

// Tarayıcının konuşma tanıma özelliği (Chrome/Edge)
type Tanima = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void; onend: () => void; onerror: () => void };
const TanimaSinifi = navigator.userAgent.includes('Electron') ? undefined : (window as unknown as { SpeechRecognition?: new () => Tanima; webkitSpeechRecognition?: new () => Tanima }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: new () => Tanima }).webkitSpeechRecognition;

export default function Talimatlar({ git }: { git: (s: Sayfa) => void }) {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const [metin, setMetin] = useState('');
  const [onizleme, setOnizleme] = useState<Talimat[] | null>(null);
  const [uyari, setUyari] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [aiKullan, setAiKullan] = useState(!!apiAnahtariGetir());
  const [ayarAcik, setAyarAcik] = useState(false);
  const [dinliyor, setDinliyor] = useState(false);
  const tanima = useRef<Tanima | null>(null);
  const kontrol = useMemo(() => talimatKontrol(veri), [veri]);
  const programVar = veri.yerlesimler.length > 0;

  // Örnek cümleler okulun gerçek öğretmen adlarıyla
  const ornekler = useMemo(() => {
    const t = veri.ogretmenler;
    const a = t[0] ? `${t[0].ad} ${t[0].soyad}` : 'Ahmet Yılmaz';
    const b = t[1] ? `${t[1].ad} ${t[1].soyad}` : 'Ayşe Kaya';
    const c = t[2] ? `${t[2].ad} ${t[2].soyad}` : 'Mehmet Demir';
    const d = t[3] ? `${t[3].ad} ${t[3].soyad}` : 'Fatma Şahin';
    return [
      `${a} pazartesi ve salı ilk iki saat boş olsun`,
      `${b} ile ${c} beraber gidip geliyorlar`,
      `${d} haftada 3 gün gelsin`,
      `${a} cuma günü gelmesin`,
      'Beden eğitimi son saatte olmasın',
      `${c} günde en fazla 6 ders girsin`,
      `${b} için boş saat olmasın`,
      `${d} sadece salı ve perşembe öğleden sonra müsait değil`,
    ];
  }, [veri.ogretmenler]);

  const anla = async () => {
    if (!metin.trim()) return;
    if (!veri.ogretmenler.length) { setUyari('Önce öğretmen listesini e-Okul\'dan alın veya ekleyin.'); return; }
    setYukleniyor(true);
    setUyari(null);
    try {
      const r = aiKullan && apiAnahtariGetir() ? await yapayZekaIleAyristir(metin, veri) : talimatAyristir(metin, veri);
      setOnizleme(r.talimatlar);
      setUyari(r.uyari ?? (r.talimatlar.length ? null : 'Bu cümleden bir kural çıkaramadım. Öğretmenin adını ve soyadını, günü ve saati yazmayı deneyin.'));
    } catch (e) {
      // yapay zekâ başarısız olursa yerel anlamaya dön
      const r = talimatAyristir(metin, veri);
      setOnizleme(r.talimatlar);
      setUyari(`${hataMetni(e)} — Bunun yerine yerel anlama kullanıldı.${r.uyari ? ' ' + r.uyari : ''}`);
    } finally {
      setYukleniyor(false);
    }
  };

  const ekle = (liste: Talimat[]) => {
    guncelle((v) => { v.talimatlar.push(...liste); });
    setOnizleme((o) => (o ? o.filter((x) => !liste.includes(x)) : o));
    if (onizleme && onizleme.length === liste.length) { setMetin(''); setOnizleme(null); setUyari(null); }
  };

  const mikrofon = () => {
    if (!TanimaSinifi) return;
    if (dinliyor) { tanima.current?.stop(); return; }
    const r = new TanimaSinifi();
    r.lang = 'tr-TR';
    r.interimResults = true;
    r.continuous = true;
    const bas = metin ? metin.trimEnd() + ' ' : '';
    r.onresult = (e) => {
      let s = '';
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setMetin(bas + s);
    };
    r.onend = () => setDinliyor(false);
    r.onerror = () => setDinliyor(false);
    tanima.current = r;
    r.start();
    setDinliyor(true);
  };

  const ihlalSayisi = veri.talimatlar.filter((t) => t.aktif && (kontrol.get(t.id)?.length ?? 0) > 0).length;

  return (
    <>
      <Rehber sayfa="talimatlar" />
      <div className="kart">
        <h2 style={{ fontSize: 18 }}>Ne istiyorsunuz?</h2>
        <textarea
          className="talimat-kutu"
          value={metin}
          onChange={(e) => setMetin(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) anla(); }}
          placeholder="Örneğin: Ahmet Yılmaz pazartesi ve salı ilk iki saat boş olsun. Ayşe Kaya ile Mehmet Demir beraber gidip geliyorlar."
        />
        <div className="araclar" style={{ marginTop: 10 }}>
          <button className="btn birincil buyuk" onClick={anla} disabled={yukleniyor || !metin.trim()}><Wand2 size={18} /> {yukleniyor ? 'Anlıyorum…' : 'Anla'}</button>
          {TanimaSinifi && (
            <button className={`btn buyuk mikrofon ${dinliyor ? 'dinliyor' : ''}`} onClick={mikrofon} title="Sesli söyleyin">{dinliyor ? <><MicOff size={18} /> Durdur</> : <><Mic size={18} /> Sesle söyle</>}</button>
          )}
          <span style={{ flex: 1 }} />
          <label className="onay" title={apiAnahtariGetir() ? '' : 'Önce ayarlardan anahtar girin'}>
            <input type="checkbox" checked={aiKullan && !!apiAnahtariGetir()} disabled={!apiAnahtariGetir()} onChange={(e) => setAiKullan(e.target.checked)} />
            <Sparkles size={15} /> Yapay zekâ ile anla
          </label>
          <button className="btn ikon" title="Yapay zekâ ayarı" onClick={() => setAyarAcik(true)}><Settings2 size={16} /></button>
        </div>
        <div style={{ marginTop: 8 }}>
          <span className="soluk" style={{ fontSize: 13 }}>Örnekler (tıklayın): </span>
          {ornekler.map((o) => <button key={o} className="ornek-cip" onClick={() => setMetin((m) => (m ? m.trimEnd() + '\n' : '') + o)}>{o}</button>)}
        </div>

        {uyari && <div className="uyari" style={{ marginTop: 14 }}>{uyari}</div>}
        {onizleme && onizleme.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <h3>Şunu anladım — doğru mu?</h3>
            {onizleme.map((t, i) => {
              const sorun = talimatOnKontrol(t, veri);
              return (
                <div key={i} className="talimat-kart" style={{ borderColor: sorun ? '#f0b6b6' : '#b7dfc3', background: sorun ? '#fff8f8' : '#f7fdf9' }}>
                  <div style={{ flex: 1 }}>
                    <div><span className="etiket">{TALIMAT_TURU_ADLARI[t.tur]}</span></div>
                    <div style={{ fontSize: 16, margin: '4px 0' }}>{talimatAcikla(t, veri)}</div>
                    {sorun && <div style={{ color: 'var(--kirmizi)', fontSize: 14 }}>⚠ {sorun}</div>}
                    <label className="onay" style={{ fontSize: 13 }}><input type="checkbox" checked={t.kesin} onChange={(e) => setOnizleme(onizleme.map((x) => (x === t ? { ...x, kesin: e.target.checked } : x)))} /> Kesin kural (işaretsizse "mümkünse")</label>
                  </div>
                  <button className="btn" onClick={() => ekle([t])}><Plus size={15} /> Ekle</button>
                </div>
              );
            })}
            <div className="araclar">
              {onizleme.length > 1 && <button className="btn basari-btn" onClick={() => ekle(onizleme)}><Check size={15} /> Hepsini ekle</button>}
              <button className="btn" onClick={() => { setOnizleme(null); setUyari(null); }}>Vazgeç</button>
            </div>
          </div>
        )}
      </div>

      <div className="kart">
        <div className="araclar">
          <h2 style={{ margin: 0, flex: 1 }}>Kayıtlı talimatlar ({veri.talimatlar.length})</h2>
          {programVar && veri.talimatlar.length > 0 && (
            <span className={`durum ${ihlalSayisi ? 'hata' : 'ok'}`}>{ihlalSayisi ? `${ihlalSayisi} talimata uyulmuyor` : 'Tümüne uyuluyor ✓'}</span>
          )}
          <button className="btn birincil" disabled={!veri.atamalar.length} onClick={() => { sessionStorage.setItem('otomatik-olustur', '1'); git('program'); }}><Play size={15} /> Bu talimatlarla programı oluştur</button>
        </div>
        {!veri.talimatlar.length && <p className="soluk">Henüz talimat yok. Yukarıya yazarak ekleyin. Talimat vermeden de program oluşturabilirsiniz.</p>}
        {veri.talimatlar.map((t, i) => {
          const sorunlar = kontrol.get(t.id) ?? [];
          return (
            <div key={t.id} className={`talimat-kart ${t.aktif ? '' : 'pasif'}`}>
              <input type="checkbox" checked={t.aktif} title="Etkin / pasif" onChange={(e) => guncelle((v) => { v.talimatlar[i].aktif = e.target.checked; })} style={{ marginTop: 5, width: 18, height: 18 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15.5 }}>{talimatAcikla(t, veri)}</div>
                {t.metin && <div className="alinti">“{t.metin}”</div>}
                {t.aktif && programVar && sorunlar.length > 0 && (
                  <details style={{ fontSize: 13, color: 'var(--kirmizi)', marginTop: 4 }}>
                    <summary>{sorunlar.length} yerde uyulmuyor — ayrıntı</summary>
                    <ul style={{ margin: 0 }}>{sorunlar.slice(0, 10).map((s, j) => <li key={j}>{s}</li>)}</ul>
                    <div className="soluk">Programı yeniden oluşturun. Hâlâ uyulmuyorsa diğer kurallarla çelişiyor olabilir.</div>
                  </details>
                )}
              </div>
              {t.aktif && <span className={`durum ${!programVar ? 'bekle' : sorunlar.length ? 'hata' : 'ok'}`}>{!programVar ? 'Program bekleniyor' : sorunlar.length ? '⚠ Uyulmuyor' : '✓ Uyuluyor'}</span>}
              <button className="btn ikon tehlike" title="Sil" onClick={() => guncelle((v) => { v.talimatlar.splice(i, 1); })}><Trash2 size={15} /></button>
            </div>
          );
        })}
      </div>

      {ayarAcik && <AiAyar kapat={() => { setAyarAcik(false); setAiKullan(!!apiAnahtariGetir()); }} />}
    </>
  );
}

function AiAyar({ kapat }: { kapat: () => void }) {
  const [k, setK] = useState(apiAnahtariGetir());
  return (
    <Modal baslik="Yapay zekâ ile anlama (isteğe bağlı)" kapat={kapat} alt={<>
      {apiAnahtariGetir() && <button className="btn tehlike" onClick={() => { apiAnahtariKaydet(''); kapat(); }}>Anahtarı sil</button>}
      <button className="btn" onClick={kapat}>Vazgeç</button>
      <button className="btn birincil" onClick={() => { apiAnahtariKaydet(k); kapat(); }}>Kaydet</button>
    </>}>
      <p>Uygulama talimatları <b>internetsiz</b> de anlar. Çok serbest veya karmaşık cümleler için Claude yapay zekâsını kullanabilirsiniz.</p>
      <ul>
        <li>console.anthropic.com adresinden bir API anahtarı alıp aşağıya yapıştırın.</li>
        <li>Anahtar yalnızca <b>bu bilgisayarda</b> saklanır, yedek dosyalarına yazılmaz.</li>
        <li>Yapay zekâya sadece talimat metni, öğretmen adları/branşları, ders ve şube adları gönderilir. T.C. kimlik no, telefon ve öğrenci bilgileri <b>gönderilmez</b>.</li>
        <li>Kullanım ücreti anahtar sahibinin hesabından düşer (talimat başına çok küçük bir tutar).</li>
      </ul>
      <input type="password" value={k} onChange={(e) => setK(e.target.value)} placeholder="sk-ant-…" style={{ width: '100%' }} />
    </Modal>
  );
}
