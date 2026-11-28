// Masaüstü penceresine güvenli köprü: güncelleme durumu ve işlemleri.
// (Ağdaki diğer bilgisayarların tarayıcılarında bu köprü yoktur.)
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('masaustu', {
  surum: () => ipcRenderer.invoke('surum'),
  guncellemeDurumu: () => ipcRenderer.invoke('guncelleme:durum'),
  guncellemeDenetle: () => ipcRenderer.invoke('guncelleme:denetle'),
  yenidenBaslatKur: () => ipcRenderer.invoke('guncelleme:kur'),
  guncellemeAyarla: (ayar) => ipcRenderer.invoke('guncelleme:ayarla', ayar),
  guncellemeDinle: (fn) => {
    const dinleyici = (_e, durum) => fn(durum);
    ipcRenderer.on('guncelleme:degisti', dinleyici);
    return () => ipcRenderer.removeListener('guncelleme:degisti', dinleyici);
  },
  klasorAc: (ad) => ipcRenderer.invoke('klasor:ac', ad),
});
