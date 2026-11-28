import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, MessageCircle, Send } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useStore } from '../lib/store';
import { useOturum } from '../lib/sunucu';
import { Alan } from '../components/ortak';
import { DEGISKENLER, devamsizVelileri, doldur, mesajKaydi, ogretmenAlicilari, SABLONLAR, smsAdedi, smsGonder, veliAlicilari, waLink, type Alici } from '../lib/mesaj';
import { bugunISO, ogretmenAdi, sinifAdi, sinifSirala, tarihFormat, trSirala } from '../lib/util';

type Hedef = 'veli' | 'ogretmen' | 'devamsiz';

export default function Mesaj() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const mod = useOturum((s) => s.mod);
  const [sekme, setSekme] = useState<'yaz' | 'gecmis'>('yaz');
  const [hedef, setHedef] = useState<Hedef>('veli');
  const [sinifIds, setSinifIds] = useState<string[]>([]);
  const [ogretmenIds, setOgretmenIds] = useState<string[]>([]);
  const [tarih, setTarih] = useState(bugunISO());
  const [konu, setKonu] = useState(SABLONLAR[2].ad);
  const [metin, setMetin] = useState(SABLONLAR[2].metin);
  const [durum, setDurum] = useState('');
  const [waListe, setWaListe] = useState<{ ad: string; link: string }[] | null>(null);

  // Yoklama ekranından "velilere mesaj" ile gelindiyse
  useEffect(() => {
    const h = sessionStorage.getItem('mesaj-hazir');
    if (!h) return;
    sessionStorage.removeItem('mesaj-hazir');
    const d = JSON.parse(h) as { hedef: Hedef; tarih: string };
    setHedef(d.hedef);
    setTarih(d.tarih);
    setKonu(SABLONLAR[0].ad);
    setMetin(SABLONLAR[0].metin);
  }, []);

  const alicilar: Alici[] = useMemo(() => {
    const ortak = { tarih: tarihFormat(tarih), okul: veri.okul.ad };
    const ekle = (a: Alici[]) => a.map((x) => ({ ...x, degerler: { ...ortak, ...x.degerler } }));
    if (hedef === 'veli') return ekle(veliAlicilari(veri, sinifIds.length ? sinifIds : null));
    if (hedef === 'ogretmen') return ekle(ogretmenAlicilari(veri, ogretmenIds.length ? ogretmenIds : null));
    return ekle(devamsizVelileri(veri, tarih));
  }, [veri, hedef, sinifIds, ogretmenIds, tarih]);

  const telefonsuz = hedef === 'veli'
    ? veri.ogrenciler.filter((o) => (!sinifIds.length || sinifIds.includes(o.sinifId ?? ''))).length - alicilar.length
    : hedef === 'ogretmen' ? (ogretmenIds.length || veri.ogretmenler.length) - alicilar.length : 0;

  const ornek = alicilar[0] ? doldur(metin, alicilar[0].degerler) : metin;
  const siniflar = [...veri.siniflar].sort(sinifSirala);
  const kaydet = (kanal: 'sms' | 'whatsapp' | 'liste', d: string) => guncelle((v) => { v.mesajlar.push(mesajKaydi(konu, metin, kanal, alicilar, d)); });

  const smsIle = async () => {
    if (!alicilar.length) return;
    if (!confirm(`${alicilar.length} kişiye SMS gönderilecek (yaklaşık ${alicilar.length * smsAdedi(ornek)} SMS). Onaylıyor musunuz?`)) return;
    setDurum('Gönderiliyor…');
    const r = await smsGonder(alicilar.map((a) => ({ no: a.no, msg: doldur(metin, a.degerler) })));
    const d = r.basarili ? `${alicilar.length} kişiye gönderildi.` : `Gönderilemedi: ${r.hata ?? JSON.stringify(r.yanit ?? '')}`;
    setDurum(d);
    kaydet('sms', d);
  };

  return (
    <>
      <div className="sekmeler">
        <button className={sekme === 'yaz' ? 'aktif' : ''} onClick={() => setSekme('yaz')}>Mesaj yaz</button>
        <button className={sekme === 'gecmis' ? 'aktif' : ''} onClick={() => setSekme('gecmis')}>Gönderilenler ({veri.mesajlar.length})</button>
      </div>
      {sekme === 'yaz' ? (
        <div className="izgara-2">
          <div className="kart">
            <h3>1. Kime?</h3>
            <div className="araclar">
              {([['veli', 'Velilere'], ['devamsiz', 'Gelmeyen öğrencilerin velilerine'], ['ogretmen', 'Öğretmenlere']] as [Hedef, string][]).map(([k, a]) => (
                <label key={k} className="onay"><input type="radio" checked={hedef === k} onChange={() => setHedef(k)} /> {a}</label>
              ))}
            </div>
            {hedef === 'veli' && (
              <div className="secim-kutusu">
                <label className="onay"><input type="checkbox" checked={!sinifIds.length} onChange={() => setSinifIds([])} /> Tüm şubeler</label>
                {siniflar.map((s) => (
                  <label key={s.id} className="onay"><input type="checkbox" checked={sinifIds.includes(s.id)} onChange={(e) => setSinifIds(e.target.checked ? [...sinifIds, s.id] : sinifIds.filter((x) => x !== s.id))} /> {sinifAdi(s)}</label>
                ))}
              </div>
            )}
            {hedef === 'devamsiz' && <Alan etiket="Hangi günün devamsızları?"><input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} /></Alan>}
            {hedef === 'ogretmen' && (
              <div className="secim-kutusu">
                <label className="onay"><input type="checkbox" checked={!ogretmenIds.length} onChange={() => setOgretmenIds([])} /> Tüm öğretmenler</label>
                {trSirala(veri.ogretmenler, (t) => `${t.ad} ${t.soyad}`).map((t) => (
                  <label key={t.id} className="onay"><input type="checkbox" checked={ogretmenIds.includes(t.id)} onChange={(e) => setOgretmenIds(e.target.checked ? [...ogretmenIds, t.id] : ogretmenIds.filter((x) => x !== t.id))} /> {ogretmenAdi(t)}</label>
                ))}
              </div>
            )}
            <p style={{ marginBottom: 0 }}><b>{alicilar.length}</b> kişi{telefonsuz > 0 && <span className="soluk"> · {telefonsuz} kişinin telefonu kayıtlı değil</span>}</p>
          </div>

          <div className="kart">
            <h3>2. Mesaj</h3>
            <Alan etiket="Hazır metin">
              <select value={konu} onChange={(e) => { const s = SABLONLAR.find((x) => x.ad === e.target.value)!; setKonu(s.ad); setMetin(s.metin); if (s.hedef !== hedef) setHedef(s.hedef); }}>
                {SABLONLAR.map((s) => <option key={s.ad}>{s.ad}</option>)}
              </select>
            </Alan>
            <textarea value={metin} onChange={(e) => setMetin(e.target.value)} rows={5} style={{ width: '100%', marginTop: 8 }} />
            <div className="soluk" style={{ fontSize: 13 }}>
              Ekleyebileceğiniz alanlar: {Object.entries(DEGISKENLER).map(([k, a]) => <button key={k} className="baglanti-btn" onClick={() => setMetin(metin + k)} title={a}>{k}</button>)}
            </div>
            <div className="onizleme-kutu"><span className="soluk">Örnek:</span> {ornek}<div className="soluk" style={{ fontSize: 12 }}>{ornek.length} karakter · {smsAdedi(ornek)} SMS</div></div>
            <h3>3. Gönder</h3>
            <div className="araclar">
              <button className="btn birincil" disabled={!alicilar.length || mod !== 'sunucu'} onClick={smsIle} title={mod !== 'sunucu' ? 'SMS için masaüstü programı gerekir' : ''}><Send size={15} /> SMS gönder</button>
              <button className="btn" disabled={!alicilar.length} onClick={() => { setWaListe(alicilar.map((a) => ({ ad: a.ad, link: waLink(a.no, doldur(metin, a.degerler)) }))); kaydet('whatsapp', 'WhatsApp listesi hazırlandı'); }}><MessageCircle size={15} /> WhatsApp ile</button>
              <button className="btn" disabled={!alicilar.length} onClick={() => {
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Ad', 'Telefon', 'Mesaj'], ...alicilar.map((a) => [a.ad, a.no, doldur(metin, a.degerler)])]), 'Mesajlar');
                XLSX.writeFile(wb, 'mesaj_listesi.xlsx');
                kaydet('liste', 'Excel listesi indirildi');
              }}><FileSpreadsheet size={15} /> Excel listesi</button>
            </div>
            {mod !== 'sunucu' && <p className="soluk" style={{ fontSize: 13 }}>SMS göndermek için masaüstü programında Yönetim → SMS ayarlarından SMS firması bilgileri girilmelidir.</p>}
            {durum && <div className={durum.startsWith('Gönderilemedi') ? 'hata' : 'basari'}>{durum}</div>}
            {waListe && (
              <div style={{ marginTop: 10 }}>
                <p className="soluk" style={{ fontSize: 13 }}>Her satıra tıklayınca WhatsApp açılır, mesaj hazır gelir; "Gönder"e basmanız yeterli.</p>
                <div className="tablo-kap" style={{ maxHeight: 260 }}>
                  <table className="liste"><tbody>{waListe.map((w, i) => <tr key={i}><td>{w.ad}</td><td><a href={w.link} target="_blank" rel="noreferrer">WhatsApp'ta aç</a></td></tr>)}</tbody></table>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="kart">
          <table className="liste">
            <thead><tr><th>Zaman</th><th>Konu</th><th>Yol</th><th>Kişi</th><th>Durum</th><th>Gönderen</th></tr></thead>
            <tbody>
              {[...veri.mesajlar].reverse().map((m) => (
                <tr key={m.id} title={m.metin}>
                  <td className="soluk" style={{ whiteSpace: 'nowrap' }}>{new Date(m.zaman).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  <td>{m.konu}</td><td>{m.kanal === 'sms' ? 'SMS' : m.kanal === 'whatsapp' ? 'WhatsApp' : 'Liste'}</td>
                  <td>{m.alicilar.length}</td><td>{m.durum}</td><td>{m.gonderen ?? ''}</td>
                </tr>
              ))}
              {!veri.mesajlar.length && <tr><td colSpan={6} className="soluk">Henüz mesaj gönderilmedi.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
