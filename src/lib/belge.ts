/**
 * PDF ve Word belgelerinden tablo çıkarma.
 *
 * e-Okul / MEBBİS raporları çoğu zaman PDF ya da Word olarak alınır. Bu modül
 * belgedeki yazıları konumlarına göre satır ve sütunlara ayırıp, Excel'den
 * gelen tablolar gibi aynı sütun eşleştirme ekranına verir.
 * Kütüphaneler yalnızca gerektiğinde yüklenir (uygulama açılışı yavaşlamasın).
 */
import type { Tablo } from './aktarim';

interface Parca { x: number; y: number; w: number; s: string }

/** Konumlu yazı parçalarını tabloya çevirir (sütunlar tüm sayfada hizalanır) */
export function parcalardanTablo(parcalar: Parca[], satirToleransi = 3): string[][] {
  if (!parcalar.length) return [];
  // 1) satırlar: y değerine göre grupla (PDF'te y aşağıdan yukarı artar)
  const sirali = [...parcalar].sort((a, b) => b.y - a.y || a.x - b.x);
  const satirlar: Parca[][] = [];
  for (const p of sirali) {
    const son = satirlar[satirlar.length - 1];
    if (son && Math.abs(son[0].y - p.y) <= satirToleransi) son.push(p);
    else satirlar.push([p]);
  }
  satirlar.forEach((r) => r.sort((a, b) => a.x - b.x));

  // 2) her satırda, aralarında belirgin boşluk olan parçaları ayrı hücre say
  const hucreler = satirlar.map((r) => {
    const out: Parca[] = [];
    for (const p of r) {
      const son = out[out.length - 1];
      const bosluk = son ? p.x - (son.x + son.w) : Infinity;
      if (son && bosluk < 6) { son.s += (bosluk > 1.5 ? ' ' : '') + p.s; son.w = p.x + p.w - son.x; }
      else out.push({ ...p });
    }
    return out;
  });

  // 3) sütun başlangıçlarını kümele (tüm satırlarda)
  const xler = hucreler.flat().map((h) => h.x).sort((a, b) => a - b);
  const kumeler: number[] = [];
  for (const x of xler) {
    if (!kumeler.length || x - kumeler[kumeler.length - 1] > 14) kumeler.push(x);
  }
  const sutunBul = (x: number) => {
    let i = 0;
    for (let k = 0; k < kumeler.length; k++) if (kumeler[k] <= x + 2) i = k;
    return i;
  };
  return hucreler
    .map((r) => {
      const satir = Array(kumeler.length).fill('') as string[];
      for (const h of r) { const i = sutunBul(h.x); satir[i] = satir[i] ? `${satir[i]} ${h.s}` : h.s; }
      return satir.map((c) => c.trim());
    })
    .filter((r) => r.some(Boolean))
    // tamamen boş sütunları at
    .map((r, _, tum) => r.filter((_, i) => tum.some((x) => x[i])));
}

export async function pdfOku(dosya: File): Promise<Tablo[]> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await dosya.arrayBuffer()) }).promise;
  const tum: Parca[] = [];
  const tablolar: Tablo[] = [];
  let yKaydir = 0;
  for (let i = 1; i <= pdf.numPages; i++) {
    const sayfa = await pdf.getPage(i);
    const icerik = await sayfa.getTextContent();
    const yukseklik = sayfa.getViewport({ scale: 1 }).height;
    const parcalar: Parca[] = [];
    for (const it of icerik.items as { str?: string; transform?: number[]; width?: number }[]) {
      if (!it.str || !it.str.trim() || !it.transform) continue;
      parcalar.push({ x: it.transform[4], y: it.transform[5], w: it.width ?? it.str.length * 5, s: it.str });
    }
    tablolar.push({ ad: `Sayfa ${i}`, satirlar: parcalardanTablo(parcalar) });
    // tüm belge tek tablo olarak da (sayfalar alt alta)
    for (const p of parcalar) tum.push({ ...p, y: p.y - yKaydir });
    yKaydir += yukseklik + 50;
  }
  if (!tum.length) throw new Error('Bu PDF\'te okunabilir yazı yok (taranmış resim olabilir). Yapay zekâ ile okumayı deneyin veya e-Okul\'dan Excel/PDF olarak yeniden alın.');
  const birlesik: Tablo = { ad: 'Tüm sayfalar', satirlar: parcalardanTablo(tum) };
  return pdf.numPages > 1 ? [birlesik, ...tablolar] : [birlesik];
}

export async function wordOku(dosya: File): Promise<Tablo[]> {
  if (/\.doc$/i.test(dosya.name)) throw new Error('Eski Word biçimi (.doc) okunamıyor. Word\'de açıp "Farklı kaydet → .docx" yapın veya PDF olarak kaydedin.');
  const mammoth = (await import('mammoth')).default;
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await dosya.arrayBuffer() });
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const tablolar: Tablo[] = [];
  doc.querySelectorAll('table').forEach((t, i) => {
    const satirlar = Array.from(t.querySelectorAll('tr')).map((tr) => Array.from(tr.querySelectorAll('td,th')).map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim()));
    if (satirlar.length) tablolar.push({ ad: `Tablo ${i + 1}`, satirlar: satirlar.filter((r) => r.some(Boolean)) });
  });
  if (!tablolar.length) {
    // tablo yoksa paragrafları sekme / çoklu boşlukla böl
    const satirlar = Array.from(doc.querySelectorAll('p,li'))
      .map((p) => (p.textContent ?? '').trim())
      .filter(Boolean)
      .map((s) => s.split(/\t| {2,}| \| |;/).map((x) => x.trim()));
    tablolar.push({ ad: 'Metin', satirlar });
  }
  return tablolar;
}

/** Belgenin düz metni (yapay zekâya göndermek için) */
export async function belgeMetni(dosya: File): Promise<string> {
  const ad = dosya.name.toLowerCase();
  if (ad.endsWith('.pdf')) return (await pdfOku(dosya))[0].satirlar.map((r) => r.join(' | ')).join('\n');
  if (ad.endsWith('.docx')) return (await wordOku(dosya)).map((t) => t.satirlar.map((r) => r.join(' | ')).join('\n')).join('\n\n');
  return await dosya.text();
}
