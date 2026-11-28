/**
 * Otomatik güncelleme.
 * Varsayılan kaynak GitHub Sürümler sayfasıdır (electron-builder "publish" ayarı).
 * Kullanıcı Yönetim → Güncelleme bölümünden kendi güncelleme sunucusunun adresini
 * girebilir; o adreste electron-builder'ın ürettiği latest.yml ve kurulum dosyası
 * bulunmalıdır ("generic" sağlayıcı).
 */
const { app, ipcMain, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); } catch { /* geliştirme ortamında olmayabilir */ }

const ayarDosyasi = () => path.join(app.getPath('userData'), 'guncelleme.json');
const ayarOku = () => { try { return JSON.parse(fs.readFileSync(ayarDosyasi(), 'utf8')); } catch { return { otomatik: true, adres: '' }; } };
const ayarYaz = (a) => fs.writeFileSync(ayarDosyasi(), JSON.stringify(a));

let durum = { asama: 'bekliyor', mesaj: '', yeniSurum: null, notlar: '', yuzde: 0, sonDenetim: null };
const bildir = (yeni) => {
  durum = { ...durum, ...yeni };
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('guncelleme:degisti', durum);
};

function kaynakAyarla() {
  if (!autoUpdater) return;
  const a = ayarOku();
  if (a.adres) autoUpdater.setFeedURL({ provider: 'generic', url: a.adres });
}

async function denetle() {
  if (!autoUpdater || !app.isPackaged) { bildir({ asama: 'yok', mesaj: 'Güncelleme yalnızca kurulu programda çalışır.' }); return durum; }
  try {
    kaynakAyarla();
    bildir({ asama: 'denetleniyor', mesaj: 'Güncelleme denetleniyor…', sonDenetim: new Date().toISOString() });
    await autoUpdater.checkForUpdates();
  } catch (e) {
    bildir({ asama: 'hata', mesaj: 'Güncelleme denetlenemedi: ' + (e?.message ?? e) });
  }
  return durum;
}

function baslat() {
  ipcMain.handle('surum', () => app.getVersion());
  ipcMain.handle('guncelleme:durum', () => ({ ...durum, ayar: ayarOku(), surum: app.getVersion() }));
  ipcMain.handle('guncelleme:denetle', () => denetle());
  ipcMain.handle('guncelleme:kur', () => { if (autoUpdater && durum.asama === 'hazir') autoUpdater.quitAndInstall(false, true); });
  ipcMain.handle('guncelleme:ayarla', (_e, a) => { ayarYaz({ ...ayarOku(), ...a }); kaynakAyarla(); return ayarOku(); });

  if (!autoUpdater) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', (i) => bildir({ asama: 'indiriliyor', yeniSurum: i.version, notlar: typeof i.releaseNotes === 'string' ? i.releaseNotes : '', mesaj: `Yeni sürüm ${i.version} indiriliyor…` }));
  autoUpdater.on('update-not-available', () => bildir({ asama: 'guncel', mesaj: 'Program güncel.' }));
  autoUpdater.on('download-progress', (p) => bildir({ yuzde: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', (i) => bildir({ asama: 'hazir', yeniSurum: i.version, mesaj: `Sürüm ${i.version} hazır. Program kapanınca ya da "Şimdi yeniden başlat" ile kurulur.` }));
  autoUpdater.on('error', (e) => bildir({ asama: 'hata', mesaj: 'Güncelleme hatası: ' + (e?.message ?? e) }));

  // Açılıştan 30 sn sonra ve her 6 saatte bir denetle
  if (ayarOku().otomatik !== false) {
    setTimeout(denetle, 30 * 1000);
    setInterval(denetle, 6 * 60 * 60 * 1000);
  }
}

module.exports = { baslat, denetle };
