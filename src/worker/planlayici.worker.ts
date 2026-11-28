/// <reference lib="webworker" />
import { programOlustur, type PlanlayiciAyar } from '../lib/scheduler';
import type { VeriSeti } from '../lib/types';

self.onmessage = (e: MessageEvent<{ veri: VeriSeti; ayar: PlanlayiciAyar }>) => {
  const { veri, ayar } = e.data;
  const sonuc = programOlustur(veri, ayar, (oran, mesaj) => {
    (self as unknown as Worker).postMessage({ tip: 'ilerleme', oran, mesaj });
  });
  (self as unknown as Worker).postMessage({ tip: 'sonuc', sonuc });
};
