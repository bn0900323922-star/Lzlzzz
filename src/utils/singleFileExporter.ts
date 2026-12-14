import { AppState } from '../types';

function escapeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj).replace(/<\//g, '<\\/');
}

function escapeHtmlServer(str: unknown): string {
  return String(str ?? '').replace(/[&<>"']/g, (m) => {
    switch (m) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return m;
    }
  });
}

export function generateSingleFileHtml(state: AppState): string {
  const embeddedState = escapeJsonForScript(state);
  const safeCharTitle = escapeHtmlServer(
    state.characters.find((c) => c.id === state.activeCharacterId)?.name || '角色'
  );

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<title>小手机 · ${safeCharTitle}终端</title>
<style>
  :root {
    --bg: #f5f4f0;
    --surface: #ffffff;
    --ink: #1c1917;
    --muted: #78716c;
    --border: rgba(28, 25, 23, 0.1);
    --accent: #059669;
    --wechat-me: #eaf8c6;
  }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  html, body { margin: 0; padding: 0; height: 100%; background: #1c1917; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "PingFang SC", "Hiragino Sans GB", sans-serif; font-weight: 600; -webkit-font-smoothing: antialiased; color: var(--ink); }
  .shell { max-width: 430px; height: 100dvh; margin: 0 auto; position: relative; overflow: hidden; background: var(--bg); display: flex; flex-direction: column; }
  .hidden { display: none !important; }
  .statusbar { height: 34px; padding: 0 18px; display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; z-index: 20; flex-shrink: 0; }
  .lockscreen { position: absolute; inset: 0; z-index: 40; display: flex; flex-direction: column; justify-content: space-between; padding: 52px 24px 36px; color: #fff; cursor: pointer; background-size: cover; background-position: center; }
  .lock-scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(15,23,42,0.52) 0%, rgba(15,23,42,0.28) 50%, rgba(15,23,42,0.72) 100%); z-index: 0; }
  .lock-top, .lock-bottom { position: relative; z-index: 2; text-align: center; }
  .lock-time { font-size: 64px; font-weight: 700; letter-spacing: -0.03em; line-height: 1; font-variant-numeric: tabular-nums; }
  .lock-date { margin-top: 8px; font-size: 15px; opacity: 0.9; }
  .lock-quote { margin: 20px auto 0; max-width: 300px; font-size: 14px; line-height: 1.55; opacity: 0.92; background: rgba(255,255,255,0.12); backdrop-filter: blur(10px); padding: 10px 16px; border-radius: 16px; }
  .desktop { flex: 1; display: flex; flex-direction: column; justify-content: space-between; padding: 14px 18px 20px; background-size: cover; background-position: center; position: relative; overflow-y: auto; }
  .widget { background: rgba(255,255,255,0.88); backdrop-filter: blur(14px); border: 1px solid var(--border); border-radius: 20px; padding: 14px; display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
  .avatar { width: 46px; height: 46px; border-radius: 14px; object-fit: cover; background: #e7e5e4; flex-shrink: 0; }
  .grid { display: grid; gap: 16px 14px; grid-template-columns: repeat(3, 1fr); }
  .app-tile { background: none; border: none; padding: 6px 4px; display: flex; flex-direction: column; align-items: center; gap: 7px; cursor: pointer; color: var(--ink); }
  .app-icon { width: 56px; height: 56px; border-radius: 16px; background: rgba(255,255,255,0.92); border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 700; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
  .app-name { font-size: 12px; font-weight: 500; text-shadow: 0 1px 2px rgba(255,255,255,0.85); }
  .footer-note { text-align: center; font-size: 12px; color: #44403c; padding: 10px 8px 4px; opacity: 0.85; }
  .app-view { flex: 1; display: flex; flex-direction: column; background: var(--bg); overflow: hidden; }
  .topbar { height: 50px; padding: 0 12px; background: rgba(255,255,255,0.94); border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
  .btn { border: 1px solid var(--border); background: #fff; color: var(--ink); border-radius: 10px; padding: 7px 12px; font-size: 13px; font-weight: 500; cursor: pointer; }
  .btn-primary { background: #1c1917; color: #fff; border-color: #1c1917; }
  .scroll-body { flex: 1; overflow-y: auto; padding: 14px; }
  .card { background: #fff; border: 1px solid var(--border); border-radius: 16px; padding: 14px; margin-bottom: 12px; }
  .field-label { display: block; font-size: 12px; font-weight: 600; color: var(--muted); margin: 10px 0 5px; }
  input, textarea, select { width: 100%; font: inherit; font-size: 14px; padding: 9px 11px; border-radius: 10px; border: 1px solid rgba(28,25,23,0.16); background: #fafaf9; color: var(--ink); }
  textarea { min-height: 78px; resize: vertical; }
  .chat-list { flex: 1; overflow-y: auto; padding: 14px 12px; background: #ededed; display: flex; flex-direction: column; gap: 10px; }
  .bubble-row { display: flex; align-items: flex-start; gap: 8px; }
  .bubble-row.me { flex-direction: row-reverse; }
  .bubble { max-width: 74%; padding: 10px 16px; border-radius: 22px; font-size: 14px; font-weight: 600; line-height: 1.5; white-space: pre-wrap; word-break: break-word; box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
  .bubble.them { background: #fff; }
  .bubble.me { background: var(--wechat-me); }
  .composer { padding: 10px; background: #f7f7f7; border-top: 1px solid var(--border); display: flex; gap: 8px; align-items: flex-end; }
  .composer textarea { min-height: 40px; max-height: 100px; background: #fff; }
</style>
</head>
<body>
<div class="shell" id="app"></div>
<script>
(function() {
  var STORAGE_KEY = 'xiaoshouji_standalone_v5';
  var DEFAULT_DATA = ${embeddedState};
  var state;
  try {
    var saved = localStorage.getItem(STORAGE_KEY);
    state = saved ? Object.assign({}, DEFAULT_DATA, JSON.parse(saved)) : JSON.parse(JSON.stringify(DEFAULT_DATA));
  } catch (e) {
    state = JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  var view = 'lock'; // 'lock' | 'home' | 'chat' | 'character' | 'worldbook' | 'memory' | 'engine' | 'backup'
  var draftMsg = '';
  var endpointUrl = localStorage.getItem('xiaoshouji_endpoint_url') || '';
  var endpointModel = localStorage.getItem('xiaoshouji_endpoint_model') || 'gpt-4o-mini';
  var busy = false;

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function activeChar() {
    return state.characters.find(function(c) { return c.id === state.activeCharacterId; }) || state.characters[0];
  }
  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, function(m) {
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[m];
    });
  }
  function isSafeAssetUrl(val) {
    var s = String(val || '').trim();
    if (!s) return false;
    if (/^(?:https?:\/\/|\/(?!\/)|\.\/)/i.test(s)) return true;
    if (/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=]+$/i.test(s)) return true;
    return false;
  }
  function bgStyle(val) {
    if (!val) return '';
    var s = String(val).trim();
    if (/^(?:linear|radial)-gradient\([^;"'<>\\{}]+\)$/i.test(s) && s.toLowerCase().indexOf('url(') < 0 && s.toLowerCase().indexOf('expression') < 0) {
      return 'background:' + esc(s) + ';';
    }
    if (isSafeAssetUrl(s) && s.indexOf("'") < 0 && s.indexOf('"') < 0 && s.indexOf(')') < 0) {
      return "background-image:url('" + esc(s) + "');background-size:cover;background-position:center;";
    }
    return '';
  }
  function formatClock() {
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var weeks = ['日','一','二','三','四','五','六'];
    return {
      time: hh + ':' + mm,
      date: (d.getMonth() + 1) + '月' + d.getDate() + '日 星期' + weeks[d.getDay()]
    };
  }
  function assemblePrompt() {
    var ch = activeChar();
    var msgs = state.messages.filter(function(m) { return m.characterId === ch.id; });
    var recent = msgs.slice(-Math.max(2, state.engine.historyLimit || 20));
    var corpus = msgs.slice(-Math.max(1, state.engine.worldbookScanDepth || 6)).map(function(m){return m.text;}).join('\\n').toLowerCase();
    var wb = state.worldbook.filter(function(w) {
      if (!w.enabled || (w.characterId !== 'global' && w.characterId !== ch.id)) return false;
      if (w.mode === 'always') return true;
      return (w.keywords || '').split(/[,，、\\n]/).some(function(k) { k = k.trim().toLowerCase(); return k && corpus.indexOf(k) >= 0; });
    });
    var mem = state.memories.filter(function(m){ return m.enabled && m.characterId === ch.id; });
    var sys = [
      '请完全扮演「' + ch.name + '」，像真人发微信一样回复「' + state.userPersona.name + '」，不要出戏。绝对禁止输出任何括号（）或星号*动作描写，只用纯对话台词回复。',
      '【角色设定】' + ch.persona + '\\n【说话风格】' + ch.speechStyle + '\\n【示例】' + ch.exampleDialogue + '\\n【禁忌】' + ch.tabooRules,
      '【对方设定】' + state.userPersona.name + '：' + state.userPersona.description,
      wb.length ? '【世界书】\\n' + wb.map(function(w){return w.title + '：' + w.content;}).join('\\n') : '',
      mem.length ? '【长期记忆】\\n' + mem.map(function(m){return '- ' + m.title + '：' + m.content;}).join('\\n') : ''
    ].filter(Boolean).join('\\n\\n');
    return { system: sys, history: recent };
  }

  async function sendAndReply(askAi) {
    var ch = activeChar();
    var text = draftMsg.trim();
    if (text) {
      state.messages.push({ id: 'm_' + Date.now(), characterId: ch.id, sender: 'user', text: text, timestamp: Date.now() });
      draftMsg = '';
      save();
      render();
    }
    if (!askAi || busy) return;
    if (!endpointUrl.trim()) {
      alert('离线单文件模式请先在「接口」中填写兼容的对话接口地址，或仅使用本地记录。');
      return;
    }
    busy = true;
    render();
    try {
      var assembled = assemblePrompt();
      var msgs = [{ role: 'system', content: assembled.system }].concat(
        assembled.history.map(function(m){ return { role: m.sender === 'character' ? 'assistant' : 'user', content: m.text }; })
      );
      var headers = { 'Content-Type': 'application/json' };
      var res = await fetch(endpointUrl.trim(), {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({ model: endpointModel || 'gpt-4o-mini', messages: msgs })
      });
      var data = await res.json();
      var reply = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || data.reply || '';
      if (!reply) throw new Error(data.error && data.error.message ? data.error.message : '接口未返回内容');
      var parts = state.engine.splitBubbles ? reply.split('|||').map(function(s){return s.trim();}).filter(Boolean) : [reply.trim()];
      parts.forEach(function(p, idx) {
        state.messages.push({ id: 'r_' + Date.now() + '_' + idx, characterId: ch.id, sender: 'character', text: p, timestamp: Date.now() + idx });
      });
      save();
    } catch (err) {
      alert('请求失败：' + (err.message || err));
    } finally {
      busy = false;
      render();
    }
  }

  function render() {
    var root = document.getElementById('app');
    var clk = formatClock();
    var ch = activeChar();

    if (view === 'lock') {
      root.innerHTML =
        '<div class="lockscreen" id="unlock-btn" style="' + bgStyle(state.settings.lockWallpaper) + '">' +
          '<div class="lock-scrim"></div>' +
          '<div class="lock-top">' +
            '<div class="lock-time">' + clk.time + '</div>' +
            '<div class="lock-date">' + clk.date + '</div>' +
            '<div class="lock-quote">' + esc(state.settings.lockQuote || ch.lockQuote) + '</div>' +
          '</div>' +
          '<div class="lock-bottom"><div style="font-size:13px;opacity:0.85;">轻触屏幕任意位置进入桌面</div></div>' +
        '</div>';
      document.getElementById('unlock-btn').onclick = function() { view = 'home'; render(); };
      return;
    }

    if (view === 'home') {
      var cols = state.settings.gridColumns === 2 ? 2 : 3;
      var apps = [
        { id: 'chat', icon: '💬', label: '微信' },
        { id: 'character', icon: '🪪', label: '人设卡' },
        { id: 'worldbook', icon: '📖', label: '世界书' },
        { id: 'memory', icon: '🧠', label: '记忆本' },
        { id: 'engine', icon: '🔌', label: '接口' },
        { id: 'backup', icon: '💾', label: '备份' }
      ];
      var safeAvatar = isSafeAssetUrl(ch.avatar) ? esc(ch.avatar) : '';
      root.innerHTML =
        '<div class="statusbar" style="background:rgba(255,255,255,0.65);backdrop-filter:blur(8px);"><span>' + clk.time + '</span><span>本地小手机</span></div>' +
        '<div class="desktop" style="' + bgStyle(state.settings.desktopWallpaper) + '">' +
          '<div>' +
            '<div class="widget">' +
              (safeAvatar ? '<img class="avatar" id="home-avatar" src="' + safeAvatar + '" alt="" />' : '<div class="avatar"></div>') +
              '<div style="min-width:0;flex:1;">' +
                '<div style="font-weight:700;font-size:15px;">' + esc(ch.name) + '</div>' +
                '<div style="font-size:12px;color:var(--muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(ch.statusText) + '</div>' +
              '</div>' +
              '<button class="btn" id="lock-now">锁屏</button>' +
            '</div>' +
            '<div class="grid" style="grid-template-columns:repeat(' + cols + ', 1fr);">' +
              apps.map(function(a) {
                return '<button class="app-tile" data-app="' + a.id + '"><div class="app-icon">' + a.icon + '</div><div class="app-name">' + a.label + '</div></button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="footer-note">' + esc(state.settings.desktopFooterText) + '</div>' +
        '</div>';
      var avEl = document.getElementById('home-avatar');
      if (avEl) avEl.onerror = function() { avEl.style.display = 'none'; };
      document.getElementById('lock-now').onclick = function() { view = 'lock'; render(); };
      root.querySelectorAll('[data-app]').forEach(function(btn) {
        btn.onclick = function() { view = btn.getAttribute('data-app'); render(); };
      });
      return;
    }

    var bodyHtml = '';
    if (view === 'chat') {
      var list = state.messages.filter(function(m) { return m.characterId === ch.id; });
      bodyHtml =
        '<div class="chat-list" id="chat-scroll">' +
          list.map(function(m) {
            var isMe = m.sender === 'user';
            return '<div class="bubble-row ' + (isMe ? 'me' : 'them') + '">' +
              '<div class="bubble ' + (isMe ? 'me' : 'them') + '">' + esc(m.text) + '</div>' +
            '</div>';
          }).join('') +
          (busy ? '<div style="font-size:12px;color:#78716c;text-align:center;">对方正在输入…</div>' : '') +
        '</div>' +
        '<div class="composer">' +
          '<textarea id="chat-input" placeholder="发消息…">' + esc(draftMsg) + '</textarea>' +
          '<button class="btn" id="send-only">连发</button>' +
          '<button class="btn btn-primary" id="send-ai">发送</button>' +
        '</div>';
    } else if (view === 'character') {
      bodyHtml =
        '<div class="scroll-body"><div class="card">' +
          '<label class="field-label">角色名称</label><input id="c-name" value="' + esc(ch.name) + '" />' +
          '<label class="field-label">核心人设与背景</label><textarea id="c-persona">' + esc(ch.persona) + '</textarea>' +
          '<label class="field-label">说话风格与习惯</label><textarea id="c-style">' + esc(ch.speechStyle) + '</textarea>' +
          '<label class="field-label">禁区红线</label><textarea id="c-taboo">' + esc(ch.tabooRules) + '</textarea>' +
          '<button class="btn btn-primary" style="margin-top:12px;width:100%;" id="save-char">保存人设卡</button>' +
        '</div></div>';
    } else if (view === 'worldbook') {
      bodyHtml =
        '<div class="scroll-body">' +
          state.worldbook.map(function(w, idx) {
            return '<div class="card"><strong>' + esc(w.title) + '</strong> <span style="font-size:12px;color:var(--muted);">(' + (w.mode === 'always' ? '常驻' : '关键词：' + esc(w.keywords)) + ')</span><p style="font-size:13px;margin:6px 0 0;line-height:1.5;">' + esc(w.content) + '</p></div>';
          }).join('') +
          '<div class="card"><label class="field-label">新增词条标题</label><input id="wb-title" /><label class="field-label">触发关键词（逗号分隔，留空则常驻）</label><input id="wb-kw" /><label class="field-label">词条内容</label><textarea id="wb-content"></textarea><button class="btn btn-primary" style="margin-top:10px;width:100%;" id="add-wb">添加到世界书</button></div>' +
        '</div>';
    } else if (view === 'memory') {
      var mems = state.memories.filter(function(m){ return m.characterId === ch.id; });
      bodyHtml =
        '<div class="scroll-body">' +
          mems.map(function(m) {
            return '<div class="card"><strong>' + esc(m.title) + '</strong><p style="font-size:13px;margin:6px 0 0;">' + esc(m.content) + '</p></div>';
          }).join('') +
          '<div class="card"><label class="field-label">新增长期记忆标题</label><input id="mem-title" /><label class="field-label">记忆内容</label><textarea id="mem-content"></textarea><button class="btn btn-primary" style="margin-top:10px;width:100%;" id="add-mem">写入记忆本</button></div>' +
        '</div>';
    } else if (view === 'engine') {
      bodyHtml =
        '<div class="scroll-body"><div class="card">' +
          '<label class="field-label">本地/中转对话接口地址 (如 http://localhost:11434/v1/chat/completions)</label><input id="ep-url" value="' + esc(endpointUrl) + '" />' +
          '<label class="field-label">模型名称</label><input id="ep-model" value="' + esc(endpointModel) + '" />' +
          '<button class="btn btn-primary" style="margin-top:12px;width:100%;" id="save-ep">保存本地接口配置</button>' +
        '</div></div>';
    } else if (view === 'backup') {
      bodyHtml =
        '<div class="scroll-body"><div class="card">' +
          '<p style="font-size:13px;line-height:1.6;">所有聊天记录、人设卡、世界书和记忆均保存在当前浏览器的 localStorage 中。</p>' +
          '<button class="btn btn-primary" style="width:100%;" id="dl-json">导出 JSON 存档</button>' +
        '</div></div>';
    }

    var titles = { chat: ch.name, character: '人设卡', worldbook: '世界书', memory: '记忆本', engine: '接口配置', backup: '本地备份' };
    root.innerHTML =
      '<div class="app-view">' +
        '<div class="topbar">' +
          '<button class="btn" id="back-home">桌面</button>' +
          '<strong style="font-size:15px;">' + esc(titles[view] || '') + '</strong>' +
          '<span style="width:46px;"></span>' +
        '</div>' +
        bodyHtml +
      '</div>';

    document.getElementById('back-home').onclick = function() { view = 'home'; render(); };
    if (view === 'chat') {
      var sc = document.getElementById('chat-scroll');
      if (sc) sc.scrollTop = sc.scrollHeight;
      var inp = document.getElementById('chat-input');
      inp.oninput = function(e) { draftMsg = e.target.value; };
      document.getElementById('send-only').onclick = function() { sendAndReply(false); };
      document.getElementById('send-ai').onclick = function() { sendAndReply(true); };
    } else if (view === 'character') {
      document.getElementById('save-char').onclick = function() {
        ch.name = document.getElementById('c-name').value.trim() || ch.name;
        ch.persona = document.getElementById('c-persona').value;
        ch.speechStyle = document.getElementById('c-style').value;
        ch.tabooRules = document.getElementById('c-taboo').value;
        save();
        alert('已保存到本地');
      };
    } else if (view === 'worldbook') {
      document.getElementById('add-wb').onclick = function() {
        var t = document.getElementById('wb-title').value.trim();
        var c = document.getElementById('wb-content').value.trim();
        var kw = document.getElementById('wb-kw').value.trim();
        if (!t || !c) return;
        state.worldbook.push({ id: 'wb_' + Date.now(), characterId: ch.id, title: t, keywords: kw, content: c, mode: kw ? 'keyword' : 'always', position: 'after_persona', priority: 80, enabled: true });
        save();
        render();
      };
    } else if (view === 'memory') {
      document.getElementById('add-mem').onclick = function() {
        var t = document.getElementById('mem-title').value.trim();
        var c = document.getElementById('mem-content').value.trim();
        if (!t || !c) return;
        state.memories.push({ id: 'mem_' + Date.now(), characterId: ch.id, title: t, content: c, pinned: false, enabled: true, createdAt: Date.now(), source: 'manual' });
        save();
        render();
      };
    } else if (view === 'engine') {
      document.getElementById('save-ep').onclick = function() {
        endpointUrl = document.getElementById('ep-url').value;
        endpointModel = document.getElementById('ep-model').value;
        localStorage.setItem('xiaoshouji_endpoint_url', endpointUrl);
        localStorage.setItem('xiaoshouji_endpoint_model', endpointModel);
        alert('已保存在当前浏览器本地');
      };
    } else if (view === 'backup') {
      document.getElementById('dl-json').onclick = function() {
        var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'xiaoshouji-backup.json';
        a.click();
      };
    }
  }

  render();
  setInterval(function() { if (view === 'lock' || view === 'home') render(); }, 30000);
})();
</script>
</body>
</html>`;
}
