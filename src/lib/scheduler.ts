/**
 * Otomatik ders programı oluşturucu.
 *
 * Yöntem:
 *  1. Her ders ataması blok yapısına göre "birim"lere bölünür (ör. 5 saat → 2+2+1).
 *  2. Birimler zorluk sırasına göre (en az uygun saati olan önce) yerleştirilir.
 *  3. Hiç boş yer yoksa, en az çakışmaya yol açan yer seçilir ve çakışan birimler
 *     programdan çıkarılıp yeniden kuyruğa alınır (çakışma yönelimli onarım).
 *  4. Tüm birimler yerleşince, kalan sürede öğretmen boş saatlerini azaltan,
 *     dersleri günlere yayan iyileştirme (yerel arama) yapılır.
 *
 * Katı kurallar: öğretmen/sınıf/derslik aynı anda tek yerde, öğretmen müsait
 * olmadığı saatler, sınıf devresi (sabahçı/öğlenci), bloklar öğle arasını
 * bölmez, öğretmen günlük azami ders, dersin günlük azami saati.
 * Yumuşak kurallar: öğretmen boş saati, öğretmen boş gün isteği, sınıf boş saati,
 * aynı dersin aynı güne iki kez gelmemesi, öğretmenin az gün okula gelmesi.
 */
import type { VeriSeti, Yerlesim } from './types';
import { devreAraligi } from './util';
import { talimatlariDerle } from './talimat';

export interface PlanlayiciAyar {
  sureMs: number;
  tohum: number;
  mevcutuKoru: boolean; // kilitsiz mevcut yerleşimleri başlangıç olarak kullan
}

export interface PlanlayiciSonuc {
  yerlesimler: Yerlesim[];
  yerlesmeyen: { atamaId: string; uzunluk: number; neden: string }[];
  istatistik: {
    toplamBirim: number;
    yerlesen: number;
    ogretmenBosSaat: number;
    sinifBosSaat: number;
    bosGunIhlali: number;
    sureMs: number;
    iterasyon: number;
  };
}

export type IlerlemeFn = (oran: number, mesaj: string) => void;

const mulberry32 = (a: number) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

interface Birim {
  atamaId: string;
  len: number;
  c: number; // sınıf index
  ts: number[]; // öğretmen index'leri
  d: number; // ders index
  odalar: number[]; // aday derslik index'leri (boş = derslik gerekmiyor)
  kilitli: boolean;
  statik: number[]; // statik olarak uygun başlangıç slotları
  kardesler: number[]; // aynı atamanın diğer birimleri
}

export function programOlustur(veri: VeriSeti, ayar: PlanlayiciAyar, ilerleme?: IlerlemeFn): PlanlayiciSonuc {
  const t0 = Date.now();
  const rnd = mulberry32(ayar.tohum || 1);
  const { okul } = veri;
  const D = okul.gunler.length;
  const H = okul.gunlukDersSayisi;
  const S = D * H;
  const ogle = okul.ogleArasiSonrasi;

  const cIdx = new Map(veri.siniflar.map((s, i) => [s.id, i]));
  const tIdx = new Map(veri.ogretmenler.map((s, i) => [s.id, i]));
  const dIdx = new Map(veri.dersler.map((s, i) => [s.id, i]));
  const rIdx = new Map(veri.derslikler.map((s, i) => [s.id, i]));
  const nC = veri.siniflar.length;
  const nT = veri.ogretmenler.length;
  const nD = Math.max(1, veri.dersler.length);
  const nR = veri.derslikler.length;

  // Müdürün yazılı talimatları
  const tal = talimatlariDerle(veri);
  const kesinKisit = veri.ogretmenler.map((t) => {
    const ek = tal.kesinKisit.get(t.id);
    return Array.from({ length: D }, (_, g) => Array.from({ length: H }, (_, s) => !!t.kisit?.[g]?.[s] || !!ek?.[g]?.[s]));
  });
  const yumusak = veri.ogretmenler.map((t) => tal.yumusakKisit.get(t.id) ?? null);
  const maksGunluk = veri.ogretmenler.map((t) => Math.min(t.maksGunlukDers || 99, tal.gunlukMaks.get(t.id) ?? 99));
  const gunSayisiMaks = veri.ogretmenler.map((t) => tal.gunSayisiMaks.get(t.id) ?? 99);
  const bosluksuz = veri.ogretmenler.map((t) => tal.bosluksuz.has(t.id));
  const ortaklar: { t: number; kesin: boolean }[][] = veri.ogretmenler.map(() => []);
  for (const grup of tal.birlikte) {
    const ix = grup.ids.map((id) => tIdx.get(id)).filter((x): x is number => x !== undefined);
    for (const a of ix) for (const b of ix) if (a !== b) ortaklar[a].push({ t: b, kesin: grup.kesin });
  }

  const odalarTure = new Map<string, number[]>();
  veri.derslikler.forEach((r, i) => {
    const arr = odalarTure.get(r.tur) ?? [];
    arr.push(i);
    odalarTure.set(r.tur, arr);
  });

  const birimler: Birim[] = [];
  const yerlesmeyen: PlanlayiciSonuc['yerlesmeyen'] = [];
  const pos: number[] = [];
  const oda: number[] = [];
  const baslangic: { u: number; slot: number; r: number }[] = [];

  const kilitliler = veri.yerlesimler.filter((y) => y.kilitli);
  const serbestler = ayar.mevcutuKoru ? veri.yerlesimler.filter((y) => !y.kilitli) : [];

  for (const a of veri.atamalar) {
    const c = cIdx.get(a.sinifId);
    const d = dIdx.get(a.dersId);
    if (c === undefined || d === undefined || a.haftalikSaat <= 0) continue;
    const sinif = veri.siniflar[c];
    const ders = veri.dersler[d];
    const ts = [a.ogretmenId, a.ikinciOgretmenId]
      .filter((x): x is string => !!x)
      .map((x) => tIdx.get(x))
      .filter((x): x is number => x !== undefined);

    let odalar: number[] = [];
    if (a.derslikId && rIdx.has(a.derslikId)) odalar = [rIdx.get(a.derslikId)!];
    else if (ders.derslikTuru && odalarTure.get(ders.derslikTuru)?.length) odalar = [...odalarTure.get(ders.derslikTuru)!];
    else if (sinif.derslikId && rIdx.has(sinif.derslikId)) odalar = [rIdx.get(sinif.derslikId)!];

    // blokları hesapla
    let bloklar = a.bloklar.length && a.bloklar.reduce((x, y) => x + y, 0) === a.haftalikSaat ? [...a.bloklar] : Array(a.haftalikSaat).fill(1);
    const kendiKilitli = kilitliler.filter((y) => y.atamaId === a.id);
    const kendiSerbest = serbestler.filter((y) => y.atamaId === a.id);
    const birimListesi: { len: number; kilitli: boolean; yer?: Yerlesim }[] = [];
    const blokTuket = (len: number): boolean => {
      const i = bloklar.indexOf(len);
      if (i >= 0) {
        bloklar.splice(i, 1);
        return true;
      }
      const toplam = bloklar.reduce((x, y) => x + y, 0);
      if (toplam < len) return false;
      // farklı uzunluk: saatleri sırayla düş
      let kalan = len;
      bloklar.sort((x, y) => x - y);
      while (kalan > 0 && bloklar.length) {
        const b = bloklar.shift()!;
        if (b > kalan) {
          bloklar.push(b - kalan);
          kalan = 0;
        } else kalan -= b;
      }
      return true;
    };
    for (const y of kendiKilitli) if (blokTuket(y.uzunluk)) birimListesi.push({ len: y.uzunluk, kilitli: true, yer: y });
    for (const y of kendiSerbest) if (bloklar.includes(y.uzunluk) && blokTuket(y.uzunluk)) birimListesi.push({ len: y.uzunluk, kilitli: false, yer: y });
    for (const b of bloklar) birimListesi.push({ len: b, kilitli: false });

    const [bas, bit] = devreAraligi(okul, sinif.devre);
    const ilk = birimler.length;
    for (const bl of birimListesi) {
      const statik: number[] = [];
      for (let g = 0; g < D; g++) {
        for (let s = bas; s + bl.len <= bit; s++) {
          if (ogle > 0 && s < ogle && s + bl.len > ogle) continue;
          let ok = true;
          for (const t of ts) {
            const k = kesinKisit[t];
            for (let q = 0; q < bl.len; q++) if (k[g]?.[s + q]) ok = false;
          }
          const yasak = tal.atamaYasak.get(a.id);
          if (yasak) for (let q = 0; q < bl.len; q++) if (yasak.has(g * H + s + q)) ok = false;
          if (ok) statik.push(g * H + s);
        }
      }
      const u = birimler.length;
      birimler.push({ atamaId: a.id, len: bl.len, c, ts, d, odalar, kilitli: bl.kilitli, statik, kardesler: [] });
      pos.push(-1);
      oda.push(-1);
      if (bl.yer) {
        const r = bl.yer.derslikId && rIdx.has(bl.yer.derslikId) ? rIdx.get(bl.yer.derslikId)! : -1;
        baslangic.push({ u, slot: bl.yer.gun * H + bl.yer.saat, r });
      }
    }
    const ids = Array.from({ length: birimler.length - ilk }, (_, i) => ilk + i);
    for (const i of ids) birimler[i].kardesler = ids.filter((j) => j !== i);
  }

  const N = birimler.length;
  // doluluk: birim index + 1 (0 = boş)
  const tDolu = new Int32Array(nT * S);
  const cDolu = new Int32Array(nC * S);
  const rDolu = new Int32Array(Math.max(1, nR) * S);
  const tGun = new Int16Array(nT * D);
  const cdGun = new Int16Array(nC * nD * D);
  const tahliye = new Int32Array(N);

  const dersGunlukMaks = (b: Birim) => Math.max(veri.dersler[b.d].gunlukMaks || 2, b.len);

  const koy = (u: number, slot: number, r: number) => {
    const b = birimler[u];
    const g = Math.floor(slot / H);
    for (let q = 0; q < b.len; q++) {
      const sl = slot + q;
      cDolu[b.c * S + sl] = u + 1;
      for (const t of b.ts) tDolu[t * S + sl] = u + 1;
      if (r >= 0) rDolu[r * S + sl] = u + 1;
    }
    for (const t of b.ts) tGun[t * D + g] += b.len;
    cdGun[(b.c * nD + b.d) * D + g] += b.len;
    pos[u] = slot;
    oda[u] = r;
  };

  const kaldir = (u: number) => {
    const slot = pos[u];
    if (slot < 0) return;
    const b = birimler[u];
    const g = Math.floor(slot / H);
    const r = oda[u];
    for (let q = 0; q < b.len; q++) {
      const sl = slot + q;
      if (cDolu[b.c * S + sl] === u + 1) cDolu[b.c * S + sl] = 0;
      for (const t of b.ts) if (tDolu[t * S + sl] === u + 1) tDolu[t * S + sl] = 0;
      if (r >= 0 && rDolu[r * S + sl] === u + 1) rDolu[r * S + sl] = 0;
    }
    for (const t of b.ts) tGun[t * D + g] -= b.len;
    cdGun[(b.c * nD + b.d) * D + g] -= b.len;
    pos[u] = -1;
    oda[u] = -1;
  };

  /** Günlük sınırlar (öğretmen azami ders, dersin günlük azami saati) */
  const gunlukUygun = (u: number, g: number): boolean => {
    const b = birimler[u];
    for (const t of b.ts) {
      const m = maksGunluk[t];
      if (m > 0 && m < 99 && tGun[t * D + g] + b.len > m) return false;
    }
    if (cdGun[(b.c * nD + b.d) * D + g] + b.len > dersGunlukMaks(b)) return false;
    return true;
  };

  /** Slot tamamen boşsa kullanılabilecek derslik (-1 = gerekmiyor), yoksa -2 */
  const bosOda = (u: number, slot: number): number => {
    const b = birimler[u];
    for (let q = 0; q < b.len; q++) {
      const sl = slot + q;
      if (cDolu[b.c * S + sl]) return -2;
      for (const t of b.ts) if (tDolu[t * S + sl]) return -2;
    }
    if (!b.odalar.length) return -1;
    const sira = b.odalar.length > 1 ? [...b.odalar].sort(() => rnd() - 0.5) : b.odalar;
    for (const r of sira) {
      let ok = true;
      for (let q = 0; q < b.len && ok; q++) if (rDolu[r * S + slot + q]) ok = false;
      if (ok) return r;
    }
    return -2;
  };

  /** Günlük satırda boş saat (pencere) sayısı */
  const pencere = (dolu: Int32Array, taban: number, g: number, ekBas = -1, ekLen = 0): { gap: number; adet: number } => {
    let ilk = -1, son = -1, adet = 0;
    for (let s = 0; s < H; s++) {
      const v = dolu[taban + g * H + s] !== 0 || (s >= ekBas && s < ekBas + ekLen);
      if (v) {
        if (ilk < 0) ilk = s;
        son = s;
        adet++;
      }
    }
    return { gap: ilk < 0 ? 0 : son - ilk + 1 - adet, adet };
  };

  /** öğretmenin o günkü ilk ve son ders saati (ek blokla birlikte) */
  const sinir = (t: number, g: number, ekBas = -1, ekLen = 0): [number, number] | null => {
    let ilk = -1, son = -1;
    for (let s = 0; s < H; s++) if (tDolu[t * S + g * H + s] !== 0 || (s >= ekBas && s < ekBas + ekLen)) { if (ilk < 0) ilk = s; son = s; }
    return ilk < 0 ? null : [ilk, son];
  };
  const gunSay = (t: number) => { let n = 0; for (let g = 0; g < D; g++) if (tGun[t * D + g] > 0) n++; return n; };

  const puan = (u: number, slot: number): number => {
    const b = birimler[u];
    const g = Math.floor(slot / H);
    const s = slot % H;
    let p = 0;
    for (const t of b.ts) {
      const once = pencere(tDolu, t * S, g);
      const sonra = pencere(tDolu, t * S, g, s, b.len);
      p += (sonra.gap - once.gap) * (bosluksuz[t] ? 16 : 4);
      if (once.adet === 0) {
        p += 3; // yeni bir gün okula gelmesi
        if (gunSay(t) >= gunSayisiMaks[t]) p += 90; // "haftada N gün gelsin" talimatı
      }
      const og = veri.ogretmenler[t];
      if (og.bosGunIstegi === g) p += 40;
      if (og.minGunlukDers > 0 && once.adet === 0 && b.len < og.minGunlukDers) p += 1;
      const yk = yumusak[t];
      if (yk) for (let q = 0; q < b.len; q++) if (yk[g]?.[s + q]) p += 30;
      // "birlikte gidip geliyorlar" talimatı: aynı günler, aynı geliş/çıkış saati
      for (const o of ortaklar[t]) {
        const w = o.kesin ? 3 : 1;
        const os = sinir(o.t, g);
        if (!os) { if (once.adet === 0) p += 25 * w; continue; }
        if (once.adet === 0) p -= 8 * w;
        const ts0 = sinir(t, g);
        const ts1 = sinir(t, g, s, b.len)!;
        const fark = (x: [number, number] | null) => (x ? Math.abs(x[0] - os[0]) + Math.abs(x[1] - os[1]) : 0);
        p += (fark(ts1) - fark(ts0)) * 8 * w;
      }
    }
    const co = pencere(cDolu, b.c * S, g);
    const cs = pencere(cDolu, b.c * S, g, s, b.len);
    p += (cs.gap - co.gap) * 6;
    p += s * 0.15; // sınıf için erken saatleri tercih et
    for (const k of b.kardesler) if (pos[k] >= 0 && Math.floor(pos[k] / H) === g) p += 25;
    // ardışık günlerde aynı ders yerine yayılım: komşu günde kardeş varsa hafif ceza
    for (const k of b.kardesler) if (pos[k] >= 0 && Math.abs(Math.floor(pos[k] / H) - g) === 1) p += 1;
    return p + rnd() * 0.5;
  };

  const enIyiYer = (u: number): { slot: number; r: number; p: number } | null => {
    let best: { slot: number; r: number; p: number } | null = null;
    for (const slot of birimler[u].statik) {
      if (!gunlukUygun(u, Math.floor(slot / H))) continue;
      const r = bosOda(u, slot);
      if (r === -2) continue;
      const p = puan(u, slot);
      if (!best || p < best.p) best = { slot, r, p };
    }
    return best;
  };

  // --- Başlangıç yerleşimleri (kilitli + korunanlar) ---
  for (const { u, slot, r } of baslangic) {
    const b = birimler[u];
    const g = Math.floor(slot / H);
    let serbest = true;
    for (let q = 0; q < b.len; q++) {
      if (cDolu[b.c * S + slot + q]) serbest = false;
      for (const t of b.ts) if (tDolu[t * S + slot + q]) serbest = false;
    }
    const odaUygun = (rr: number) => {
      for (let q = 0; q < b.len; q++) if (rDolu[rr * S + slot + q]) return false;
      return true;
    };
    // kayıtlı derslik hâlâ uygunsa onu, değilse adaylardan boş olanı kullan
    const odaSec = (): number => {
      if (r >= 0 && odaUygun(r)) return r;
      for (const rr of b.odalar) if (odaUygun(rr)) return rr;
      return -1;
    };
    if (b.kilitli) {
      // kilitli ders: kullanıcının koyduğu yerde kalır
      if (serbest) koy(u, slot, odaSec());
      else yerlesmeyen.push({ atamaId: b.atamaId, uzunluk: b.len, neden: 'Kilitli ders başka bir kilitli dersle çakışıyor' });
    } else if (serbest && b.statik.includes(slot) && gunlukUygun(u, g)) {
      const rr = odaSec();
      if (rr >= 0 || !b.odalar.length) koy(u, slot, rr);
    }
  }

  // --- Yapım aşaması ---
  const zorluk = (u: number) => birimler[u].statik.length / birimler[u].len - birimler[u].ts.length * 2;
  const kuyruk = birimler
    .map((_, i) => i)
    .filter((i) => pos[i] < 0 && !birimler[i].kilitli)
    .sort((a, b) => zorluk(b) - zorluk(a) || rnd() - 0.5); // en zor sonda (önce işlenir)

  const yapimSure = ayar.sureMs * 0.7;
  let iter = 0;
  const maksIter = Math.max(20000, N * 400);
  let sonBildirim = 0;

  while (kuyruk.length && iter < maksIter && Date.now() - t0 < yapimSure) {
    iter++;
    const u = kuyruk.pop()!;
    if (pos[u] >= 0) continue;
    const b = birimler[u];
    const yer = enIyiYer(u);
    if (yer) {
      koy(u, yer.slot, yer.r);
    } else {
      // çakışma yönelimli onarım
      let enIyi: { slot: number; r: number; cakisan: number[]; maliyet: number } | null = null;
      for (const slot of b.statik) {
        const g = Math.floor(slot / H);
        const set = new Set<number>();
        let kilitliVar = false;
        for (let q = 0; q < b.len; q++) {
          const sl = slot + q;
          const cv = cDolu[b.c * S + sl];
          if (cv) set.add(cv - 1);
          for (const t of b.ts) {
            const tv = tDolu[t * S + sl];
            if (tv) set.add(tv - 1);
          }
        }
        // derslik: en az çakışan odayı seç
        let secOda = -1;
        if (b.odalar.length) {
          let enAz = Infinity;
          for (const r of b.odalar) {
            const rs = new Set<number>();
            for (let q = 0; q < b.len; q++) {
              const rv = rDolu[r * S + slot + q];
              if (rv && !set.has(rv - 1)) rs.add(rv - 1);
            }
            if (rs.size < enAz) {
              enAz = rs.size;
              secOda = r;
              if (enAz === 0) break;
            }
          }
          for (let q = 0; q < b.len; q++) {
            const rv = rDolu[secOda * S + slot + q];
            if (rv) set.add(rv - 1);
          }
        }
        // aynı gün aynı dersin sınırını aşıyorsa o günkü kardeş/aynı ders birimlerini de çıkar
        const cakisan = [...set];
        for (const v of cakisan) if (birimler[v].kilitli) kilitliVar = true;
        if (kilitliVar) continue;
        // günlük sınır: çakışanlar çıkarıldıktan sonra kontrol edilir
        const eski = cakisan.map((v) => ({ v, slot: pos[v], r: oda[v] }));
        for (const v of cakisan) kaldir(v);
        const ekCeza = gunlukUygun(u, g) ? 0 : 1;
        for (const e of eski) koy(e.v, e.slot, e.r);
        if (ekCeza) continue;
        let maliyet = 0;
        for (const v of cakisan) maliyet += 10 + birimler[v].len * 2 + tahliye[v] * 3;
        maliyet += rnd() * 8;
        if (!enIyi || maliyet < enIyi.maliyet) enIyi = { slot, r: secOda, cakisan, maliyet };
      }
      if (!enIyi) {
        yerlesmeyen.push({ atamaId: b.atamaId, uzunluk: b.len, neden: nedenBul(u) });
        continue;
      }
      for (const v of enIyi.cakisan) {
        kaldir(v);
        tahliye[v]++;
        kuyruk.push(v);
      }
      koy(u, enIyi.slot, enIyi.r);
    }
    if (ilerleme && iter - sonBildirim > 500) {
      sonBildirim = iter;
      const yerlesen = pos.filter((p) => p >= 0).length;
      ilerleme((yerlesen / Math.max(1, N)) * 0.7, `Yerleştiriliyor: ${yerlesen}/${N} blok`);
    }
  }

  function nedenBul(u: number): string {
    const b = birimler[u];
    if (!b.statik.length) {
      if (b.ts.length) return 'Öğretmenin müsait olduğu ve sınıf devresine uyan ardışık boş saat yok';
      return 'Sınıf devresinde bu uzunlukta blok için yer yok';
    }
    return 'Öğretmen/sınıf/derslik doluluğu veya günlük sınırlar nedeniyle yerleştirilemedi';
  }

  for (const u of kuyruk) if (pos[u] < 0 && !yerlesmeyen.some((y) => y.atamaId === birimler[u].atamaId && y.uzunluk === birimler[u].len)) {
    yerlesmeyen.push({ atamaId: birimler[u].atamaId, uzunluk: birimler[u].len, neden: 'Süre doldu — süreyi artırıp tekrar deneyin' });
  }

  // --- İyileştirme aşaması (yerel arama) ---
  ilerleme?.(0.72, 'Program iyileştiriliyor (boş saatler azaltılıyor)…');
  const hareketli = birimler.map((_, i) => i).filter((i) => pos[i] >= 0 && !birimler[i].kilitli);
  const ortakBirimler = hareketli.filter((u) => birimler[u].ts.some((t) => ortaklar[t].length || bosluksuz[t] || gunSayisiMaks[t] < 99));
  const sinifBirimleri: number[][] = Array.from({ length: nC }, () => []);
  for (const u of hareketli) sinifBirimleri[birimler[u].c].push(u);
  let iyIter = 0;
  while (hareketli.length && Date.now() - t0 < ayar.sureMs) {
    iyIter++;
    // talimatla bağlı öğretmenlerin derslerine daha sık bak
    const u = ortakBirimler.length && rnd() < 0.35 ? ortakBirimler[Math.floor(rnd() * ortakBirimler.length)] : hareketli[Math.floor(rnd() * hareketli.length)];
    if (iyIter % 2 === 0) {
      // Hamle 1: birimi daha iyi bir boş yere taşı
      const eskiSlot = pos[u];
      const eskiOda = oda[u];
      kaldir(u);
      const eskiPuan = puan(u, eskiSlot);
      const yer = enIyiYer(u);
      if (yer && yer.p < eskiPuan - 0.3) koy(u, yer.slot, yer.r);
      else koy(u, eskiSlot, eskiOda);
    } else {
      // Hamle 2: aynı sınıfın aynı uzunluktaki iki dersinin yerini değiştir
      const adaylar = sinifBirimleri[birimler[u].c];
      const v = adaylar[Math.floor(rnd() * adaylar.length)];
      if (v === u || pos[v] < 0 || birimler[v].len !== birimler[u].len) continue;
      const su = pos[u], ru = oda[u], sv = pos[v], rv = oda[v];
      if (Math.floor(su / H) === Math.floor(sv / H) && birimler[u].d === birimler[v].d) continue;
      kaldir(u);
      kaldir(v);
      const eski = puan(u, su) + puan(v, sv);
      let tamam = false;
      if (birimler[u].statik.includes(sv) && birimler[v].statik.includes(su) && gunlukUygun(u, Math.floor(sv / H))) {
        const r1 = bosOda(u, sv);
        if (r1 !== -2) {
          koy(u, sv, r1);
          if (gunlukUygun(v, Math.floor(su / H))) {
            const r2 = bosOda(v, su);
            if (r2 !== -2) {
              koy(v, su, r2);
              kaldir(u);
              const yeniP = puan(u, sv);
              kaldir(v);
              const yeniP2 = puan(v, su);
              if (yeniP + yeniP2 < eski - 0.5) {
                koy(u, sv, r1);
                koy(v, su, r2);
                tamam = true;
              }
            }
          }
          if (!tamam && pos[u] >= 0) kaldir(u);
        }
      }
      if (!tamam) {
        koy(u, su, ru);
        koy(v, sv, rv);
      }
    }
    if (ilerleme && iyIter % 2000 === 0) {
      ilerleme(0.72 + 0.28 * Math.min(1, (Date.now() - t0) / ayar.sureMs), 'Program iyileştiriliyor…');
    }
  }

  // yerleşmeyenleri son kez dene
  for (let u = 0; u < N; u++) {
    if (pos[u] >= 0 || birimler[u].kilitli) continue;
    const yer = enIyiYer(u);
    if (yer) {
      koy(u, yer.slot, yer.r);
      const i = yerlesmeyen.findIndex((y) => y.atamaId === birimler[u].atamaId && y.uzunluk === birimler[u].len);
      if (i >= 0) yerlesmeyen.splice(i, 1);
    }
  }

  // --- Sonuç ---
  const yerlesimler: Yerlesim[] = [];
  for (let u = 0; u < N; u++) {
    if (pos[u] < 0) continue;
    yerlesimler.push({
      atamaId: birimler[u].atamaId,
      gun: Math.floor(pos[u] / H),
      saat: pos[u] % H,
      uzunluk: birimler[u].len,
      derslikId: oda[u] >= 0 ? veri.derslikler[oda[u]].id : null,
      kilitli: birimler[u].kilitli,
    });
  }
  let ogretmenBosSaat = 0;
  let bosGunIhlali = 0;
  for (let t = 0; t < nT; t++)
    for (let g = 0; g < D; g++) {
      const p = pencere(tDolu, t * S, g);
      ogretmenBosSaat += p.gap;
      if (veri.ogretmenler[t].bosGunIstegi === g && p.adet > 0) bosGunIhlali++;
    }
  let sinifBosSaat = 0;
  for (let c = 0; c < nC; c++) for (let g = 0; g < D; g++) sinifBosSaat += pencere(cDolu, c * S, g).gap;

  ilerleme?.(1, 'Tamamlandı');
  return {
    yerlesimler,
    yerlesmeyen,
    istatistik: {
      toplamBirim: N,
      yerlesen: yerlesimler.length,
      ogretmenBosSaat,
      sinifBosSaat,
      bosGunIhlali,
      sureMs: Date.now() - t0,
      iterasyon: iter + iyIter,
    },
  };
}
