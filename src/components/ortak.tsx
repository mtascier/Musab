import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({ baslik, kapat, children, alt, genis }: { baslik: string; kapat: () => void; children: ReactNode; alt?: ReactNode; genis?: boolean }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && kapat();
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [kapat]);
  return (
    <div className="modal-arka" onMouseDown={(e) => e.target === e.currentTarget && kapat()}>
      <div className="modal" style={genis ? { width: 'min(1100px, 100%)' } : undefined}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h2 style={{ flex: 1 }}>{baslik}</h2>
          <button className="btn ikon" onClick={kapat} aria-label="Kapat"><X size={16} /></button>
        </div>
        {children}
        {alt && <div className="alt">{alt}</div>}
      </div>
    </div>
  );
}

export function Alan({ etiket, children, stil }: { etiket: string; children: ReactNode; stil?: React.CSSProperties }) {
  return (
    <label className="alan" style={stil}>
      <span>{etiket}</span>
      {children}
    </label>
  );
}

export function Sayi({ deger, degis, min = 0, max = 999, stil }: { deger: number; degis: (n: number) => void; min?: number; max?: number; stil?: React.CSSProperties }) {
  return (
    <input
      type="number"
      value={Number.isFinite(deger) ? deger : 0}
      min={min}
      max={max}
      style={stil}
      onChange={(e) => {
        const n = parseInt(e.target.value, 10);
        degis(Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min);
      }}
    />
  );
}

export function Bos({ ikon, baslik, aciklama, children }: { ikon?: ReactNode; baslik: string; aciklama?: string; children?: ReactNode }) {
  return (
    <div className="kart" style={{ textAlign: 'center', padding: 40 }}>
      {ikon}
      <h3 style={{ marginTop: 8 }}>{baslik}</h3>
      {aciklama && <p className="soluk">{aciklama}</p>}
      {children}
    </div>
  );
}

export function YazdirBaslik({ ust, alt }: { ust: string; alt?: string }) {
  return (
    <div className="yazdir-baslik">
      <h2>{ust}</h2>
      {alt && <div>{alt}</div>}
    </div>
  );
}
