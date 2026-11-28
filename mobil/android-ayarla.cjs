// "cap add android" sonrası: okul ağındaki http adreslerine bağlanabilmek için
// açık metin trafiğine izin ver ve uygulama simgesini ayarla.
const fs = require('node:fs');
const path = require('node:path');
const manifest = path.join(__dirname, 'android/app/src/main/AndroidManifest.xml');
let m = fs.readFileSync(manifest, 'utf8');
if (!m.includes('usesCleartextTraffic')) m = m.replace('<application', '<application android:usesCleartextTraffic="true"');
fs.writeFileSync(manifest, m);
// simge: build/icon.png → tüm mipmap klasörlerine
const kaynak = path.join(__dirname, '..', 'build', 'icon.png');
const res = path.join(__dirname, 'android/app/src/main/res');
if (fs.existsSync(kaynak)) {
  for (const d of fs.readdirSync(res).filter((d) => d.startsWith('mipmap-') && !d.includes('anydpi'))) {
    for (const ad of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      const hedef = path.join(res, d, ad);
      if (fs.existsSync(hedef)) fs.copyFileSync(kaynak, hedef);
    }
  }
  // uyarlanabilir simge xml'lerini kaldır (düz png kullanılsın)
  const anydpi = path.join(res, 'mipmap-anydpi-v26');
  if (fs.existsSync(anydpi)) fs.rmSync(anydpi, { recursive: true, force: true });
}
console.log('Android ayarları uygulandı');
