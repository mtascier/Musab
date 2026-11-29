/**
 * Okul Ders Programı — yerel ağ sunucusu.
 *
 * Masaüstü uygulaması açıldığında bu sunucu da çalışır. Okul ağındaki diğer
 * bilgisayarlar tarayıcıdan http://<bu bilgisayarın IP adresi>:4780 adresiyle
 * aynı sisteme kullanıcı adı ve şifreyle girer. Tüm veriler bu bilgisayarda,
 * "veri klasörü"nde tutulur; her kayıtta günlük yedek alınır.
 *
 * Bağımsız çalıştırmak için:  node electron/sunucu.cjs   (veriler ./okul-verisi klasörüne)
 *
 * Yalnızca Node.js yerleşik modülleri kullanılır.
 */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const https = require('node:https');

const SURUM = '2';
const OTURUM_SURESI = 12 * 60 * 60 * 1000; // 12 saat (her istekte uzar)
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.map': 'application/json', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.webm': 'video/webm', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2',
};
const ROLLER = ['yonetici', 'idareci', 'ogretmen'];
const paketSurumu = () => { try { return require('../package.json').version; } catch { return '?'; } };

function baslat({ port = 4780, veriKlasoru, statikKlasor, host = '0.0.0.0', gunluk: disGunluk = console.log, surum: uygulamaSurumu = paketSurumu() } = {}) {
  // Son 500 günlük satırı bellekte tut (uzaktan destek için)
  const gunlukSatirlari = [];
  const baslangic = Date.now();
  const gunluk = (...a) => {
    const satir = `${new Date().toISOString()} ${a.map((x) => (x instanceof Error ? x.stack : typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}`;
    gunlukSatirlari.push(satir);
    if (gunlukSatirlari.length > 500) gunlukSatirlari.shift();
    disGunluk(...a);
  };
  fs.mkdirSync(veriKlasoru, { recursive: true });
  fs.mkdirSync(path.join(veriKlasoru, 'yedekler'), { recursive: true });
  const dosya = (ad) => path.join(veriKlasoru, ad);

  const oku = (ad, varsayilan) => {
    try { return JSON.parse(fs.readFileSync(dosya(ad), 'utf8')); } catch { return varsayilan; }
  };
  // Atomik yazma: önce geçici dosyaya, sonra yeniden adlandır
  const yaz = (ad, icerik) => {
    const hedef = dosya(ad);
    const gecici = hedef + '.tmp';
    fs.writeFileSync(gecici, JSON.stringify(icerik));
    fs.renameSync(gecici, hedef);
  };

  let depo = oku('veri.json', { surum: 0, veri: null, guncelleyen: null, zaman: null });
  let kullanicilar = oku('kullanicilar.json', []);
  let oturumlar = new Map(Object.entries(oku('oturumlar.json', {})));
  let ayarlar = oku('ayarlar.json', { sms: { saglayici: 'yok', kullanici: '', sifre: '', baslik: '', adres: 'https://api.netgsm.com.tr/sms/rest/v2/send' }, girisZorunlu: true });
  const dinleyiciler = new Set();
  const denemeler = new Map(); // ip -> [zamanlar]

  const oturumlariKaydet = () => yaz('oturumlar.json', Object.fromEntries(oturumlar));
  const kayitEkle = (k, islem, ayrinti = '') => {
    const satir = JSON.stringify({ zaman: new Date().toISOString(), kullanici: k?.kullaniciAdi ?? '-', ad: k?.adSoyad ?? '', islem, ayrinti });
    fs.appendFile(dosya('islem-kaydi.jsonl'), satir + '\n', () => {});
  };
  const gunlukYedek = () => {
    if (!depo.veri) return;
    const gun = new Date().toISOString().slice(0, 10);
    const hedef = path.join(veriKlasoru, 'yedekler', `veri-${gun}.json`);
    fs.writeFile(hedef, JSON.stringify(depo), () => {});
    // 60 günden eski yedekleri sil
    fs.readdir(path.join(veriKlasoru, 'yedekler'), (e, liste) => {
      if (e) return;
      liste.filter((f) => f.startsWith('veri-')).sort().slice(0, -60).forEach((f) => fs.unlink(path.join(veriKlasoru, 'yedekler', f), () => {}));
    });
  };

  // ---- şifre ----
  const sifreOzet = (sifre, tuz = crypto.randomBytes(16).toString('hex')) => {
    const ozet = crypto.scryptSync(sifre, tuz, 64).toString('hex');
    return `scrypt$${tuz}$${ozet}`;
  };
  const sifreDogru = (sifre, kayitli) => {
    const [, tuz, ozet] = String(kayitli).split('$');
    if (!tuz || !ozet) return false;
    const a = Buffer.from(crypto.scryptSync(sifre, tuz, 64).toString('hex'), 'hex');
    const b = Buffer.from(ozet, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  const disaAc = (k) => k && ({ id: k.id, kullaniciAdi: k.kullaniciAdi, adSoyad: k.adSoyad, rol: k.rol, ogretmenId: k.ogretmenId ?? null, aktif: k.aktif !== false, sonGiris: k.sonGiris ?? null, bitis: k.bitis ?? null });

  // ---- yardımcılar ----
  const json = (res, kod, govde, ekBaslik = {}) => {
    res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...ekBaslik });
    res.end(JSON.stringify(govde));
  };
  const govdeOku = (req, sinir = 50 * 1024 * 1024) => new Promise((coz, reddet) => {
    let boyut = 0;
    const parcalar = [];
    req.on('data', (p) => { boyut += p.length; if (boyut > sinir) { reddet(new Error('Çok büyük')); req.destroy(); } else parcalar.push(p); });
    req.on('end', () => { try { coz(parcalar.length ? JSON.parse(Buffer.concat(parcalar).toString('utf8')) : {}); } catch (e) { reddet(e); } });
    req.on('error', reddet);
  });
  const cerezler = (req) => Object.fromEntries((req.headers.cookie ?? '').split(';').map((c) => c.trim().split('=')).filter((x) => x[0]).map(([a, ...b]) => [a, decodeURIComponent(b.join('='))]));
  const istemciIp = (req) => (req.socket.remoteAddress ?? '').replace('::ffff:', '');

  const oturumBul = (req) => {
    const t = cerezler(req).oturum || (req.headers.authorization ?? '').replace(/^Bearer /, '');
    if (!t) return null;
    const o = oturumlar.get(t);
    if (!o) return null;
    if (Date.now() > o.bitis) { oturumlar.delete(t); oturumlariKaydet(); return null; }
    const k = kullanicilar.find((x) => x.id === o.kullaniciId);
    if (!k || k.aktif === false || (k.bitis && Date.now() > k.bitis)) return null;
    o.bitis = Date.now() + OTURUM_SURESI;
    o.son = Date.now();
    return { token: t, oturum: o, kullanici: k };
  };
  const oturumAc = (res, k, req) => {
    const token = crypto.randomBytes(32).toString('hex');
    oturumlar.set(token, { kullaniciId: k.id, acilis: Date.now(), son: Date.now(), bitis: Date.now() + OTURUM_SURESI, ip: istemciIp(req), tarayici: String(req.headers['user-agent'] ?? '').slice(0, 160) });
    oturumlariKaydet();
    k.sonGiris = new Date().toISOString();
    yaz('kullanicilar.json', kullanicilar);
    return { 'Set-Cookie': `oturum=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${OTURUM_SURESI / 1000}` };
  };

  const yayinla = (olay, veri) => {
    const satir = `event: ${olay}\ndata: ${JSON.stringify(veri)}\n\n`;
    for (const d of dinleyiciler) d.res.write(satir);
  };

  const agAdresleri = () => {
    const liste = [];
    for (const [ad, arr] of Object.entries(os.networkInterfaces())) for (const a of arr ?? []) if (a.family === 'IPv4' && !a.internal) liste.push({ ad, adres: `http://${a.address}:${port}` });
    return liste;
  };

  // ---- SMS (Netgsm REST v2 veya benzeri JSON API) ----
  const smsGonder = (mesajlar) => new Promise((coz) => {
    const s = ayarlar.sms ?? {};
    if (s.saglayici !== 'netgsm' || !s.kullanici || !s.sifre || !s.baslik) return coz({ basarili: false, hata: 'SMS ayarları yapılmamış (Yönetim → SMS Ayarları).' });
    const govde = JSON.stringify({ msgheader: s.baslik, encoding: 'TR', iysfilter: '', messages: mesajlar.map((m) => ({ msg: m.msg, no: String(m.no).replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '') })) });
    let url;
    try { url = new URL(s.adres || 'https://api.netgsm.com.tr/sms/rest/v2/send'); } catch { return coz({ basarili: false, hata: 'SMS adresi geçersiz' }); }
    const istek = https.request(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(govde), Authorization: 'Basic ' + Buffer.from(`${s.kullanici}:${s.sifre}`).toString('base64') }, timeout: 20000 }, (r) => {
      let t = '';
      r.on('data', (p) => (t += p));
      r.on('end', () => {
        let j = null;
        try { j = JSON.parse(t); } catch { /* düz metin */ }
        const kod = j?.code ?? String(t).trim().split(/\s/)[0];
        const ok = r.statusCode >= 200 && r.statusCode < 300 && (kod === '00' || kod === '01' || kod === '02' || j?.jobid);
        coz({ basarili: !!ok, yanit: j ?? t.slice(0, 300), durum: r.statusCode });
      });
    });
    istek.on('timeout', () => istek.destroy(new Error('Zaman aşımı')));
    istek.on('error', (e) => coz({ basarili: false, hata: e.message }));
    istek.end(govde);
  });

  // ---- zamanlanmış hatırlatmalar (nöbet) ----
  const hatirlatmaDenetle = async () => {
    try {
      const h = ayarlar.hatirlatma;
      if (!h?.nobet || !depo.veri) return;
      const simdi = new Date();
      const hhmm = `${String(simdi.getHours()).padStart(2, '0')}:${String(simdi.getMinutes()).padStart(2, '0')}`;
      const bugun = `${simdi.getFullYear()}-${String(simdi.getMonth() + 1).padStart(2, '0')}-${String(simdi.getDate()).padStart(2, '0')}`;
      // Belirlenen saatten sonra, o gün henüz gönderilmediyse (bilgisayar o dakikada kapalı/meşgul olsa da)
      if (hhmm < (h.saat || '17:00') || h.sonGonderim === bugun) return;
      ayarlar.hatirlatma = { ...h, sonGonderim: bugun };
      yaz('ayarlar.json', ayarlar);
      const yarin = new Date(simdi.getTime() + 86400000);
      const gun = (yarin.getDay() + 6) % 7; // 0 = pazartesi
      const v = depo.veri;
      if (gun >= (v.okul?.gunler?.length ?? 5)) return;
      const tel = (no) => String(no ?? '').replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '');
      const mesajlar = (v.nobetler ?? []).filter((n) => n.gun === gun).map((n) => {
        const t = (v.ogretmenler ?? []).find((x) => x.id === n.ogretmenId);
        const yer = (v.nobetYerleri ?? []).find((x) => x.id === n.yerId)?.ad ?? '';
        return t && tel(t.telefon).length === 10 ? { no: tel(t.telefon), msg: `Sayın ${t.ad} ${t.soyad}, yarın (${v.okul.gunler[gun]}) ${yer} nöbetçisisiniz. ${v.okul.ad ?? ''}`.trim(), ad: `${t.ad} ${t.soyad}` } : null;
      }).filter(Boolean);
      if (!mesajlar.length) return;
      const sonuc = await smsGonder(mesajlar);
      kayitEkle({ kullaniciAdi: 'sistem', adSoyad: 'Otomatik' }, 'nöbet hatırlatma SMS', `${mesajlar.length} öğretmen, ${sonuc.basarili ? 'gönderildi' : 'hata: ' + (sonuc.hata ?? '')}`);
      const kayit = { id: crypto.randomUUID(), zaman: new Date().toISOString(), kanal: 'sms', konu: 'Nöbet hatırlatma (otomatik)', metin: mesajlar[0].msg, alicilar: mesajlar.map((m) => ({ ad: m.ad, no: m.no })), durum: sonuc.basarili ? 'Gönderildi' : `Hata: ${sonuc.hata ?? ''}`, gonderen: 'Sistem' };
      depo = { ...depo, surum: depo.surum + 1, veri: { ...v, mesajlar: [...(v.mesajlar ?? []), kayit] }, guncelleyen: 'Sistem', zaman: new Date().toISOString() };
      yaz('veri.json', depo);
      yayinla('veri', { surum: depo.surum, guncelleyen: 'Sistem' });
    } catch (e) { gunluk('Hatırlatma hatası:', e); }
  };
  const zamanlayici = setInterval(hatirlatmaDenetle, 30 * 1000);
  setTimeout(hatirlatmaDenetle, 3000);
  zamanlayici.unref?.();

  // ---- statik dosyalar ----
  const statik = async (req, res, yol) => {
    let hedef = path.normalize(path.join(statikKlasor, decodeURIComponent(yol)));
    if (!hedef.startsWith(statikKlasor)) { res.writeHead(403); return res.end(); }
    try {
      const st = await fsp.stat(hedef);
      if (st.isDirectory()) hedef = path.join(hedef, 'index.html');
    } catch {
      hedef = path.join(statikKlasor, 'index.html'); // tek sayfa uygulaması
    }
    try {
      const icerik = await fsp.readFile(hedef);
      const ext = path.extname(hedef).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream', 'Cache-Control': ext === '.html' || hedef.endsWith('sw.js') ? 'no-cache' : 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
      res.end(icerik);
    } catch {
      res.writeHead(404); res.end('Bulunamadı');
    }
  };

  // ---- API ----
  const yetkiGerek = (o, ...roller) => o && (!roller.length || roller.includes(o.kullanici.rol));

  const api = async (req, res, yol) => {
    const yontem = req.method;
    const o = oturumBul(req);

    if (yol === '/api/durum' && yontem === 'GET') {
      // Mobil uygulamanın bağlantı denetimi için (yalnızca bu uç, kimlik bilgisi olmadan)
      res.setHeader('Access-Control-Allow-Origin', '*');
      return json(res, 200, { sunucu: true, surum: SURUM, uygulamaSurumu, kurulum: kullanicilar.length === 0, adresler: agAdresleri(), girisli: !!o });
    }

    if (yol === '/api/kurulum' && yontem === 'POST') {
      if (kullanicilar.length) return json(res, 403, { hata: 'Kurulum zaten yapılmış' });
      // İlk yönetici hesabı yalnızca programın kurulu olduğu bilgisayardan açılabilir
      if (!['127.0.0.1', '::1', 'localhost'].includes(istemciIp(req))) return json(res, 403, { hata: 'İlk kurulum yalnızca programın kurulu olduğu bilgisayardan yapılabilir.' });
      const b = await govdeOku(req);
      if (!b.kullaniciAdi || !b.sifre || String(b.sifre).length < 6) return json(res, 400, { hata: 'Kullanıcı adı ve en az 6 karakterli şifre gerekli' });
      const k = { id: crypto.randomUUID(), kullaniciAdi: String(b.kullaniciAdi).trim().toLowerCase(), adSoyad: String(b.adSoyad ?? '').trim(), rol: 'yonetici', sifre: sifreOzet(String(b.sifre)), aktif: true };
      kullanicilar.push(k);
      yaz('kullanicilar.json', kullanicilar);
      // İlk kurulumda tarayıcıdan gelen yerel veri varsa sunucuya al
      if (b.veri && !depo.veri) { depo = { surum: 1, veri: b.veri, guncelleyen: k.kullaniciAdi, zaman: new Date().toISOString() }; yaz('veri.json', depo); }
      kayitEkle(k, 'kurulum', 'Yönetici hesabı oluşturuldu');
      return json(res, 200, { kullanici: disaAc(k) }, oturumAc(res, k, req));
    }

    if (yol === '/api/giris' && yontem === 'POST') {
      const ip = istemciIp(req);
      const simdi = Date.now();
      const liste = (denemeler.get(ip) ?? []).filter((t) => simdi - t < 5 * 60 * 1000);
      if (liste.length >= 10) return json(res, 429, { hata: 'Çok fazla hatalı deneme. 5 dakika sonra tekrar deneyin.' });
      const b = await govdeOku(req);
      const k = kullanicilar.find((x) => x.kullaniciAdi === String(b.kullaniciAdi ?? '').trim().toLowerCase());
      if (!k || k.aktif === false || (k.bitis && Date.now() > k.bitis) || !sifreDogru(String(b.sifre ?? ''), k.sifre)) {
        liste.push(simdi); denemeler.set(ip, liste);
        kayitEkle({ kullaniciAdi: String(b.kullaniciAdi ?? '') }, 'hatalı giriş', ip);
        return json(res, 401, { hata: 'Kullanıcı adı veya şifre hatalı' });
      }
      denemeler.delete(ip);
      kayitEkle(k, 'giriş', ip);
      return json(res, 200, { kullanici: disaAc(k) }, oturumAc(res, k, req));
    }

    if (!o) return json(res, 401, { hata: 'Giriş yapmanız gerekiyor' });
    const ben = o.kullanici;

    if (yol === '/api/cikis' && yontem === 'POST') {
      oturumlar.delete(o.token); oturumlariKaydet();
      kayitEkle(ben, 'çıkış');
      return json(res, 200, { tamam: true }, { 'Set-Cookie': 'oturum=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
    }
    if (yol === '/api/ben' && yontem === 'GET') return json(res, 200, { kullanici: disaAc(ben) });

    if (yol === '/api/sifre' && yontem === 'POST') {
      const b = await govdeOku(req);
      if (!sifreDogru(String(b.eski ?? ''), ben.sifre)) return json(res, 400, { hata: 'Mevcut şifre hatalı' });
      if (String(b.yeni ?? '').length < 6) return json(res, 400, { hata: 'Yeni şifre en az 6 karakter olmalı' });
      ben.sifre = sifreOzet(String(b.yeni));
      yaz('kullanicilar.json', kullanicilar);
      kayitEkle(ben, 'şifre değiştirdi');
      return json(res, 200, { tamam: true });
    }

    // ---- veri ----
    if (yol === '/api/veri' && yontem === 'GET') {
      return json(res, 200, { surum: depo.surum, veri: depo.veri, guncelleyen: depo.guncelleyen, zaman: depo.zaman });
    }
    if (yol === '/api/veri' && yontem === 'PUT') {
      if (!yetkiGerek(o, 'yonetici', 'idareci')) return json(res, 403, { hata: 'Bu işlem için yetkiniz yok' });
      const b = await govdeOku(req);
      if (typeof b.tabanSurum !== 'number' || !b.veri) return json(res, 400, { hata: 'Eksik veri' });
      if (b.tabanSurum !== depo.surum) return json(res, 409, { hata: 'Veri başka bir bilgisayarda değişti', surum: depo.surum, veri: depo.veri, guncelleyen: depo.guncelleyen });
      depo = { surum: depo.surum + 1, veri: b.veri, guncelleyen: ben.adSoyad || ben.kullaniciAdi, zaman: new Date().toISOString() };
      yaz('veri.json', depo);
      gunlukYedek();
      if (b.aciklama) kayitEkle(ben, 'değişiklik', String(b.aciklama).slice(0, 200));
      yayinla('veri', { surum: depo.surum, guncelleyen: depo.guncelleyen, istemci: b.istemci ?? null });
      return json(res, 200, { surum: depo.surum });
    }

    // Öğretmenler yalnızca yoklama ekleyebilir (tüm veriyi değiştiremez)
    if (yol === '/api/yoklama' && yontem === 'POST') {
      const b = await govdeOku(req, 2 * 1024 * 1024);
      if (!depo.veri) return json(res, 400, { hata: 'Henüz veri yok' });
      const y = b.yoklama;
      if (!y || !y.sinifId || !y.tarih || typeof y.saat !== 'number' || !Array.isArray(y.yoklar)) return json(res, 400, { hata: 'Eksik yoklama' });
      if (ben.rol === 'ogretmen') {
        const atama = (depo.veri.atamalar ?? []).find((a) => a.id === y.atamaId);
        if (!atama || atama.sinifId !== y.sinifId || (atama.ogretmenId !== ben.ogretmenId && atama.ikinciOgretmenId !== ben.ogretmenId)) return json(res, 403, { hata: 'Bu ders size ait değil' });
      }
      const liste = (depo.veri.yoklamalar ?? []).filter((x) => !(x.sinifId === y.sinifId && x.tarih === y.tarih && x.saat === y.saat));
      liste.push({ ...y, alan: ben.adSoyad || ben.kullaniciAdi, zaman: new Date().toISOString() });
      depo = { ...depo, surum: depo.surum + 1, veri: { ...depo.veri, yoklamalar: liste }, guncelleyen: ben.adSoyad || ben.kullaniciAdi, zaman: new Date().toISOString() };
      yaz('veri.json', depo);
      kayitEkle(ben, 'yoklama', `${y.tarih} ${y.saat + 1}. saat, ${y.yoklar.length} öğrenci yok`);
      yayinla('veri', { surum: depo.surum, guncelleyen: depo.guncelleyen, istemci: b.istemci ?? null });
      return json(res, 200, { surum: depo.surum });
    }

    if (yol === '/api/olaylar' && yontem === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write(`event: merhaba\ndata: ${JSON.stringify({ surum: depo.surum })}\n\n`);
      const d = { res, kullanici: ben.kullaniciAdi };
      dinleyiciler.add(d);
      const nabiz = setInterval(() => res.write(': nabız\n\n'), 25000);
      req.on('close', () => { clearInterval(nabiz); dinleyiciler.delete(d); });
      return;
    }

    // ---- SMS ----
    if (yol === '/api/sms' && yontem === 'POST') {
      if (!yetkiGerek(o, 'yonetici', 'idareci')) return json(res, 403, { hata: 'Yetkiniz yok' });
      const b = await govdeOku(req, 5 * 1024 * 1024);
      const mesajlar = (b.mesajlar ?? []).filter((m) => m && m.no && m.msg).slice(0, 2000);
      if (!mesajlar.length) return json(res, 400, { hata: 'Gönderilecek mesaj yok' });
      const sonuc = await smsGonder(mesajlar);
      kayitEkle(ben, 'sms', `${mesajlar.length} mesaj, ${sonuc.basarili ? 'başarılı' : 'başarısız: ' + (sonuc.hata ?? JSON.stringify(sonuc.yanit)).slice(0, 120)}`);
      return json(res, 200, sonuc);
    }

    // ---- yönetim (sadece yönetici) ----
    if (yol.startsWith('/api/yonetim/')) {
      if (!yetkiGerek(o, 'yonetici')) return json(res, 403, { hata: 'Bu bölüm yalnızca yöneticiye açıktır' });
      const alt = yol.slice('/api/yonetim/'.length);

      if (alt === 'kullanicilar' && yontem === 'GET') return json(res, 200, { kullanicilar: kullanicilar.map(disaAc) });
      if (alt === 'kullanicilar' && yontem === 'POST') {
        const b = await govdeOku(req);
        const ad = String(b.kullaniciAdi ?? '').trim().toLowerCase();
        if (!/^[a-z0-9._-]{3,32}$/.test(ad)) return json(res, 400, { hata: 'Kullanıcı adı 3-32 karakter; harf, rakam, nokta, tire' });
        if (kullanicilar.some((x) => x.kullaniciAdi === ad)) return json(res, 400, { hata: 'Bu kullanıcı adı var' });
        if (String(b.sifre ?? '').length < 6) return json(res, 400, { hata: 'Şifre en az 6 karakter olmalı' });
        if (!ROLLER.includes(b.rol)) return json(res, 400, { hata: 'Geçersiz rol' });
        const k = { id: crypto.randomUUID(), kullaniciAdi: ad, adSoyad: String(b.adSoyad ?? '').trim(), rol: b.rol, ogretmenId: b.ogretmenId ?? null, sifre: sifreOzet(String(b.sifre)), aktif: true };
        kullanicilar.push(k);
        yaz('kullanicilar.json', kullanicilar);
        kayitEkle(ben, 'kullanıcı ekledi', `${ad} (${b.rol})`);
        return json(res, 200, { kullanici: disaAc(k) });
      }
      const km = alt.match(/^kullanicilar\/([\w-]+)$/);
      if (km && yontem === 'PUT') {
        const k = kullanicilar.find((x) => x.id === km[1]);
        if (!k) return json(res, 404, { hata: 'Kullanıcı yok' });
        const b = await govdeOku(req);
        if (b.adSoyad !== undefined) k.adSoyad = String(b.adSoyad);
        if (b.rol !== undefined) {
          if (!ROLLER.includes(b.rol)) return json(res, 400, { hata: 'Geçersiz rol' });
          if (k.id === ben.id && b.rol !== 'yonetici') return json(res, 400, { hata: 'Kendi yönetici yetkinizi kaldıramazsınız' });
          k.rol = b.rol;
        }
        if (b.ogretmenId !== undefined) k.ogretmenId = b.ogretmenId;
        if (b.aktif !== undefined) {
          if (k.id === ben.id && !b.aktif) return json(res, 400, { hata: 'Kendinizi pasif yapamazsınız' });
          k.aktif = !!b.aktif;
        }
        if (b.sifre) {
          if (String(b.sifre).length < 6) return json(res, 400, { hata: 'Şifre en az 6 karakter olmalı' });
          k.sifre = sifreOzet(String(b.sifre));
          for (const [t, s] of oturumlar) if (s.kullaniciId === k.id && t !== o.token) oturumlar.delete(t);
          oturumlariKaydet();
        }
        yaz('kullanicilar.json', kullanicilar);
        kayitEkle(ben, 'kullanıcı güncelledi', k.kullaniciAdi + (b.sifre ? ' (şifre sıfırlandı)' : ''));
        return json(res, 200, { kullanici: disaAc(k) });
      }
      if (km && yontem === 'DELETE') {
        if (km[1] === ben.id) return json(res, 400, { hata: 'Kendinizi silemezsiniz' });
        const k = kullanicilar.find((x) => x.id === km[1]);
        kullanicilar = kullanicilar.filter((x) => x.id !== km[1]);
        for (const [t, s] of oturumlar) if (s.kullaniciId === km[1]) oturumlar.delete(t);
        yaz('kullanicilar.json', kullanicilar); oturumlariKaydet();
        kayitEkle(ben, 'kullanıcı sildi', k?.kullaniciAdi ?? '');
        return json(res, 200, { tamam: true });
      }
      if (alt === 'oturumlar' && yontem === 'GET') {
        const liste = [...oturumlar.entries()].map(([t, s]) => ({ id: t.slice(0, 12), kullanici: disaAc(kullanicilar.find((k) => k.id === s.kullaniciId)), acilis: s.acilis, son: s.son, ip: s.ip, tarayici: s.tarayici, ben: t === o.token }));
        return json(res, 200, { oturumlar: liste.sort((a, b) => b.son - a.son), canli: [...dinleyiciler].map((d) => d.kullanici) });
      }
      const om = alt.match(/^oturumlar\/(\w+)$/);
      if (om && yontem === 'DELETE') {
        for (const t of oturumlar.keys()) if (t.startsWith(om[1]) && t !== o.token) oturumlar.delete(t);
        oturumlariKaydet();
        kayitEkle(ben, 'oturum kapattı');
        return json(res, 200, { tamam: true });
      }
      if (alt === 'tani' && yontem === 'GET') {
        const v = depo.veri ?? {};
        const boyut = (ad) => { try { return fs.statSync(dosya(ad)).size; } catch { return 0; } };
        return json(res, 200, {
          uygulamaSurumu, sunucuSurumu: SURUM, zaman: new Date().toISOString(),
          calismaSuresiDk: Math.round((Date.now() - baslangic) / 60000),
          sistem: { platform: process.platform, arch: process.arch, os: `${os.type()} ${os.release()}`, node: process.versions.node, electron: process.versions.electron ?? null, bellekMB: Math.round(os.totalmem() / 1048576), bosBellekMB: Math.round(os.freemem() / 1048576), cpu: os.cpus()[0]?.model ?? '' },
          ag: agAdresleri(), port,
          veri: { surum: depo.surum, sonGuncelleyen: depo.guncelleyen, sonZaman: depo.zaman, boyutKB: Math.round(boyut('veri.json') / 1024), sube: v.siniflar?.length ?? 0, ogretmen: v.ogretmenler?.length ?? 0, ogrenci: v.ogrenciler?.length ?? 0, atama: v.atamalar?.length ?? 0, yerlesim: v.yerlesimler?.length ?? 0, yoklama: v.yoklamalar?.length ?? 0 },
          kullaniciSayisi: kullanicilar.length, acikOturum: oturumlar.size, canliBaglanti: dinleyiciler.size,
          sms: { saglayici: ayarlar.sms?.saglayici ?? 'yok', ayarli: !!(ayarlar.sms?.kullanici && ayarlar.sms?.sifre) },
          gunluk: gunlukSatirlari.slice(-200),
        });
      }
      if (alt === 'destek' && yontem === 'POST') {
        const b = await govdeOku(req);
        const saat = Math.min(Math.max(Number(b.saat) || 24, 1), 168);
        const sifre = crypto.randomBytes(6).toString('base64url');
        let k = kullanicilar.find((x) => x.kullaniciAdi === 'destek');
        if (!k) { k = { id: crypto.randomUUID(), kullaniciAdi: 'destek', adSoyad: 'Teknik Destek', rol: 'yonetici' }; kullanicilar.push(k); }
        Object.assign(k, { sifre: sifreOzet(sifre), aktif: true, bitis: Date.now() + saat * 3600000 });
        yaz('kullanicilar.json', kullanicilar);
        kayitEkle(ben, 'destek hesabı açtı', `${saat} saat`);
        return json(res, 200, { kullaniciAdi: 'destek', sifre, bitis: k.bitis });
      }
      if (alt === 'destek' && yontem === 'DELETE') {
        const k = kullanicilar.find((x) => x.kullaniciAdi === 'destek');
        if (k) { k.aktif = false; k.bitis = Date.now(); for (const [t, s] of oturumlar) if (s.kullaniciId === k.id) oturumlar.delete(t); yaz('kullanicilar.json', kullanicilar); oturumlariKaydet(); }
        kayitEkle(ben, 'destek hesabını kapattı');
        return json(res, 200, { tamam: true });
      }
      if (alt === 'kayit' && yontem === 'GET') {
        let satirlar = [];
        try { satirlar = fs.readFileSync(dosya('islem-kaydi.jsonl'), 'utf8').trim().split('\n').slice(-1000).reverse().map((s) => JSON.parse(s)); } catch { /* yok */ }
        return json(res, 200, { kayit: satirlar });
      }
      if (alt === 'ayarlar' && yontem === 'GET') {
        return json(res, 200, { ayarlar: { ...ayarlar, sms: { ...ayarlar.sms, sifre: ayarlar.sms?.sifre ? '••••••' : '' } }, veriKlasoru, adresler: agAdresleri() });
      }
      if (alt === 'ayarlar' && yontem === 'PUT') {
        const b = await govdeOku(req);
        if (b.sms) ayarlar.sms = { ...ayarlar.sms, ...b.sms, sifre: b.sms.sifre && b.sms.sifre !== '••••••' ? b.sms.sifre : ayarlar.sms?.sifre ?? '' };
        if (b.hatirlatma) ayarlar.hatirlatma = { ...ayarlar.hatirlatma, nobet: !!b.hatirlatma.nobet, saat: /^\d{2}:\d{2}$/.test(b.hatirlatma.saat) ? b.hatirlatma.saat : '17:00' };
        yaz('ayarlar.json', ayarlar);
        kayitEkle(ben, 'ayarları değiştirdi');
        return json(res, 200, { tamam: true });
      }
      if (alt === 'yedekler' && yontem === 'GET') {
        const liste = fs.readdirSync(path.join(veriKlasoru, 'yedekler')).filter((f) => f.endsWith('.json')).sort().reverse();
        return json(res, 200, { yedekler: liste });
      }
      const ym = alt.match(/^yedekler\/(veri-\d{4}-\d{2}-\d{2}\.json)$/);
      if (ym && yontem === 'POST') {
        const y = JSON.parse(fs.readFileSync(path.join(veriKlasoru, 'yedekler', ym[1]), 'utf8'));
        gunlukYedek();
        depo = { surum: depo.surum + 1, veri: y.veri, guncelleyen: ben.adSoyad || ben.kullaniciAdi, zaman: new Date().toISOString() };
        yaz('veri.json', depo);
        kayitEkle(ben, 'yedekten geri yükledi', ym[1]);
        yayinla('veri', { surum: depo.surum, guncelleyen: depo.guncelleyen });
        return json(res, 200, { surum: depo.surum });
      }
    }
    return json(res, 404, { hata: 'Bulunamadı' });
  };

  const sunucu = http.createServer(async (req, res) => {
    const yol = (req.url ?? '/').split('?')[0];
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'same-origin');
    try {
      if (yol.startsWith('/api/')) {
        // Başka sitelerden gelen istekleri reddet (CSRF)
        const kaynak = req.headers.origin;
        if (kaynak && req.method !== 'GET') {
          const h = req.headers.host;
          if (new URL(kaynak).host !== h) return json(res, 403, { hata: 'Geçersiz kaynak' });
        }
        await api(req, res, yol);
      } else {
        await statik(req, res, yol);
      }
    } catch (e) {
      gunluk('Sunucu hatası:', e);
      if (!res.headersSent) json(res, 500, { hata: 'Sunucu hatası: ' + (e?.message ?? e) });
    }
  });

  return new Promise((coz, reddet) => {
    sunucu.once('error', reddet);
    sunucu.listen(port, host, () => {
      gunluk(`Okul Ders Programı sunucusu çalışıyor: http://localhost:${port}`);
      for (const a of agAdresleri()) gunluk(`  Ağdaki diğer bilgisayarlar için: ${a.adres}`);
      coz({ sunucu, port, adresler: agAdresleri(), kapat: () => new Promise((r) => sunucu.close(r)) });
    });
  });
}

module.exports = { baslat };

// Doğrudan çalıştırıldığında (node electron/sunucu.cjs)
if (require.main === module) {
  const port = Number(process.env.PORT || 4780);
  baslat({ port, veriKlasoru: path.resolve(process.env.VERI_KLASORU || 'okul-verisi'), statikKlasor: path.resolve(__dirname, '..', 'dist') }).catch((e) => {
    console.error('Sunucu başlatılamadı:', e.message);
    process.exit(1);
  });
}
