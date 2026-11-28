import { useState } from 'react';
import { PlayCircle } from 'lucide-react';
import { VIDEOLAR, type Video } from '../data/rehber';
import { VideoOynatici } from '../components/Rehber';

const SSS: [string, string][] = [
  ['Diğer bilgisayarlardan nasıl girilir?', 'Program kurulu bilgisayar açık ve program çalışırken, okul ağındaki başka bir bilgisayarda tarayıcıya Yönetim → Ağ bağlantısı bölümünde yazan adresi (ör. http://192.168.1.20:4780) yazın. Her kişi kendi kullanıcı adı ve şifresiyle girer. Windows güvenlik duvarı sorarsa "Özel ağlar" için izin verin.'],
  ['Kullanıcıları kim ekler?', 'İlk açılışta oluşturulan yönetici (müdür) hesabı, Yönetim → Kullanıcılar bölümünden müdür yardımcısı ve öğretmen hesapları açar, şifre sıfırlar, hesabı kapatır. Kim ne zaman girdi, ne yaptı İşlem kaydında görünür.'],
  ['Verilerim nerede, yedek alınıyor mu?', 'Veriler programın kurulu olduğu bilgisayarda tutulur ve her gün kendiliğinden yedeklenir (son 60 gün). Yönetim → Yedekler bölümünden önceki bir güne dönülebilir. Ayrıca Dosyadan Veri Al ekranından elle yedek dosyası alınabilir.'],
  ["e-Okul'dan dosya indiremiyorum.", "Bazı bilgisayarlarda e-Okul'un ders dağıtım dosyası inmeyebilir. O zaman e-Okul veya MEBBİS'teki listeleri PDF, Word ya da Excel olarak kaydedip 'Dosyadan Veri Al' ekranından yükleyin; sayfadaki tabloyu kopyalayıp yapıştırmak da olur. Taranmış (resim) belgeler için yapay zekâ ile okuma seçeneği vardır."],
  ["e-Okul'a otomatik bağlanıyor mu?", "Hayır. e-Okul'un dışarıya açık bir bağlantı servisi yoktur ve şifrenizle otomatik giriş yapmak güvenlik ve MEB kuralları açısından uygun değildir. Ders programı e-Okul'un kendi yükleme ekranından tek dosyayla gönderilir; devamsızlıklar için e-Okul'a giriş listesi hazırlanır."],
  ['Yazarak neler yapabilirim?', 'Ders taşıma ve yer değiştirme ("5-A pazartesi 3. saat ile salı 5. saati değiştir"), zil saatleri, günlük ders sayısı, öğretmen/şube ekleme, bir dersi başka öğretmene verme, haftalık saat değiştirme, nöbet yazma, kurallar ("Ahmet Bey cuma gelmesin", "iki öğretmen beraber gelsin") ve programı yeniden oluşturma. Uygulama önce ne yapacağını gösterir, siz onaylarsınız.'],
  ['Yoklamayı öğretmenler alabilir mi?', 'Evet. Öğretmen hesabıyla giren öğretmen, kendi o günkü derslerini görür ve yoklamayı telefon, tablet ya da bilgisayardan alır. İdare tüm şubelerin günlük özetini görür, velilere mesaj gönderir ve e-Okul giriş listesini yazdırır.'],
  ['Velilere SMS nasıl gönderilir?', 'Okulun bir SMS firmasıyla (şu an Netgsm) anlaşması ve bilgilerin Yönetim → SMS ayarlarına girilmesi gerekir. SMS ayarı yoksa mesajlar WhatsApp bağlantılarıyla tek tek veya Excel listesi olarak gönderilebilir. Yoklama ekranında "gelmeyenlerin velilerine otomatik SMS" seçeneği açılabilir.'],
  ['Program çakışma yapar mı?', 'Hayır. Bir öğretmen veya şube aynı saatte iki yerde olamaz; laboratuvar ve spor salonu aynı anda tek şubeye verilir. Elle taşırken çakışma olacaksa uygulama uyarır.'],
  ['Yanlışlıkla bir şeyi değiştirdim.', 'Üst bardaki geri al (↶) düğmesine basın veya Ctrl+Z yapın. Daha eskiye dönmek için Yönetim → Yedekler.'],
  ['PDF nasıl alırım?', 'İlgili ekranda "Yazdır" deyin, yazıcı olarak "PDF olarak kaydet" seçin.'],
];

export default function Yardim() {
  const [video, setVideo] = useState<Video | null>(null);
  return (
    <>
      <div className="kart">
        <h2>Videolu anlatımlar</h2>
        <p className="soluk">Her video bir dakika civarındadır. İzlemek için tıklayın.</p>
        <div className="izgara" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {VIDEOLAR.map((v) => (
            <div key={v.id} className="video-kart" onClick={() => setVideo(v)}>
              <div className="onizleme"><PlayCircle size={48} /></div>
              <div className="bilgi-alan"><b>{v.baslik}</b><div className="soluk" style={{ fontSize: 13.5 }}>{v.aciklama} · {v.sure}</div></div>
            </div>
          ))}
        </div>
      </div>
      <div className="kart">
        <h2>Sık sorulan sorular</h2>
        {SSS.map(([s, c]) => (
          <details key={s} style={{ borderBottom: '1px solid #eceff3', padding: '10px 0' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{s}</summary>
            <p style={{ margin: '8px 0 0' }}>{c}</p>
          </details>
        ))}
      </div>
      <div className="kart">
        <h2>Kısayollar</h2>
        <ul style={{ margin: 0 }}>
          <li><b>Ctrl+Z</b>: geri al · <b>Ctrl+Y</b>: yinele</li>
          <li>Talimat kutusunda <b>Ctrl+Enter</b>: anla</li>
          <li>Programda bir dersi <b>sürükleyip bırakın</b>: yerini değiştirir ve kilitler</li>
        </ul>
      </div>
      {video && <VideoOynatici video={video} kapat={() => setVideo(null)} />}
    </>
  );
}
