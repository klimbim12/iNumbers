// iNumbers — Electron 메인 프로세스
// - Mac에 로그인된 Claude Code(claude) · Codex(codex) CLI를 불러 AI와 대화
// - 수업은 작업 공간 폴더(기본: 문서/iNumbers)/lessons 에 JSON으로 저장
// - 활동지 HTML을 A4 PDF로 인쇄
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const { spawn, execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

/* ---------- PATH: Finder에서 연 앱은 터미널 PATH를 모름 ---------- */
const isWin = process.platform === 'win32';
function fixPath() {
  if (isWin) {
    const extra = [path.join(process.env.APPDATA || '', 'npm'), path.join(os.homedir(), '.local', 'bin')];
    process.env.PATH = [...(process.env.PATH || '').split(';'), ...extra].filter(Boolean).join(';');
    return;
  }
  const extra = [
    path.join(os.homedir(), '.local/bin'), path.join(os.homedir(), '.claude/local'),
    path.join(os.homedir(), '.npm-global/bin'), '/opt/homebrew/bin', '/usr/local/bin'
  ];
  let shellPath = '';
  try {
    const sh = process.env.SHELL || '/bin/zsh';
    shellPath = execFileSync(sh, ['-ilc', 'printf "__P__%s__P__" "$PATH"'], { encoding: 'utf8', timeout: 5000 })
      .split('__P__')[1] || '';
  } catch (_) { /* 무시 */ }
  const parts = [...shellPath.split(':'), ...(process.env.PATH || '').split(':'), ...extra].filter(Boolean);
  process.env.PATH = [...new Set(parts)].join(':');
}
function whichPath(cmd) {
  const exts = isWin ? ['.cmd', '.exe', '.bat', ''] : [''];
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    for (const ext of exts) {
      const p = path.join(dir, cmd + ext);
      try { fs.accessSync(p, isWin ? fs.constants.F_OK : fs.constants.X_OK); if (fs.statSync(p).isFile()) return p; } catch (_) { /* 다음 */ }
    }
  }
  return null;
}
// 설정에서 직접 지정한 실행 파일이 있으면 그것을 씀
function which(cmd) {
  const own = S.cliPaths && S.cliPaths[cmd];
  if (own) { try { if (fs.statSync(own).isFile()) return own; } catch (_) { /* 자동으로 */ } }
  return whichPath(cmd);
}
// 명령 한 번 실행해 결과 모으기
function run(cmd, args, { timeout = 20000, input = null } = {}) {
  return new Promise(resolve => {
    let out = '', err = '', done = false;
    let child;
    try { child = spawn(cmd, args, { cwd: os.homedir(), shell: isWin && /\.(cmd|bat)$/i.test(cmd), windowsHide: true }); }
    catch (e) { resolve({ code: -1, out: '', err: e.message }); return; }
    const t = setTimeout(() => { if (!done) { child.kill('SIGTERM'); err += '\n시간 초과'; } }, timeout);
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('error', e => { done = true; clearTimeout(t); resolve({ code: -1, out, err: e.message }); });
    child.on('close', code => { done = true; clearTimeout(t); resolve({ code, out, err }); });
    if (input != null) child.stdin.end(input); else child.stdin.end();
  });
}

/* ---------- 설정·저장소 ---------- */
// 설정은 앱 데이터 폴더에, 수업은 '작업 공간' 폴더에 저장
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let S = {};
function loadSettings() { try { S = JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) || {}; } catch (_) { S = {}; } }
function saveSettings() { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(S, null, 2)); }
const defaultRoot = () => path.join(app.getPath('documents'), 'iNumbers');
const root = () => S.workspace || defaultRoot();
const lessonsDir = () => path.join(root(), 'lessons');
const safeId = id => String(id).replace(/[^a-zA-Z0-9_-]/g, '');
function ensureDirs() { fs.mkdirSync(lessonsDir(), { recursive: true }); }

ipcMain.handle('store:list', () => {
  ensureDirs();
  return fs.readdirSync(lessonsDir()).filter(f => f.endsWith('.json')).map(f => {
    try {
      const l = JSON.parse(fs.readFileSync(path.join(lessonsDir(), f), 'utf8'));
      return { id: l.id, title: l.title, updated: l.updated, preview: (l.messages || []).slice(-1)[0]?.text?.slice(0, 60) || '' };
    } catch (_) { return null; }
  }).filter(Boolean).sort((a, b) => (b.updated || 0) - (a.updated || 0));
});
ipcMain.handle('store:get', (_e, id) => {
  try { return JSON.parse(fs.readFileSync(path.join(lessonsDir(), safeId(id) + '.json'), 'utf8')); } catch (_) { return null; }
});
ipcMain.handle('store:save', (_e, lesson) => {
  ensureDirs();
  lesson.updated = Date.now();
  const file = path.join(lessonsDir(), safeId(lesson.id) + '.json');
  fs.writeFileSync(file + '.tmp', JSON.stringify(lesson, null, 2));
  fs.renameSync(file + '.tmp', file);
  return lesson.updated;
});
ipcMain.handle('store:delete', (_e, id) => {
  const f = path.join(lessonsDir(), safeId(id) + '.json');
  if (fs.existsSync(f)) fs.renameSync(f, f.replace(/\.json$/, '.deleted.json.bak'));
  return true;
});
ipcMain.handle('store:openFolder', () => { ensureDirs(); shell.openPath(root()); });
ipcMain.handle('settings:get', () => S);
ipcMain.handle('settings:set', (_e, patch) => { S = { ...S, ...patch }; saveSettings(); return S; });

/* ---------- 작업 공간 ---------- */
ipcMain.handle('ws:info', () => ({ path: root(), isDefault: !S.workspace }));
ipcMain.handle('ws:pick', async (e) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: '수업을 저장할 폴더', defaultPath: root(), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  S.workspace = r.filePaths[0]; saveSettings(); ensureDirs();
  return root();
});
ipcMain.handle('ws:reset', () => { delete S.workspace; saveSettings(); ensureDirs(); return root(); });

/* ---------- 실행 환경 ---------- */
ipcMain.handle('env:info', () => ({
  app: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node,
  os: `${os.type()} ${os.release()} (${process.arch})`, platform: process.platform,
  settings: settingsFile(), workspace: root(), path: process.env.PATH
}));

/* ---------- Numbers 도구 ---------- */
ipcMain.handle('numbers:check', () => {
  if (process.platform !== 'darwin') return { platform: process.platform, installed: false };
  const cands = ['/Applications/Numbers.app', path.join(os.homedir(), 'Applications/Numbers.app'), '/System/Applications/Numbers.app'];
  return { platform: 'darwin', installed: cands.some(p => fs.existsSync(p)) };
});
function openSaved(file) {
  if (!S.openAfterSave || !/\.xlsx$/i.test(file)) return;
  if (process.platform === 'darwin') spawn('open', ['-a', 'Numbers', file], { detached: true }).on('error', () => shell.openPath(file));
  else shell.openPath(file);
}

/* ---------- AI (CLI) ---------- */
ipcMain.handle('ai:status', () => ({ claude: !!which('claude'), codex: !!which('codex') }));

// 연결 확인: 실행 파일 찾기 → 버전 → 로그인 상태
ipcMain.handle('ai:check', async (_e, prov) => {
  const name = prov === 'codex' ? 'codex' : 'claude';
  const p = which(name);
  const res = { found: !!p, path: p, own: !!(S.cliPaths && S.cliPaths[name]), version: '', loggedIn: false, detail: '' };
  if (!p) { res.detail = '실행 파일을 찾지 못했어요.'; return remember(prov, res); }
  const v = await run(p, ['--version'], { timeout: 15000 });
  res.version = (v.out || v.err).trim().split('\n')[0].slice(0, 80);
  if (name === 'codex') {
    const r = await run(p, ['login', 'status'], { timeout: 20000 });
    const txt = (r.out + '\n' + r.err).trim();
    res.loggedIn = r.code === 0 && !/not logged in/i.test(txt);
    res.detail = txt.split('\n').filter(Boolean).slice(-1)[0] || '';
  } else {
    const r = await run(p, ['auth', 'status'], { timeout: 20000 });
    let decided = false;
    if (r.code === 0 && r.out.trim()) {
      try {
        const j = JSON.parse(r.out);
        if (typeof j.loggedIn === 'boolean') { res.loggedIn = j.loggedIn; res.detail = [j.email, j.subscriptionType || j.authMethod].filter(Boolean).join(' · '); decided = true; }
      } catch (_) {
        if (/logged in/i.test(r.out) && !/not logged/i.test(r.out)) { res.loggedIn = true; res.detail = r.out.trim().split('\n')[0]; decided = true; }
      }
    }
    if (!decided) {
      // 상태 명령이 없는 버전: 아주 짧은 질문으로 확인
      const t = await run(p, ['-p', '--output-format', 'json', '--max-turns', '1'], { timeout: 90000, input: 'Reply with exactly: ok' });
      try { const j = JSON.parse(t.out); res.loggedIn = !j.is_error; res.detail = res.loggedIn ? '응답 확인됨' : String(j.result || '').slice(0, 200); }
      catch (_) { res.detail = (t.err || t.out).trim().split('\n').slice(-2).join(' ').slice(0, 200); }
    }
  }
  return remember(prov, res);
});
function remember(prov, res) {
  S.lastCheck = { ...(S.lastCheck || {}), [prov]: { loggedIn: res.loggedIn, found: res.found, detail: res.detail, at: Date.now() } };
  saveSettings();
  return res;
}

// 로그인: 터미널을 열어 로그인 명령 실행
ipcMain.handle('ai:login', (_e, prov, switchAccount) => {
  const name = prov === 'codex' ? 'codex' : 'claude';
  const p = which(name);
  if (!p) return { ok: false, error: '실행 파일을 찾지 못했어요. 먼저 설치하거나 경로를 지정해 주세요.' };
  if (isWin) {
    const q = `"${p}"`;
    const cmd = name === 'codex' ? (switchAccount ? `${q} logout & ${q} login` : `${q} login`) : `${q} /login`;
    spawn(`start "" cmd /k ${cmd}`, { shell: true, detached: true });
  } else {
    const q = `'${p.replace(/'/g, `'\\''`)}'`;
    const cmd = name === 'codex' ? (switchAccount ? `${q} logout; ${q} login` : `${q} login`) : `${q} /login`;
    const as = cmd.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    spawn('osascript', ['-e', `tell application "Terminal" to do script "${as}"`, '-e', 'tell application "Terminal" to activate']);
  }
  return { ok: true };
});
ipcMain.handle('cli:pick', async (e, prov) => {
  const name = prov === 'codex' ? 'codex' : 'claude';
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: `${name} 실행 파일 고르기`, properties: ['openFile', 'showHiddenFiles'] });
  if (r.canceled || !r.filePaths[0]) return null;
  S.cliPaths = { ...(S.cliPaths || {}), [name]: r.filePaths[0] }; saveSettings();
  return r.filePaths[0];
});
ipcMain.handle('cli:reset', (_e, prov) => {
  const name = prov === 'codex' ? 'codex' : 'claude';
  if (S.cliPaths) delete S.cliPaths[name];
  saveSettings();
  return which(name);
});

const running = new Map();
const workDir = () => { const d = path.join(os.tmpdir(), 'sheet-studio-ai'); fs.mkdirSync(d, { recursive: true }); return d; };

ipcMain.handle('ai:send', (e, req) => new Promise(resolve => {
  // req: { id, provider: 'claude'|'codex', model, effort, system, prompt }
  const send = (msg) => { if (!e.sender.isDestroyed()) e.sender.send('ai:chunk', { id: req.id, ...msg }); };
  // 시스템 안내는 표준입력으로 보냄 (Windows 셸에서 긴 인자가 깨지지 않게)
  const safeArg = s => String(s).replace(/[^\w.\-:/]/g, '');
  let cmd, args;
  const input = `${req.system}\n\n---\n\n${req.prompt}`;
  if (req.provider === 'codex') {
    cmd = which('codex');
    args = ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'read-only'];
    if (req.model) args.push('-m', safeArg(req.model));
    if (req.effort && req.effort !== 'auto') args.push('-c', `model_reasoning_effort=${safeArg(req.effort)}`);
    args.push('-');
  } else {
    cmd = which('claude');
    args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
      '--disallowedTools', 'Bash,Edit,Write,NotebookEdit,MultiEdit'];
    if (req.model) args.push('--model', safeArg(req.model));
  }
  if (!cmd) {
    const name = req.provider === 'codex' ? 'Codex(ChatGPT)' : 'Claude Code';
    resolve({ ok: false, error: `${name} CLI를 찾지 못했어요. 터미널에서 설치하고 로그인한 뒤 앱을 다시 열어 주세요.` });
    return;
  }
  const env = { ...process.env };
  if (req.provider !== 'codex' && req.effort && req.effort !== 'auto') {
    env.MAX_THINKING_TOKENS = { low: '4000', medium: '12000', high: '32000' }[req.effort] || '';
  }
  const child = spawn(cmd, args, { cwd: workDir(), env, shell: isWin && /\.(cmd|bat)$/i.test(cmd), windowsHide: true });
  running.set(req.id, child);
  let buf = '', full = '', err = '', finalText = null, failed = null;
  child.stdout.on('data', d => {
    buf += d.toString('utf8');
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let o; try { o = JSON.parse(line); } catch (_) { continue; }
      if (req.provider === 'codex') {
        const it = o.item || o.msg;
        if (o.type === 'item.completed' && it && /agent_message|assistant_message/.test(it.type || it.item_type || '') && it.text) {
          full += (full ? '\n\n' : '') + it.text; send({ text: full });
        } else if (o.type === 'turn.failed' || o.type === 'error') {
          failed = (o.error && o.error.message) || o.message || '알 수 없는 오류';
        }
      } else {
        if (o.type === 'stream_event' && o.event && o.event.type === 'content_block_delta' && o.event.delta && o.event.delta.type === 'text_delta') {
          full += o.event.delta.text; send({ text: full });
        } else if (o.type === 'assistant' && o.message && Array.isArray(o.message.content) && !full) {
          const t = o.message.content.filter(c => c.type === 'text').map(c => c.text).join('');
          if (t) { full = t; send({ text: full }); }
        } else if (o.type === 'result') {
          if (o.is_error) failed = o.result || o.subtype; else finalText = o.result;
        }
      }
    }
  });
  child.stderr.on('data', d => { err += d.toString('utf8'); if (err.length > 8000) err = err.slice(-8000); });
  child.on('error', ex => { running.delete(req.id); resolve({ ok: false, error: ex.message }); });
  child.on('close', code => {
    running.delete(req.id);
    const text = finalText != null && finalText.length >= full.length ? finalText : full;
    if (failed || (code !== 0 && !text)) {
      let msg = failed || err.trim().split('\n').slice(-3).join('\n') || `종료 코드 ${code}`;
      if (/login|log in|auth|unauthori|credential/i.test(msg)) msg += '\n터미널에서 로그인 상태를 확인해 주세요 (claude: /login, codex: codex login).';
      resolve({ ok: false, error: msg, text });
    } else resolve({ ok: true, text });
  });
  child.stdin.write(input);
  child.stdin.end();
}));
ipcMain.handle('ai:cancel', (_e, id) => { const c = running.get(id); if (c) c.kill('SIGTERM'); return !!c; });

/* ---------- 활동지 HTML → A4 PDF ---------- */
ipcMain.handle('pdf:fromHtml', async (_e, html) => {
  const win = new BrowserWindow({ show: false, width: 800, height: 1131, webPreferences: { javascript: false, sandbox: true } });
  try {
    const file = path.join(workDir(), `sheet-${Date.now()}.html`);
    fs.writeFileSync(file, html);
    await win.loadFile(file);
    await new Promise(r => setTimeout(r, 300)); // 웹폰트·이미지 그리기 여유
    const pdf = await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, pageSize: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 } });
    fs.unlink(file, () => {});
    return new Uint8Array(pdf);
  } finally { win.destroy(); }
});
ipcMain.handle('file:savePdf', async (e, name, bytes) => {
  const { canceled, filePath } = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), {
    defaultPath: path.join(app.getPath('documents'), name.replace(/[\\/:*?"<>|]/g, ' ') + '.pdf'),
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (canceled || !filePath) return false;
  fs.writeFileSync(filePath, Buffer.from(bytes));
  return filePath;
});

/* ---------- 창 ---------- */
function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1000, minHeight: 680,
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 18 } } : { autoHideMenuBar: true }),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // 시트 배치에서 저장한 .xlsx를 Numbers(또는 기본 앱)로 바로 열기
  win.webContents.session.on('will-download', (_e, item) => {
    item.once('done', (_ev, state) => { if (state === 'completed') openSaved(item.getSavePath()); });
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || url === '') return { action: 'allow', overrideBrowserWindowOptions: { width: 860, height: 1100, webPreferences: { javascript: false } } };
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}
/* ---------- 메뉴: 되돌리기·앞으로는 화면으로 보내 직접 처리 ---------- */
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
  const send = ch => () => { const w = BrowserWindow.getFocusedWindow(); if (w) w.webContents.send('menu', ch); };
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ label: app.name, submenu: [{ role: 'about', label: '정보' }, { type: 'separator' }, { role: 'hide', label: '가리기' }, { role: 'hideOthers', label: '기타 가리기' }, { type: 'separator' }, { role: 'quit', label: '종료' }] }] : []),
    { label: '파일', submenu: [
      { label: '프로젝트 열기…', accelerator: 'CmdOrCtrl+O', click: openProjectFromMenu },
      { label: '프로젝트 저장', accelerator: 'CmdOrCtrl+S', click: send('saveProject') },
      ...(isMac ? [] : [{ type: 'separator' }, { role: 'quit', label: '끝내기' }])
    ] },
    { label: '편집', submenu: [
      { label: '되돌리기', accelerator: 'CmdOrCtrl+Z', click: send('undo') },
      { label: '앞으로', accelerator: isMac ? 'Shift+Cmd+Z' : 'Ctrl+Y', click: send('redo') },
      ...(isMac ? [] : [{ label: '앞으로', accelerator: 'Ctrl+Shift+Z', click: send('redo'), visible: false }]),
      { type: 'separator' },
      { role: 'cut', label: '오려두기' }, { role: 'copy', label: '복사하기' }, { role: 'paste', label: '붙여넣기' },
      { role: 'selectAll', label: '모두 선택' }
    ] },
    { label: '보기', submenu: [{ role: 'reload', label: '새로 고침' }, { role: 'toggleDevTools', label: '개발자 도구' }, { type: 'separator' }, { role: 'resetZoom', label: '실제 크기' }, { role: 'zoomIn', label: '확대' }, { role: 'zoomOut', label: '축소' }, { type: 'separator' }, { role: 'togglefullscreen', label: '전체 화면' }] },
    { label: '윈도우', submenu: [{ role: 'minimize', label: '최소화' }, { role: 'close', label: '닫기' }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
app.whenReady().then(() => { loadSettings(); fixPath(); ensureDirs(); buildMenu(); createWindow(); });
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
