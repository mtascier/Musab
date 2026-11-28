// Okul Ders Programı — masaüstü (Windows/macOS/Linux) uygulaması.
// Açılınca yerel ağ sunucusunu (sunucu.cjs) başlatır; pencere de bu sunucudan
// açılır. Okul ağındaki diğer bilgisayarlar aynı adrese tarayıcıdan girer.
const { app, BrowserWindow, Menu, shell, dialog, clipboard } = require('electron');
const path = require('node:path');
const { baslat } = require('./sunucu.cjs');
const guncelleme = require('./guncelleme.cjs');
const { ipcMain } = require('electron');

const DIST = path.join(__dirname, '..', 'dist');
let sunucuBilgi = null;

function pencereAc() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    title: 'Okul Ders Programı',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#f3f5f9',
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, preload: path.join(__dirname, 'onyukleme.cjs') },
  });
  win.loadURL(`http://127.0.0.1:${sunucuBilgi.port}/`);

  // Dış bağlantılar varsayılan tarayıcıda açılsın
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Uygulama kapanırken yanlışlıkla kapatmaya karşı değil; veriler zaten anında kaydedilir.
  return win;
}

const menu = Menu.buildFromTemplate([
  {
    label: 'Dosya',
    submenu: [
      { label: 'Yazdır…', accelerator: 'CmdOrCtrl+P', click: (_m, w) => w?.webContents.print() },
      { type: 'separator' },
      { label: 'Çıkış', role: 'quit' },
    ],
  },
  {
    label: 'Görünüm',
    submenu: [
      { label: 'Yakınlaştır', role: 'zoomIn', accelerator: 'CmdOrCtrl+=' },
      { label: 'Uzaklaştır', role: 'zoomOut' },
      { label: 'Normal boyut', role: 'resetZoom' },
      { type: 'separator' },
      { label: 'Tam ekran', role: 'togglefullscreen' },
      { label: 'Yenile', role: 'reload' },
    ],
  },
  {
    label: 'Ağ',
    submenu: [
      {
        label: 'Diğer bilgisayarlardan giriş adresi…',
        click: (_m, w) => {
          const liste = (sunucuBilgi?.adresler ?? []).map((a) => a.adres);
          dialog.showMessageBox(w, {
            type: 'info',
            title: 'Ağ adresi',
            message: liste.length ? 'Okul ağındaki diğer bilgisayarlarda tarayıcıya şu adresi yazın:' : 'Bu bilgisayar bir ağa bağlı görünmüyor.',
            detail: liste.join('\n') + '\n\nWindows güvenlik duvarı sorarsa "Özel ağlar" için izin verin.',
            buttons: liste.length ? ['Adresi kopyala', 'Kapat'] : ['Kapat'],
          }).then((r) => { if (liste.length && r.response === 0) clipboard.writeText(liste[0]); });
        },
      },
      { label: 'Veri klasörünü aç', click: () => shell.openPath(path.join(app.getPath('userData'), 'okul-verisi')) },
    ],
  },
  {
    label: 'Yardım',
    submenu: [
      {
        label: 'Hakkında',
        click: (_m, w) => dialog.showMessageBox(w, { type: 'info', title: 'Okul Ders Programı', message: `Okul Ders Programı ${app.getVersion()}`, detail: 'Ders programı, e-Okul aktarımı, nöbet ve görevlendirme.\nVeriler yalnızca bu bilgisayarda saklanır.' }),
      },
      { label: 'Güncellemeleri denetle', click: () => guncelleme.denetle() },
      { label: 'Geliştirici araçları', role: 'toggleDevTools', visible: !app.isPackaged },
    ],
  },
]);

// Aynı anda iki pencere açılıp verilerin karışmasını önle
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });

  app.whenReady().then(async () => {
    const veriKlasoru = path.join(app.getPath('userData'), 'okul-verisi');
    let hata = null;
    for (let port = 4780; port < 4790 && !sunucuBilgi; port++) {
      try { sunucuBilgi = await baslat({ port, veriKlasoru, statikKlasor: DIST, surum: app.getVersion() }); } catch (e) { hata = e; }
    }
    if (!sunucuBilgi) {
      dialog.showErrorBox('Başlatılamadı', 'Uygulama sunucusu başlatılamadı: ' + (hata?.message ?? ''));
      app.quit();
      return;
    }
    Menu.setApplicationMenu(menu);
    guncelleme.baslat();
    ipcMain.handle('klasor:ac', (_e, ad) => shell.openPath(ad === 'veri' ? veriKlasoru : app.getPath('logs')));
    pencereAc();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) pencereAc(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
