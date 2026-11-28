import { useState } from 'react';
import { BookPlus, Plus, Trash2, Wand2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { Alan, Modal, Sayi } from '../components/ortak';
import { cizelgedenAtamaUret, yeniDerslik, yeniSinif } from '../lib/varsayilan';
import type { Devre } from '../lib/types';
import { ogretmenAdi, sinifAdi, sinifSirala, trSirala } from '../lib/util';

export default function Siniflar() {
  const veri = useStore((s) => s.veri);
  const guncelle = useStore((s) => s.guncelle);
  const [toplu, setToplu] = useState(false);
  const [ayar, setAyar] = useState({ bas: 5, bit: 8, sube: 4, derslik: true, cizelge: true });
  const siniflar = [...veri.siniflar].sort(sinifSirala);
  const ogretmenler = trSirala(veri.ogretmenler, (t) => `${t.ad} ${t.soyad}`);
  const saatToplam = (id: string) => veri.atamalar.filter((a) => a.sinifId === id).reduce((x, a) => x + a.haftalikSaat, 0);
  const kapasite = veri.okul.gunler.length * veri.okul.gunlukDersSayisi;

  const cizelgeUygula = (ids: string[]) =>
    guncelle((v) => {
      let n = 0;
      for (const id of ids) {
        const s = v.siniflar.find((x) => x.id === id)!;
        const r = cizelgedenAtamaUret(v, s);
        v.dersler = r.dersler;
        v.atamalar.push(...r.atamalar);
        n += r.atamalar.length;
      }
      setTimeout(() => alert(`${n} ders ataması eklendi. Öğretmenleri "Ders Dağılımı" ekranından atayın.`), 0);
    });

  return (
    <div className="kart">
      <div className="araclar">
        <button className="btn birincil" onClick={() => guncelle((v) => { v.siniflar.push(yeniSinif({ seviye: siniflar.at(-1)?.seviye ?? 5, sube: String.fromCharCode((siniflar.at(-1)?.sube.charCodeAt(0) ?? 64) + 1) })); })}><Plus size={15} /> Şube Ekle</button>
        <button className="btn" onClick={() => setToplu(true)}><Wand2 size={15} /> Toplu Şube Oluştur</button>
        <button className="btn" disabled={!siniflar.length} onClick={() => cizelgeUygula(siniflar.map((s) => s.id))}><BookPlus size={15} /> Tüm şubelere MEB çizelgesini uygula</button>
        <span className="soluk">Haftalık kapasite: {kapasite} saat ({veri.okul.gunler.length} gün × {veri.okul.gunlukDersSayisi})</span>
      </div>
      <div className="tablo-kap">
        <table className="liste">
          <thead>
            <tr><th style={{ width: 70 }}>Sınıf</th><th style={{ width: 60 }}>Şube</th><th>Alan/Dal</th><th style={{ width: 80 }}>Öğrenci</th><th>Sınıf Öğretmeni / Rehber Öğr.</th><th>Dersliği</th>{veri.okul.ikiliOgretim && <th>Devre</th>}<th style={{ width: 90 }}>Ders Saati</th><th style={{ width: 90 }}></th></tr>
          </thead>
          <tbody>
            {siniflar.map((s) => {
              const i = veri.siniflar.findIndex((x) => x.id === s.id);
              const top = saatToplam(s.id);
              return (
                <tr key={s.id}>
                  <td><Sayi deger={s.seviye} max={12} degis={(n) => guncelle((v) => { v.siniflar[i].seviye = n; })} /></td>
                  <td><input value={s.sube} onChange={(e) => guncelle((v) => { v.siniflar[i].sube = e.target.value.toLocaleUpperCase('tr'); })} /></td>
                  <td><input value={s.alan} placeholder="—" onChange={(e) => guncelle((v) => { v.siniflar[i].alan = e.target.value; })} /></td>
                  <td><Sayi deger={s.ogrenciSayisi} degis={(n) => guncelle((v) => { v.siniflar[i].ogrenciSayisi = n; })} /></td>
                  <td>
                    <select value={s.sinifOgretmeniId ?? ''} onChange={(e) => guncelle((v) => { v.siniflar[i].sinifOgretmeniId = e.target.value || null; })}>
                      <option value="">—</option>
                      {ogretmenler.map((t) => <option key={t.id} value={t.id}>{ogretmenAdi(t)} ({t.brans})</option>)}
                    </select>
                  </td>
                  <td>
                    <select value={s.derslikId ?? ''} onChange={(e) => guncelle((v) => { v.siniflar[i].derslikId = e.target.value || null; })}>
                      <option value="">—</option>
                      {veri.derslikler.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
                    </select>
                  </td>
                  {veri.okul.ikiliOgretim && (
                    <td>
                      <select value={s.devre} onChange={(e) => guncelle((v) => { v.siniflar[i].devre = e.target.value as Devre; })}>
                        <option value="tam">Tam gün</option>
                        <option value="sabahci">Sabahçı</option>
                        <option value="oglenci">Öğlenci</option>
                      </select>
                    </td>
                  )}
                  <td style={{ color: top > kapasite ? 'var(--kirmizi)' : undefined, fontWeight: 600 }}>{top} saat</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn ikon" title="MEB çizelgesinden dersleri ekle" onClick={() => cizelgeUygula([s.id])}><BookPlus size={15} /></button>{' '}
                    <button className="btn ikon tehlike" title="Sil" onClick={() => confirm(`${sinifAdi(s)} ve tüm ders atamaları silinsin mi?`) && guncelle((v) => {
                      const atamaIds = new Set(v.atamalar.filter((a) => a.sinifId === s.id).map((a) => a.id));
                      v.siniflar = v.siniflar.filter((x) => x.id !== s.id);
                      v.atamalar = v.atamalar.filter((a) => !atamaIds.has(a.id));
                      v.yerlesimler = v.yerlesimler.filter((y) => !atamaIds.has(y.atamaId));
                      v.ogrenciler = v.ogrenciler.filter((o) => o.sinifId !== s.id);
                    })}><Trash2 size={15} /></button>
                  </td>
                </tr>
              );
            })}
            {!siniflar.length && <tr><td colSpan={9} className="soluk" style={{ textAlign: 'center', padding: 24 }}>Henüz şube yok. "Toplu Şube Oluştur" ile hızlıca başlayabilir ya da "Veri Aktarımı"ndan e-Okul öğrenci listesini yükleyebilirsiniz.</td></tr>}
          </tbody>
        </table>
      </div>

      {toplu && (
        <Modal baslik="Toplu Şube Oluştur" kapat={() => setToplu(false)} alt={<>
          <button className="btn" onClick={() => setToplu(false)}>Vazgeç</button>
          <button className="btn birincil" onClick={() => {
            guncelle((v) => {
              for (let sev = ayar.bas; sev <= ayar.bit; sev++)
                for (let k = 0; k < ayar.sube; k++) {
                  const sube = 'ABCDEFGHIJKLMNOPRSTUVYZ'[k];
                  if (v.siniflar.some((x) => x.seviye === sev && x.sube === sube)) continue;
                  const s = yeniSinif({ seviye: sev, sube });
                  if (ayar.derslik) {
                    const d = yeniDerslik({ ad: `${sev}-${sube} Dersliği` });
                    v.derslikler.push(d);
                    s.derslikId = d.id;
                  }
                  v.siniflar.push(s);
                  if (ayar.cizelge) {
                    const r = cizelgedenAtamaUret(v, s);
                    v.dersler = r.dersler;
                    v.atamalar.push(...r.atamalar);
                  }
                }
            });
            setToplu(false);
          }}>Oluştur</button>
        </>}>
          <div className="izgara">
            <Alan etiket="İlk sınıf seviyesi"><Sayi deger={ayar.bas} max={12} degis={(n) => setAyar({ ...ayar, bas: n })} /></Alan>
            <Alan etiket="Son sınıf seviyesi"><Sayi deger={ayar.bit} max={12} degis={(n) => setAyar({ ...ayar, bit: n })} /></Alan>
            <Alan etiket="Her seviyede şube sayısı"><Sayi deger={ayar.sube} min={1} max={20} degis={(n) => setAyar({ ...ayar, sube: n })} /></Alan>
          </div>
          <p><label className="onay"><input type="checkbox" checked={ayar.derslik} onChange={(e) => setAyar({ ...ayar, derslik: e.target.checked })} /> Her şubeye bir derslik oluştur</label></p>
          <p><label className="onay"><input type="checkbox" checked={ayar.cizelge} onChange={(e) => setAyar({ ...ayar, cizelge: e.target.checked })} /> MEB haftalık ders çizelgesini (şablon) uygula</label></p>
          <p className="soluk">Toplam {(ayar.bit - ayar.bas + 1) * ayar.sube} şube oluşturulacak. Var olan şubeler atlanır.</p>
        </Modal>
      )}
    </div>
  );
}
