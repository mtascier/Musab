import { useState, type FormEvent } from 'react';
import { girisYap, kurulumYap, useOturum, ApiHatasi } from '../lib/sunucu';

/** Sunucu modunda giriş ekranı; ilk açılışta yönetici hesabı oluşturma */
export default function Giris() {
  const kurulum = useOturum((s) => s.kurulum);
  const adresler = useOturum((s) => s.adresler);
  const [kullaniciAdi, setKullaniciAdi] = useState('');
  const [adSoyad, setAdSoyad] = useState('');
  const [sifre, setSifre] = useState('');
  const [sifre2, setSifre2] = useState('');
  const [hata, setHata] = useState('');
  const [bekle, setBekle] = useState(false);

  const gonder = async (e: FormEvent) => {
    e.preventDefault();
    setHata('');
    if (kurulum && sifre !== sifre2) return setHata('Şifreler aynı değil.');
    setBekle(true);
    try {
      if (kurulum) await kurulumYap(kullaniciAdi, adSoyad, sifre);
      else await girisYap(kullaniciAdi, sifre);
    } catch (err) {
      setHata(err instanceof ApiHatasi ? err.message : 'Sunucuya ulaşılamadı.');
    } finally {
      setBekle(false);
    }
  };

  return (
    <div className="giris-zemin">
      <form className="giris-kutu" onSubmit={gonder}>
        <div className="giris-baslik">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width={40} height={40} />
          <div>
            <div className="giris-ad">Okul Ders Programı</div>
            <div className="soluk">{kurulum ? 'İlk kurulum' : 'Kullanıcı girişi'}</div>
          </div>
        </div>
        {kurulum && (
          <p className="soluk" style={{ marginTop: 0 }}>
            Bu bilgisayarda sistem ilk kez açılıyor. Önce <b>yönetici</b> (müdür) hesabını oluşturun. Diğer kullanıcıları
            (müdür yardımcıları, öğretmenler) daha sonra Yönetim bölümünden eklersiniz.
          </p>
        )}
        <label className="alan">
          <span>Kullanıcı adı</span>
          <input autoFocus value={kullaniciAdi} onChange={(e) => setKullaniciAdi(e.target.value)} autoComplete="username" required />
        </label>
        {kurulum && (
          <label className="alan">
            <span>Adı soyadı</span>
            <input value={adSoyad} onChange={(e) => setAdSoyad(e.target.value)} />
          </label>
        )}
        <label className="alan">
          <span>Şifre</span>
          <input type="password" value={sifre} onChange={(e) => setSifre(e.target.value)} autoComplete={kurulum ? 'new-password' : 'current-password'} required minLength={kurulum ? 6 : undefined} />
        </label>
        {kurulum && (
          <label className="alan">
            <span>Şifre (tekrar)</span>
            <input type="password" value={sifre2} onChange={(e) => setSifre2(e.target.value)} autoComplete="new-password" required />
          </label>
        )}
        {hata && <div className="hata">{hata}</div>}
        <button className="btn birincil buyuk" style={{ width: '100%', justifyContent: 'center' }} disabled={bekle}>
          {bekle ? 'Lütfen bekleyin…' : kurulum ? 'Hesabı oluştur ve başla' : 'Giriş'}
        </button>
        {!kurulum && <p className="soluk" style={{ fontSize: 13, marginBottom: 0 }}>Şifrenizi unuttuysanız okul yöneticisinden sıfırlamasını isteyin.</p>}
        {navigator.userAgent.includes('OkulDersProgramiMobil') && <p style={{ fontSize: 13, marginBottom: 0 }}><a href="http://localhost/?degistir=1">Sunucu adresini değiştir</a></p>}
        {kurulum && adresler.length > 0 && (
          <p className="soluk" style={{ fontSize: 13, marginBottom: 0 }}>
            Okul ağındaki diğer bilgisayarlar bu sisteme şu adresle girebilir: <b>{adresler[0].adres}</b>
          </p>
        )}
      </form>
    </div>
  );
}
