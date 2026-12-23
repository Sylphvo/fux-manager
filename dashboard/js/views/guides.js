// Harbor Dedicated Guide View — Kết nối Facebook (Fanpage / Meta Ads), Thay thế fux-manager trên VPS & Nền tảng khác
import { icon } from '../icons.js?v=3';
import { esc, toast } from '../store.js';

export function renderGuides(root, { navigate }) {
  let tab = 'facebook';
  const origin = location.origin;
  const is127 = location.hostname === '127.0.0.1';
  const isLocal = is127 || location.hostname === 'localhost';
  const callbackLocal = `http://localhost:${location.port || '7788'}/connect/oauth/callback`;
  const callbackLive = isLocal ? 'https://<ten-mien-vps-cua-ban>/connect/oauth/callback' : `${origin}/connect/oauth/callback`;

  const copyText = (txt, label) => {
    navigator.clipboard?.writeText(txt);
    toast(`Đã sao chép ${label}`, 'success');
  };

  const draw = () => {
    root.innerHTML = `
      <div class="hb-page-head" style="margin-bottom:14px">
        <div>
          <h1 class="hb-page-title">Hướng dẫn Kết nối Facebook &amp; Deploy VPS</h1>
          <p class="hb-page-sub">Tài liệu lưu sẵn ngay trên menu để bạn xem lại khi cấu hình Facebook Fanpage / Meta Ads và chuyển đổi thay thế fux-manager trên VPS.</p>
        </div>
        <div class="hb-page-actions">
          <a class="hb-btn" href="https://developers.facebook.com/apps" target="_blank" rel="noopener">${icon('globe', 14)}<span>Meta Developers ↗</span></a>
          <button type="button" class="hb-btn primary" id="guideGoHub">${icon('plug', 14)}<span>Mở MCP Hub</span></button>
        </div>
      </div>

      <div class="hb-subtabs" id="guideTabs">
        <button type="button" class="hb-subtab ${tab === 'facebook' ? 'active' : ''}" data-gt="facebook">Kết nối Facebook (Fanpage &amp; Meta Ads)</button>
        <button type="button" class="hb-subtab ${tab === 'vps' ? 'active' : ''}" data-gt="vps">Thay thế fux-manager trên VPS</button>
        <button type="button" class="hb-subtab ${tab === 'other' ? 'active' : ''}" data-gt="other">Zalo, Botcake, YouTube, Shopee, TikTok</button>
      </div>

      <div id="guideStage"></div>
    `;

    const stage = root.querySelector('#guideStage');

    if (tab === 'facebook') {
      stage.innerHTML = `
        ${
          is127
            ? `<div class="hb-card" style="margin-bottom:16px;border-color:rgba(245,158,11,0.45);background:var(--amber-soft);color:var(--amber);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
                <div style="font-size:13px">
                  <b>Lưu ý Localhost:</b> Bạn đang mở bằng <code>127.0.0.1</code>. Facebook OAuth chỉ chấp nhận <b>localhost</b> (máy cá nhân) hoặc <b>https://&lt;tên-miền&gt;</b> (VPS).
                </div>
                <a class="hb-btn sm primary" href="${esc(location.href.replace('127.0.0.1', 'localhost'))}">Chuyển sang localhost →</a>
              </div>`
            : ''
        }

        <!-- Redirect URI Quick Copy Card -->
        <div class="hb-card" style="margin-bottom:18px">
          <div class="hb-card-head">
            <div>
              <h3 class="hb-card-title">OAuth Redirect URI dùng cho Facebook App</h3>
              <p class="hb-card-desc">Dán chính xác từng ký tự vào <b>Facebook Login → Settings → Valid OAuth Redirect URIs</b> khi chạy trên VPS (trên localhost có thể để trống).</p>
            </div>
            <span class="hb-pill blue">Graph API v25.0</span>
          </div>
          <div class="hb-grid-2" style="margin-top:10px">
            <div class="hb-field">
              <label>Khi chạy VPS (bắt buộc HTTPS)</label>
              <div style="display:flex;gap:6px">
                <input class="hb-input" value="${esc(callbackLive)}" readonly style="flex:1;font-family:var(--font-mono);font-size:12px">
                <button type="button" class="hb-btn sm" data-copy="${esc(callbackLive)}" data-copy-lbl="Redirect URI VPS">Sao chép</button>
              </div>
            </div>
            <div class="hb-field">
              <label>Khi chạy máy cá nhân (localhost)</label>
              <div style="display:flex;gap:6px">
                <input class="hb-input" value="${esc(callbackLocal)}" readonly style="flex:1;font-family:var(--font-mono);font-size:12px">
                <button type="button" class="hb-btn sm" data-copy="${esc(callbackLocal)}" data-copy-lbl="Redirect URI Local">Sao chép</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 4 Steps Grid -->
        <div class="hb-grid-2" style="margin-bottom:18px">
          <div class="hb-card">
            <div class="hb-card-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="hb-avatar blue">1</span>
                <h3 class="hb-card-title">Cài dịch vụ từ Javis Store</h3>
              </div>
              <button type="button" class="hb-btn sm" id="goStoreBtn">Mở Store</button>
            </div>
            <ol style="margin:6px 0 0;padding-left:18px;color:var(--text-secondary);font-size:13px;line-height:1.7">
              <li>Vào menu <b>MCP Hub &amp; Plugins</b> → tab <b>Javis Store</b>.</li>
              <li>Tìm <b>"Facebook Trang (tự tạo app - Graph API)"</b> (đăng bài, ảnh, album, video, đọc &amp; trả lời bình luận Fanpage) → bấm <b>Cài đặt</b>.</li>
              <li>Nếu cần xem báo cáo quảng cáo, cài thêm <b>"Meta Ads (tự tạo app - Graph API)"</b> (chỉ đọc, không tiêu tiền).</li>
            </ol>
          </div>

          <div class="hb-card">
            <div class="hb-card-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="hb-avatar purple">2</span>
                <h3 class="hb-card-title">Tạo Facebook App (chỉ làm 1 lần)</h3>
              </div>
              <a class="hb-btn sm" href="https://developers.facebook.com/apps" target="_blank" rel="noopener">Mở Meta ↗</a>
            </div>
            <ol style="margin:6px 0 0;padding-left:18px;color:var(--text-secondary);font-size:13px;line-height:1.7">
              <li>Vào <b>developers.facebook.com/apps</b> → <b>Create App</b> → chọn loại <b>Business</b> (hoặc Other).</li>
              <li>Thêm sản phẩm <b>Facebook Login</b> (chọn bản thường, không chọn bản <i>for Business</i>).</li>
              <li><b>Valid OAuth Redirect URIs</b>: để trống nếu chạy <code>localhost</code>; dán đúng <code>https://&lt;domain&gt;/connect/oauth/callback</code> nếu chạy VPS (và điền tên miền trần vào <b>App Settings → Basic → App Domains</b>).</li>
              <li>Giữ app ở chế độ <b>Development</b> (bạn là Admin của App &amp; Fanpage — <b>không cần</b> Xác minh doanh nghiệp hay App Review).</li>
              <li>Vào <b>App Settings → Basic</b> copy <b>App ID</b> và <b>App Secret</b>.</li>
            </ol>
          </div>

          <div class="hb-card">
            <div class="hb-card-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="hb-avatar teal">3</span>
                <h3 class="hb-card-title">Đăng nhập OAuth trong FuxRead-M</h3>
              </div>
              <button type="button" class="hb-btn sm" id="goMcpBtn">Mở MCP Hub</button>
            </div>
            <ol style="margin:6px 0 0;padding-left:18px;color:var(--text-secondary);font-size:13px;line-height:1.7">
              <li>Trong <b>MCP Hub</b> → thẻ <b>Facebook Trang (tự tạo app - Graph API)</b> → bấm <b>Kết nối</b>.</li>
              <li>Dán <b>App ID</b> và <b>App Secret</b> → bấm <b>Tiếp tục đăng nhập OAuth →</b>.</li>
              <li>Khi cửa sổ Facebook mở ra, <b>nhớ tick chọn các Fanpage</b> muốn AI quản lý rồi bấm Đồng ý.</li>
              <li><i>Mẹo:</i> Nếu thấy bảng cảnh báo <code>Invalid Scopes: pages_show_list...</code> ở chế độ Development, cứ bấm <b>OK</b> đi tiếp — Facebook vẫn cấp đủ 4 quyền cho Admin app.</li>
            </ol>
          </div>

          <div class="hb-card">
            <div class="hb-card-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="hb-avatar green">4</span>
                <h3 class="hb-card-title">Bật quyền FULL &amp; Test bằng Chat</h3>
              </div>
              <button type="button" class="hb-btn sm primary" id="goChatBtn">Mở Chat</button>
            </div>
            <ol style="margin:6px 0 0;padding-left:18px;color:var(--text-secondary);font-size:13px;line-height:1.7">
              <li>Bấm <b>Làm mới</b> trong MCP Hub → tài khoản hiện trong bảng <b>Đã kết nối</b>.</li>
              <li>Mặc định ở mức <b>READONLY (Chỉ đọc)</b>. Để AI đăng bài/ảnh/video &amp; trả lời bình luận, đổi dropdown phân quyền sang <b>FULL (Toàn quyền)</b>.</li>
              <li>Token sống ~60 ngày và tự gia hạn. Thử gõ trong Chat:
                <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px">
                  <code>"Liệt kê các Fanpage của tôi"</code>
                  <code>"Đăng video Videos/review.mp4 lên Trang Shop ABC, tiêu đề ..."</code>
                  <code>"Đọc bình luận bài mới nhất và trả lời khách hỏi giá"</code>
                </div>
              </li>
            </ol>
          </div>
        </div>

        <!-- Troubleshooting Table -->
        <div class="hb-sec-head"><h2 class="hb-sec-title">Xử lý nhanh các lỗi thường gặp</h2></div>
        <div class="hb-table-wrap">
          <table class="hb-table">
            <thead><tr><th>Lỗi gặp phải</th><th>Nguyên nhân &amp; Cách xử lý</th></tr></thead>
            <tbody>
              <tr>
                <td style="font-weight:500;color:var(--red)">Facebook báo "URL bị chặn"</td>
                <td style="color:var(--text-secondary)">Redirect URI không khớp từng ký tự. Dùng nút <b>Sao chép</b> ở trên. Trên máy cá nhân bắt buộc dùng <code>localhost</code>, không dùng <code>127.0.0.1</code>.</td>
              </tr>
              <tr>
                <td style="font-weight:500;color:var(--amber)">"Miền của URL không được đưa vào miền ứng dụng"</td>
                <td style="color:var(--text-secondary)">Khi chạy VPS cần điền tên miền trần (vd <code>ai.tenmien.com</code>, bỏ <code>https://</code>) vào <b>App Settings → Basic → App Domains</b>.</td>
              </tr>
              <tr>
                <td style="font-weight:500">Báo "Chưa kết nối Facebook Trang" / không thấy Page</td>
                <td style="color:var(--text-secondary)">Quên tick chọn Fanpage lúc đăng nhập OAuth → bấm <b>Kết nối lại</b> trong MCP Hub và chọn lại các Page.</td>
              </tr>
              <tr>
                <td style="font-weight:500">Đăng bài/video bị chặn không đủ quyền</td>
                <td style="color:var(--text-secondary)">Kết nối đang ở mức <b>READONLY</b>. Đổi sang <b>FULL (Toàn quyền)</b> trong bảng Đã kết nối.</td>
              </tr>
              <tr>
                <td style="font-weight:500">Đăng video xong chưa thấy ngay trên Page</td>
                <td style="color:var(--text-secondary)">Video tải qua <code>graph-video.facebook.com</code> cần Meta xử lý nền 1–3 phút mới hiển thị.</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;

      stage.querySelectorAll('[data-copy]').forEach((b) => {
        b.onclick = () => copyText(b.dataset.copy, b.dataset.copyLbl || 'URL');
      });
      stage.querySelector('#goStoreBtn').onclick = () => navigate('hub');
      stage.querySelector('#goMcpBtn').onclick = () => navigate('hub');
      stage.querySelector('#goChatBtn').onclick = () => navigate('chat');
    } else if (tab === 'vps') {
      const cmdBackup = `tar -czf fux-backup-$(date +%F).tar.gz brains/ .env server/settings.json`;
      const cmdRun = `python -m uvicorn main:app --app-dir server --host 0.0.0.0 --port 7777`;
      const cmdDocker = `docker compose up -d --build`;

      stage.innerHTML = `
        <div class="hb-card" style="margin-bottom:18px;border-color:rgba(99,132,255,0.35);background:var(--blue-soft)">
          <div style="font-weight:600;margin-bottom:4px">Mẹo giữ nguyên Facebook OAuth &amp; toàn bộ trí nhớ khi thay fux-manager bằng fuxread-m</div>
          <div style="font-size:12.5px;color:var(--text-secondary)">
            Vì <b>fuxread-m</b> dùng chung cấu trúc backend FastAPI, <code>brains/</code> và <code>STATE_DIR</code> của <b>fux-manager</b>, bạn chỉ cần giữ nguyên tên miền HTTPS cũ và copy thư mục dữ liệu sang là toàn bộ lịch sử chat, Second Brain, API key đã mã hoá và Facebook OAuth tiếp tục chạy mượt mà.
          </div>
        </div>

        <div class="hb-grid-2" style="margin-bottom:18px">
          <div class="hb-card">
            <div class="hb-card-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="hb-avatar blue">1</span>
                <h3 class="hb-card-title">Backup dữ liệu fux-manager trên VPS</h3>
              </div>
              <button type="button" class="hb-btn sm" data-copy="${esc(cmdBackup)}" data-copy-lbl="lệnh backup">Sao chép</button>
            </div>
            <p class="hb-card-desc">SSH vào VPS, vào thư mục <code>fux-manager</code> cũ và sao lưu toàn bộ Second Brain + state (<code>JAVIS_STATE_DIR</code>, <code>brains/</code>, <code>.env</code>):</p>
            <pre style="margin:10px 0 0;padding:10px 12px;border-radius:8px;background:var(--bg-input);border:1px solid var(--border);font-family:var(--font-mono);font-size:12px;overflow-x:auto">${esc(cmdBackup)}</pre>
          </div>

          <div class="hb-card">
            <div class="hb-card-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="hb-avatar purple">2</span>
                <h3 class="hb-card-title">Đẩy source fuxread-m lên VPS</h3>
              </div>
            </div>
            <ul style="margin:6px 0 0;padding-left:18px;color:var(--text-secondary);font-size:13px;line-height:1.7">
              <li>Đẩy thư mục <code>D:\\Fux\\fuxread-m</code> lên GitHub Private Repo (hoặc dùng <code>scp</code> / <code>rsync</code> lên VPS).</li>
              <li>Copy lại thư mục <code>brains/</code>, file <code>.env</code> và thư mục state (<code>STATE_DIR</code> chứa <code>.secret_key</code>, <code>settings.json</code>, <code>conversations.db</code>, <code>mcp_servers.json</code>) từ bản cũ sang.</li>
              <li><b>Quan trọng:</b> giữ đúng file <code>.secret_key</code> để không phải nhập lại API key &amp; token đã mã hoá.</li>
            </ul>
          </div>

          <div class="hb-card">
            <div class="hb-card-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="hb-avatar teal">3</span>
                <h3 class="hb-card-title">Dừng bản cũ &amp; Khởi chạy fuxread-m</h3>
              </div>
              <button type="button" class="hb-btn sm" data-copy="${esc(cmdDocker)}" data-copy-lbl="lệnh Docker">Copy Docker</button>
            </div>
            <p class="hb-card-desc">Nếu chạy Docker Compose (giữ nguyên cổng và volume map như bản cũ):</p>
            <pre style="margin:8px 0 10px;padding:10px 12px;border-radius:8px;background:var(--bg-input);border:1px solid var(--border);font-family:var(--font-mono);font-size:12px;overflow-x:auto">${esc(cmdDocker)}</pre>
            <p class="hb-card-desc">Hoặc chạy trực tiếp bằng Python / systemd:</p>
            <pre style="margin:8px 0 0;padding:10px 12px;border-radius:8px;background:var(--bg-input);border:1px solid var(--border);font-family:var(--font-mono);font-size:12px;overflow-x:auto">${esc(cmdRun)}</pre>
          </div>

          <div class="hb-card">
            <div class="hb-card-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="hb-avatar green">4</span>
                <h3 class="hb-card-title">Kiểm tra sau khi thay thế trên VPS</h3>
              </div>
            </div>
            <ul style="margin:6px 0 0;padding-left:18px;color:var(--text-secondary);font-size:13px;line-height:1.7">
              <li>Mở <code>https://&lt;ten-mien-cua-ban&gt;</code> — kiểm tra giao diện Harbor hiển thị đầy đủ và yêu cầu đăng nhập / 2FA.</li>
              <li>Nếu đổi sang tên miền mới: cập nhật lại <b>Valid OAuth Redirect URIs</b> và <b>App Domains</b> trên Facebook App theo tên miền mới.</li>
              <li>Vào <b>MCP Hub</b> bấm <b>Kiểm tra</b> trên kết nối Facebook Trang / Meta Ads và kiểm tra <code>/health</code> trả về 200 OK.</li>
            </ul>
          </div>
        </div>
      `;

      stage.querySelectorAll('[data-copy]').forEach((b) => {
        b.onclick = () => copyText(b.dataset.copy, b.dataset.copyLbl || 'lệnh');
      });
    } else {
      const others = [
        { name: 'Botcake (Messenger / Fanpage Chatbot)', badge: 'Có sẵn trong MCP Hub', cls: 'green', desc: 'Quản lý khách hàng, tag, flow và gửi tin nhắn chăm sóc khách hàng qua Botcake Public API (chỉ cần Page ID + API Key).' },
        { name: 'Zalo (Zalo Bot & Zalo Cá Nhân QR)', badge: 'Có sẵn', cls: 'green', desc: 'Hỗ trợ cả Zalo Bot chính thức (token) lẫn Zalo Agent MCP quét mã QR, tích hợp hộp thư chung tiếp quản khách hàng.' },
        { name: 'Google Workspace & Google Ads', badge: 'OAuth / Service Account', cls: 'blue', desc: 'Kết nối Gmail, Google Calendar, Google Sheets, Drive và Google Ads trực tiếp trong MCP Hub.' },
        { name: 'YouTube (Đọc + Đăng Video Data API v3)', badge: 'Có sẵn', cls: 'blue', desc: 'Đọc phụ đề video đối thủ miễn phí hoặc đăng video trực tiếp qua YouTube Data API v3 / Composio.' },
        { name: 'Shopee & TikTok Shop (Open API v2)', badge: 'Có sẵn', cls: 'amber', desc: 'Kết nối đơn hàng, sản phẩm, tồn kho và affiliate trong MCP Hub (hoặc qua Pancake POS).' },
      ];
      stage.innerHTML = `
        <div class="hb-grid-2">
          ${others
            .map(
              (o) => `
              <div class="hb-card">
                <div class="hb-card-head">
                  <h3 class="hb-card-title">${esc(o.name)}</h3>
                  <span class="hb-pill ${o.cls}">${esc(o.badge)}</span>
                </div>
                <p class="hb-card-desc">${esc(o.desc)}</p>
              </div>
            `
            )
            .join('')}
        </div>
      `;
    }

    root.querySelector('#guideGoHub').onclick = () => navigate('hub');
    root.querySelectorAll('#guideTabs .hb-subtab').forEach((b) => {
      b.onclick = () => {
        tab = b.dataset.gt;
        draw();
      };
    });
  };

  draw();
}
