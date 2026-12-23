// Harbor 12 AI Providers (Swappable Brain) & Token/Cost Usage View
import { api } from '../api.js';
import { icon } from '../icons.js';
import { store, esc, toast } from '../store.js';

const DEFAULT_PROVIDERS = [
  { id: 'anthropic-cli', name: 'Claude Code', kind: 'CLI', desc: 'Gói Claude Pro/Max — hỗ trợ shell, web, sub-agent & MCP Hub' },
  { id: 'openai-oauth', name: 'ChatGPT (Codex)', kind: 'OAuth CLI', desc: 'Gói ChatGPT Plus/Pro — shell, tạo ảnh & MCP Hub' },
  { id: 'grok-cli', name: 'Grok Build', kind: 'CLI', desc: 'Gói SuperGrok / X Premium+ — shell & MCP Hub' },
  { id: 'antigravity-cli', name: 'Antigravity CLI', kind: 'CLI', desc: 'Gói Google — đa model kèm shell & MCP Hub' },
  { id: 'openrouter', name: 'OpenRouter', kind: 'API', desc: 'Hàng trăm model qua 1 API key, tối ưu chi phí chạy nền' },
  { id: 'openai', name: 'OpenAI API', kind: 'API', desc: 'GPT-5 / o3 / GPT-4o trực tiếp qua API key' },
  { id: 'anthropic-api', name: 'Anthropic API', kind: 'API', desc: 'Claude API key — an toàn cho tác vụ nền 24/7' },
  { id: 'gemini', name: 'Google Gemini', kind: 'API', desc: 'Gemini 2.5 Pro/Flash với cửa sổ ngữ cảnh lớn' },
  { id: 'groq', name: 'Groq', kind: 'API', desc: 'Tốc độ siêu nhanh + Whisper STT cho Voice rảnh tay' },
  { id: 'ollama', name: 'Ollama Cloud', kind: 'API', desc: 'Model mã nguồn mở chạy trên cloud API' },
  { id: 'ollama-local', name: 'Ollama Local', kind: 'Local', desc: 'Miễn phí 100% trên máy cá nhân, dữ liệu không rời máy' },
  { id: 'openai-compat', name: 'OpenAI-Compatible', kind: 'API', desc: 'Kết nối bất kỳ endpoint tương thích OpenAI (vLLM, LM Studio...)' },
];

function pickProviderId(v, fallback) {
  if (!v) return fallback;
  if (typeof v === 'string') return v;
  return v.provider || v.id || v.name || v.model || fallback;
}

export function renderModels(root, { refreshData }) {
  const providers = store.providers.length ? store.providers : DEFAULT_PROVIDERS;
  const activeMain = pickProviderId(store.settings?.model?.main, pickProviderId(store.settings?.provider, 'anthropic-cli'));
  const activeBg = pickProviderId(store.settings?.model?.background, 'openrouter');
  const usage = store.usage || {};

  root.innerHTML = `
    <div class="hb-page-head">
      <div>
        <h1 class="hb-page-title">AI Models — 12 Nhà Cung Cấp</h1>
        <p class="hb-page-sub">Đổi "bộ não" AI bất cứ lúc nào mà vẫn giữ nguyên lịch sử chat, Second Brain, Skills và toàn bộ kết nối MCP Hub.</p>
      </div>
      <div class="hb-page-actions">
        <span class="hb-pill blue">${icon('cpu', 13)}<span>Main: ${esc(activeMain)}</span></span>
        <span class="hb-pill teal"><span>Background: ${esc(activeBg)}</span></span>
      </div>
    </div>

    <!-- Usage Summary Strip -->
    <div class="hb-grid-3" style="margin-bottom:20px">
      <div class="hb-card">
        <div class="hb-kpi-label">Active Providers</div>
        <div class="hb-kpi-num" style="font-size:24px">${providers.length}</div>
        <div class="hb-kpi-meta">CLI Subscriptions + API + Local Ollama</div>
      </div>
      <div class="hb-card">
        <div class="hb-kpi-label">Tokens hôm nay</div>
        <div class="hb-kpi-num" style="font-size:24px">${esc(usage.today_tokens ?? usage.tokens ?? '—')}</div>
        <div class="hb-kpi-meta green">Tách riêng Chat chính &amp; Việc chạy nền</div>
      </div>
      <div class="hb-card">
        <div class="hb-kpi-label">Chi phí ước tính</div>
        <div class="hb-kpi-num" style="font-size:24px">${usage.cost_usd != null ? `$${Number(usage.cost_usd).toFixed(2)}` : '$0.00'}</div>
        <div class="hb-kpi-meta">Theo dõi theo từng nhà cung cấp</div>
      </div>
    </div>

    <div class="hb-grid-3">
      ${providers
        .map((p) => {
          const id = p.id || p.provider;
          const isMain = id === activeMain;
          const isBg = id === activeBg;
          const kind = p.kind || 'API';
          const badgeCls = String(kind).toLowerCase().includes('cli') || String(kind).toLowerCase().includes('oauth')
            ? 'purple'
            : String(kind).toLowerCase().includes('local')
            ? 'green'
            : 'blue';
          return `
            <div class="hb-card interactive ${isMain ? 'active-ring' : ''}" data-prov="${esc(id)}">
              <div class="hb-card-head">
                <div>
                  <h3 class="hb-card-title">${esc(p.name || p.label || id)}</h3>
                  <p class="hb-card-desc">${esc(p.desc || p.description || 'Hỗ trợ đầy đủ MCP Hub, Skills và Second Brain')}</p>
                </div>
                <span class="hb-pill ${badgeCls}">${esc(kind)}</span>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:14px">
                <div style="display:flex;gap:6px">
                  ${isMain ? '<span class="hb-pill green">Brain chính</span>' : ''}
                  ${isBg ? '<span class="hb-pill amber">Việc nền</span>' : ''}
                </div>
                <div style="display:flex;gap:6px">
                  <button type="button" class="hb-btn sm ${isMain ? 'primary' : ''}" data-set-main="${esc(id)}">${isMain ? 'Đang dùng' : 'Dùng chính'}</button>
                  <button type="button" class="hb-btn sm ghost" data-set-bg="${esc(id)}">Việc nền</button>
                </div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  root.querySelectorAll('[data-set-main]').forEach((btn) => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const id = btn.dataset.setMain;
      try {
        await api.saveSettings({ provider: id, model: { ...(store.settings.model || {}), main: id } });
        toast(`Đã chuyển não chính sang ${id}`, 'success');
        await refreshData();
        renderModels(root, { refreshData });
      } catch (err) {
        store.settings.provider = id;
        toast(`Đã chọn ${id} (${err.message})`, 'info');
        renderModels(root, { refreshData });
      }
    };
  });

  root.querySelectorAll('[data-set-bg]').forEach((btn) => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const id = btn.dataset.setBg;
      try {
        await api.saveSettings({ model: { ...(store.settings.model || {}), background: id } });
        toast(`Đã đặt ${id} làm model chạy việc nền`, 'success');
        await refreshData();
        renderModels(root, { refreshData });
      } catch (err) {
        toast(`Không lưu được model nền: ${err.message}`, 'error');
      }
    };
  });
}
