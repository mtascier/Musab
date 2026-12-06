// Işık Mantık Laboratuvarı
// Işığı karmaşık genlik (dalga yüksekliği + faz) olarak modelliyoruz.
// Birleştirici genlikleri toplar, dedektör parlaklığı |genlik|² olarak ölçer ve eşikle 0/1 kararı verir.
{
const $ = s => document.querySelector(s);
const add = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
const neg = a => ({ re: -a.re, im: -a.im });
const I2 = a => a.re * a.re + a.im * a.im;
const ZERO = { re: 0, im: 0 }, ONE = { re: 1, im: 0 };
const num = x => String(Math.round(x * 100) / 100).replace('.', ',');

// İki girişli temel düzenek: A yukarıdan, B aşağıdan birleştiriciye gelir.
const twoIn = (phase, th, name) => ({
  nodes: [
    { id: 'A', t: 'src', x: .1, y: .25 },
    { id: 'B', t: 'src', x: .1, y: .75 },
    ...(phase ? [{ id: 'P', t: 'phase', x: .36, y: .75, lab: 'a', ...phase }] : []),
    { id: 'C', t: 'comb', x: .6, y: .5, lab: 'l' },
    { id: 'D', t: 'det', x: .84, y: .5, th, name, short: name }
  ],
  beams: [
    { f: 'A', t: 'C', via: [[.6, .25]] },
    ...(phase ? [{ f: 'B', t: 'P' }, { f: 'P', t: 'C', via: [[.6, .75]] }] : [{ f: 'B', t: 'C', via: [[.6, .75]] }]),
    { f: 'C', t: 'D' }
  ]
});

const L = [
  {
    key: 'isik-bit', tab: 'Işık = bit', title: 'Işık = bit',
    lead: 'Işık varsa 1, yoksa 0. Lazere tıkla ve dedektörün ne dediğine bak.',
    nodes: [
      { id: 'A', t: 'src', x: .1, y: .5 },
      { id: 'D', t: 'det', x: .82, y: .5, th: .5, name: 'Çıkış', short: 'Çıkış' }
    ],
    beams: [{ f: 'A', t: 'D' }],
    init: { A: 1 }, extra: 'send',
    body: `<p>Bilgisayarda bir transistörden akım geçiyorsa 1, geçmiyorsa 0 deriz. Burada aynı işi ışık yapıyor: <b>lazer</b> ışığı gönderiyor, <b>dedektör</b> (ışık sensörü) ışığı görürse 1, görmezse 0 diyor.</p>
<p>Işının üzerindeki dalgalı çizgi, ışığın bir dalga olduğunu gösteriyor. Sonraki derste bu dalgalar çok işimize yarayacak.</p>
<p>Fiber internet tam olarak böyle çalışır: cam kablonun içinde ışık saniyede milyarlarca kez yanıp söner. Aşağıdan kendi mesajını ışıkla gönderip dene.</p>`
  },
  {
    key: 'dalga', tab: 'Dalga ve girişim', title: 'Dalgalar ve girişim',
    lead: 'İki ışık birleşince daha parlak da olabilir, tamamen karanlık da.',
    ...twoIn({ tog: true }, .5, 'Dedektör'),
    init: { A: 1, B: 1 },
    body: `<p>Işık bir dalgadır. İki dalga birleşince:</p>
<ul><li><b>Tepe tepeye gelirse</b> güçlenirler. Dalga 2 kat yükselir, parlaklık 4 kat olur, çünkü parlaklık dalga yüksekliğinin karesidir. Buna <b>yapıcı girişim</b> denir.</li>
<li><b>Tepe çukura gelirse</b> birbirlerini söndürürler: ışık + ışık = karanlık. Buna <b>yıkıcı girişim</b> denir.</li></ul>
<p><b>π plakası</b>, ışığı çok az yavaşlatan ince bir cam. B ışığını yarım dalga boyu geciktirir, yani tepesini çukura çevirir. Plakayı takıp çıkararak iki durumu karşılaştır; yukarıdaki dalga ekranında iki dalganın nasıl toplandığını görebilirsin.</p>
<p>Bundan sonraki bütün kapılar bu tek fikre dayanıyor.</p>`
  },
  {
    key: 'veya', tab: 'VEYA', title: 'VEYA kapısı',
    lead: "A veya B'den en az biri yanıyorsa çıkış 1.",
    ...twoIn(null, .5, 'Çıkış'),
    init: { A: 1, B: 0 },
    body: `<p>İki ışını aynı fazda (tepe tepeye) birleştiriyoruz. Dedektör <b>en ufak ışığı</b> görürse 1 diyor. Eşiği: parlaklık 0,5'ten büyükse 1.</p>
<p>Tabloya bak: biri yanınca parlaklık 1, ikisi birden yanınca 4. Her iki durumda da çıkış 1.</p>`
  },
  {
    key: 've', tab: 'VE', title: 'VE kapısı',
    lead: 'Sadece A ve B birlikte yanıyorsa çıkış 1.',
    ...twoIn(null, 2, 'Çıkış'),
    init: { A: 1, B: 1 },
    body: `<p>Düzenek VEYA ile aynı. Tek fark dedektörün <b>eşiği</b>: artık parlaklık 2'den büyükse 1 diyor. Tek ışın 1 parlaklık verir, eşiği geçemez. İki ışın aynı fazda birleşince parlaklık 4 olur ve eşiği geçer.</p>
<p class="note"><b>Dürüst not:</b> "eşik geçildi mi?" kararını burada dedektörün elektroniği veriyor. Bu kararı tamamen ışıkla vermek, ışıklı bilgisayarın en zor problemlerinden biri. Son derste buna döneceğiz.</p>`
  },
  {
    key: 'xor', tab: 'XOR', title: 'ÖZEL VEYA (XOR) kapısı',
    lead: 'A ile B farklıysa çıkış 1, aynıysa 0.',
    ...twoIn({}, .5, 'Çıkış'),
    init: { A: 1, B: 1 },
    body: `<p>B ışınının yoluna π plakası koyduk. İkisi birden yanınca dalgalar birbirini söndürüyor ve dedektör karanlık görüyor.</p>
<p>Bu kapı <b>tamamen ışığın kendi özelliğiyle</b>, yani girişimle çalışıyor; eşiğe bile pek ihtiyaç yok. Elektronikte bir XOR kapısı birkaç transistör ister, burada tek bir birleştirici yetiyor. Işıkla hesaplamanın cazip yanlarından biri bu.</p>`
  },
  {
    key: 'degil', tab: 'DEĞİL', title: 'DEĞİL kapısı',
    lead: 'Giriş 1 ise çıkış 0, giriş 0 ise çıkış 1.',
    nodes: [
      { id: 'R', t: 'ref', x: .1, y: .25 },
      { id: 'A', t: 'src', x: .1, y: .75 },
      { id: 'P', t: 'phase', x: .36, y: .75, lab: 'a' },
      { id: 'C', t: 'comb', x: .6, y: .5, lab: 'l' },
      { id: 'D', t: 'det', x: .84, y: .5, th: .5, name: 'Çıkış', short: 'Çıkış' }
    ],
    beams: [{ f: 'R', t: 'C', via: [[.6, .25]] }, { f: 'A', t: 'P' }, { f: 'P', t: 'C', via: [[.6, .75]] }, { f: 'C', t: 'D' }],
    init: { A: 0 },
    body: `<p>Bir şeyi söndürebilmek için önce orada bir şey olmalı. Bu yüzden hep yanan <b>sabit</b> bir lazer kullanıyoruz. A ışını π plakasından geçip bu sabit ışınla birleşiyor.</p>
<p>A sönükken dedektör sabit ışığı görür: çıkış 1. A yanınca iki ışın birbirini söndürür: çıkış 0.</p>
<p>Sabit lazeri, elektronik devrelerdeki besleme gerilimi gibi düşünebilirsin: devrenin enerjisi oradan geliyor.</p>`
  },
  {
    key: 'yarim-toplayici', tab: 'Yarım toplayıcı', title: 'Yarım toplayıcı',
    lead: 'İki biti topla: A + B. Sonuç iki çıkışta: toplam (S) ve elde (C).',
    nodes: [
      { id: 'A', t: 'src', x: .07, y: .22 },
      { id: 'B', t: 'src', x: .07, y: .78 },
      { id: 'SA', t: 'split', x: .25, y: .22, lab: 'a' },
      { id: 'SB', t: 'split', x: .33, y: .78 },
      { id: 'P', t: 'phase', x: .5, y: .4, lab: 'a' },
      { id: 'CX', t: 'comb', x: .7, y: .22, lab: 'a' },
      { id: 'CA', t: 'comb', x: .7, y: .78 },
      { id: 'DS', t: 'det', x: .88, y: .22, th: .5, name: 'Toplam S', short: 'S' },
      { id: 'DC', t: 'det', x: .88, y: .78, th: 2, name: 'Elde C', short: 'C' }
    ],
    beams: [
      { f: 'A', t: 'SA' }, { f: 'B', t: 'SB' },
      { f: 'SA', t: 'CX' }, { f: 'SA', t: 'CA', via: [[.25, .6], [.7, .6]] },
      { f: 'SB', t: 'P', via: [[.33, .4]] }, { f: 'P', t: 'CX', via: [[.7, .4]] },
      { f: 'SB', t: 'CA' },
      { f: 'CX', t: 'DS' }, { f: 'CA', t: 'DC' }
    ],
    init: { A: 1, B: 1 },
    body: `<p>Bir bitlik toplama şöyle: 0+0=0, 0+1=1, 1+0=1, 1+1=10 (ikilikte "iki"). Yani iki çıkış lazım: <b>toplam</b> XOR ile, <b>elde</b> VE ile bulunur.</p>
<p><b>Ayırıcılar</b> (yarı geçirgen aynalar) her ışını ikiye bölüyor: bir kopya üstteki XOR birleştiricisine, bir kopya alttaki VE birleştiricisine gidiyor. Hesap kolay olsun diye bölünen ışığın zayıflamasını yok saydık; gerçekte her kopya yarı güçte olur ve eşikler buna göre ayarlanır.</p>
<p>Dikkat: iki ışın bir yerde <b>kesişiyor</b> ama birbirini hiç etkilemiyor. Girişim için ışınların aynı yöne giderek üst üste binmesi gerekir; kesişen ışınlar birbirinin içinden geçip gider. Önceki konuşmamızdaki "ışık ışığı umursamaz" sorunu tam olarak bu.</p>`
  },
  {
    key: 'dort-bit', tab: '4 bitlik toplayıcı', title: '4 bitlik toplayıcı',
    lead: 'Yarım toplayıcıları birleştirip 0 ile 15 arasındaki iki sayıyı topluyoruz. Asıl problem burada ortaya çıkıyor.',
    adder: true,
    body: `<p>Masadaki kırmızı daireler sayıların bitleri; tıklayarak değiştir. Her <b>tam toplayıcı</b> iki yarım toplayıcı ve bir VEYA kapısından oluşur. Elde biti bir basamaktan sonrakine geçer, tıpkı kâğıt üzerinde toplama yaparken eldeyi bir sonraki basamağa yazdığımız gibi.</p>
<h3>Neden zor?</h3>
<p>Bir kapının çıkışı başka bir kapının girişi olacaksa ışık <b>temiz</b> olmalı: tam 1 ya da tam 0 parlaklıkta ve doğru fazda. Oysa birleştiriciden çıkan ışık 0, 1 veya 4 parlaklıkta olabiliyor ve fazı değişebiliyor. Bunu düzeltmek için bugün ışık dedektörde elektriğe çevriliyor, sonra yeni bir lazerle yeniden ışık yapılıyor. Buna <b>O-E-O dönüşümü</b> (optik-elektrik-optik) denir.</p>
<p>Bu küçük toplayıcıda bile bu dönüşüm <b id="oeo"></b> kez yapılıyor. Her dönüşüm zaman ve enerji harcıyor, ışığın hız avantajını yiyor.</p>
<p>Bu dönüşüme gerek bırakmadan ışığı ışıkla temizleyen ve güçlendiren bir parça, yani bir <b>optik transistör</b>, ışıklı bilgisayarın eksik parçası. Yol haritasındaki büyük problem tam olarak bu.</p>`
  }
];

// Durum: her dersin kendi girişleri ve plaka ayarı var, ders değişince korunur.
const st = {};
for (const l of L) {
  st[l.key] = { inp: { ...(l.init || {}) }, ph: {} };
  for (const n of l.nodes || []) if (n.tog) st[l.key].ph[n.id] = true;
}
const st8 = { a: 11, b: 6 };
let li = 0;
const cur = () => L[li];

function evaluate(l, inp, ph) {
  const out = {}, det = {};
  for (const n of l.nodes) {
    const sum = l.beams.filter(b => b.t === n.id).map(b => out[b.f]).reduce(add, ZERO);
    if (n.t === 'src') out[n.id] = inp[n.id] ? ONE : ZERO;
    else if (n.t === 'ref') out[n.id] = ONE;
    else if (n.t === 'phase') out[n.id] = ph[n.id] === false ? sum : neg(sum);
    else if (n.t === 'det') { const I = I2(sum); det[n.id] = { I, bit: I > n.th ? 1 : 0 }; out[n.id] = sum; }
    else out[n.id] = sum;
  }
  return { out, det };
}

// ---------- Optik masa çizimi ----------
const svg = $('#bench');
const AMP = 6;
let geo = [], scopes = [], lastT = 0;

function prep(g) {
  const segs = []; let len = 0;
  for (let j = 1; j < g.pts.length; j++) {
    const [x0, y0] = g.pts[j - 1], [x1, y1] = g.pts[j], d = Math.hypot(x1 - x0, y1 - y0);
    if (d < .5) continue;
    let nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
    if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
    segs.push({ x0, y0, x1, y1, d, nx, ny, s0: len }); len += d;
  }
  g.k = 2 * Math.PI * Math.max(1, Math.round(len / 26)) / len;
  g.smp = [];
  for (const s of segs) {
    const n = Math.max(1, Math.ceil(s.d / 4));
    for (let q = 0; q <= n; q++) { const u = q / n; g.smp.push([s.x0 + (s.x1 - s.x0) * u, s.y0 + (s.y1 - s.y0) * u, s.nx, s.ny, s.s0 + s.d * u]); }
  }
}

function drawNode(n, x, y, V, S, R, W) {
  let body = '', act = '', lab = [];
  const sz = (w, h) => V ? [h, w] : [w, h];
  if (n.t === 'src' || n.t === 'ref') {
    const on = n.t === 'ref' || !!S.inp[n.id], [w, h] = sz(42, 30);
    body = `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="6" class="case${on ? ' lit' : ''}"/><text class="tag" y="5">${n.t === 'ref' ? '∼' : n.id}</text>`;
    if (n.t === 'src') { act = ` data-in="${n.id}" tabindex="0" role="button" aria-pressed="${on}" aria-label="${n.id} lazeri"`; lab = [`${n.id} = ${on ? 1 : 0}`]; }
    else lab = ['Sabit lazer'];
  } else if (n.t === 'phase') {
    const ins = S.ph[n.id] !== false, [w, h] = sz(12, 44);
    body = `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="2" class="plate${ins ? '' : ' out'}"/>`;
    lab = [ins ? 'π plakası' : 'π plakası yok'];
    if (n.tog) act = ` data-ph="${n.id}" tabindex="0" role="button" aria-pressed="${ins}" aria-label="π plakası"`;
  } else if (n.t === 'split' || n.t === 'comb') {
    const z = n.t === 'comb' ? 32 : 26;
    body = `<rect x="${-z / 2}" y="${-z / 2}" width="${z}" height="${z}" rx="3" class="cube"/><line x1="${-z / 2}" y1="${z / 2}" x2="${z / 2}" y2="${-z / 2}" class="mir"/>`;
    lab = [n.t === 'comb' ? 'Birleştirici' : 'Ayırıcı'];
  } else if (n.t === 'det') {
    const d = R.det[n.id], [lx, ly] = V ? [0, 46] : [46, 0], op = d.I > 0 ? Math.min(1, .35 + d.I / 5) : 0;
    body = `<line x1="0" y1="0" x2="${lx}" y2="${ly}" class="wire"/><rect x="-16" y="-16" width="32" height="32" rx="5" class="case"/><circle r="8" class="diode"/><circle r="8" class="diode lit" style="opacity:${op}"/><circle cx="${lx}" cy="${ly}" r="14" class="lamp${d.bit ? ' on' : ''}"/><text class="lampt" x="${lx}" y="${ly + 5}">${d.bit}</text>`;
    lab = [`${n.name} = ${d.bit}`, `parlaklık ${num(d.I)}`];
  }
  // Dikey (telefon) düzende etiketler dışa doğru: lazer üstte, dedektör lambanın altında, camlar kenara.
  let dir = n.lab || 'b', dy = 34;
  if (V) {
    if (n.t === 'src' || n.t === 'ref') dir = 'a';
    else if (n.t === 'det') { dir = 'b'; dy = 74; }
    else dir = x > W / 2 + 1 ? 'r' : 'l';
  }
  const v = { a: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] }[dir];
  const lx = v[0] * 30, ly = v[1] * dy;
  const anchor = v[0] > 0 ? 'start' : v[0] < 0 ? 'end' : 'middle';
  const ty = ly + (v[1] > 0 ? 8 : v[1] < 0 ? -(lab.length - 1) * 16 : 5 - (lab.length - 1) * 8);
  const txt = lab.map((s, k) => `<tspan x="${lx}" y="${ty + k * 16}"${k ? ' class="sub"' : ''}>${s}</tspan>`).join('');
  return `<g class="node" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"${act}>${body}<text class="lbl" text-anchor="${anchor}">${txt}</text></g>`;
}

function drawBench() {
  const l = cur(); if (!l.nodes) return;
  const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
  const V = W < 570;
  const m = V ? { l: 60, r: 60, t: 60, b: 130 } : { l: 72, r: 100, t: 56, b: 76 };
  const P = (x, y) => V ? [m.l + y * (W - m.l - m.r), m.t + x * (H - m.t - m.b)] : [m.l + x * (W - m.l - m.r), m.t + y * (H - m.t - m.b)];
  const S = st[l.key], R = evaluate(l, S.inp, S.ph);
  const byId = Object.fromEntries(l.nodes.map(n => [n.id, n]));
  let h = '';
  geo = [];
  l.beams.forEach((b, i) => {
    const pts = [[byId[b.f].x, byId[b.f].y], ...(b.via || []), [byId[b.t].x, byId[b.t].y]].map(p => P(p[0], p[1]));
    const amp = R.out[b.f];
    h += `<path class="rail${I2(amp) > 1e-9 ? ' on' : ''}" d="M${pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}"/><path class="glow" id="g${i}"/><path class="core" id="c${i}"/>`;
    geo.push({ pts, amp, i });
  });
  for (const n of l.nodes) { const [x, y] = P(n.x, n.y); h += drawNode(n, x, y, V, S, R, W); }
  svg.innerHTML = h;
  for (const g of geo) { g.glow = svg.querySelector('#g' + g.i); g.core = svg.querySelector('#c' + g.i); prep(g); }
  paint(lastT);
}

function trace(a, W, mid, K, t) {
  const r = Math.sqrt(I2(a)), phi = Math.atan2(a.im, a.re);
  let d = '';
  for (let x = 0; x <= W; x += 4) d += (d ? 'L' : 'M') + x + ' ' + (mid - r * K * Math.sin(t - x * 2 * Math.PI / 70 + phi)).toFixed(1);
  return d;
}

function paint(t) {
  lastT = t;
  for (const g of geo) {
    const a = Math.sqrt(I2(g.amp));
    if (a < 1e-6) { g.core.setAttribute('d', ''); g.glow.setAttribute('d', ''); continue; }
    const phi = Math.atan2(g.amp.im, g.amp.re), A = a * AMP;
    let d = '';
    for (const [x, y, nx, ny, s] of g.smp) { const o = A * Math.sin(t - g.k * s + phi); d += (d ? 'L' : 'M') + (x + nx * o).toFixed(1) + ' ' + (y + ny * o).toFixed(1); }
    g.core.setAttribute('d', d); g.glow.setAttribute('d', d); g.glow.style.strokeWidth = 4 + a * 4;
  }
  for (const sc of scopes) {
    const W = sc.svg.clientWidth, H = sc.svg.clientHeight; if (!W) continue;
    const mid = H / 2, K = (H / 2 - 6) / 2;
    sc.mid.setAttribute('d', `M0 ${mid}H${W}`);
    sc.p1.setAttribute('d', trace(sc.a1, W, mid, K, t));
    sc.p2.setAttribute('d', trace(sc.a2, W, mid, K, t));
    sc.ps.setAttribute('d', trace(sc.sum, W, mid, K, t));
  }
}

// ---------- Panel ----------
function rootLabel(l, b, S) {
  const byId = Object.fromEntries(l.nodes.map(n => [n.id, n]));
  let id = b.f, pi = false;
  for (;;) {
    const n = byId[id];
    if (n.t === 'phase') { if (S.ph[n.id] !== false) pi = !pi; }
    else if (n.t !== 'split') break;
    id = l.beams.find(x => x.t === id).f;
  }
  return (byId[id].t === 'ref' ? 'sabit lazer' : id + ' ışını') + (pi ? ' (π gecikmeli)' : '');
}

function renderScopes() {
  const l = cur(), box = $('#scopes');
  scopes = [];
  if (!l.nodes) { box.innerHTML = ''; return; }
  const combs = l.nodes.filter(n => n.t === 'comb');
  const S = st[l.key];
  box.innerHTML = combs.map((c, i) => {
    const ins = l.beams.filter(b => b.t === c.id);
    const where = combs.length > 1 ? (i === 0 ? ' (üstteki, XOR)' : ' (alttaki, VE)') : '';
    return `<figure class="scope"><figcaption>Birleştiricide dalgalar${where}</figcaption><svg aria-hidden="true"><path class="mid"/><path class="t1"/><path class="t2"/><path class="ts"/></svg><div class="leg"><span><i style="background:var(--glass)"></i>${rootLabel(l, ins[0], S)}</span><span><i style="background:var(--lamp)"></i>${rootLabel(l, ins[1], S)}</span><span><i style="background:var(--laser)"></i>toplam dalga</span></div></figure>`;
  }).join('');
  const R = evaluate(l, S.inp, S.ph);
  box.querySelectorAll('.scope').forEach((f, i) => {
    const ins = l.beams.filter(b => b.t === combs[i].id);
    const s = f.querySelector('svg');
    scopes.push({ svg: s, mid: s.querySelector('.mid'), p1: s.querySelector('.t1'), p2: s.querySelector('.t2'), ps: s.querySelector('.ts'), a1: R.out[ins[0].f], a2: R.out[ins[1].f], sum: R.out[combs[i].id] });
  });
}

function renderSwitches() {
  const l = cur(), S = st[l.key];
  if (!l.nodes) { $('#sws').innerHTML = ''; $('#hint').textContent = ''; return; }
  let h = '';
  for (const n of l.nodes) {
    if (n.t === 'src') h += `<button type="button" class="sw" data-in="${n.id}" aria-pressed="${!!S.inp[n.id]}"${sending ? ' disabled' : ''}><span class="dot"></span>${n.id} lazeri: ${S.inp[n.id] ? 'açık (1)' : 'kapalı (0)'}</button>`;
    if (n.tog) h += `<button type="button" class="sw ph" data-ph="${n.id}" aria-pressed="${S.ph[n.id] !== false}"><span class="dot"></span>π plakası: ${S.ph[n.id] !== false ? 'takılı' : 'çıkarıldı'}</button>`;
  }
  $('#sws').innerHTML = h;
  const keys = l.nodes.filter(n => n.t === 'src').map(n => n.id);
  $('#hint').textContent = `Masadaki lazerlere tıklayarak da açıp kapatabilirsin. Klavyede ${keys.join(' ve ')} tuş${keys.length > 1 ? 'ları' : 'u'} da çalışır.`;
}

function renderTable() {
  const l = cur(), wrap = $('#ttwrap');
  if (!l.nodes) { wrap.hidden = true; return; }
  wrap.hidden = false;
  const S = st[l.key];
  const ins = l.nodes.filter(n => n.t === 'src').map(n => n.id), outs = l.nodes.filter(n => n.t === 'det');
  let h = '<thead><tr>' + ins.map(i => `<th>${i}</th>`).join('') + outs.map(o => `<th>${o.short} parlaklığı</th><th>${o.short}</th>`).join('') + '</tr></thead><tbody>';
  for (let c = 0; c < 1 << ins.length; c++) {
    const inp = {};
    ins.forEach((id, k) => inp[id] = (c >> (ins.length - 1 - k)) & 1);
    const R = evaluate(l, inp, S.ph), isCur = ins.every(id => (S.inp[id] ? 1 : 0) === inp[id]);
    h += `<tr data-c="${c}" tabindex="0"${isCur ? ' class="cur"' : ''}>` + ins.map(id => `<td class="b${inp[id]}">${inp[id]}</td>`).join('') + outs.map(o => `<td>${num(R.det[o.id].I)}</td><td class="b${R.det[o.id].bit}">${R.det[o.id].bit}</td>`).join('') + '</tr>';
  }
  $('#tt').innerHTML = h + '</tbody>';
}

// ---------- 4 bitlik toplayıcı ----------
const amp = b => b ? ONE : ZERO;
const xorO = (p, q) => I2(add(amp(p), neg(amp(q)))) > .5 ? 1 : 0;
const andO = (p, q) => I2(add(amp(p), amp(q))) > 2 ? 1 : 0;
const orO = (p, q) => I2(add(amp(p), amp(q))) > .5 ? 1 : 0;
const OEO_IN = 3; // S1, C1, C2 her tam toplayıcıda yeniden ışığa çevrilir
const OEO_TOTAL = 4 * OEO_IN + 3; // + basamaklar arası 3 elde

function drawAdder() {
  const { a, b } = st8;
  let c = 0; const bl = [];
  for (let i = 0; i < 4; i++) {
    const ai = a >> i & 1, bi = b >> i & 1, s1 = xorO(ai, bi), c1 = andO(ai, bi), s = xorO(s1, c), c2 = andO(s1, c), co = orO(c1, c2);
    bl.push({ i, ai, bi, ci: c, s, co }); c = co;
  }
  const sum = bl.reduce((v, k) => v | k.s << k.i, 0) | c << 4;
  const bits = (w, v) => [3, 2, 1, 0].map(i => `<button type="button" class="bit${v >> i & 1 ? ' on' : ''}" data-w="${w}" data-i="${i}" aria-pressed="${!!(v >> i & 1)}" aria-label="${w.toUpperCase()} sayısının ${i}. biti">${v >> i & 1}</button>`).join('');
  $('#adder').innerHTML = `<div class="num"><span class="nl">A</span><div class="bits4">${bits('a', a)}</div><span class="dec">= ${a}</span></div>
<div class="num"><span class="nl">B</span><div class="bits4">${bits('b', b)}</div><span class="dec">= ${b}</span></div>
<div class="fas">${bl.slice().reverse().map(k => `<div class="fa"><div class="fah">Basamak ${k.i}</div><div class="fai">a=${k.ai}, b=${k.bi}, gelen elde=${k.ci}</div><div class="lamps"><span class="lp${k.s ? ' on' : ''}">${k.s}</span><span class="lpl">toplam</span><span class="lp${k.co ? ' on' : ''}">${k.co}</span><span class="lpl">elde ${k.i < 3 ? 'sola' : 'çıkışa'}</span></div><div class="oeo">O-E-O dönüşümü: ${OEO_IN + (k.i < 3 ? 1 : 0)}</div></div>`).join('')}</div>
<div class="res"><span>${a} + ${b} = ${sum}</span><span class="bin">ikilik: ${sum.toString(2).padStart(5, '0')}</span></div>
<div class="pre">Örnekler: <button type="button" class="sw" data-p="11,6">11 + 6</button><button type="button" class="sw" data-p="7,1">7 + 1</button><button type="button" class="sw" data-p="15,15">15 + 15</button><button type="button" class="sw" data-p="5,10">5 + 10</button></div>`;
}

// ---------- Işıkla mesaj gönderme (1. ders) ----------
let sending = null;
function renderExtra() {
  const l = cur(), box = $('#extra');
  if (l.extra !== 'send') { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="send"><label for="msg">Işıkla mesaj gönder</label>
<div class="sendrow"><input id="msg" maxlength="4" value="Işık" autocomplete="off"><button type="button" class="sw" id="go">Gönder</button></div>
<div class="bits" id="bits" aria-hidden="true"></div>
<p class="rx" id="rx">Her harf 8 ışık atımı (1 bayt) olarak gider. Türkçe harfler (ı, ş, ğ…) 16 atım tutar.</p></div>`;
  $('#go').addEventListener('click', send);
}
function stopSend() { if (sending) { clearInterval(sending); sending = null; } }
function send() {
  if (sending) return;
  const text = $('#msg').value || 'A';
  const bytes = [...new TextEncoder().encode(text)];
  const bits = bytes.flatMap(by => [7, 6, 5, 4, 3, 2, 1, 0].map(i => by >> i & 1));
  const rx = [];
  const S = st[cur().key];
  const show = k => {
    $('#bits').innerHTML = bytes.map((_, j) => `<span class="byte">${bits.slice(j * 8, j * 8 + 8).map((b, q) => { const n = j * 8 + q; return `<span class="${n < k ? 'done' : n === k ? 'now' : ''}">${b}</span>`; }).join('')}</span>`).join('');
  };
  let k = 0;
  $('#go').disabled = true;
  const step = () => {
    if (k < bits.length) {
      S.inp.A = bits[k]; update();
      rx.push(evaluate(cur(), S.inp, S.ph).det.D.bit);
      show(k); $('#go').disabled = true; k++;
    } else {
      stopSend(); show(bits.length);
      const out = new Uint8Array(rx.length / 8).map((_, j) => rx.slice(j * 8, j * 8 + 8).reduce((v, b) => v * 2 + b, 0));
      S.inp.A = 1; update();
      $('#go').disabled = false;
      $('#rx').innerHTML = `Dedektörün okuduğu ${rx.length} bit çözüldü: <b></b>`;
      $('#rx b').textContent = new TextDecoder().decode(out);
    }
  };
  sending = setInterval(step, 300);
  step();
}

// ---------- Akış ----------
function update() {
  const l = cur();
  if (l.adder) { drawAdder(); return; }
  drawBench(); renderSwitches(); renderTable(); renderScopes();
}

function render() {
  const l = cur();
  stopSend();
  $('#tabs').innerHTML = L.map((x, i) => `<button type="button" class="tab" data-l="${i}" aria-current="${i === li}">${x.tab}</button>`).join('');
  $('#ltitle').textContent = l.title;
  $('#llead').textContent = l.lead;
  $('#lbody').innerHTML = l.body;
  svg.style.display = l.adder ? 'none' : '';
  $('#adder').hidden = !l.adder;
  if (l.adder) { $('#oeo').textContent = OEO_TOTAL; $('#sws').innerHTML = ''; $('#hint').textContent = ''; $('#ttwrap').hidden = true; $('#scopes').innerHTML = ''; scopes = []; geo = []; }
  $('#prev').disabled = li === 0; $('#next').disabled = li === L.length - 1;
  renderExtra();
  update();
  const t = $('#tabs .tab[aria-current=true]');
  if (t) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function go(i) {
  li = Math.max(0, Math.min(L.length - 1, i));
  const h = '#' + L[li].key;
  if (location.hash !== h) history.replaceState(null, '', h);
  render();
}

function toggleIn(id) { if (sending) return; const S = st[cur().key]; S.inp[id] = S.inp[id] ? 0 : 1; update(); }
function togglePh(id) { const S = st[cur().key]; S.ph[id] = S.ph[id] === false; update(); }

$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) go(+b.dataset.l); });
$('#prev').addEventListener('click', () => go(li - 1));
$('#next').addEventListener('click', () => { go(li + 1); $('#panel').scrollIntoView({ block: 'start', behavior: 'smooth' }); });

const act = e => {
  const t = e.target.closest('[data-in],[data-ph],tr[data-c],[data-w],[data-p]');
  if (!t) return false;
  if (t.dataset.in) toggleIn(t.dataset.in);
  else if (t.dataset.ph) togglePh(t.dataset.ph);
  else if (t.dataset.w) { st8[t.dataset.w] ^= 1 << +t.dataset.i; drawAdder(); }
  else if (t.dataset.p) { const [a, b] = t.dataset.p.split(',').map(Number); st8.a = a; st8.b = b; drawAdder(); }
  else if (t.dataset.c !== undefined && !sending) {
    const l = cur(), ins = l.nodes.filter(n => n.t === 'src').map(n => n.id), c = +t.dataset.c;
    ins.forEach((id, k) => st[l.key].inp[id] = (c >> (ins.length - 1 - k)) & 1);
    update();
  }
  return true;
};
document.addEventListener('click', e => { if (e.target.closest('#bench,#panel,#adder')) act(e); });
document.addEventListener('keydown', e => {
  if (e.target.matches('input')) return;
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-in],g[data-ph],tr[data-c]')) { e.preventDefault(); act(e); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toUpperCase(), l = cur();
  if (l.nodes && l.nodes.some(n => n.t === 'src' && n.id === k)) toggleIn(k);
});
window.addEventListener('hashchange', () => { const i = L.findIndex(x => '#' + x.key === location.hash); if (i >= 0 && i !== li) go(i); });

const benchRO = new ResizeObserver(() => { if (!cur().adder) drawBench(); });
benchRO.observe(svg);

const RM = matchMedia('(prefers-reduced-motion: reduce)');
const loop = now => { paint(RM.matches ? 1.2 : now / 220); requestAnimationFrame(loop); };

const start = L.findIndex(x => '#' + x.key === location.hash);
go(start >= 0 ? start : 0);
requestAnimationFrame(loop);
}
