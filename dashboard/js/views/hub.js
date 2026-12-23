// Harbor MCP Hub (Live Catalog, Javis Store, OAuth/API Key Connect, Permissions), Plugins, Chatbots & PTY Terminal
import { api, wsUrl } from '../api.js?v=2';
import { icon } from '../icons.js';
import { store, esc, toast, openModal } from '../store.js';

function pickText(v) {
  if (!v) return '';
  if (typeof v === 'string') return v;
  return v.vi || v.en || Object.values(v)[0] || '';
}

export async function renderHub(root, initialTab = 'mcp') {
  let tab = ['mcp', 'store', 'plugins', 'chatbots', 'terminal'].includes(initialTab) ? initialTab : 'mcp';
  let catalogData = { catalog: [], connections: [] };
  let storePacks = [];
  let storeLoaded = false;
  let searchQ = '';
  let termWs = null;

  const loadCatalog = async () => {
    try {
      const res = await api.connectCatalog();
      if (res && (Array.isArray(res.catalog) || Array.isArray(res.connections))) {
        catalogData = { catalog: res.catalog || [], connections: res.connections || [] };
      }
    } catch {}
  };

  const loadStore = async (refresh = false) => {
    try {
      const res = await api.packsStore(refresh);
      storePacks = res?.packs || [];
      storeLoaded = true;
    } catch (e) {
      storeLoaded = true;
      toast(`Không tải được Javis Store: ${e.message}`, 'error');
    }
  };

  await loadCatalog();

  const openConnectModal = (conn) => {
    const auth = conn.auth || {};
    const authType = String(auth.type || 'apikey').toLowerCase();
    const fields = Array.isArray(auth.fields) ? auth.fields : [];
    const callbackUrl = `${location.origin}/connect/oauth/callback`;
    const isFb = /facebook|meta/i.test(`${conn.id} ${conn.name}`);
    const is127 = location.hostname === '127.0.0.1';

    openModal({
      title: `Kết nối ${conn.name || conn.id}`,
      bodyHtml: `
        <p style="margin:0;font-size:12.5px;color:var(--text-muted);line-height:1.5">${esc(conn.description || '')}</p>
        ${
          isFb && is127
            ? `<div class="hb-card" style="padding:10px 12px;border-color:rgba(245,158,11,0.45);background:var(--amber-soft);color:var(--amber);font-size:12px">
                ⚠️ Facebook chỉ cho phép OAuth về <b>localhost</b>, không chấp nhận <b>127.0.0.1</b>. Hãy mở dashboard bằng
                <a href="${esc(location.href.replace('127.0.0.1', 'localhost'))}" style="text-decoration:underline;font-weight:600">http://localhost:${esc(location.port || '7788')}/#hub</a> trước khi bấm Kết nối!
              </div>`
            : ''
        }
        ${
          authType === 'oauth'
            ? `<div class="hb-field">
                <label>OAuth Redirect URI (dán vào Facebook/Google App khi chạy VPS)</label>
                <div style="display:flex;gap:6px">
                  <input class="hb-input" id="oauthCbUri" value="${esc(callbackUrl)}" readonly style="flex:1;font-family:var(--font-mono);font-size:11.5px">
                  <button type="button" class="hb-btn sm" id="copyCbBtn">Sao chép</button>
                </div>
              </div>`
            : ''
        }
        <div class="hb-field">
          <label>Tên gợi nhớ tài khoản (tuỳ chọn)</label>
          <input class="hb-input" id="cnLabel" placeholder="VD: Fanpage Shop ABC">
        </div>
        ${fields
          .map(
            (f) => `
            <div class="hb-field">
              <label>${esc(f.label || f.key)}${f.required === false ? ' <span style="color:var(--text-dim)">(tuỳ chọn)</span>' : ''}</label>
              <input class="hb-input" data-fkey="${esc(f.key)}" type="${/secret|token|key|pass/i.test(f.key) ? 'password' : 'text'}" placeholder="${esc(f.placeholder || '')}" autocomplete="off">
            </div>
          `
          )
          .join('')}
        ${
          auth.guide_url
            ? `<a href="${esc(auth.guide_url)}" target="_blank" rel="noopener" style="font-size:12px;color:var(--blue)">Xem hướng dẫn lấy khoá ↗</a>`
            : ''
        }
        <div id="cnErr" style="color:var(--red);font-size:12px"></div>
      `,
      footHtml: `
        <button type="button" class="hb-btn ghost" id="cnCancel">Huỷ</button>
        <button type="button" class="hb-btn primary" id="cnSubmit">${authType === 'oauth' ? 'Tiếp tục đăng nhập OAuth →' : 'Kết nối & Kiểm tra'}</button>
      `,
      onMount(body, foot, close) {
        const copyBtn = body.querySelector('#copyCbBtn');
        if (copyBtn) {
          copyBtn.onclick = () => {
            navigator.clipboard?.writeText(callbackUrl);
            toast('Đã sao chép Redirect URI', 'success');
          };
        }
        foot.querySelector('#cnCancel').onclick = close;
        foot.querySelector('#cnSubmit').onclick = async () => {
          const btn = foot.querySelector('#cnSubmit');
          const errEl = body.querySelector('#cnErr');
          errEl.textContent = '';
          const label = body.querySelector('#cnLabel').value.trim();
          const fvals = {};
          body.querySelectorAll('[data-fkey]').forEach((inp) => {
            const v = inp.value.trim();
            if (v) fvals[inp.dataset.fkey] = v;
          });
          btn.disabled = true;
          btn.textContent = 'Đang kết nối...';
          try {
            if (authType === 'oauth') {
              const res = await api.connectOauthStart({ connector_id: conn.id, label, fields: fvals });
              if (!res.ok) throw new Error(res.error || 'Không khởi tạo được OAuth');
              const url = res.auth_url || res.url;
              if (url) {
                window.open(url, '_blank', 'width=640,height=760');
                toast('Đã mở trang đăng nhập OAuth — hoàn tất rồi bấm Làm mới', 'success');
                close();
              } else {
                toast('Đã khởi tạo kết nối OAuth', 'success');
                close();
              }
            } else {
              const res = await api.connectAdd({ connector_id: conn.id, label, fields: fvals });
              if (res && res.ok === false) throw new Error(res.error || 'Kết nối thất bại');
              toast(`Đã kết nối ${conn.name || conn.id}`, 'success');
              close();
              await loadCatalog();
              draw();
            }
          } catch (e) {
            errEl.textContent = e.message || 'Lỗi kết nối';
          } finally {
            btn.disabled = false;
            btn.textContent = authType === 'oauth' ? 'Tiếp tục đăng nhập OAuth →' : 'Kết nối & Kiểm tra';
          }
        };
      },
    });
  };

  const installPack = async (pack) => {
    const url = pack?.download?.url;
    if (!url) return toast('Gói này không có link tải tự động', 'info');
    toast(`Đang tải và kiểm tra gói ${pickText(pack.name)}...`, 'info');
    try {
      const inspected = await api.packsInstallUrl(url);
      if (!inspected?.ok) throw new Error(inspected?.error || 'Không kiểm tra được gói');
      const res = await api.packsInstall({
        staging_id: inspected.staging_id,
        consent_sha256: inspected.sha256 || inspected.consent_sha256,
        enable: true,
        brain: store.activeBrain || 'brain',
        source: { kind: 'store', url },
      });
      if (!res?.ok) throw new Error(res?.error || 'Cài gói thất bại');
      toast(`Đã cài đặt ${pickText(pack.name)}! Chuyển sang tab MCP Hub để kết nối.`, 'success');
      await Promise.all([loadCatalog(), loadStore(false)]);
      tab = 'mcp';
      draw();
    } catch (e) {
      toast(`Lỗi cài đặt: ${e.message}`, 'error');
    }
  };

  const draw = () => {
    const connections = catalogData.connections || [];
    const catalog = catalogData.catalog || [];
    const q = searchQ.toLowerCase();

    root.innerHTML = `
      <div class="hb-page-head" style="margin-bottom:14px">
        <div>
          <h1 class="hb-page-title">MCP Hub, Store, Plugins &amp; Terminal</h1>
          <p class="hb-page-sub">Cài dịch vụ từ Javis Store (Facebook Trang, Meta Ads, Pancake...), đăng nhập OAuth/API Key và kiểm soát phân quyền cứng (readonly / safe / full).</p>
        </div>
        <div class="hb-page-actions">
          <button type="button" class="hb-btn" id="refreshHubBtn">${icon('refresh', 14)}<span>Làm mới</span></button>
        </div>
      </div>

      <div class="hb-subtabs" id="hubTabs">
        ${[
          ['mcp', `MCP Hub (${connections.length} đã nối · ${catalog.length} sẵn có)`],
          ['store', 'Javis Store (Cài Facebook / Meta Ads...)'],
          ['plugins', `Plugins (${store.plugins.length})`],
          ['chatbots', `Chatbots & Inbox`],
          ['terminal', 'Web PTY Terminal'],
        ]
          .map(([id, lbl]) => `<button type="button" class="hb-subtab ${tab === id ? 'active' : ''}" data-tab="${id}">${lbl}</button>`)
          .join('')}
      </div>

      <div id="hubStage"></div>
    `;

    const stage = root.querySelector('#hubStage');

    if (tab === 'mcp') {
      const filteredCat = catalog.filter(
        (c) => !q || `${c.name} ${c.id} ${c.category} ${c.description}`.toLowerCase().includes(q)
      );

      stage.innerHTML = `
        ${
          connections.length
            ? `
          <div class="hb-sec-head"><h2 class="hb-sec-title">Đã kết nối (${connections.length})</h2></div>
          <div class="hb-table-wrap" style="margin-bottom:24px">
            <table class="hb-table">
              <thead><tr><th>Tài khoản</th><th>Dịch vụ</th><th>Phân quyền cứng</th><th>Thao tác</th></tr></thead>
              <tbody>
                ${connections
                  .map((c) => {
                    const perm = String(c.perm || 'readonly').toLowerCase();
                    return `
                      <tr>
                        <td style="font-weight:600">${esc(c.label || c.id)}</td>
                        <td style="color:var(--text-muted)">${esc(c.connector_name || c.connector_id)}</td>
                        <td>
                          <select class="hb-select" data-perm-id="${esc(c.id)}" style="height:28px;font-size:12px">
                            <option value="readonly" ${perm === 'readonly' ? 'selected' : ''}>READONLY (Chỉ đọc)</option>
                            <option value="safe" ${perm === 'safe' ? 'selected' : ''}>SAFE (An toàn / Nháp)</option>
                            <option value="full" ${perm === 'full' ? 'selected' : ''}>FULL (Toàn quyền đăng/gửi)</option>
                          </select>
                        </td>
                        <td>
                          <div style="display:flex;gap:6px;flex-wrap:wrap">
                            <button type="button" class="hb-btn sm" data-test-id="${esc(c.id)}">Kiểm tra</button>
                            ${c.auth === 'oauth' ? `<button type="button" class="hb-btn sm" data-reauth-id="${esc(c.id)}">Kết nối lại</button>` : ''}
                            <button type="button" class="hb-btn sm danger" data-del-id="${esc(c.id)}">Xoá</button>
                          </div>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>`
            : ''
        }

        <div class="hb-toolbar">
          <div class="hb-toolbar-left">
            <h2 class="hb-sec-title" style="margin-right:8px">Kết nối sẵn có (${filteredCat.length})</h2>
            <input class="hb-input" id="hubSearch" value="${esc(searchQ)}" placeholder="Tìm Facebook, Zalo, Google, Shopee..." style="width:260px">
          </div>
          <button type="button" class="hb-btn sm primary" id="openStoreShortcut">${icon('plus', 13)}<span>Cài thêm từ Javis Store (Facebook Trang, Meta Ads)</span></button>
        </div>

        <div class="hb-grid-3">
          ${filteredCat
            .map(
              (c) => `
              <div class="hb-card">
                <div class="hb-card-head">
                  <div>
                    <h3 class="hb-card-title">${esc(c.name || c.id)}</h3>
                    <div style="font-size:11.5px;color:var(--text-dim);margin-top:2px">${esc(c.category || 'MCP')} · ${esc((c.auth?.type || 'apikey').toUpperCase())}</div>
                  </div>
                  <span class="hb-pill ${c.default_perm === 'full' ? 'amber' : 'green'}">${esc((c.default_perm || 'readonly').toUpperCase())}</span>
                </div>
                <p class="hb-card-desc">${esc(c.description || '')}</p>
                <div style="margin-top:12px;display:flex;justify-content:flex-end">
                  <button type="button" class="hb-btn sm primary" data-connect-id="${esc(c.id)}">${icon('plug', 13)}<span>Kết nối</span></button>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      `;

      stage.querySelector('#hubSearch').oninput = (e) => {
        searchQ = e.target.value;
        draw();
      };
      stage.querySelector('#openStoreShortcut').onclick = async () => {
        tab = 'store';
        if (!storeLoaded) await loadStore(false);
        draw();
      };
      stage.querySelectorAll('[data-connect-id]').forEach((b) => {
        b.onclick = () => {
          const conn = catalog.find((x) => x.id === b.dataset.connectId);
          if (conn) openConnectModal(conn);
        };
      });
      stage.querySelectorAll('[data-perm-id]').forEach((sel) => {
        sel.onchange = async () => {
          try {
            await api.connectUpdate({ id: sel.dataset.permId, perm: sel.value });
            toast(`Đã đổi quyền sang ${sel.value.toUpperCase()}`, 'success');
          } catch (e) {
            toast(`Lỗi đổi quyền: ${e.message}`, 'error');
          }
        };
      });
      stage.querySelectorAll('[data-test-id]').forEach((b) => {
        b.onclick = async () => {
          try {
            const r = await api.connectTest(b.dataset.testId);
            toast(r?.ok ? 'Kết nối hoạt động tốt!' : `Lỗi: ${r?.error || 'Không kết nối được'}`, r?.ok ? 'success' : 'error');
          } catch (e) {
            toast(`Lỗi test: ${e.message}`, 'error');
          }
        };
      });
      stage.querySelectorAll('[data-reauth-id]').forEach((b) => {
        b.onclick = async () => {
          try {
            const r = await api.connectOauthStart({ id: b.dataset.reauthId });
            if (r?.auth_url || r?.url) window.open(r.auth_url || r.url, '_blank', 'width=640,height=760');
          } catch (e) {
            toast(`Lỗi OAuth: ${e.message}`, 'error');
          }
        };
      });
      stage.querySelectorAll('[data-del-id]').forEach((b) => {
        b.onclick = async () => {
          if (!confirm('Xoá kết nối này?')) return;
          try {
            await api.connectDelete(b.dataset.delId);
            toast('Đã xoá kết nối', 'info');
            await loadCatalog();
            draw();
          } catch (e) {
            toast(`Lỗi xoá: ${e.message}`, 'error');
          }
        };
      });
    } else if (tab === 'store') {
      const filtered = storePacks.filter(
        (p) => !q || `${pickText(p.name)} ${pickText(p.description)} ${p.id} ${p.nhom}`.toLowerCase().includes(q)
      );
      stage.innerHTML = `
        <div class="hb-toolbar">
          <div class="hb-toolbar-left">
            <input class="hb-input" id="storeSearch" value="${esc(searchQ)}" placeholder="Tìm 'Facebook', 'Meta Ads', 'Pancake'..." style="width:280px">
          </div>
          <button type="button" class="hb-btn sm" id="storeReloadBtn">${icon('refresh', 13)}<span>Tải lại kho</span></button>
        </div>
        ${
          !storeLoaded
            ? `<div style="padding:30px;text-align:center;color:var(--text-muted)">Đang tải danh mục Javis Store...</div>`
            : `<div class="hb-grid-3">
                ${filtered
                  .map(
                    (p) => `
                    <div class="hb-card">
                      <div class="hb-card-head">
                        <div>
                          <h3 class="hb-card-title">${esc(pickText(p.name) || p.id)}</h3>
                          <div style="font-size:11.5px;color:var(--text-dim);margin-top:2px">${esc(p.nhom || p.kind || 'Pack')}</div>
                        </div>
                        <span class="hb-pill ${p.installed ? 'green' : 'blue'}">${p.installed ? 'Đã cài' : 'Store'}</span>
                      </div>
                      <p class="hb-card-desc">${esc(pickText(p.description))}</p>
                      <div style="margin-top:12px;display:flex;justify-content:flex-end">
                        ${
                          p.installed
                            ? `<button type="button" class="hb-btn sm" data-goto-mcp>Mở trong MCP Hub</button>`
                            : p.download?.url
                            ? `<button type="button" class="hb-btn sm primary" data-install-pack="${esc(p.id)}">Cài đặt</button>`
                            : `<span style="font-size:11.5px;color:var(--text-dim)">Có sẵn trong app</span>`
                        }
                      </div>
                    </div>
                  `
                  )
                  .join('')}
              </div>`
        }
      `;
      const sInp = stage.querySelector('#storeSearch');
      if (sInp) sInp.oninput = (e) => { searchQ = e.target.value; draw(); };
      const sRel = stage.querySelector('#storeReloadBtn');
      if (sRel) sRel.onclick = async () => { await loadStore(true); draw(); };
      stage.querySelectorAll('[data-install-pack]').forEach((b) => {
        b.onclick = () => {
          const p = storePacks.find((x) => x.id === b.dataset.installPack);
          if (p) installPack(p);
        };
      });
      stage.querySelectorAll('[data-goto-mcp]').forEach((b) => {
        b.onclick = () => { tab = 'mcp'; draw(); };
      });
    } else if (tab === 'plugins') {
      const list = store.plugins.length
        ? store.plugins
        : [
            { id: 'meta-pages-graph', name: 'meta-pages-graph', desc: 'Quản lý Fanpage Facebook: đăng bài, ảnh, video, đọc/trả lời bình luận', enabled: true },
            { id: 'meta-ads-graph', name: 'meta-ads-graph', desc: 'Đọc số liệu quảng cáo Facebook/Instagram (Graph API)', enabled: true },
            { id: 'javis_task', name: 'javis_task', desc: 'Giao việc vào Kanban Tasks chạy ngầm', enabled: true },
            { id: 'javis_schedule', name: 'javis_schedule', desc: 'Tạo vòng lặp Loops & nhắc hẹn Cron', enabled: true },
          ];
      stage.innerHTML = `
        <div class="hb-grid-3">
          ${list
            .map(
              (p) => `
              <div class="hb-card">
                <div class="hb-card-head">
                  <div>
                    <h3 class="hb-card-title" style="font-family:var(--font-mono)">${esc(p.name || p.slug || p.id)}</h3>
                    <p class="hb-card-desc">${esc(p.desc || p.description || 'Python plugin trong system/plugins/')}</p>
                  </div>
                  <button type="button" class="hb-switch ${p.enabled !== false ? 'on' : ''}" data-plug="${esc(p.slug || p.id || p.name)}" data-on="${p.enabled !== false ? '1' : '0'}"></button>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      `;
      stage.querySelectorAll('[data-plug]').forEach((sw) => {
        sw.onclick = async () => {
          const next = sw.dataset.on !== '1';
          try {
            await api.togglePlugin(sw.dataset.plug, next);
            toast(`Plugin ${sw.dataset.plug}: ${next ? 'ON' : 'OFF'}`, 'success');
          } catch {}
          sw.classList.toggle('on', next);
          sw.dataset.on = next ? '1' : '0';
        };
      });
    } else if (tab === 'chatbots') {
      const channels = [
        { name: 'Telegram Bot', status: 'Ready', mode: 'AI Auto-Reply', desc: 'Nhắn tin điều khiển AI hoặc gắn Agent CSKH riêng' },
        { name: 'Zalo OA / Personal', status: 'Ready', mode: 'Shared Inbox', desc: 'Hộp thư chung, tiếp quản hội thoại bất cứ lúc nào' },
        { name: 'Slack Workspace', status: 'Standby', mode: 'Bot Channel', desc: 'Trả lời theo luồng & kích hoạt workflow nhóm' },
        { name: 'WhatsApp Business', status: 'Standby', mode: 'AI + Takeover', desc: 'Webhook tự động gắn Second Brain riêng cho khách hàng' },
      ];
      stage.innerHTML = `
        <div class="hb-grid-2">
          ${channels
            .map(
              (c) => `
              <div class="hb-card">
                <div class="hb-card-head">
                  <div>
                    <h3 class="hb-card-title">${esc(c.name)}</h3>
                    <p class="hb-card-desc">${esc(c.desc)}</p>
                  </div>
                  <span class="hb-pill ${c.status === 'Ready' ? 'green' : 'amber'}">${esc(c.status)}</span>
                </div>
                <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center">
                  <span class="hb-tag blue">${esc(c.mode)}</span>
                  <span style="font-size:12px;color:var(--text-dim)">Cấu hình qua /chatbots &amp; /channels</span>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      `;
    } else {
      stage.innerHTML = `
        <div class="hb-terminal">
          <div class="hb-term-head">
            <span>${icon('terminal', 13)} FuxRead-M Web PTY Terminal (/ws/terminal)</span>
            <span class="hb-pill green" id="termState">Connecting...</span>
          </div>
          <div class="hb-term-out" id="termOut">FuxRead-M PTY Terminal ready.\n</div>
          <div class="hb-term-in">
            <span style="color:var(--green)">$</span>
            <input id="termCmd" placeholder="Nhập lệnh shell và nhấn Enter..." autocomplete="off">
          </div>
        </div>
      `;
      const outEl = stage.querySelector('#termOut');
      const stateEl = stage.querySelector('#termState');
      const cmdEl = stage.querySelector('#termCmd');

      try {
        if (termWs) termWs.close();
        termWs = new WebSocket(wsUrl('/ws/terminal'));
        termWs.onopen = () => {
          stateEl.textContent = 'PTY Connected';
          stateEl.className = 'hb-pill green';
        };
        termWs.onmessage = (ev) => {
          outEl.textContent += typeof ev.data === 'string' ? ev.data : '';
          outEl.scrollTop = outEl.scrollHeight;
        };
        termWs.onerror = () => {
          stateEl.textContent = 'Local Shell Standby';
          stateEl.className = 'hb-pill amber';
        };
      } catch {}

      cmdEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const v = cmdEl.value;
          cmdEl.value = '';
          if (termWs && termWs.readyState === WebSocket.OPEN) {
            termWs.send(v + '\n');
          } else {
            outEl.textContent += `$ ${v}\n(Terminal PTY chưa mở kết nối WebSocket)\n`;
            outEl.scrollTop = outEl.scrollHeight;
          }
        }
      });
    }

    root.querySelectorAll('#hubTabs .hb-subtab').forEach((b) => {
      b.onclick = async () => {
        tab = b.dataset.tab;
        if (tab === 'store' && !storeLoaded) await loadStore(false);
        draw();
      };
    });

    root.querySelector('#refreshHubBtn').onclick = async () => {
      await loadCatalog();
      if (tab === 'store') await loadStore(true);
      toast('Đã làm mới danh sách kết nối', 'success');
      draw();
    };
  };

  draw();
}
