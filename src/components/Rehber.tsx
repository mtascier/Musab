import { useState } from 'react';
import { REHBER, VIDEOLAR, type Video } from '../data/rehber';
import { Modal } from './ortak';

export function VideoOynatici({ video, kapat }: { video: Video; kapat: () => void }) {
  return (
    <Modal baslik={video.baslik} kapat={kapat} genis>
      <video className="oynatici" src={`${import.meta.env.BASE_URL}videolar/${video.dosya}`} controls autoPlay playsInline />
      <p className="soluk" style={{ marginBottom: 0 }}>{video.aciklama}</p>
    </Modal>
  );
}

/** Sayfa başlığının altındaki kısa açıklama satırı (varsa video bağlantısıyla) */
export function Rehber({ sayfa }: { sayfa: string }) {
  const r = REHBER[sayfa];
  const [video, setVideo] = useState<Video | null>(null);
  if (!r) return null;
  const v = r.video ? VIDEOLAR.find((x) => x.id === r.video) : undefined;
  return (
    <div className="sayfa-aciklama">
      {r.metin}
      {v && <> <a href="#" onClick={(e) => { e.preventDefault(); setVideo(v); }}>Videolu anlatım</a></>}
      {video && <VideoOynatici video={video} kapat={() => setVideo(null)} />}
    </div>
  );
}
