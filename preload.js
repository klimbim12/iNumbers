const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  onMenu: (fn) => ipcRenderer.on('menu', (_e, ch) => fn(ch)),
  onOpenProject: (fn) => ipcRenderer.on('openProject', (_e, d) => fn(d)),
  aiStatus: () => ipcRenderer.invoke('ai:status'),
  aiCheck: (prov) => ipcRenderer.invoke('ai:check', prov),
  aiLogin: (prov, switchAccount) => ipcRenderer.invoke('ai:login', prov, !!switchAccount),
  pickCliPath: (prov) => ipcRenderer.invoke('cli:pick', prov),
  resetCliPath: (prov) => ipcRenderer.invoke('cli:reset', prov),
  wsInfo: () => ipcRenderer.invoke('ws:info'),
  pickWorkspace: () => ipcRenderer.invoke('ws:pick'),
  resetWorkspace: () => ipcRenderer.invoke('ws:reset'),
  envInfo: () => ipcRenderer.invoke('env:info'),
  numbersCheck: () => ipcRenderer.invoke('numbers:check'),
  aiSend: (req) => ipcRenderer.invoke('ai:send', req),
  aiCancel: (id) => ipcRenderer.invoke('ai:cancel', id),
  onAiChunk: (fn) => ipcRenderer.on('ai:chunk', (_e, msg) => fn(msg)),
  listLessons: () => ipcRenderer.invoke('store:list'),
  getLesson: (id) => ipcRenderer.invoke('store:get', id),
  saveLesson: (lesson) => ipcRenderer.invoke('store:save', lesson),
  deleteLesson: (id) => ipcRenderer.invoke('store:delete', id),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (s) => ipcRenderer.invoke('settings:set', s),
  htmlToPdf: (html) => ipcRenderer.invoke('pdf:fromHtml', html),
  savePdf: (name, bytes) => ipcRenderer.invoke('file:savePdf', name, bytes),
  openFolder: () => ipcRenderer.invoke('store:openFolder')
});
