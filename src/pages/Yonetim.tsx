import { useEffect, useState } from 'react';
import { KeyRound, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, ApiHatasi, ROL_ADLARI, useOturum, type Kullanici, type Rol } from '../lib/sunucu';
import { useStore } from '../lib/store';
import { Alan, Modal } from '../components/ortak';
import { ogretmenAdi, trSirala } from '../lib/util';

type Sekme = 'kullanicilar' | 'oturumlar' | 'kayit' | 'ag' | 'sms' | 'yedek' | 'guncelleme' | 'destek';

const tarihSaat = (t: string | number | null) => (t ? new Date(t).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export default function Yonetim() {
  const mod = useOturum((s) => s.mod);
  const [sekme, setSekme] = useState<Sekme>('kullanicilar');
  if (mod !== 'sunucu') {
    return (
      <div className="kart">
        <h2>Yönetim paneli</h2>
        <p>Kullanıcı hesapları ve ağ üzerinden çalışma <b>masaüstü programında</b> kullanılabilir. Bilgisayara kurulan program açıldığında okul ağındaki diğer bilgisayarlar da tarayıcıdan aynı sisteme kullanıcı adı ve şifreyle girebilir.</p>
        <p className="soluk">Şu an uygulama tarayıcıda tek başına (sunucusuz) çalışıyor; veriler yalnızca bu tarayıcıda.</p>
      </div>
    );
  }
  return (
    <div className="kart">
      <div className="sekmeler">
        {([['kullanicilar', 'Kullanıcılar'], ['oturumlar', 'Açık oturumlar'], ['kayit', 'İşlem kaydı'], ['ag', 'Ağ bağlantısı'], ['sms', 'SMS ayarları'], ['yedek', 'Yedekler'], ['guncelleme', 'Güncelleme'], ['destek', 'Uzaktan destek']] as [Sekme, string][]).map(([k, a]) => (
          <button key={k} className={sekme === k ? 'aktif' : ''} onClick={() => setSekme(k)}>{a}</button>
        ))}
      </div>
      {sekme === 'kullanicilar' && <Kullanicilar />}
      {sekme === 'oturumlar' && <Oturumlar />}
      {sekme === 'kayit' && <IslemKaydi />}
      {sekme === 'ag' && <Ag />}
      {sekme === 'sms' && <SmsAyar />}
      {sekme === 'yedek' && <Yedekler />}
      {sekme === 'guncelleme' && <Guncelleme />}
      {sekme === 'destek' && <Destek />}
    </div>
  );
}

function Kullanicilar() {
  const ben = useOturum((s) => s.kullanici);
  const ogretmenler = useStore((s) => s.veri.ogretmenler);
  const [liste, setListe] = useState<Kullanici[]>([]);
  const [hata, setHata] = useState('');
  const [yeni, setYeni] = useState<{ kullaniciAdi: string; adSoyad: string; rol: Rol; sifre: string; ogretmenId: string } | null>(null);
  const [sifreKim, setSifreKim] = useState<Kullanici | null>(null);
  const [yeniSifre, setYeniSifre] = useState('');

  const yukle = () => api<{ kullanicilar: Kullanici[] }>('/api/yonetim/kullanicilar').then((d) => setListe(d.kullanicilar)).catch((e) => setHata(e.message));
  useEffect(() => { yukle(); }, []);

  const guncelle = async (id: string, govde: Record<string, unknown>) => {
    setHata('');
    try { await api(`/api/yonetim/kullanicilar/${id}`, { yontem: 'PUT', govde }); yukle(); } catch (e) { setHata((e as ApiHatasi).message); }
  };

  return (
    <>
      <div className="araclar">
        <button className="btn birincil" onClick={() => setYeni({ kullaniciAdi: '', adSoyad: '', rol: 'idareci', sifre: '', ogretmenId: '' })}><Plus size={15} /> Kullanıcı ekle</button>
        <span className="soluk">Müdür yardımcıları tüm işlemleri yapabilir; kullanıcı yönetimi yalnızca yöneticidedir. Öğretmenler sadece kendi programını görür ve yoklama alır.</span>
      </div>
      {hata && <div className="hata">{hata}</div>}
      <table className="liste">
        <thead><tr><th>Kullanıcı adı</th><th>Adı soyadı</th><th>Rol</th><th>Bağlı öğretmen</th><th>Son giriş</th><th>Durum</th><th></th></tr></thead>
        <tbody>
          {liste.map((k) => (
            <tr key={k.id}>
              <td><b>{k.kullaniciAdi}</b>{k.id === ben?.id && <span className="etiket" style={{ marginLeft: 6 }}>siz</span>}</td>
              <td><input defaultValue={k.adSoyad} onBlur={(e) => e.target.value !== k.adSoyad && guncelle(k.id, { adSoyad: e.target.value })} /></td>
              <td>
                <select value={k.rol} onChange={(e) => guncelle(k.id, { rol: e.target.value })}>
                  {Object.entries(ROL_ADLARI).map(([r, a]) => <option key={r} value={r}>{a}</option>)}
                </select>
              </td>
              <td>
                {k.rol === 'ogretmen' ? (
                  <select value={k.ogretmenId ?? ''} onChange={(e) => guncelle(k.id, { ogretmenId: e.target.value || null })}>
                    <option value="">— seçin —</option>
                    {trSirala(ogretmenler, (t) => `${t.ad} ${t.soyad}`).map((t) => <option key={t.id} value={t.id}>{ogretmenAdi(t)}</option>)}
                  </select>
                ) : <span className="soluk">—</span>}
              </td>
              <td className="soluk">{tarihSaat(k.sonGiris)}</td>
              <td>
                <label className="onay"><input type="checkbox" checked={k.aktif} disabled={k.id === ben?.id} onChange={(e) => guncelle(k.id, { aktif: e.target.checked })} /> {k.aktif ? 'Etkin' : 'Kapalı'}</label>
              </td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <button className="btn kucuk" onClick={() => { setSifreKim(k); setYeniSifre(''); }}><KeyRound size={13} /> Şifre</button>{' '}
                {k.id !== ben?.id && <button className="btn ikon tehlike" title="Sil" onClick={async () => { if (confirm(`${k.kullaniciAdi} silinsin mi?`)) { await api(`/api/yonetim/kullanicilar/${k.id}`, { yontem: 'DELETE' }).catch((e) => setHata(e.message)); yukle(); } }}><Trash2 size={14} /></button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {yeni && (
        <Modal baslik="Yeni kullanıcı" kapat={() => setYeni(null)} alt={<>
          <button className="btn" onClick={() => setYeni(null)}>Vazgeç</button>
          <button className="btn birincil" onClick={async () => {
            setHata('');
            try { await api('/api/yonetim/kullanicilar', { govde: { ...yeni, ogretmenId: yeni.ogretmenId || null } }); setYeni(null); yukle(); } catch (e) { setHata((e as ApiHatasi).message); }
          }}>Kaydet</button>
        </>}>
          {hata && <div className="hata">{hata}</div>}
          <div className="izgara">
            <Alan etiket="Kullanıcı adı"><input value={yeni.kullaniciAdi} onChange={(e) => setYeni({ ...yeni, kullaniciAdi: e.target.value })} placeholder="ör. ayse.kaya" /></Alan>
            <Alan etiket="Adı soyadı"><input value={yeni.adSoyad} onChange={(e) => setYeni({ ...yeni, adSoyad: e.target.value })} /></Alan>
            <Alan etiket="Rol">
              <select value={yeni.rol} onChange={(e) => setYeni({ ...yeni, rol: e.target.value as Rol })}>
                {Object.entries(ROL_ADLARI).map(([r, a]) => <option key={r} value={r}>{a}</option>)}
              </select>
            </Alan>
            {yeni.rol === 'ogretmen' && (
              <Alan etiket="Hangi öğretmen?">
                <select value={yeni.ogretmenId} onChange={(e) => {
                  const t = ogretmenler.find((x) => x.id === e.target.value);
                  setYeni({ ...yeni, ogretmenId: e.target.value, adSoyad: yeni.adSoyad || (t ? ogretmenAdi(t) : '') });
                }}>
                  <option value="">— seçin —</option>
                  {trSirala(ogretmenler, (t) => `${t.ad} ${t.soyad}`).map((t) => <option key={t.id} value={t.id}>{ogretmenAdi(t)}</option>)}
                </select>
              </Alan>
            )}
            <Alan etiket="Şifre (en az 6 karakter)"><input type="text" value={yeni.sifre} onChange={(e) => setYeni({ ...yeni, sifre: e.target.value })} /></Alan>
          </div>
          <p className="soluk" style={{ fontSize: 13 }}>Şifreyi kişiye iletin; ilk girişten sonra sağ üstteki adından değiştirebilir.</p>
        </Modal>
      )}
      {sifreKim && (
        <Modal baslik={`${sifreKim.kullaniciAdi} — şifre sıfırla`} kapat={() => setSifreKim(null)} alt={<>
          <button className="btn" onClick={() => setSifreKim(null)}>Vazgeç</button>
          <button className="btn birincil" disabled={yeniSifre.length < 6} onClick={async () => { await guncelle(sifreKim.id, { sifre: yeniSifre }); setSifreKim(null); }}>Kaydet</button>
        </>}>
          <Alan etiket="Yeni şifre (en az 6 karakter)"><input value={yeniSifre} onChange={(e) => setYeniSifre(e.target.value)} autoFocus /></Alan>
          <p className="soluk" style={{ fontSize: 13 }}>Kullanıcının diğer bilgisayarlardaki oturumları kapatılır.</p>
        </Modal>
      )}
    </>
  );
}

interface OturumSatiri { id: string; kullanici: Kullanici | null; acilis: number; son: number; ip: string; tarayici: string; ben: boolean }

function Oturumlar() {
  const [liste, setListe] = useState<OturumSatiri[]>([]);
  const yukle = () => api<{ oturumlar: OturumSatiri[] }>('/api/yonetim/oturumlar').then((d) => setListe(d.oturumlar));
  useEffect(() => { yukle(); }, []);
  const tarayici = (t: string) => (/Electron/.test(t) ? 'Masaüstü programı' : /Edg\//.test(t) ? 'Edge' : /Chrome/.test(t) ? 'Chrome' : /Firefox/.test(t) ? 'Firefox' : /Safari/.test(t) ? 'Safari' : 'Tarayıcı');
  return (
    <>
      <div className="araclar"><button className="btn" onClick={yukle}><RefreshCw size={14} /> Yenile</button></div>
      <table className="liste">
        <thead><tr><th>Kullanıcı</th><th>Bilgisayar (IP)</th><th>Program</th><th>Giriş</th><th>Son işlem</th><th></th></tr></thead>
        <tbody>
          {liste.map((o) => (
            <tr key={o.id}>
              <td>{o.kullanici?.adSoyad || o.kullanici?.kullaniciAdi}{o.ben && <span className="etiket" style={{ marginLeft: 6 }}>bu oturum</span>}</td>
              <td>{o.ip === '127.0.0.1' || o.ip === '::1' ? 'Bu bilgisayar' : o.ip}</td>
              <td>{tarayici(o.tarayici)}</td>
              <td className="soluk">{tarihSaat(o.acilis)}</td>
              <td className="soluk">{tarihSaat(o.son)}</td>
              <td>{!o.ben && <button className="btn kucuk tehlike" onClick={async () => { await api(`/api/yonetim/oturumlar/${o.id}`, { yontem: 'DELETE' }); yukle(); }}>Oturumu kapat</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function IslemKaydi() {
  const [liste, setListe] = useState<{ zaman: string; kullanici: string; ad: string; islem: string; ayrinti: string }[]>([]);
  useEffect(() => { api<{ kayit: typeof liste }>('/api/yonetim/kayit').then((d) => setListe(d.kayit)); }, []);
  return (
    <div className="tablo-kap">
      <table className="liste">
        <thead><tr><th>Zaman</th><th>Kullanıcı</th><th>İşlem</th><th>Ayrıntı</th></tr></thead>
        <tbody>
          {liste.map((k, i) => (
            <tr key={i}><td className="soluk" style={{ whiteSpace: 'nowrap' }}>{tarihSaat(k.zaman)}</td><td>{k.ad || k.kullanici}</td><td>{k.islem}</td><td className="soluk">{k.ayrinti}</td></tr>
          ))}
          {!liste.length && <tr><td colSpan={4} className="soluk">Kayıt yok.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function Ag() {
  const adresler = useOturum((s) => s.adresler);
  const [karekod, setKarekod] = useState('');
  useEffect(() => { if (adresler[0]) import('qrcode').then((q) => q.toDataURL(adresler[0].adres, { margin: 1, width: 320 })).then(setKarekod).catch(() => {}); }, [adresler]);
  const [veriKlasoru, setVeriKlasoru] = useState('');
  useEffect(() => { api<{ veriKlasoru: string }>('/api/yonetim/ayarlar').then((d) => setVeriKlasoru(d.veriKlasoru)); }, []);
  return (
    <>
      <h3>Diğer bilgisayarlardan giriş</h3>
      {adresler.length ? (
        <>
          <p>Okul ağına (aynı Wi-Fi veya kablolu ağ) bağlı başka bir bilgisayarda tarayıcıyı açıp adres çubuğuna şunu yazın:</p>
          {adresler.map((a) => <div key={a.adres} className="adres-kutu">{a.adres} <span className="soluk">({a.ad})</span></div>)}
          {karekod && <div style={{ marginTop: 8 }}><img src={karekod} alt="Ağ adresi karekodu" width={160} height={160} /><div className="soluk" style={{ fontSize: 13 }}>Telefonun kamerasıyla okutunca giriş sayfası açılır. Android uygulamasında bu adres yazılır.</div></div>}
          <ul>
            <li>Bu bilgisayar (sunucu) açık ve program çalışıyor olmalıdır.</li>
            <li>Windows ilk açılışta güvenlik duvarı izni sorarsa <b>"Özel ağlar"</b> için izin verin.</li>
            <li>Her kullanıcı kendi kullanıcı adı ve şifresiyle girer; değişiklikler tüm bilgisayarlarda anında görünür.</li>
            <li>Telefon veya tabletten de aynı adresle girilebilir (öğretmenlerin yoklama alması için uygundur).</li>
          </ul>
        </>
      ) : <p>Bu bilgisayar bir ağa bağlı görünmüyor.</p>}
      <h3>Verilerin yeri</h3>
      <p className="soluk">Tüm veriler bu bilgisayarda şu klasörde tutulur ve her gün otomatik yedeklenir (son 60 gün): <code>{veriKlasoru}</code></p>
    </>
  );
}

function SmsAyar() {
  const [s, setS] = useState({ saglayici: 'yok', kullanici: '', sifre: '', baslik: '', adres: '' });
  const [h, setH] = useState({ nobet: false, saat: '17:00' });
  const [mesaj, setMesaj] = useState('');
  useEffect(() => { api<{ ayarlar: { sms: typeof s; hatirlatma?: typeof h } }>('/api/yonetim/ayarlar').then((d) => { setS({ ...s, ...d.ayarlar.sms }); if (d.ayarlar.hatirlatma) setH({ ...h, ...d.ayarlar.hatirlatma }); }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  return (
    <>
      <p>Veli ve öğretmenlere toplu SMS göndermek için bir SMS firmasıyla anlaşmanız gerekir. Şu an <b>Netgsm</b> desteklenir. SMS ayarı yoksa mesajlar WhatsApp üzerinden tek tek veya liste olarak gönderilebilir.</p>
      <div className="izgara">
        <Alan etiket="SMS firması">
          <select value={s.saglayici} onChange={(e) => setS({ ...s, saglayici: e.target.value })}>
            <option value="yok">Kullanmıyorum</option>
            <option value="netgsm">Netgsm</option>
          </select>
        </Alan>
        {s.saglayici === 'netgsm' && (
          <>
            <Alan etiket="Kullanıcı kodu (abone no)"><input value={s.kullanici} onChange={(e) => setS({ ...s, kullanici: e.target.value })} /></Alan>
            <Alan etiket="API şifresi"><input type="password" value={s.sifre} onChange={(e) => setS({ ...s, sifre: e.target.value })} /></Alan>
            <Alan etiket="Onaylı gönderici adı (başlık)"><input value={s.baslik} onChange={(e) => setS({ ...s, baslik: e.target.value })} placeholder="ör. ATATURKOO" /></Alan>
            <Alan etiket="API adresi"><input value={s.adres} onChange={(e) => setS({ ...s, adres: e.target.value })} /></Alan>
          </>
        )}
      </div>
      {s.saglayici === 'netgsm' && <p className="soluk" style={{ fontSize: 13 }}>Netgsm panelinde "API işlemleri" bölümünden API erişimini açın; IP kısıtı kullanıyorsanız okulun internet IP adresini ekleyin. Şifre bu bilgisayarda saklanır, diğer kullanıcılara gösterilmez.</p>}
      <h3 style={{ marginTop: 16 }}>Otomatik hatırlatmalar</h3>
      <div className="araclar">
        <label className="onay"><input type="checkbox" checked={h.nobet} onChange={(e) => setH({ ...h, nobet: e.target.checked })} /> Her gün şu saatte, ertesi gün nöbetçi olan öğretmenlere SMS gönder:</label>
        <input type="time" value={h.saat} onChange={(e) => setH({ ...h, saat: e.target.value })} />
      </div>
      <p className="soluk" style={{ fontSize: 13 }}>Program kurulu bilgisayar o saatte açık olmalıdır. Telefonu kayıtlı olmayan öğretmenlere gönderilmez.</p>
      <button className="btn birincil" onClick={async () => { await api('/api/yonetim/ayarlar', { yontem: 'PUT', govde: { sms: s, hatirlatma: h } }); setMesaj('Kaydedildi.'); setTimeout(() => setMesaj(''), 2000); }}>Kaydet</button> <span className="soluk">{mesaj}</span>
    </>
  );
}

function Yedekler() {
  const [liste, setListe] = useState<string[]>([]);
  useEffect(() => { api<{ yedekler: string[] }>('/api/yonetim/yedekler').then((d) => setListe(d.yedekler)); }, []);
  return (
    <>
      <p>Sistem her gün kendiliğinden yedek alır. Bir yanlışlık olursa önceki bir günün verilerine dönebilirsiniz (dönmeden önce bugünün yedeği de alınır).</p>
      <table className="liste" style={{ maxWidth: 520 }}>
        <thead><tr><th>Yedek</th><th></th></tr></thead>
        <tbody>
          {liste.map((y) => (
            <tr key={y}>
              <td>{y.replace('veri-', '').replace('.json', '').split('-').reverse().join('.')}</td>
              <td><button className="btn kucuk" onClick={async () => { if (confirm(`Tüm veriler ${y} tarihli yedeğe döndürülsün mü? Tüm bilgisayarlarda geçerli olur.`)) { await api(`/api/yonetim/yedekler/${y}`, { yontem: 'POST' }); alert('Yedek yüklendi.'); } }}>Bu yedeğe dön</button></td>
            </tr>
          ))}
          {!liste.length && <tr><td colSpan={2} className="soluk">Henüz yedek yok.</td></tr>}
        </tbody>
      </table>
    </>
  );
}

// ---------------------------------------------------------------------------
// Güncelleme (yalnızca masaüstü programının kendi penceresinde işlem yapılabilir)
// ---------------------------------------------------------------------------
interface GuncellemeDurumu { asama: string; mesaj: string; yeniSurum: string | null; notlar: string; yuzde: number; sonDenetim: string | null; surum?: string; ayar?: { otomatik: boolean; adres: string } }
interface MasaustuKoprusu {
  guncellemeDurumu: () => Promise<GuncellemeDurumu>;
  guncellemeDenetle: () => Promise<GuncellemeDurumu>;
  yenidenBaslatKur: () => Promise<void>;
  guncellemeAyarla: (a: { otomatik?: boolean; adres?: string }) => Promise<{ otomatik: boolean; adres: string }>;
  guncellemeDinle: (fn: (d: GuncellemeDurumu) => void) => () => void;
  klasorAc: (ad: string) => Promise<void>;
}
export const masaustu = (): MasaustuKoprusu | undefined => (window as unknown as { masaustu?: MasaustuKoprusu }).masaustu;

function Guncelleme() {
  const m = masaustu();
  const [d, setD] = useState<GuncellemeDurumu | null>(null);
  const [adres, setAdres] = useState('');
  const [sunucuSurumu, setSunucuSurumu] = useState('');
  useEffect(() => {
    api<{ uygulamaSurumu: string }>('/api/durum').then((x) => setSunucuSurumu(x.uygulamaSurumu ?? ''));
    if (!m) return;
    m.guncellemeDurumu().then((x) => { setD(x); setAdres(x.ayar?.adres ?? ''); });
    return m.guncellemeDinle((x) => setD((o) => ({ ...o, ...x })));
  }, [m]);
  return (
    <>
      <p>Kurulu sürüm: <b>{d?.surum ?? sunucuSurumu ?? '?'}</b></p>
      {!m ? (
        <p className="soluk">Güncelleme, programın kurulu olduğu (sunucu) bilgisayarda yapılır. O bilgisayar güncellenince ağdaki tüm bilgisayarlar yeni sürümü kendiliğinden kullanır.</p>
      ) : (
        <>
          <p>Program açılışta ve 6 saatte bir yeni sürümü denetler, varsa arka planda indirir. Kurulum program kapanırken ya da aşağıdaki düğmeyle yapılır; veriler korunur.</p>
          <div className="araclar">
            <button className="btn" onClick={() => m.guncellemeDenetle().then(setD)} disabled={d?.asama === 'denetleniyor' || d?.asama === 'indiriliyor'}>Şimdi denetle</button>
            {d?.asama === 'hazir' && <button className="btn birincil" onClick={() => m.yenidenBaslatKur()}>Şimdi yeniden başlat ve kur</button>}
            <span>{d?.mesaj}{d?.asama === 'indiriliyor' ? ` (%${d.yuzde})` : ''}</span>
          </div>
          {d?.notlar && <details><summary>Sürüm notları</summary><div style={{ whiteSpace: 'pre-wrap' }} dangerouslySetInnerHTML={{ __html: d.notlar }} /></details>}
          <h3 style={{ marginTop: 16 }}>Güncelleme kaynağı</h3>
          <label className="onay"><input type="checkbox" checked={d?.ayar?.otomatik !== false} onChange={async (e) => { const a = await m.guncellemeAyarla({ otomatik: e.target.checked }); setD((o) => (o ? { ...o, ayar: a } : o)); }} /> Otomatik denetle ve indir</label>
          <div className="araclar" style={{ marginTop: 8 }}>
            <input value={adres} onChange={(e) => setAdres(e.target.value)} placeholder="Boş bırakılırsa GitHub Sürümler sayfası kullanılır" style={{ minWidth: 380 }} />
            <button className="btn" onClick={async () => { const a = await m.guncellemeAyarla({ adres: adres.trim() }); setD((o) => (o ? { ...o, ayar: a } : o)); }}>Kaydet</button>
          </div>
          <p className="soluk" style={{ fontSize: 13 }}>Kendi güncelleme sunucunuz varsa adresini girin (o adreste latest.yml ve kurulum dosyası bulunmalı). Değiştirmeniz gerekmiyorsa boş bırakın.</p>
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Uzaktan destek
// ---------------------------------------------------------------------------
interface Tani { uygulamaSurumu: string; sistem: Record<string, unknown>; veri: Record<string, unknown>; gunluk: string[]; calismaSuresiDk: number; ag: { adres: string }[]; kullaniciSayisi: number; acikOturum: number; sms: { saglayici: string; ayarli: boolean } }

function Destek() {
  const [tani, setTani] = useState<Tani | null>(null);
  const [hesap, setHesap] = useState<{ kullaniciAdi: string; sifre: string; bitis: number } | null>(null);
  const [saat, setSaat] = useState(24);
  const [veriEkle, setVeriEkle] = useState(false);
  const veri = useStore((s) => s.veri);
  const yukle = () => api<Tani>('/api/yonetim/tani').then(setTani);
  useEffect(() => { yukle(); }, []);
  const paket = () => {
    const icerik = { tani, ...(veriEkle ? { veri } : {}), olusturma: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(icerik, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `destek-paketi-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  return (
    <>
      <h3>1. Uzak masaüstü ile yardım</h3>
      <p>En kolay yol: destek veren kişi ekranınızı görerek yardım eder. Bunun için bilgisayara ücretsiz bir uzak masaüstü programı (ör. <a href="https://anydesk.com/tr" target="_blank" rel="noreferrer">AnyDesk</a>) kurun, programın gösterdiği numarayı destek veren kişiye iletin ve bağlantı isteğini onaylayın. Bağlantıyı istediğiniz an kapatabilirsiniz.</p>

      <h3>2. Süreli destek hesabı</h3>
      <p>Destek veren kişinin okul ağına (ör. uzak masaüstü veya VPN ile) bağlanıp sisteme kendi hesabıyla girmesi için geçici bir yönetici hesabı açabilirsiniz. Süre dolunca hesap kendiliğinden kapanır; yaptığı her işlem İşlem kaydında görünür.</p>
      <div className="araclar">
        <span>Süre:</span>
        <select value={saat} onChange={(e) => setSaat(+e.target.value)}><option value={2}>2 saat</option><option value={24}>1 gün</option><option value={72}>3 gün</option><option value={168}>1 hafta</option></select>
        <button className="btn" onClick={async () => setHesap(await api('/api/yonetim/destek', { govde: { saat } }))}>Destek hesabı aç</button>
        <button className="btn tehlike" onClick={async () => { await api('/api/yonetim/destek', { yontem: 'DELETE' }); setHesap(null); }}>Destek hesabını kapat</button>
      </div>
      {hesap && <div className="bilgi">Kullanıcı adı: <b>destek</b> · Şifre: <b style={{ fontFamily: 'Consolas, monospace' }}>{hesap.sifre}</b> · Geçerlilik: {new Date(hesap.bitis).toLocaleString('tr-TR')}<br /><span className="soluk">Bu bilgileri yalnızca güvendiğiniz destek kişisine iletin.</span></div>}

      <h3>3. Destek paketi</h3>
      <p>Sorunu anlatırken destek kişisine gönderebileceğiniz tanılama dosyası: program sürümü, sistem bilgisi, kayıt sayıları ve son sunucu günlükleri. Kişisel bilgi içermez.</p>
      <div className="araclar">
        <label className="onay"><input type="checkbox" checked={veriEkle} onChange={(e) => setVeriEkle(e.target.checked)} /> Okul verisini de ekle (öğrenci/öğretmen bilgileri içerir — yalnızca gerekirse)</label>
        <button className="btn birincil" onClick={paket} disabled={!tani}>Destek paketini indir</button>
        <button className="btn" onClick={yukle}>Yenile</button>
      </div>
      {tani && (
        <table className="liste kucuk" style={{ maxWidth: 700, marginTop: 10 }}>
          <tbody>
            <tr><td>Program sürümü</td><td>{tani.uygulamaSurumu}</td></tr>
            <tr><td>İşletim sistemi</td><td>{String(tani.sistem.os)} ({String(tani.sistem.arch)})</td></tr>
            <tr><td>Bellek</td><td>{String(tani.sistem.bosBellekMB)} / {String(tani.sistem.bellekMB)} MB boş</td></tr>
            <tr><td>Çalışma süresi</td><td>{tani.calismaSuresiDk} dk</td></tr>
            <tr><td>Ağ adresi</td><td>{tani.ag.map((a) => a.adres).join(', ') || '—'}</td></tr>
            <tr><td>Kayıtlar</td><td>{String(tani.veri.sube)} şube, {String(tani.veri.ogretmen)} öğretmen, {String(tani.veri.ogrenci)} öğrenci, {String(tani.veri.yoklama)} yoklama · veri {String(tani.veri.boyutKB)} KB</td></tr>
            <tr><td>Kullanıcı / açık oturum</td><td>{tani.kullaniciSayisi} / {tani.acikOturum}</td></tr>
            <tr><td>SMS</td><td>{tani.sms.saglayici === 'yok' ? 'Kullanılmıyor' : `${tani.sms.saglayici} (${tani.sms.ayarli ? 'ayarlı' : 'eksik'})`}</td></tr>
          </tbody>
        </table>
      )}
      {tani && tani.gunluk.length > 0 && <details style={{ marginTop: 8 }}><summary>Sunucu günlüğü (son {tani.gunluk.length} satır)</summary><pre className="gunluk">{tani.gunluk.join('\n')}</pre></details>}
    </>
  );
}
