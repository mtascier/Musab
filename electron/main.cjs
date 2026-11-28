// Okul Ders Programı — masaüstü (Windows/macOS/Linux) uygulaması.
// Arayüz, dist/ klasöründeki derlenmiş web uygulamasıdır; "app://" adresinden
// sunulur ki veriler (localStorage) kalıcı olsun ve Web Worker çalışsın.
const { app, BrowserWindow, protocol, net, Menu, shell, dialog } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

const DIST = path.join(__dirname, '..', 'dist');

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
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false },
  });
  win.loadURL('app://okul/index.html');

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
    label: 'Yardım',
    submenu: [
      {
        label: 'Hakkında',
        click: (_m, w) => dialog.showMessageBox(w, { type: 'info', title: 'Okul Ders Programı', message: `Okul Ders Programı ${app.getVersion()}`, detail: 'Ders programı, e-Okul aktarımı, nöbet ve görevlendirme.\nVeriler yalnızca bu bilgisayarda saklanır.' }),
      },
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

  app.whenReady().then(() => {
    protocol.handle('app', (req) => {
      const { pathname } = new URL(req.url);
      const dosya = path.normalize(path.join(DIST, decodeURIComponent(pathname)));
      if (!dosya.startsWith(DIST)) return new Response('Yasak', { status: 403 });
      return net.fetch(pathToFileURL(dosya).toString());
    });
    Menu.setApplicationMenu(menu);
    pencereAc();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) pencereAc(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
