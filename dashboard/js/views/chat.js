// Harbor Chat & Hands-Free Voice Workspace — Live WebSocket /ws + Edge/OpenAI TTS + FTS5 Sessions
import { api, wsUrl } from '../api.js';
import { icon } from '../icons.js';
import { store, esc, toast } from '../store.js';

let activeWs = null;
let currentSessionId = null;
let messages = [];
let ttsEnabled = false;
let listening = false;
let recognition = null;

function speakText(text) {
  if (!ttsEnabled || !text) return;
  try {
    const clean = text.replace(/[`*_#>\[\]]/g, '').slice(0, 600);
    const audio = new Audio(`/tts?text=${encodeURIComponent(clean)}`);
    audio.play().catch(() => {
      if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(clean);
        u.lang = 'vi-VN';
        speechSynthesis.speak(u);
      }
    });
  } catch {}
}

export function renderChat(root, { navigate }) {
  const rawMain = store.settings?.model?.main;
  const activeModel =
    (typeof rawMain === 'object' && rawMain ? rawMain.provider || rawMain.model || rawMain.id : rawMain) ||
    store.settings?.provider ||
    'Auto Brain';

  root.innerHTML = `
    <div class="hb-chat-layout">
      <!-- Sessions Sidebar -->
      <aside class="hb-chat-sessions">
        <div class="hb-chat-sessions-top">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <span style="font-weight:600;font-size:13px">Hội thoại (SQLite FTS5)</span>
            <button type="button" class="hb-btn sm primary" id="newChatBtn">${icon('plus', 13)}<span>Mới</span></button>
          </div>
          <input class="hb-input" id="sessionSearch" placeholder="Tìm toàn văn lịch sử chat...">
        </div>
        <div class="hb-session-list" id="sessionList"></div>
      </aside>

      <!-- Chat & Voice Main -->
      <div class="hb-chat-main">
        <div class="hb-chat-bar">
          <div style="display:flex;align-items:center;gap:10px">
            <span class="hb-pill blue">${icon('cpu', 13)}<span>${esc(activeModel)}</span></span>
            <span class="hb-pill" id="wsStatePill">WS: Ready</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <button type="button" class="hb-btn sm ${ttsEnabled ? 'primary' : ''}" id="ttsToggleBtn" title="Đọc câu trả lời qua Edge/OpenAI/ElevenLabs TTS">
              ${icon('volume', 14)}<span>TTS ${ttsEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <button type="button" class="hb-btn sm" id="switchModelBtn">${icon('cpu', 14)}<span>Đổi não AI</span></button>
          </div>
        </div>

        <div class="hb-chat-stream" id="chatStream"></div>

        <div class="hb-chat-composer-wrap">
          <div class="hb-chat-composer">
            <textarea id="chatInput" rows="2" placeholder="Nhập yêu cầu cho FuxRead-M (Enter để gửi, Shift+Enter xuống dòng)..."></textarea>
            <div class="hb-chat-composer-foot">
              <div style="display:flex;align-items:center;gap:6px">
                <button type="button" class="hb-btn sm ${listening ? 'hb-voice-pulse' : ''}" id="voiceMicBtn" title="Nói chuyện rảnh tay (Voice)">
                  ${icon('mic', 14)}<span>${listening ? 'Đang nghe...' : 'Voice'}</span>
                </button>
                <label class="hb-btn sm" style="cursor:pointer" title="Đính kèm file vào Sources">
                  ${icon('paperclip', 14)}<span>Đính kèm</span>
                  <input type="file" id="chatFileIn" hidden>
                </label>
              </div>
              <button type="button" class="hb-btn primary" id="sendChatBtn">${icon('send', 14)}<span>Gửi</span></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const streamEl = root.querySelector('#chatStream');
  const listEl = root.querySelector('#sessionList');
  const inputEl = root.querySelector('#chatInput');
  const wsPill = root.querySelector('#wsStatePill');

  const drawMessages = () => {
    if (!messages.length) {
      streamEl.innerHTML = `
        <div style="margin:auto;text-align:center;max-width:460px;padding:36px 16px">
          <img src="/static/harbor-logo.svg" alt="" width="48" height="48" style="margin-bottom:12px">
          <h2 style="margin:0 0 6px;font-size:18px;font-weight:600">FuxRead-M AI Workspace</h2>
          <p style="margin:0 0 18px;color:var(--text-muted);font-size:13px">
            Đổi não AI bất cứ lúc nào giữa 12 nhà cung cấp — giữ nguyên lịch sử chat, Second Brain, Skills và toàn bộ kết nối MCP Hub.
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">
            <button type="button" class="hb-btn sm" data-prompt="Tóm tắt tình hình Second Brain và các công việc đang chạy ngầm">Tóm tắt Second Brain</button>
            <button type="button" class="hb-btn sm" data-prompt="Liệt kê các kết nối MCP Hub và kỹ năng hiện có">Kiểm tra MCP Hub</button>
            <button type="button" class="hb-btn sm" data-prompt="Tạo một Kanban task tự động tổng hợp báo cáo cuối tuần">Tạo Kanban Task</button>
          </div>
        </div>
      `;
      streamEl.querySelectorAll('[data-prompt]').forEach((b) => {
        b.onclick = () => {
          inputEl.value = b.dataset.prompt;
          sendMessage();
        };
      });
      return;
    }

    streamEl.innerHTML = messages
      .map(
        (m) => `
        <div class="hb-msg ${m.role === 'user' ? 'user' : 'assistant'}">
          <span class="hb-avatar sm ${m.role === 'user' ? 'accent' : 'blue'}">${m.role === 'user' ? 'YOU' : 'AI'}</span>
          <div class="hb-msg-bubble">${esc(m.content || m.text || '')}</div>
        </div>
      `
      )
      .join('');
    streamEl.scrollTop = streamEl.scrollHeight;
  };

  const drawSessions = (list) => {
    const items = list || store.sessions || [];
    if (!items.length) {
      listEl.innerHTML = `<div style="padding:14px;color:var(--text-dim);font-size:12px">Chưa có hội thoại nào.</div>`;
      return;
    }
    listEl.innerHTML = items
      .slice(0, 40)
      .map((s) => {
        const sid = s.id || s.session_id;
        return `
          <button type="button" class="hb-session-item ${sid === currentSessionId ? 'active' : ''}" data-sid="${esc(sid)}">
            <span class="hb-session-title">${esc(s.title || s.name || `Session ${String(sid).slice(0, 8)}`)}</span>
            <span class="hb-session-meta"><span>${esc(s.model || s.provider || '')}</span><span>${esc(s.updated_at ? String(s.updated_at).slice(0, 10) : '')}</span></span>
          </button>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-sid]').forEach((btn) => {
      btn.onclick = async () => {
        currentSessionId = btn.dataset.sid;
        drawSessions(items);
        try {
          const data = await api.sessionMessages(currentSessionId);
          messages = Array.isArray(data) ? data : data?.messages || [];
          drawMessages();
        } catch (e) {
          toast(`Không tải được hội thoại: ${e.message}`, 'error');
        }
      };
    });
  };

  const ensureWs = () => {
    if (activeWs && activeWs.readyState === WebSocket.OPEN) return activeWs;
    try {
      activeWs = new WebSocket(wsUrl('/ws'));
      activeWs.onopen = () => {
        wsPill.textContent = 'WS: Connected';
        wsPill.className = 'hb-pill green';
      };
      activeWs.onclose = () => {
        wsPill.textContent = 'WS: Reconnect';
        wsPill.className = 'hb-pill amber';
      };
      activeWs.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'text' || msg.type === 'chunk' || msg.type === 'delta') {
            const last = messages[messages.length - 1];
            if (last && last.role === 'assistant' && last._streaming) {
              last.content += msg.text || msg.content || msg.delta || '';
            } else {
              messages.push({ role: 'assistant', content: msg.text || msg.content || msg.delta || '', _streaming: true });
            }
            drawMessages();
          } else if (msg.type === 'final' || msg.type === 'done') {
            const last = messages[messages.length - 1];
            if (last && last.role === 'assistant') {
              if (msg.text || msg.reply) last.content = msg.text || msg.reply;
              last._streaming = false;
              speakText(last.content);
            } else if (msg.text || msg.reply) {
              messages.push({ role: 'assistant', content: msg.text || msg.reply });
              speakText(msg.text || msg.reply);
            }
            drawMessages();
          } else if (msg.type === 'error') {
            messages.push({ role: 'assistant', content: `⚠️ ${msg.error || msg.message || 'Lỗi xử lý AI'}` });
            drawMessages();
          }
        } catch {}
      };
      return activeWs;
    } catch {
      return null;
    }
  };

  const sendMessage = async () => {
    const text = inputEl.value.trim();
    if (!text) return;
    inputEl.value = '';
    messages.push({ role: 'user', content: text });
    messages.push({ role: 'assistant', content: 'Đang suy nghĩ...', _streaming: true });
    drawMessages();

    const ws = ensureWs();
    if (ws && ws.readyState === WebSocket.OPEN) {
      messages[messages.length - 1].content = '';
      ws.send(JSON.stringify({ type: 'chat', text, message: text, session_id: currentSessionId }));
      return;
    }

    try {
      const res = await api.post('/chat', { message: text, text, session_id: currentSessionId });
      const reply = res?.reply || res?.text || res?.response || JSON.stringify(res);
      messages[messages.length - 1] = { role: 'assistant', content: reply };
      drawMessages();
      speakText(reply);
    } catch (e) {
      messages[messages.length - 1] = {
        role: 'assistant',
        content: `Không kết nối được engine AI (${e.message}). Hãy kiểm tra cấu hình provider trong mục AI Models (12).`,
      };
      drawMessages();
    }
  };

  root.querySelector('#sendChatBtn').onclick = sendMessage;
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  root.querySelector('#newChatBtn').onclick = async () => {
    try {
      const s = await api.newSession();
      currentSessionId = s?.id || s?.session_id || null;
      messages = [];
      drawMessages();
      toast('Đã tạo hội thoại mới', 'success');
    } catch {
      currentSessionId = null;
      messages = [];
      drawMessages();
    }
  };

  root.querySelector('#ttsToggleBtn').onclick = () => {
    ttsEnabled = !ttsEnabled;
    toast(ttsEnabled ? 'Đã bật đọc giọng nói (TTS)' : 'Đã tắt TTS', 'info');
    renderChat(root, { navigate });
  };

  root.querySelector('#switchModelBtn').onclick = () => navigate('models');

  root.querySelector('#voiceMicBtn').onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return toast('Trình duyệt không hỗ trợ Web Speech Recognition', 'error');
    if (listening && recognition) {
      recognition.stop();
      listening = false;
      renderChat(root, { navigate });
      return;
    }
    recognition = new SR();
    recognition.lang = 'vi-VN';
    recognition.interimResults = false;
    recognition.onstart = () => {
      listening = true;
      toast('Đang nghe giọng nói của bạn...', 'info');
      root.querySelector('#voiceMicBtn')?.classList.add('hb-voice-pulse');
    };
    recognition.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        inputEl.value = transcript;
        sendMessage();
      }
    };
    recognition.onend = () => {
      listening = false;
      root.querySelector('#voiceMicBtn')?.classList.remove('hb-voice-pulse');
    };
    recognition.start();
  };

  let searchTimer;
  root.querySelector('#sessionSearch').addEventListener('input', (e) => {
    const q = e.target.value.trim();
    clearTimeout(searchTimer);
    if (!q) return drawSessions(store.sessions);
    searchTimer = setTimeout(async () => {
      try {
        const r = await api.searchSessions(q);
        drawSessions(Array.isArray(r) ? r : r?.results || []);
      } catch {
        drawSessions(store.sessions.filter((s) => String(s.title || '').toLowerCase().includes(q.toLowerCase())));
      }
    }, 200);
  });

  ensureWs();
  drawSessions(store.sessions);
  drawMessages();
}
