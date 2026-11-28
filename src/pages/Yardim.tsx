import { useState } from 'react';
import { PlayCircle } from 'lucide-react';
import { VIDEOLAR, type Video } from '../data/rehber';
import { VideoOynatici } from '../components/Rehber';

const SSS: [string, string][] = [
  ['Verilerim nerede saklanıyor?', 'Tüm bilgiler sadece bu bilgisayardaki tarayıcıda saklanır, hiçbir sunucuya gönderilmez. Başka bilgisayara geçmek veya güvence için "e-Okul / Excel Aktarımı" ekranından "Yedek Al" yapın.'],
  ['İnternet olmadan çalışır mı?', 'Evet. Uygulama bir kez açıldıktan sonra internetsiz çalışır. Tarayıcının adres çubuğundaki "Yükle" simgesiyle masaüstüne uygulama olarak da kurabilirsiniz.'],
  ['e-Okul\'a otomatik bağlanıyor mu?', 'Hayır; e-Okul\'un dışarıya açık bir bağlantı servisi yoktur ve şifrenizle otomatik giriş yapmak güvenlik ve MEB kuralları açısından uygun değildir. Bunun yerine e-Okul\'un kendi "Haftalık Ders Dağıtım Programı Verileri İndir" dosyası kullanılır ve sonuç yine e-Okul\'un yükleme ekranından geri gönderilir.'],
  ['Program çakışma yapar mı?', 'Hayır. Bir öğretmen veya sınıf aynı saatte iki yerde olamaz; laboratuvar ve spor salonu gibi yerler aynı anda tek sınıfa verilir. Siz elle sürüklerken bir çakışma oluşacaksa uygulama sizi uyarır.'],
  ['Bir öğretmeni belli saatlerde boş bırakmak istiyorum.', '"Talimat Ver" ekranına örneğin "Ahmet Yılmaz salı ilk iki saat boş olsun" yazın. Ya da Öğretmenler ekranında takvim düğmesinden saatleri işaretleyin.'],
  ['İki öğretmen aynı arabayla geliyor.', '"Talimat Ver" ekranına "Ayşe Kaya ile Mehmet Demir beraber gidip geliyorlar" yazın. İkisi aynı günlerde gelip aynı saatte çıkacak şekilde ayarlanır.'],
  ['Programın bir kısmını beğendim, gerisini yeniden yapsın.', 'Beğendiğiniz dersleri tıklayıp "Kilitle" deyin (veya sürükleyip bırakın, otomatik kilitlenir). Sonra "Programı Oluştur" deyin; kilitli dersler yerinde kalır.'],
  ['Yanlışlıkla bir şeyi sildim.', 'Sağ üstteki geri al (↶) düğmesine basın veya Ctrl+Z yapın.'],
  ['PDF nasıl alırım?', 'Programı açıp "Yazdır" deyin, yazıcı olarak "PDF olarak kaydet" seçin.'],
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
