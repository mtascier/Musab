/**
 * İsteğe bağlı: Claude API ile serbest yazılmış talimatları anlamak.
 *
 * Yerel ayrıştırıcı (talimat.ts) internetsiz çalışır ve yaygın kalıpları anlar.
 * Daha karmaşık cümleler için kullanıcı kendi Anthropic API anahtarını
 * Ayarlar'dan girebilir. Anahtar yalnızca bu bilgisayarın tarayıcısında saklanır
 * (yedek dosyalarına yazılmaz) ve istek doğrudan api.anthropic.com'a gider.
 * Gönderilen veri: talimat metni + öğretmen adları/branşları, ders ve şube adları.
 * T.C. kimlik no, telefon, öğrenci bilgisi GÖNDERİLMEZ.
 */
import Anthropic from '@anthropic-ai/sdk';
import type { Talimat, TalimatTuru, VeriSeti } from './types';
import { sinifAdi } from './util';
import { yeniTalimat } from './talimat';

const ANAHTAR = 'ders-programi-api-anahtari';

export const apiAnahtariGetir = (): string => {
  try { return localStorage.getItem(ANAHTAR) ?? ''; } catch { return ''; }
};
export const apiAnahtariKaydet = (k: string) => {
  try { if (k) localStorage.setItem(ANAHTAR, k.trim()); else localStorage.removeItem(ANAHTAR); } catch { /* yok say */ }
};

const TURLER: TalimatTuru[] = ['ogretmen-bos', 'birlikte', 'gun-sayisi', 'gunluk-maks', 'bosluk-yok', 'ders-saat-yasak'];

const SEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['talimatlar', 'anlasilmayan'],
  properties: {
    talimatlar: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['tur', 'metin', 'ogretmenIds', 'gunler', 'saatler', 'dersId', 'sinifId', 'sayi', 'kesin'],
        properties: {
          tur: { type: 'string', enum: TURLER },
          metin: { type: 'string', description: 'Bu talimatı doğuran cümle parçası' },
          ogretmenIds: { type: 'array', items: { type: 'string' } },
          gunler: { type: 'array', items: { type: 'integer' }, description: '0=ilk okul günü. Boş dizi = her gün' },
          saatler: { type: 'array', items: { type: 'integer' }, description: '0=1. ders saati. Boş dizi = tüm gün' },
          dersId: { type: 'string', description: 'Yoksa boş metin' },
          sinifId: { type: 'string', description: 'Yoksa boş metin' },
          sayi: { type: 'integer', description: 'gun-sayisi ve gunluk-maks için; diğerlerinde 0' },
          kesin: { type: 'boolean', description: '"mümkünse/tercihen" denmişse false' },
        },
      },
    },
    anlasilmayan: { type: 'string', description: 'Anlaşılamayan veya eşleştirilemeyen kısımlar; yoksa boş metin' },
  },
} as const;

const SISTEM = `Sen bir Türk okulunun ders programı asistanısın. Okul müdürünün Türkçe yazdığı talimatları,
programlama motorunun anlayacağı kurallara çeviriyorsun. Yalnızca verilen listelerdeki kimlikleri (id) kullan.

Kural türleri:
- ogretmen-bos: öğretmen belirtilen gün/saatlerde derse girmesin (izin, başka okul, kurs, "boş olsun", "gelmesin").
  "Sadece salı ve perşembe gelsin" gibi olumlu ifadelerde DİĞER günleri yaz.
- birlikte: iki veya daha fazla öğretmen aynı günlerde gelip aynı saatlerde çıksın (aynı arabayla gidip gelme, eş, servis).
- gun-sayisi: öğretmen haftada en fazla 'sayi' gün okula gelsin.
- gunluk-maks: öğretmen günde en fazla 'sayi' ders saati girsin.
- bosluk-yok: öğretmenin dersleri arasında boş saat (pencere) olmasın.
- ders-saat-yasak: bir ders (dersId) ve/veya şube (sinifId) ve/veya öğretmen belirtilen gün/saatlere konmasın.
  "Beden eğitimi öğleden sonra olsun" ise sabah saatlerini yasakla.

"Öğleden sonra" = öğle arasından sonraki saatler, "ilk saat" = 0, "son saat" = son ders saati.
Bir cümlede birden fazla öğretmen için ayrı ayrı boş saat isteniyorsa her öğretmen için ayrı ogretmen-bos üret.
Öğretmen adı belirsizse (aynı adda birden fazla) tahmin etme, anlasilmayan alanında belirt.`;

export async function yapayZekaIleAyristir(metin: string, v: VeriSeti): Promise<{ talimatlar: Talimat[]; uyari: string | null }> {
  const apiKey = apiAnahtariGetir();
  if (!apiKey) throw new Error('API anahtarı girilmemiş');
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  // Sadece gerekli, kişisel olmayan bilgiler gönderilir.
  const katalog = {
    gunler: v.okul.gunler.map((g, i) => ({ i, ad: g })),
    dersSaatiSayisi: v.okul.gunlukDersSayisi,
    ogleArasiSuSaattenSonra: v.okul.ogleArasiSonrasi,
    ogretmenler: v.ogretmenler.map((t) => ({ id: t.id, ad: `${t.ad} ${t.soyad}`, brans: t.brans })),
    dersler: v.dersler.filter((d) => v.atamalar.some((a) => a.dersId === d.id)).map((d) => ({ id: d.id, ad: d.ad })),
    subeler: v.siniflar.map((s) => ({ id: s.id, ad: sinifAdi(s) })),
  };

  const yanit = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 8000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SEMA as unknown as Record<string, unknown> } },
    system: [{ type: 'text', text: SISTEM }],
    messages: [{ role: 'user', content: `OKUL VERİSİ:\n${JSON.stringify(katalog)}\n\nMÜDÜRÜN TALİMATI:\n${metin}` }],
  });

  if (yanit.stop_reason === 'refusal') throw new Error('Yapay zekâ bu isteği işleyemedi. Yerel anlama ile deneyin.');
  const metinBlok = yanit.content.find((b) => b.type === 'text');
  if (!metinBlok || metinBlok.type !== 'text') throw new Error('Boş yanıt');
  const veri = JSON.parse(metinBlok.text) as { talimatlar: (Omit<Talimat, 'id' | 'aktif' | 'dersId' | 'sinifId'> & { dersId: string; sinifId: string })[]; anlasilmayan: string };

  const ogrIds = new Set(v.ogretmenler.map((t) => t.id));
  const D = v.okul.gunler.length;
  const H = v.okul.gunlukDersSayisi;
  const talimatlar = veri.talimatlar.map((t) =>
    yeniTalimat({
      ...t,
      ogretmenIds: t.ogretmenIds.filter((id) => ogrIds.has(id)),
      gunler: t.gunler.filter((g) => g >= 0 && g < D),
      saatler: t.saatler.filter((s) => s >= 0 && s < H),
      dersId: v.dersler.some((d) => d.id === t.dersId) ? t.dersId : null,
      sinifId: v.siniflar.some((s) => s.id === t.sinifId) ? t.sinifId : null,
    }),
  );
  return { talimatlar, uyari: veri.anlasilmayan || null };
}

export function hataMetni(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'API anahtarı geçersiz. Ayarlardan kontrol edin.';
  if (e instanceof Anthropic.RateLimitError) return 'Çok fazla istek gönderildi, biraz sonra tekrar deneyin.';
  if (e instanceof Anthropic.APIConnectionError) return 'İnternet bağlantısı yok. Yerel anlama kullanılabilir.';
  if (e instanceof Anthropic.APIError) return `Yapay zekâ hatası (${e.status}): ${e.message}`;
  return (e as Error)?.message ?? String(e);
}

// ---------------------------------------------------------------------------
// Belgeden (PDF / Word / resim) liste çıkarma
// ---------------------------------------------------------------------------
import { ALANLAR, type AktarimTuru } from './aktarim';

const dosyaBase64 = (dosya: File) =>
  new Promise<string>((coz, reddet) => {
    const r = new FileReader();
    r.onload = () => coz(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reddet(r.error);
    r.readAsDataURL(dosya);
  });

const TUR_ACIKLAMA: Record<AktarimTuru, string> = {
  ogretmen: 'okuldaki öğretmen/personel listesi',
  ogrenci: 'öğrenci listesi (şube bilgisiyle)',
  atama: 'ders dağılımı: hangi şubeye hangi dersi hangi öğretmen haftada kaç saat veriyor',
  derslik: 'derslik listesi',
};

/** Belgeyi Claude'a okutup seçilen türde satırlar döndürür (içe aktarma ekranına verilir) */
export async function belgedenAyikla(dosya: File, tur: AktarimTuru): Promise<Record<string, string>[]> {
  const apiKey = apiAnahtariGetir();
  if (!apiKey) throw new Error('API anahtarı girilmemiş');
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const alanlar = ALANLAR[tur];
  const sema = {
    type: 'object',
    additionalProperties: false,
    required: ['satirlar'],
    properties: {
      satirlar: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: alanlar.map((a) => a.anahtar),
          properties: Object.fromEntries(alanlar.map((a) => [a.anahtar, { type: 'string', description: `${a.etiket}; yoksa boş metin` }])),
        },
      },
    },
  };
  const ad = dosya.name.toLowerCase();
  const icerik: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (ad.endsWith('.pdf')) {
    icerik.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: await dosyaBase64(dosya) } });
  } else if (/\.(png|jpe?g|webp|gif)$/.test(ad)) {
    const tip = ad.endsWith('.png') ? 'image/png' : ad.endsWith('.webp') ? 'image/webp' : ad.endsWith('.gif') ? 'image/gif' : 'image/jpeg';
    icerik.push({ type: 'image', source: { type: 'base64', media_type: tip, data: await dosyaBase64(dosya) } });
  } else {
    const { belgeMetni } = await import('./belge');
    icerik.push({ type: 'text', text: `BELGE İÇERİĞİ:\n${(await belgeMetni(dosya)).slice(0, 400000)}` });
  }
  icerik.push({ type: 'text', text: `Bu belge bir Türk okuluna ait ${TUR_ACIKLAMA[tur]}. Belgedeki TÜM kayıtları eksiksiz çıkar. Başlık, sayfa numarası, imza gibi satırları alma. Şube bilgisini "5-A" biçiminde yaz. Ad ve soyad ayrı sütunlardaysa ayrı alanlara, tek sütundaysa adSoyad alanına yaz.` });
  const yanit = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 32000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: sema as unknown as Record<string, unknown> } },
    messages: [{ role: 'user', content: icerik }],
  });
  if (yanit.stop_reason === 'refusal') throw new Error('Yapay zekâ bu belgeyi işleyemedi.');
  if (yanit.stop_reason === 'max_tokens') throw new Error('Belge çok uzun; sayfalara bölerek deneyin.');
  const blok = yanit.content.find((b) => b.type === 'text');
  if (!blok || blok.type !== 'text') throw new Error('Boş yanıt');
  return (JSON.parse(blok.text) as { satirlar: Record<string, string>[] }).satirlar;
}
