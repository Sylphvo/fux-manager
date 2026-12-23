// Harbor Settings — Workspace, Voice/TTS, Security & 2FA (TOTP), GitHub 2-Way Sync
import { api } from '../api.js';
import { icon } from '../icons.js';
import { store, esc, toast } from '../store.js';

export function renderSettings(root, { refreshData }) {
  const s = store.settings || {};

  root.innerHTML = `
    <div class="hb-page-head">
      <div>
        <h1 class="hb-page-title">Cài đặt hệ thống &amp; Bảo mật</h1>
        <p class="hb-page-sub">Quản lý thương hiệu, giọng nói TTS, bảo mật đăng nhập + 2FA (TOTP), mã hoá API key và đồng bộ GitHub.</p>
      </div>
    </div>

    <div class="hb-grid-2">
      <!-- Workspace -->
      <div class="hb-card">
        <div class="hb-card-head">
          <div>
            <h3 class="hb-card-title">Workspace &amp; Giao diện</h3>
            <p class="hb-card-desc">Tên hiển thị, ngôn ngữ và cấu hình chung của FuxRead-M.</p>
          </div>
          <span class="hb-pill blue">Harbor UI</span>
        </div>
        <div class="hb-field" style="margin-bottom:12px">
          <label>Tên Workspace</label>
          <input class="hb-input" id="setWsName" value="${esc(s.workspace_name || 'FuxRead-M')}">
        </div>
        <div class="hb-field" style="margin-bottom:14px">
          <label>Giọng đọc TTS mặc định</label>
          <select class="hb-select" id="setTtsVoice">
            <option value="vi-VN-HoaiMyNeural">Edge TTS — Hoài My (Miễn phí, Tiếng Việt)</option>
            <option value="vi-VN-NamMinhNeural">Edge TTS — Nam Minh (Miễn phí, Tiếng Việt)</option>
            <option value="en-US-EmmaMultilingualNeural">Edge TTS — Emma Multilingual</option>
            <option value="openai">OpenAI TTS (dùng OpenAI API key)</option>
            <option value="elevenlabs">ElevenLabs TTS</option>
          </select>
        </div>
        <button type="button" class="hb-btn primary" id="saveWsBtn">Lưu cài đặt</button>
      </div>

      <!-- Security & 2FA -->
      <div class="hb-card">
        <div class="hb-card-head">
          <div>
            <h3 class="hb-card-title">Bảo mật, 2FA (TOTP) &amp; Mã hoá</h3>
            <p class="hb-card-desc">Bắt buộc đăng nhập khi mở public, chống CSRF/DNS-rebinding và mã hoá Fernet mọi API key lưu trên máy.</p>
          </div>
          <span class="hb-pill green">${icon('shield', 12)}<span>Encrypted</span></span>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:8px">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)">
            <span style="font-size:13px">Mã hoá API Key &amp; Token (Fernet at rest)</span>
            <span class="hb-pill green">Active</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)">
            <span style="font-size:13px">Chống CSRF &amp; DNS-Rebinding</span>
            <span class="hb-pill green">Active</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0">
            <span style="font-size:13px">Xác thực 2 lớp (2FA TOTP Authenticator)</span>
            <button type="button" class="hb-btn sm" id="setup2faBtn">Thiết lập 2FA</button>
          </div>
        </div>
      </div>

      <!-- GitHub 2-Way Sync -->
      <div class="hb-card">
        <div class="hb-card-head">
          <div>
            <h3 class="hb-card-title">Đồng bộ Second Brain 2 chiều (GitHub)</h3>
            <p class="hb-card-desc">Tự động đồng bộ thư mục brains/ giữa laptop và VPS qua Private Repo.</p>
          </div>
          <span class="hb-pill purple">Git Backup</span>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button type="button" class="hb-btn primary" id="syncNowBtn">${icon('refresh', 14)}<span>Đồng bộ ngay</span></button>
        </div>
      </div>

      <!-- Deployment -->
      <div class="hb-card">
        <div class="hb-card-head">
          <div>
            <h3 class="hb-card-title">Triển khai &amp; Phiên bản</h3>
            <p class="hb-card-desc">Chạy trên Python FastAPI (server/main.py), hỗ trợ install.ps1, install.sh và Docker Compose.</p>
          </div>
          <span class="hb-pill">v0.84.2</span>
        </div>
        <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);background:var(--bg-input);padding:10px 12px;border-radius:8px;border:1px solid var(--border)">
          python -m uvicorn main:app --app-dir server --host 127.0.0.1 --port 7788
        </div>
      </div>
    </div>
  `;

  root.querySelector('#saveWsBtn').onclick = async () => {
    const wsName = root.querySelector('#setWsName').value.trim() || 'FuxRead-M';
    const voice = root.querySelector('#setTtsVoice').value;
    try {
      await api.saveSettings({ workspace_name: wsName, tts_voice: voice });
      toast('Đã lưu cài đặt workspace', 'success');
      if (refreshData) await refreshData();
    } catch (e) {
      toast(`Lưu cài đặt: ${e.message}`, 'info');
    }
  };

  root.querySelector('#syncNowBtn').onclick = async () => {
    try {
      await api.backupNow();
      toast('Đã đồng bộ Second Brain lên GitHub', 'success');
    } catch (e) {
      toast(`Backup: ${e.message}`, 'info');
    }
  };

  root.querySelector('#setup2faBtn').onclick = async () => {
    try {
      const res = await api.post('/auth/2fa/start', {});
      toast(res?.secret ? `2FA Secret: ${res.secret}` : 'Đã khởi tạo 2FA TOTP', 'success');
    } catch (e) {
      toast(`2FA: ${e.message}`, 'info');
    }
  };
}
