// 웹 버전용 window.api — 데스크톱 앱(preload.js)과 같은 모양
// AI: 사용자의 API 키로 Anthropic·OpenAI에 브라우저에서 직접 연결
// 저장: 이 브라우저의 localStorage
(() => {
  const P = 'lss:';
  const read = (k, d) => { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  const write = (k, v) => {
    try { localStorage.setItem(P + k, JSON.stringify(v)); }
    catch (_) { throw new Error('브라우저 저장 공간이 가득 찼어요. “수업 백업 내려받기”로 백업한 뒤 오래된 수업을 지워 주세요.'); }
  };
  const keys = () => read('keys', {});
  let chunkFn = null;
  const ctrls = new Map();

  async function readSSE(res, onEvent) {
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        try { onEvent(JSON.parse(data)); } catch (_) { /* 다음 줄 */ }
      }
    }
  }
  async function errText(res) {
    let msg = `HTTP ${res.status}`;
    try { const j = await res.json(); msg = (j.error && (j.error.message || j.error.type)) || msg; } catch (_) { /* 무시 */ }
    if (res.status === 401) msg += ' — API 키를 확인해 주세요.';
    if (res.status === 429) msg += ' — 사용 한도에 걸렸어요. 잠시 후 다시 시도해 주세요.';
    return msg;
  }

  async function aiSend(req) {
    const k = keys(), ctrl = new AbortController();
    ctrls.set(req.id, ctrl);
    let text = '';
    const push = t => { text += t; if (chunkFn) chunkFn({ id: req.id, text }); };
    try {
      let res;
      if (req.provider === 'codex') {
        if (!k.openai) return { ok: false, error: 'OpenAI API 키가 없어요. 설정에서 넣어 주세요.' };
        const body = { model: req.model || 'chat-latest', stream: true, messages: [{ role: 'system', content: req.system }, { role: 'user', content: req.prompt }] };
        if (req.effort && req.effort !== 'auto') body.reasoning_effort = req.effort;
        res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST', signal: ctrl.signal,
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + k.openai },
          body: JSON.stringify(body)
        });
        if (!res.ok) return { ok: false, error: await errText(res) };
        await readSSE(res, o => { const d = o.choices && o.choices[0] && o.choices[0].delta; if (d && d.content) push(d.content); });
      } else {
        if (!k.anthropic) return { ok: false, error: 'Anthropic API 키가 없어요. 설정에서 넣어 주세요.' };
        let failed = null;
        res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST', signal: ctrl.signal,
          headers: { 'content-type': 'application/json', 'x-api-key': k.anthropic, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
          body: JSON.stringify({ model: req.model || 'claude-sonnet-5-5', max_tokens: 16000, system: req.system, messages: [{ role: 'user', content: req.prompt }], stream: true })
        });
        if (!res.ok) return { ok: false, error: await errText(res) };
        await readSSE(res, o => {
          if (o.type === 'content_block_delta' && o.delta && o.delta.type === 'text_delta') push(o.delta.text);
          if (o.type === 'error') failed = (o.error && o.error.message) || '오류';
        });
        if (failed) return { ok: false, error: failed, text };
      }
      return { ok: true, text };
    } catch (e) {
      if (e.name === 'AbortError') return { ok: false, error: '멈췄어요.', text };
      return { ok: false, error: '연결하지 못했어요: ' + e.message, text };
    } finally { ctrls.delete(req.id); }
  }

  /* 활동지 HTML → A4 PDF (html2canvas + jsPDF) */
  async function htmlToPdf(html) {
    if (!window.html2canvas || !window.jspdf) throw new Error('PDF 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:-12000px;top:0;width:794px;height:1123px;border:0;visibility:hidden';
    document.body.appendChild(f);
    try {
      await new Promise(r => { f.onload = r; f.srcdoc = html; });
      await new Promise(r => setTimeout(r, 250));
      const doc = f.contentDocument;
      const pages = [...doc.querySelectorAll('.page')];
      if (!pages.length) pages.push(doc.body);
      const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
      for (let i = 0; i < pages.length; i++) {
        const c = await window.html2canvas(pages[i], { scale: 2, backgroundColor: '#ffffff', windowWidth: 794, useCORS: false, logging: false });
        if (i) pdf.addPage();
        pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
      }
      return new Uint8Array(pdf.output('arraybuffer'));
    } finally { f.remove(); }
  }
  function download(name, blob) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  window.api = {
    isWeb: true,
    aiStatus: async () => { const k = keys(); return { claude: !!k.anthropic, codex: !!k.openai }; },
    getKeys: async () => keys(),
    setKeys: async k => write('keys', k),
    aiSend,
    // 연결 확인: 키로 모델 목록을 한 번 불러 봄 (요금 없음)
    aiCheck: async prov => {
      const k = keys(), key = prov === 'codex' ? k.openai : k.anthropic;
      if (!key) return { found: false, loggedIn: false, detail: '' };
      try {
        const res = prov === 'codex'
          ? await fetch('https://api.openai.com/v1/models', { headers: { authorization: 'Bearer ' + key } })
          : await fetch('https://api.anthropic.com/v1/models?limit=1', { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } });
        return { found: true, loggedIn: res.ok, detail: res.ok ? '' : await errText(res) };
      } catch (e) { return { found: true, loggedIn: false, detail: '연결하지 못했어요: ' + e.message }; }
    },
    aiCancel: async id => { const c = ctrls.get(id); if (c) c.abort(); return !!c; },
    onAiChunk: fn => { chunkFn = fn; },
    listLessons: async () => read('index', []).sort((a, b) => (b.updated || 0) - (a.updated || 0)),
    getLesson: async id => read('lesson:' + id, null),
    saveLesson: async lesson => {
      lesson.updated = Date.now();
      write('lesson:' + lesson.id, lesson);
      const idx = read('index', []).filter(x => x.id !== lesson.id);
      const last = (lesson.messages || []).slice(-1)[0];
      idx.push({ id: lesson.id, title: lesson.title, updated: lesson.updated, preview: last && last.text ? last.text.slice(0, 60) : '' });
      write('index', idx);
      return lesson.updated;
    },
    deleteLesson: async id => { localStorage.removeItem(P + 'lesson:' + id); write('index', read('index', []).filter(x => x.id !== id)); return true; },
    getSettings: async () => read('settings', {}),
    setSettings: async s => write('settings', s),
    htmlToPdf,
    savePdf: async (name, bytes) => { download(name.replace(/[\\/:*?"<>|]/g, ' ') + '.pdf', new Blob([bytes], { type: 'application/pdf' })); return name + '.pdf'; },
    openFolder: async () => {
      const all = read('index', []).map(x => read('lesson:' + x.id, null)).filter(Boolean);
      download(`수업-백업-${new Date().toISOString().slice(0, 10)}.json`, new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' }));
    }
  };
})();
