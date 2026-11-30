const { contextBridge, ipcRenderer } = require('electron');

// 시트 배치 화면이 앱 메뉴(파일·편집)와 주고받는 통로
contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  onMenu: (fn) => ipcRenderer.on('menu', (_e, ch) => fn(ch)),
  onOpenProject: (fn) => ipcRenderer.on('openProject', (_e, d) => fn(d)),
  saveAsNumbers: (name, bytes) => ipcRenderer.invoke('numbers:save', name, bytes)
});
