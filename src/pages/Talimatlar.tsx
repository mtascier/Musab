import { useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Play, Settings2, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { Modal } from '../components/ortak';
import { talimatAcikla, talimatKontrol } from '../lib/talimat';
import { komutAyristir, islemAcikla, islemUyari, islemUygula, type Islem } from '../lib/komut';
import { apiAnahtariGetir, apiAnahtariKaydet, hataMetni, komutYapayZeka } from '../lib/yapayZeka';
import type { Sayfa } from '../App';

// Tarayıcının konuşma tanıma özelliği (Chrome/Edge; masaüstü programında yok)
type Tanima = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void };
const TanimaSinifi = navigator.userAgent.includes('Electron')
  ? undefined
  : (window as unknown as { SpeechRecognition?: new () => Tanima; webkitSpeechRecognition?: new () => Tanima }).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: new () => Tanima }).webkitSpeechRecognition;

export default function Talimatlar({ git }: { git: (s: Sayfa) => void }) {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const [metin, setMetin] = useState('');
  const [onizleme, setOnizleme] = useState<Islem[] | null>(null);
  const [secili, setSecili] = useState<boolean[]>([]);
  const [uyari, setUyari] = useState<string | null>(null);
  const [sonuc, setSonuc] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [ayarAcik, setAyarAcik] = useState(false);
  const [dinliyor, setDinliyor] = useState(false);
  const tanima = useRef<Tanima | null>(null);
  const kontrol = useMemo(() => talimatKontrol(veri), [veri]);
  const programVar = veri.yerlesimler.length > 0;
  const aiVar = !!apiAnahtariGetir();

  const ornekler = useMemo(() => {
    const t = veri.ogretmenler;
    const ad = (i: number, y: string) => (t[i] ? `${t[i].ad} ${t[i].soyad}` : y);
    const s = veri.siniflar[0] ? `${veri.siniflar[0].seviye}-${veri.siniflar[0].sube}` : '5-A';
    return [
      `${s} pazartesi 3. saat ile salı 5. saati değiştir`,
      `${ad(0, 'Ahmet Yılmaz')} pazartesi ilk iki saat boş olsun`,
      `${ad(1, 'Ayşe Kaya')} ile ${ad(2, 'Mehmet Demir')} beraber gidip geliyorlar`,
      `${s} matematiğini ${ad(3, 'Fatma Şahin')} versin`,
      'İlk ders 08:30, ders 40 dakika, teneffüs 10 dakika, öğle arası 5. dersten sonra 40 dakika',
      `${ad(0, 'Ahmet Yılmaz')} salı bahçe nöbetçisi olsun`,
      'Beden eğitimi son saatte olmasın',
    ];
  }, [veri.ogretmenler, veri.siniflar]);

  const anla = async () => {
    if (!metin.trim()) return;
    setYukleniyor(true);
    setUyari(null);
    setSonuc(null);
    try {
      const yerel = komutAyristir(metin, veri);
      let islemler = yerel.islemler;
      let not: string | null = yerel.anlasilmayan.length ? `Anlaşılamayan: “${yerel.anlasilmayan.join('”, “')}”.` : null;
      // Yerel ayrıştırıcı anlamadıysa ve yapay zekâ ayarlıysa ona sor
      if (aiVar && (yerel.anlasilmayan.length || !islemler.length)) {
        try {
          const ai = await komutYapayZeka(metin, veri);
          islemler = ai.islemler;
          not = ai.uyari;
        } catch (e) {
          not = `${not ?? ''} Yapay zekâ kullanılamadı: ${hataMetni(e)}`;
        }
      }
      setOnizleme(islemler);
      setSecili(islemler.map(() => true));
      if (!islemler.length) not = not ?? 'Bu cümleden bir işlem çıkaramadım.';
      if (!islemler.length && !aiVar) not += ' Örneklerdeki gibi yazmayı deneyin veya ayarlardan yapay zekâyı açın; o zaman çok daha serbest cümleler anlaşılır.';
      setUyari(not);
    } finally {
      setYukleniyor(false);
    }
  };

  const uygula = () => {
    if (!onizleme) return;
    const secilenler = onizleme.filter((_, i) => secili[i]);
    const programIstegi = secilenler.some((i) => i.tur === 'program-olustur');
    guncelle((v) => { for (const i of secilenler) if (i.tur !== 'program-olustur') islemUygula(v, i); });
    setSonuc(`${secilenler.length} işlem uygulandı. Geri almak için sağ üstteki ↶ düğmesini kullanabilirsiniz.`);
    setOnizleme(null);
    setMetin('');
    if (programIstegi) { sessionStorage.setItem('otomatik-olustur', '1'); git('program'); }
  };

  const mikrofon = () => {
    if (!TanimaSinifi) return;
    if (dinliyor) { tanima.current?.stop(); return; }
    const r = new TanimaSinifi();
    r.lang = 'tr-TR';
    r.interimResults = true;
    r.continuous = true;
    const bas = metin ? metin.trimEnd() + ' ' : '';
    r.onresult = (e) => { let s = ''; for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; setMetin(bas + s); };
    r.onend = () => setDinliyor(false);
    r.onerror = () => setDinliyor(false);
    tanima.current = r;
    r.start();
    setDinliyor(true);
  };

  return (
    <>
      <div className="kart">
        <textarea
          className="talimat-kutu"
          value={metin}
          onChange={(e) => setMetin(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) anla(); }}
          placeholder="Ne yapılmasını istiyorsunuz? Örneğin: 5-A pazartesi 3. saat ile salı 5. saati değiştir."
        />
        <div className="araclar" style={{ marginTop: 10 }}>
          <button className="btn birincil buyuk" onClick={anla} disabled={yukleniyor || !metin.trim()}>{yukleniyor ? 'İnceleniyor…' : 'Devam'}</button>
          {TanimaSinifi && <button className={`btn mikrofon ${dinliyor ? 'dinliyor' : ''}`} onClick={mikrofon}>{dinliyor ? <><MicOff size={16} /> Durdur</> : <><Mic size={16} /> Sesle söyle</>}</button>}
          <span style={{ flex: 1 }} />
          <span className="soluk" style={{ fontSize: 13 }}>{aiVar ? 'Yapay zekâ desteği açık' : 'Yapay zekâ desteği kapalı'}</span>
          <button className="btn ikon" title="Yapay zekâ ayarı" onClick={() => setAyarAcik(true)}><Settings2 size={16} /></button>
        </div>
        <details className="ornekler">
          <summary>Neler yazabilirim?</summary>
          <ul>
            {ornekler.map((o) => <li key={o}><a href="#" onClick={(e) => { e.preventDefault(); setMetin(o); }}>{o}</a></li>)}
            <li className="soluk">Öğretmen ekleme/silme, şube ekleme, bir dersin haftalık saatini değiştirme, bir öğretmenin derslerini başkasına verme, zil saatleri, günlük ders sayısı, programı yeniden oluşturma…</li>
          </ul>
        </details>

        {uyari && <div className="uyari" style={{ marginTop: 12 }}>{uyari}</div>}
        {sonuc && <div className="basari" style={{ marginTop: 12 }}>{sonuc}</div>}
        {onizleme && onizleme.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <h3>Yapılacaklar</h3>
            <table className="liste">
              <tbody>
                {onizleme.map((i, k) => {
                  const u = islemUyari(i, veri);
                  return (
                    <tr key={k}>
                      <td style={{ width: 30 }}><input type="checkbox" checked={secili[k]} onChange={(e) => setSecili(secili.map((x, j) => (j === k ? e.target.checked : x)))} /></td>
                      <td>
                        {islemAcikla(i, veri)}
                        {u && <div style={{ color: 'var(--turuncu)', fontSize: 13 }}>Dikkat: {u}</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="araclar" style={{ marginTop: 10 }}>
              <button className="btn birincil" disabled={!secili.some(Boolean)} onClick={uygula}>Uygula</button>
              <button className="btn" onClick={() => { setOnizleme(null); setUyari(null); }}>Vazgeç</button>
            </div>
          </div>
        )}
      </div>

      <div className="kart">
        <div className="araclar">
          <h2 style={{ margin: 0, flex: 1 }}>Programa uygulanan kurallar ({veri.talimatlar.length})</h2>
          <button className="btn" disabled={!veri.atamalar.length} onClick={() => { sessionStorage.setItem('otomatik-olustur', '1'); git('program'); }}><Play size={15} /> Bu kurallarla programı oluştur</button>
        </div>
        {!veri.talimatlar.length && <p className="soluk">Henüz kural yok. "Ahmet Bey cuma gelmesin" gibi kalıcı istekler burada listelenir ve program her oluşturulduğunda uygulanır.</p>}
        {veri.talimatlar.length > 0 && (
          <table className="liste">
            <thead><tr><th style={{ width: 30 }}></th><th>Kural</th><th style={{ width: 130 }}>Durum</th><th style={{ width: 40 }}></th></tr></thead>
            <tbody>
              {veri.talimatlar.map((t, i) => {
                const sorunlar = kontrol.get(t.id) ?? [];
                return (
                  <tr key={t.id} style={t.aktif ? undefined : { opacity: 0.5 }}>
                    <td><input type="checkbox" checked={t.aktif} title="Etkin" onChange={(e) => guncelle((v) => { v.talimatlar[i].aktif = e.target.checked; })} /></td>
                    <td>
                      {talimatAcikla(t, veri)}
                      {t.metin && <div className="soluk" style={{ fontSize: 12.5 }}>“{t.metin}”</div>}
                      {t.aktif && programVar && sorunlar.length > 0 && <details style={{ fontSize: 13, color: 'var(--kirmizi)' }}><summary>{sorunlar.length} yerde uyulmuyor</summary><ul style={{ margin: 0 }}>{sorunlar.slice(0, 10).map((s, j) => <li key={j}>{s}</li>)}</ul></details>}
                    </td>
                    <td>{!t.aktif ? <span className="soluk">Pasif</span> : !programVar ? <span className="soluk">Program yok</span> : sorunlar.length ? <span style={{ color: 'var(--kirmizi)' }}>Uyulmuyor</span> : <span style={{ color: 'var(--yesil)' }}>Uyuluyor</span>}</td>
                    <td><button className="btn ikon tehlike" title="Sil" onClick={() => guncelle((v) => { v.talimatlar.splice(i, 1); })}><Trash2 size={14} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {ayarAcik && <AiAyar kapat={() => setAyarAcik(false)} />}
    </>
  );
}

function AiAyar({ kapat }: { kapat: () => void }) {
  const [k, setK] = useState(apiAnahtariGetir());
  return (
    <Modal baslik="Yapay zekâ desteği (isteğe bağlı)" kapat={kapat} alt={<>
      {apiAnahtariGetir() && <button className="btn tehlike" onClick={() => { apiAnahtariKaydet(''); kapat(); }}>Anahtarı sil</button>}
      <button className="btn" onClick={kapat}>Vazgeç</button>
      <button className="btn birincil" onClick={() => { apiAnahtariKaydet(k); kapat(); }}>Kaydet</button>
    </>}>
      <p>Uygulama yaygın cümleleri internetsiz anlar. Daha serbest yazılmış istekler ve taranmış belgeler için Claude yapay zekâsı kullanılabilir.</p>
      <ul>
        <li>console.anthropic.com adresinden alınan API anahtarını yapıştırın.</li>
        <li>Anahtar yalnızca bu bilgisayarda saklanır, yedeklere yazılmaz.</li>
        <li>Gönderilen bilgi: yazdığınız cümle, öğretmen adları/branşları, ders, şube adları ve ders programı. T.C. kimlik no, telefon ve öğrenci bilgileri gönderilmez (belge okutma hariç; o durumda belgenin kendisi gönderilir).</li>
        <li>Kullanım ücreti anahtar sahibinin hesabından düşer.</li>
      </ul>
      <input type="password" value={k} onChange={(e) => setK(e.target.value)} placeholder="sk-ant-…" style={{ width: '100%' }} />
    </Modal>
  );
}
