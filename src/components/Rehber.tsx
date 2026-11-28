import { useState } from 'react';
import { PlayCircle, X } from 'lucide-react';
import { REHBER, VIDEOLAR, type Video } from '../data/rehber';
import { Modal } from './ortak';

const gizliAnahtar = (s: string) => `rehber-gizli-${s}`;

export function VideoOynatici({ video, kapat }: { video: Video; kapat: () => void }) {
  return (
    <Modal baslik={video.baslik} kapat={kapat} genis>
      <video className="oynatici" src={`${import.meta.env.BASE_URL}videolar/${video.dosya}`} controls autoPlay playsInline />
      <p className="soluk" style={{ marginBottom: 0 }}>{video.aciklama}</p>
    </Modal>
  );
}

/** Sayfanın üstünde sade dille "bu sayfa ne işe yarar" kutusu */
export function Rehber({ sayfa }: { sayfa: string }) {
  const r = REHBER[sayfa];
  const [gizli, setGizli] = useState(() => {
    try { return localStorage.getItem(gizliAnahtar(sayfa)) === '1'; } catch { return false; }
  });
  const [video, setVideo] = useState<Video | null>(null);
  if (!r || gizli) return null;
  const v = r.video ? VIDEOLAR.find((x) => x.id === r.video) : undefined;
  return (
    <div className="rehber yazdirma">
      <div className="ikon">💡</div>
      <div style={{ flex: 1 }}>
        <b>{r.baslik}</b>
        <p>{r.metin}</p>
        {r.adimlar && <ol>{r.adimlar.map((a, i) => <li key={i}>{a}</li>)}</ol>}
        {v && <button className="btn kucuk" style={{ marginTop: 8 }} onClick={() => setVideo(v)}><PlayCircle size={14} /> Videolu anlatımı izle ({v.sure})</button>}
      </div>
      <button className="btn ikon" title="Bu açıklamayı gizle" onClick={() => { try { localStorage.setItem(gizliAnahtar(sayfa), '1'); } catch { /* */ } setGizli(true); }}><X size={14} /></button>
      {video && <VideoOynatici video={video} kapat={() => setVideo(null)} />}
    </div>
  );
}
