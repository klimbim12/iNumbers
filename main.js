// iNumbers — Electron 메인 프로세스
// 교과서 PDF 페이지를 시트 칸에 배치해 Numbers용 .xlsx로 저장하는 앱
const { app, BrowserWindow, dialog, shell, Menu, ipcMain } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

/* ---------- 메뉴 메시지를 화면으로 ---------- */
function sendToFocused(ch) {
  const w = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
  if (w) w.webContents.send('menu', ch);
}

// 메뉴에서 연 프로젝트 파일은 여기서 읽어 화면으로 보냄
async function openProjectFromMenu() {
  const w = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
  if (!w) return;
  const r = await dialog.showOpenDialog(w, { title: '프로젝트 열기', filters: [{ name: 'iNumbers 프로젝트', extensions: ['inumbers'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return;
  const buf = fs.readFileSync(r.filePaths[0]);
  w.webContents.send('openProject', { name: path.basename(r.filePaths[0]), bytes: new Uint8Array(buf) });
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ label: app.name, submenu: [{ role: 'about', label: 'iNumbers 정보' }, { type: 'separator' }, { role: 'hide', label: '가리기' }, { role: 'hideOthers', label: '기타 가리기' }, { type: 'separator' }, { role: 'quit', label: '종료' }] }] : []),
    { label: '파일', submenu: [
      { label: '프로젝트 열기…', accelerator: 'CmdOrCtrl+O', click: openProjectFromMenu },
      { label: '프로젝트 저장', accelerator: 'CmdOrCtrl+S', click: () => sendToFocused('saveProject') },
      ...(isMac ? [] : [{ type: 'separator' }, { role: 'quit', label: '끝내기' }])
    ] },
    { label: '편집', submenu: [
      { label: '되돌리기', accelerator: 'CmdOrCtrl+Z', click: () => sendToFocused('undo') },
      { label: '앞으로', accelerator: isMac ? 'Shift+Cmd+Z' : 'Ctrl+Y', click: () => sendToFocused('redo') },
      ...(isMac ? [] : [{ label: '앞으로', accelerator: 'Ctrl+Shift+Z', click: () => sendToFocused('redo'), visible: false }]),
      { type: 'separator' },
      { role: 'cut', label: '오려두기' }, { role: 'copy', label: '복사하기' }, { role: 'paste', label: '붙여넣기' },
      { role: 'selectAll', label: '모두 선택' }
    ] },
    { label: '보기', submenu: [{ role: 'reload', label: '새로 고침' }, { role: 'toggleDevTools', label: '개발자 도구' }, { type: 'separator' }, { role: 'resetZoom', label: '실제 크기' }, { role: 'zoomIn', label: '확대' }, { role: 'zoomOut', label: '축소' }, { type: 'separator' }, { role: 'togglefullscreen', label: '전체 화면' }] },
    { label: '윈도우', submenu: [{ role: 'minimize', label: '최소화' }, { role: 'close', label: '닫기' }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- Numbers로 만들기 (맥) ----------
   .numbers는 Apple 고유 형식이라 직접 만들 수 없어서,
   만든 .xlsx를 Numbers 앱으로 열고 .numbers로 저장하게 시킴 (AppleScript) */
const NUMBERS_SCRIPT = [
  'on run argv',
  'set inFile to POSIX file (item 1 of argv)',
  'set outFile to POSIX file (item 2 of argv)',
  'tell application "Numbers"',
  'activate',
  'set d to open inFile',
  'delay 0.5',
  'save d in outFile',
  'end tell',
  'end run'
];
ipcMain.handle('numbers:save', async (e, name, bytes) => {
  if (process.platform !== 'darwin') return { ok: false, error: 'Numbers로 만들기는 맥에서만 돼요.' };
  const w = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showSaveDialog(w, {
    title: 'Numbers 파일로 저장',
    defaultPath: path.join(app.getPath('documents'), String(name || '무제') + '.numbers'),
    filters: [{ name: 'Numbers', extensions: ['numbers'] }]
  });
  if (r.canceled || !r.filePath) return { canceled: true };
  let out = r.filePath;
  if (!/\.numbers$/i.test(out)) out += '.numbers';
  const tmp = path.join(os.tmpdir(), `inumbers-${Date.now()}.xlsx`);
  fs.writeFileSync(tmp, Buffer.from(bytes));
  try { fs.rmSync(out, { recursive: true, force: true }); } catch (_) { /* 없으면 그만 */ }
  const args = [];
  NUMBERS_SCRIPT.forEach(l => args.push('-e', l));
  args.push(tmp, out);
  return await new Promise(resolve => {
    execFile('osascript', args, { timeout: 180000 }, (err, _stdout, stderr) => {
      setTimeout(() => fs.unlink(tmp, () => {}), 5000);
      if (!err) { resolve({ ok: true, path: out }); return; }
      const msg = String(stderr || err.message || '');
      if (/-1743|not authori[sz]ed|허용되지/i.test(msg)) resolve({ ok: false, error: 'iNumbers가 Numbers를 제어하도록 허용해 주세요. 시스템 설정 → 개인정보 보호 및 보안 → 자동화 → iNumbers → Numbers 켜기.' });
      else if (/-1728|-600|-10814|can.t get application|찾을 수 없/i.test(msg)) resolve({ ok: false, error: 'Numbers 앱을 찾지 못했어요. App Store에서 Numbers를 설치해 주세요.' });
      else if (err.killed) resolve({ ok: false, error: '시간이 너무 오래 걸려 멈췄어요. 페이지 수를 줄여 다시 해 보세요.' });
      else resolve({ ok: false, error: msg.trim().split('\n').slice(-1)[0] || '알 수 없는 오류' });
    });
  });
});

/* ---------- 창 ---------- */
function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1000, minHeight: 640,
    title: 'iNumbers',
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => { buildMenu(); createWindow(); });
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
