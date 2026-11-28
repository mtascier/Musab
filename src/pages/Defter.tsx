import { useMemo, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useStore } from '../lib/store';
import { Modal, YazdirBaslik } from '../components/ortak';
import { DEFTERLER, type Defter as DefterTanim, type DefterAlani } from '../data/defterler';
import type { Kayit, VeriSeti } from '../lib/types';
import { bugunISO, normalize, ogretmenAdi, sinifAdi, sinifSirala, tarihFormat, trSirala, uid } from '../lib/util';

const simdi = () => new Date().toTimeString().slice(0, 5);

export function alanGoster(a: DefterAlani, deger: Kayit[string], v: VeriSeti): string {
  if (deger === null || deger === undefined || deger === '') return '';
  switch (a.tur) {
    case 'tarih': return tarihFormat(String(deger));
    case 'ogretmen': return ogretmenAdi(v.ogretmenler.find((t) => t.id === deger));
    case 'ogrenci': { const o = v.ogrenciler.find((x) => x.id === deger); return o ? `${o.no} ${o.ad} ${o.soyad}` : String(deger); }
    case 'sinif': return sinifAdi(v.siniflar.find((s) => s.id === deger));
    case 'onay': return deger ? 'Evet' : 'Hayır';
    default: return String(deger);
  }
}

export default function Defter({ id }: { id: string }) {
  const tanim = DEFTERLER.find((d) => d.id === id)!;
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const kayitlar = useMemo(() => veri.kayitlar[id] ?? [], [veri.kayitlar, id]);
  const [ara, setAra] = useState('');
  const [duzenlenen, setDuzenlenen] = useState<Kayit | null>(null);

  const liste = useMemo(() => {
    const s = [...kayitlar].sort((a, b) => String(b[tanim.siralama] ?? '').localeCompare(String(a[tanim.siralama] ?? '')));
    if (!ara) return s;
    const n = normalize(ara);
    return s.filter((k) => tanim.alanlar.some((a) => normalize(alanGoster(a, k[a.ad], veri)).includes(n)));
  }, [kayitlar, ara, tanim, veri]);

  const sutunlar = tanim.alanlar.filter((a) => a.listede);

  const yeni = (): Kayit => {
    const k: Kayit = { id: uid() };
    for (const a of tanim.alanlar) {
      if (a.varsayilan === 'bugun') k[a.ad] = bugunISO();
      else if (a.varsayilan === 'simdi') k[a.ad] = simdi();
      else if (a.varsayilan !== undefined) k[a.ad] = a.varsayilan;
      else k[a.ad] = a.tur === 'onay' ? false : '';
    }
    return k;
  };

  const kaydet = (k: Kayit) => {
    // izin gün sayısı otomatik
    if (id === 'izin' && k.baslangic && k.bitis && !k.gun) {
      const g = Math.round((new Date(String(k.bitis)).getTime() - new Date(String(k.baslangic)).getTime()) / 86400000) + 1;
      if (g > 0) k.gun = g;
    }
    guncelle((v) => {
      const arr = v.kayitlar[id] ?? [];
      const i = arr.findIndex((x) => x.id === k.id);
      if (i >= 0) arr[i] = k; else arr.push(k);
      v.kayitlar[id] = arr;
    });
    setDuzenlenen(null);
  };

  const excel = () => {
    const rows = [tanim.alanlar.map((a) => a.etiket), ...liste.map((k) => tanim.alanlar.map((a) => alanGoster(a, k[a.ad], veri)))];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), tanim.ad.slice(0, 31));
    XLSX.writeFile(wb, `${tanim.ad}.xlsx`);
  };

  return (
    <div className="kart">
      <div className="araclar yazdirma">
        <button className="btn birincil" onClick={() => setDuzenlenen(yeni())}><Plus size={15} /> Yeni kayıt</button>
        <input type="search" placeholder="Ara…" value={ara} onChange={(e) => setAra(e.target.value)} />
        <span className="soluk">{liste.length} kayıt</span>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => window.print()}><Printer size={15} /> Yazdır</button>
        <button className="btn" onClick={excel}><FileSpreadsheet size={15} /> Excel</button>
      </div>
      <YazdirBaslik ust={`${veri.okul.ad} — ${tanim.ad}`} alt={veri.okul.egitimYili} />
      <div className="tablo-kap">
        <table className="liste">
          <thead><tr>{sutunlar.map((a) => <th key={a.ad}>{a.etiket}</th>)}<th className="yazdirma" style={{ width: 80 }}></th></tr></thead>
          <tbody>
            {liste.map((k) => (
              <tr key={k.id} onDoubleClick={() => setDuzenlenen({ ...k })} style={{ cursor: 'pointer' }}>
                {sutunlar.map((a) => <td key={a.ad} style={a.ad === 'durum' && k[a.ad] === 'Tamamlandı' ? { color: 'var(--yesil)' } : undefined}>{alanGoster(a, k[a.ad], veri)}</td>)}
                <td className="yazdirma" style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn ikon" title="Düzenle" onClick={() => setDuzenlenen({ ...k })}><Pencil size={14} /></button>{' '}
                  <button className="btn ikon tehlike" title="Sil" onClick={() => confirm('Kayıt silinsin mi?') && guncelle((v) => { v.kayitlar[id] = (v.kayitlar[id] ?? []).filter((x) => x.id !== k.id); })}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
            {!liste.length && <tr><td colSpan={sutunlar.length + 1} className="soluk" style={{ textAlign: 'center', padding: 24 }}>Kayıt yok. "Yeni kayıt" ile ekleyin.</td></tr>}
          </tbody>
        </table>
      </div>
      {duzenlenen && <KayitFormu tanim={tanim} kayit={duzenlenen} kapat={() => setDuzenlenen(null)} kaydet={kaydet} />}
    </div>
  );
}

function KayitFormu({ tanim, kayit, kapat, kaydet }: { tanim: DefterTanim; kayit: Kayit; kapat: () => void; kaydet: (k: Kayit) => void }) {
  const veri = useStore((s) => s.veri);
  const [k, setK] = useState<Kayit>(kayit);
  const [hata, setHata] = useState('');
  const set = (ad: string, d: Kayit[string]) => setK({ ...k, [ad]: d });
  const ogretmenler = trSirala(veri.ogretmenler, (t) => `${t.ad} ${t.soyad}`);
  const siniflar = [...veri.siniflar].sort(sinifSirala);
  const ogrenciler = trSirala(veri.ogrenciler, (o) => `${o.ad} ${o.soyad}`);

  const girdi = (a: DefterAlani) => {
    const d = k[a.ad];
    switch (a.tur) {
      case 'uzun': return <textarea rows={4} value={String(d ?? '')} onChange={(e) => set(a.ad, e.target.value)} style={{ width: '100%' }} />;
      case 'tarih': return <input type="date" value={String(d ?? '')} onChange={(e) => set(a.ad, e.target.value)} />;
      case 'saat': return <input type="time" value={String(d ?? '')} onChange={(e) => set(a.ad, e.target.value)} />;
      case 'sayi': return <input type="number" value={d === '' || d === null ? '' : Number(d)} onChange={(e) => set(a.ad, e.target.value === '' ? '' : +e.target.value)} />;
      case 'secim': return <select value={String(d ?? '')} onChange={(e) => set(a.ad, e.target.value)}>{a.secenekler!.map((s) => <option key={s}>{s}</option>)}</select>;
      case 'onay': return <input type="checkbox" checked={!!d} onChange={(e) => set(a.ad, e.target.checked)} />;
      case 'ogretmen': return <select value={String(d ?? '')} onChange={(e) => set(a.ad, e.target.value)}><option value="">— seçin —</option>{ogretmenler.map((t) => <option key={t.id} value={t.id}>{ogretmenAdi(t)} ({t.brans})</option>)}</select>;
      case 'sinif': return <select value={String(d ?? '')} onChange={(e) => set(a.ad, e.target.value)}><option value="">— seçin —</option>{siniflar.map((s) => <option key={s.id} value={s.id}>{sinifAdi(s)}</option>)}</select>;
      case 'ogrenci':
        return ogrenciler.length ? (
          <select value={String(d ?? '')} onChange={(e) => {
            const o = veri.ogrenciler.find((x) => x.id === e.target.value);
            setK({ ...k, [a.ad]: e.target.value, ...(o && 'veli' in k && !k.veli ? { veli: o.veliAd } : {}) });
          }}><option value="">— seçin —</option>{ogrenciler.map((o) => <option key={o.id} value={o.id}>{o.ad} {o.soyad} ({sinifAdi(veri.siniflar.find((s) => s.id === o.sinifId))})</option>)}</select>
        ) : <input value={String(d ?? '')} onChange={(e) => set(a.ad, e.target.value)} placeholder="Öğrenci adı" />;
      default: return <input value={String(d ?? '')} onChange={(e) => set(a.ad, e.target.value)} style={{ width: '100%' }} />;
    }
  };

  return (
    <Modal baslik={tanim.ad} kapat={kapat} alt={<>
      <button className="btn" onClick={kapat}>Vazgeç</button>
      <button className="btn birincil" onClick={() => {
        const eksik = tanim.alanlar.filter((a) => a.zorunlu && (k[a.ad] === '' || k[a.ad] === null || k[a.ad] === undefined));
        if (eksik.length) return setHata(`Doldurulması gereken: ${eksik.map((a) => a.etiket).join(', ')}`);
        kaydet(k);
      }}>Kaydet</button>
    </>}>
      {hata && <div className="hata">{hata}</div>}
      <div className="form-izgara">
        {tanim.alanlar.map((a) => (
          <label key={a.ad} className="alan" style={a.tur === 'uzun' ? { gridColumn: '1 / -1' } : undefined}>
            <span>{a.etiket}{a.zorunlu ? ' *' : ''}</span>
            {girdi(a)}
          </label>
        ))}
      </div>
    </Modal>
  );
}
