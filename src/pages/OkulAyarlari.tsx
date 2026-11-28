import { useStore } from '../lib/store';
import { Alan, Sayi } from '../components/ortak';
import { OKUL_TURU_ADLARI } from '../data/meb';
import type { OkulTuru } from '../lib/types';
import { GUNLER_TAM, kisitUyarla } from '../lib/util';

export default function OkulAyarlari() {
  const okul = useStore((s) => s.veri.okul);
  const guncelle = useStore((s) => s.guncelle);
  const set = <K extends keyof typeof okul>(k: K, val: (typeof okul)[K]) =>
    guncelle((v) => {
      v.okul[k] = val;
    });

  /** Gün/saat sayısı değişince öğretmen kısıtları ve program uyarlanır */
  const yapiDegistir = (gunler: string[], saat: number) =>
    guncelle((v) => {
      v.okul.gunler = gunler;
      v.okul.gunlukDersSayisi = saat;
      while (v.okul.dersSaatleri.length < saat) v.okul.dersSaatleri.push({ baslangic: '', bitis: '' });
      v.ogretmenler.forEach((t) => (t.kisit = kisitUyarla(t.kisit, gunler.length, saat)));
      v.yerlesimler = v.yerlesimler.filter((y) => y.gun < gunler.length && y.saat + y.uzunluk <= saat);
      v.nobetler = v.nobetler.filter((n) => n.gun < gunler.length);
      if (v.okul.sabahciDersSayisi > saat) v.okul.sabahciDersSayisi = saat;
    });

  return (
    <>
      <div className="kart">
        <h2>Okul Bilgileri</h2>
        <div className="izgara">
          <Alan etiket="Okul Adı"><input value={okul.ad} onChange={(e) => set('ad', e.target.value)} placeholder="Atatürk Ortaokulu" /></Alan>
          <Alan etiket="Kurum Kodu (MEBBİS)"><input value={okul.kurumKodu} onChange={(e) => set('kurumKodu', e.target.value)} /></Alan>
          <Alan etiket="Okul Türü">
            <select value={okul.tur} onChange={(e) => set('tur', e.target.value as OkulTuru)}>
              {Object.entries(OKUL_TURU_ADLARI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Alan>
          <Alan etiket="İl"><input value={okul.il} onChange={(e) => set('il', e.target.value)} /></Alan>
          <Alan etiket="İlçe"><input value={okul.ilce} onChange={(e) => set('ilce', e.target.value)} /></Alan>
          <Alan etiket="Okul Müdürü"><input value={okul.mudur} onChange={(e) => set('mudur', e.target.value)} /></Alan>
          <Alan etiket="Müdür Yardımcıları (virgülle)"><input value={okul.mudurYardimcilari.join(', ')} onChange={(e) => set('mudurYardimcilari', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} /></Alan>
          <Alan etiket="Eğitim-Öğretim Yılı"><input value={okul.egitimYili} onChange={(e) => set('egitimYili', e.target.value)} /></Alan>
          <Alan etiket="Dönem">
            <select value={okul.donem} onChange={(e) => set('donem', +e.target.value as 1 | 2)}>
              <option value={1}>1. Dönem</option>
              <option value={2}>2. Dönem</option>
            </select>
          </Alan>
          <Alan etiket="Programın Uygulanma Tarihi"><input type="date" value={okul.programTarihi} onChange={(e) => set('programTarihi', e.target.value)} /></Alan>
          <Alan etiket="Maaş Karşılığı Ders Saati"><Sayi deger={okul.maasKarsiligi} degis={(n) => set('maasKarsiligi', n)} max={40} /></Alan>
        </div>
      </div>

      <div className="kart">
        <h2>Öğretim Düzeni</h2>
        <div className="araclar">
          <span className="soluk">Okul günleri:</span>
          {GUNLER_TAM.map((g) => (
            <label key={g} className="onay">
              <input
                type="checkbox"
                checked={okul.gunler.includes(g)}
                onChange={(e) => {
                  const yeni = GUNLER_TAM.filter((x) => (x === g ? e.target.checked : okul.gunler.includes(x)));
                  if (yeni.length) yapiDegistir(yeni, okul.gunlukDersSayisi);
                }}
              />
              {g}
            </label>
          ))}
        </div>
        <div className="izgara">
          <Alan etiket="Günlük Toplam Ders Saati"><Sayi deger={okul.gunlukDersSayisi} min={1} max={14} degis={(n) => yapiDegistir(okul.gunler, n)} /></Alan>
          <Alan etiket="Öğle arası şu dersten sonra (0 = yok)"><Sayi deger={okul.ogleArasiSonrasi} max={okul.gunlukDersSayisi} degis={(n) => set('ogleArasiSonrasi', n)} /></Alan>
          <label className="onay" style={{ alignSelf: 'end' }}>
            <input type="checkbox" checked={okul.ikiliOgretim} onChange={(e) => set('ikiliOgretim', e.target.checked)} /> İkili öğretim (sabahçı / öğlenci)
          </label>
          {okul.ikiliOgretim && (
            <Alan etiket="Sabahçı devre ilk kaç ders saati?"><Sayi deger={okul.sabahciDersSayisi} min={1} max={okul.gunlukDersSayisi} degis={(n) => set('sabahciDersSayisi', n)} /></Alan>
          )}
        </div>
        {okul.ikiliOgretim && (
          <p className="soluk">İkili öğretimde: 1–{okul.sabahciDersSayisi}. saatler sabahçı, {okul.sabahciDersSayisi + 1}–{okul.gunlukDersSayisi}. saatler öğlenci devredir. Sınıfların devresini "Sınıflar" ekranından seçin.</p>
        )}
      </div>

      <div className="kart">
        <h2>Ders Saatleri (Zil Çizelgesi)</h2>
        <table className="liste" style={{ maxWidth: 520 }}>
          <thead><tr><th>Ders</th><th>Başlangıç</th><th>Bitiş</th></tr></thead>
          <tbody>
            {Array.from({ length: okul.gunlukDersSayisi }, (_, i) => (
              <tr key={i}>
                <td>{i + 1}. Ders {okul.ikiliOgretim && <span className="etiket">{i < okul.sabahciDersSayisi ? 'Sabahçı' : 'Öğlenci'}</span>}</td>
                <td><input type="time" value={okul.dersSaatleri[i]?.baslangic ?? ''} onChange={(e) => guncelle((v) => { v.okul.dersSaatleri[i] = { ...v.okul.dersSaatleri[i], baslangic: e.target.value }; })} /></td>
                <td><input type="time" value={okul.dersSaatleri[i]?.bitis ?? ''} onChange={(e) => guncelle((v) => { v.okul.dersSaatleri[i] = { ...v.okul.dersSaatleri[i], bitis: e.target.value }; })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
