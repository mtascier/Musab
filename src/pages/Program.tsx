import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eraser, Lock, LockOpen, Play, Printer, Trash2, Wand2, AlertTriangle } from 'lucide-react';
import { useStore } from '../lib/store';
import { ProgramIzgara, type GorunumTuru, type Surukle } from '../components/ProgramIzgara';
import { YazdirBaslik } from '../components/ortak';
import { Rehber } from '../components/Rehber';
import { talimatKontrol } from '../lib/talimat';
import { cakismalariBul, hucreHaritasi } from '../lib/analiz';
import type { PlanlayiciSonuc } from '../lib/scheduler';
import type { VeriSeti } from '../lib/types';
import { indeksOlustur, ogretmenAdi, sinifAdi, sinifKisaAdi, sinifSirala, tarihFormat, trSirala } from '../lib/util';

export default function Program() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const [tur, setTur] = useState<GorunumTuru>('sinif');
  const [secimId, setSecimId] = useState<string>('');
  const [surukle, setSurukle] = useState<Surukle | null>(null);
  const [secili, setSecili] = useState<number | null>(null);
  const [sure, setSureH] = useState(() => { try { return +(localStorage.getItem('program-sure') ?? '') || 30; } catch { return 30; } });
  const setSure = (n: number) => { setSureH(n); try { localStorage.setItem('program-sure', String(n)); } catch { /* */ } };
  const [calisiyor, setCalisiyor] = useState(false);
  const [ilerleme, setIlerleme] = useState({ oran: 0, mesaj: '' });
  const [sonuc, setSonuc] = useState<PlanlayiciSonuc | null>(null);
  const [tumunuYazdir, setTumunuYazdir] = useState<GorunumTuru | null>(null);
  const [cakismaAcik, setCakismaAcik] = useState(false);
  const worker = useRef<Worker | null>(null);
  const idx = useMemo(() => indeksOlustur(veri), [veri]);

  const liste = useMemo(() => {
    if (tur === 'sinif') return [...veri.siniflar].sort(sinifSirala).map((s) => ({ id: s.id, ad: sinifAdi(s) }));
    if (tur === 'ogretmen') return trSirala(veri.ogretmenler, (t) => `${t.ad} ${t.soyad}`).map((t) => ({ id: t.id, ad: `${ogretmenAdi(t)} (${t.brans})` }));
    return veri.derslikler.map((d) => ({ id: d.id, ad: d.ad }));
  }, [tur, veri.siniflar, veri.ogretmenler, veri.derslikler]);

  useEffect(() => {
    if (!liste.some((x) => x.id === secimId)) setSecimId(liste[0]?.id ?? '');
  }, [liste, secimId]);

  useEffect(() => {
    if (!tumunuYazdir) return;
    const bitti = () => setTumunuYazdir(null);
    window.addEventListener('afterprint', bitti);
    const t = setTimeout(() => window.print(), 300);
    return () => { clearTimeout(t); window.removeEventListener('afterprint', bitti); };
  }, [tumunuYazdir]);

  const cakismalar = useMemo(() => cakismalariBul(veri), [veri]);
  const ciddi = cakismalar.filter((c) => ['ogretmen', 'sinif', 'derslik', 'kisit', 'devre'].includes(c.tur));
  const toplamSaat = veri.atamalar.reduce((x, a) => x + a.haftalikSaat, 0);
  const yerlesenSaat = veri.yerlesimler.reduce((x, y) => x + y.uzunluk, 0);

  const olustur = (mevcutuKoru: boolean) => {
    if (!veri.atamalar.length) return alert('Önce ders atamalarını yapın (Ders Dağılımı).');
    const ogretmensiz = veri.atamalar.filter((a) => !a.ogretmenId).length;
    if (ogretmensiz && !confirm(`${ogretmensiz} dersin öğretmeni atanmamış. Bu dersler öğretmen kısıtı olmadan yerleştirilecek. Devam edilsin mi?`)) return;
    if (!mevcutuKoru && veri.yerlesimler.some((y) => !y.kilitli) && !confirm('Mevcut program (kilitli dersler hariç) silinip yeniden oluşturulacak. Devam edilsin mi?')) return;
    worker.current?.terminate();
    const w = new Worker(new URL('../worker/planlayici.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    setCalisiyor(true);
    setSonuc(null);
    setIlerleme({ oran: 0, mesaj: 'Başlatılıyor…' });
    w.onmessage = (e) => {
      if (e.data.tip === 'ilerleme') setIlerleme({ oran: e.data.oran, mesaj: e.data.mesaj });
      if (e.data.tip === 'sonuc') {
        const s = e.data.sonuc as PlanlayiciSonuc;
        setSonuc(s);
        guncelle((v) => { v.yerlesimler = s.yerlesimler; });
        setCalisiyor(false);
        w.terminate();
      }
    };
    w.onerror = (e) => { alert('Hata: ' + e.message); setCalisiyor(false); };
    w.postMessage({ veri, ayar: { sureMs: sure * 1000, tohum: Math.floor(Math.random() * 1e9), mevcutuKoru } });
  };

  // "Talimat Ver" ekranından gelindiyse programı hemen oluştur
  useEffect(() => {
    if (sessionStorage.getItem('otomatik-olustur')) {
      sessionStorage.removeItem('otomatik-olustur');
      setTimeout(() => olustur(false), 100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const talimatDurum = useMemo(() => {
    const k = talimatKontrol(veri);
    const aktif = veri.talimatlar.filter((t) => t.aktif);
    return { toplam: aktif.length, uyulmayan: aktif.filter((t) => (k.get(t.id)?.length ?? 0) > 0).length };
  }, [veri]);

  const birak = (s: Surukle, gun: number, saat: number, sorunlar: string[]) => {
    if (sorunlar.length && !confirm(`Bu yerleşimde sorun var:\n\n• ${sorunlar.join('\n• ')}\n\nYine de yerleştirilsin mi?`)) return;
    guncelle((v) => {
      if (s.tur === 'yerlesim') {
        const y = v.yerlesimler[s.index];
        y.gun = gun;
        y.saat = saat;
        y.kilitli = true; // elle taşınan ders kilitlenir
      } else {
        const a = v.atamalar.find((x) => x.id === s.atamaId)!;
        const sinif = v.siniflar.find((x) => x.id === a.sinifId);
        const ders = v.dersler.find((d) => d.id === a.dersId);
        const derslikId = a.derslikId ?? (ders?.derslikTuru ? v.derslikler.find((d) => d.tur === ders.derslikTuru)?.id : sinif?.derslikId) ?? null;
        v.yerlesimler.push({ atamaId: a.id, gun, saat, uzunluk: s.uzunluk, derslikId, kilitli: true });
      }
    });
  };

  // Görünümdeki varlık için yerleşmemiş bloklar
  const eksikBloklar = useMemo(() => {
    const ilgili = veri.atamalar.filter((a) => (tur === 'sinif' ? a.sinifId === secimId : tur === 'ogretmen' ? a.ogretmenId === secimId || a.ikinciOgretmenId === secimId : a.derslikId === secimId));
    const out: { atamaId: string; uzunluk: number }[] = [];
    for (const a of ilgili) {
      const kalan = [...a.bloklar];
      for (const y of veri.yerlesimler.filter((y) => y.atamaId === a.id)) {
        const i = kalan.indexOf(y.uzunluk);
        if (i >= 0) kalan.splice(i, 1);
        else {
          let t = y.uzunluk;
          while (t > 0 && kalan.length) { const b = kalan.pop()!; if (b > t) { kalan.push(b - t); t = 0; } else t -= b; }
        }
      }
      for (const b of kalan) out.push({ atamaId: a.id, uzunluk: b });
    }
    return out;
  }, [veri, tur, secimId]);

  const cakisanHucreler = useMemo(() => {
    const set = new Set<string>();
    const h = hucreHaritasi(veri);
    // görünümdeki derslerin başka yerde çakışması (ör. sınıf görünümünde öğretmen çakışması)
    for (const m of [h.ogretmen, h.derslik, h.sinif])
      for (const [k, arr] of m) {
        if (new Set(arr.map((x) => x.yerlesimIndex)).size < 2) continue;
        const [, g, s] = k.split('|');
        if (arr.some((x) => (tur === 'sinif' ? x.atama.sinifId : tur === 'ogretmen' ? x.atama.ogretmenId : x.yerlesim.derslikId) === secimId)) set.add(`${g}|${s}`);
      }
    return set;
  }, [veri, tur, secimId]);

  const sec = secili !== null ? veri.yerlesimler[secili] : null;
  const secAtama = sec ? idx.atamalar.get(sec.atamaId) : null;
  const pozisyon = liste.findIndex((x) => x.id === secimId);
  const baslikAd = (t: GorunumTuru, id: string) => (t === 'sinif' ? `${sinifAdi(idx.siniflar.get(id))} Sınıfı Haftalık Ders Programı` : t === 'ogretmen' ? `${ogretmenAdi(idx.ogretmenler.get(id))} — Öğretmen Ders Programı` : `${idx.derslikler.get(id)?.ad} — Derslik Programı`);

  if (tumunuYazdir) return <TumProgramlar veri={veri} tur={tumunuYazdir} baslikAd={baslikAd} />;

  return (
    <>
      <Rehber sayfa="program" />
      <div className="kart yazdirma">
        <div className="araclar" style={{ marginBottom: 6 }}>
          <b>Otomatik Program:</b>
          <select value={sure} onChange={(e) => setSure(+e.target.value)} disabled={calisiyor} title="Daha uzun süre daha iyi sonuç verir">
            <option value={10}>Hızlı (10 sn)</option>
            <option value={30}>Normal (30 sn)</option>
            <option value={60}>İyi (1 dk)</option>
            <option value={180}>Çok iyi (3 dk)</option>
            <option value={600}>En iyi (10 dk)</option>
          </select>
          <button className="btn birincil" disabled={calisiyor} onClick={() => olustur(false)}><Play size={15} /> Programı Oluştur</button>
          <button className="btn" disabled={calisiyor} onClick={() => olustur(true)} title="Mevcut yerleşimleri koruyarak sadece eksik dersleri yerleştirir"><Wand2 size={15} /> Eksikleri Tamamla</button>
          {calisiyor && <button className="btn tehlike" onClick={() => { worker.current?.terminate(); setCalisiyor(false); }}>Durdur</button>}
          <span style={{ flex: 1 }} />
          <button className="btn" onClick={() => guncelle((v) => { v.yerlesimler.forEach((y) => (y.kilitli = true)); })}><Lock size={14} /> Tümünü kilitle</button>
          <button className="btn" onClick={() => guncelle((v) => { v.yerlesimler.forEach((y) => (y.kilitli = false)); })}><LockOpen size={14} /> Kilitleri aç</button>
          <button className="btn tehlike" onClick={() => confirm('Kilitsiz tüm dersler programdan kaldırılsın mı?') && guncelle((v) => { v.yerlesimler = v.yerlesimler.filter((y) => y.kilitli); })}><Eraser size={14} /> Temizle</button>
        </div>
        {calisiyor && (
          <div>
            <div className="ilerleme"><div style={{ width: `${Math.round(ilerleme.oran * 100)}%` }} /></div>
            <small className="soluk">{ilerleme.mesaj}</small>
          </div>
        )}
        {sonuc && !calisiyor && (
          <div className={sonuc.yerlesmeyen.length ? 'uyari' : 'basari'} style={{ marginBottom: 0 }}>
            {sonuc.yerlesmeyen.length ? `⚠ ${sonuc.yerlesmeyen.length} blok yerleştirilemedi.` : '✓ Tüm dersler yerleştirildi.'} Öğretmen boş saati (pencere): <b>{sonuc.istatistik.ogretmenBosSaat}</b> · Şube boş saati: <b>{sonuc.istatistik.sinifBosSaat}</b> · Boş gün isteği karşılanamayan: <b>{sonuc.istatistik.bosGunIhlali}</b> · Süre: {(sonuc.istatistik.sureMs / 1000).toFixed(1)} sn
            {sonuc.yerlesmeyen.length > 0 && (
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {sonuc.yerlesmeyen.slice(0, 12).map((y, i) => {
                  const a = idx.atamalar.get(y.atamaId);
                  return <li key={i}>{sinifAdi(idx.siniflar.get(a?.sinifId ?? ''))} – {idx.dersler.get(a?.dersId ?? '')?.ad} ({y.uzunluk} saat, {ogretmenAdi(idx.ogretmenler.get(a?.ogretmenId ?? ''))}): {y.neden}</li>;
                })}
              </ul>
            )}
          </div>
        )}
        <div className="araclar" style={{ marginTop: 8, marginBottom: 0 }}>
          <span className="soluk">Yerleşen: <b>{yerlesenSaat}</b> / {toplamSaat} saat</span>
          {talimatDurum.toplam > 0 && (
            <span className={`durum ${!veri.yerlesimler.length ? 'bekle' : talimatDurum.uyulmayan ? 'hata' : 'ok'}`}>
              {talimatDurum.toplam} talimat{veri.yerlesimler.length ? (talimatDurum.uyulmayan ? ` · ${talimatDurum.uyulmayan} tanesine uyulmuyor` : ' · tümüne uyuluyor ✓') : ''}
            </span>
          )}
          <button className="btn kucuk" style={{ color: ciddi.length ? 'var(--kirmizi)' : 'var(--yesil)' }} onClick={() => setCakismaAcik(!cakismaAcik)}>
            <AlertTriangle size={13} /> {ciddi.length} çakışma · {cakismalar.length - ciddi.length} uyarı
          </button>
        </div>
        {cakismaAcik && (
          <ul style={{ maxHeight: 200, overflow: 'auto', fontSize: 12, margin: '8px 0 0' }}>
            {cakismalar.map((c, i) => <li key={i} style={{ color: ['eksik', 'ogretmensiz', 'fazla'].includes(c.tur) ? 'var(--turuncu)' : 'var(--kirmizi)' }}>{c.mesaj}</li>)}
            {!cakismalar.length && <li>Sorun yok 🎉</li>}
          </ul>
        )}
      </div>

      <div className="kart">
        <div className="sekmeler yazdirma">
          {(['sinif', 'ogretmen', 'derslik'] as const).map((t) => (
            <button key={t} className={tur === t ? 'aktif' : ''} onClick={() => { setTur(t); setSecili(null); }}>{t === 'sinif' ? 'Şube Programları' : t === 'ogretmen' ? 'Öğretmen Programları' : 'Derslik Programları'}</button>
          ))}
        </div>
        <div className="araclar">
          <button className="btn ikon" disabled={pozisyon <= 0} onClick={() => setSecimId(liste[pozisyon - 1].id)}><ChevronLeft size={16} /></button>
          <select value={secimId} onChange={(e) => { setSecimId(e.target.value); setSecili(null); }} style={{ minWidth: 240 }}>
            {liste.map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
          </select>
          <button className="btn ikon" disabled={pozisyon >= liste.length - 1} onClick={() => setSecimId(liste[pozisyon + 1].id)}><ChevronRight size={16} /></button>
          <span style={{ flex: 1 }} />
          <button className="btn" onClick={() => window.print()}><Printer size={15} /> Yazdır</button>
          <button className="btn" onClick={() => setTumunuYazdir(tur)}><Printer size={15} /> Tümünü Yazdır</button>
        </div>

        {secimId ? (
          <>
            <YazdirBaslik ust={`${veri.okul.ad} — ${baslikAd(tur, secimId)}`} alt={`${veri.okul.egitimYili} Eğitim-Öğretim Yılı ${veri.okul.donem}. Dönem${veri.okul.programTarihi ? ` · Uygulama tarihi: ${tarihFormat(veri.okul.programTarihi)}` : ''}`} />
            <ProgramIzgara veri={veri} tur={tur} id={secimId} duzenle surukle={surukle} setSurukle={setSurukle} birak={birak} tikla={(i) => setSecili(i === secili ? null : i)} secili={secili} cakisanHucreler={cakisanHucreler} />
            <Imza veri={veri} />
          </>
        ) : (
          <p className="soluk">Gösterilecek kayıt yok.</p>
        )}

        {eksikBloklar.length > 0 && (
          <div className="yazdirma" style={{ marginTop: 12 }}>
            <b>Yerleşmemiş dersler</b> <span className="soluk">(programa sürükleyip bırakın)</span>
            <div>
              {eksikBloklar.map((b, i) => {
                const a = idx.atamalar.get(b.atamaId)!;
                const d = idx.dersler.get(a.dersId);
                return (
                  <span key={i} className="cip" draggable style={{ background: d?.renk }}
                    onDragStart={(e) => { e.dataTransfer.setData('text/plain', b.atamaId); setTimeout(() => setSurukle({ tur: 'yeni', atamaId: b.atamaId, uzunluk: b.uzunluk }), 0); }}
                    onDragEnd={() => setSurukle(null)}>
                    <b>{d?.kisaAd}</b> {tur !== 'sinif' && sinifKisaAdi(idx.siniflar.get(a.sinifId))} {tur === 'sinif' && idx.ogretmenler.get(a.ogretmenId ?? '')?.kisaAd} · {b.uzunluk} saat
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {sec && secAtama && (
          <div className="kart yazdirma" style={{ marginTop: 12, background: '#f8fafc' }}>
            <div className="araclar" style={{ marginBottom: 0 }}>
              <b>{idx.dersler.get(secAtama.dersId)?.ad}</b>
              <span>{sinifAdi(idx.siniflar.get(secAtama.sinifId))}</span>
              <span>{ogretmenAdi(idx.ogretmenler.get(secAtama.ogretmenId ?? ''))}</span>
              <span className="soluk">{veri.okul.gunler[sec.gun]} {sec.saat + 1}.{sec.uzunluk > 1 ? `–${sec.saat + sec.uzunluk}.` : ''} saat</span>
              <select value={sec.derslikId ?? ''} onChange={(e) => guncelle((v) => { v.yerlesimler[secili!].derslikId = e.target.value || null; })}>
                <option value="">Derslik yok</option>
                {veri.derslikler.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
              </select>
              <button className="btn" onClick={() => guncelle((v) => { v.yerlesimler[secili!].kilitli = !sec.kilitli; })}>{sec.kilitli ? <><LockOpen size={14} /> Kilidi aç</> : <><Lock size={14} /> Kilitle</>}</button>
              <button className="btn tehlike" onClick={() => { guncelle((v) => { v.yerlesimler.splice(secili!, 1); }); setSecili(null); }}><Trash2 size={14} /> Programdan çıkar</button>
            </div>
            <small className="soluk">İpucu: Dersi sürükleyip başka bir saate bırakabilirsiniz. Yeşil kesik çizgili hücreler uygun yerlerdir. Elle taşınan dersler kilitlenir; yeniden oluşturmada yerinde kalır.</small>
          </div>
        )}
      </div>
    </>
  );
}

export function Imza({ veri }: { veri: VeriSeti }) {
  return (
    <div className="imza">
      <div>{veri.okul.programTarihi ? tarihFormat(veri.okul.programTarihi) : '…/…/20…'}<br />Düzenleyen</div>
      <div>
        {veri.okul.programTarihi ? tarihFormat(veri.okul.programTarihi) : '…/…/20…'}
        <br />
        {veri.okul.mudur || '………………'}
        <br />
        Okul Müdürü
      </div>
    </div>
  );
}

function TumProgramlar({ veri, tur, baslikAd }: { veri: VeriSeti; tur: GorunumTuru; baslikAd: (t: GorunumTuru, id: string) => string }) {
  const ids = tur === 'sinif' ? [...veri.siniflar].sort(sinifSirala).map((s) => s.id) : tur === 'ogretmen' ? trSirala(veri.ogretmenler, (t) => `${t.ad} ${t.soyad}`).map((t) => t.id) : veri.derslikler.map((d) => d.id);
  return (
    <div>
      <p className="yazdirma soluk">Yazdırma penceresi açılıyor… (kapatınca ekrana dönülür)</p>
      {ids.map((id) => (
        <div key={id} className="yazdir-sayfa">
          <div className="yazdir-baslik" style={{ display: 'block' }}>
            <h2>{veri.okul.ad} — {baslikAd(tur, id)}</h2>
            <div>{veri.okul.egitimYili} Eğitim-Öğretim Yılı {veri.okul.donem}. Dönem</div>
          </div>
          <ProgramIzgara veri={veri} tur={tur} id={id} />
          <Imza veri={veri} />
        </div>
      ))}
    </div>
  );
}
