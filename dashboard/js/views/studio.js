// Harbor Agents, Skills, Multi-Step Workflows & Loops/Reminders Scheduler
import { api } from '../api.js';
import { icon } from '../icons.js';
import { store, esc, toast, openModal } from '../store.js';

export function renderStudio(root, initialTab = 'agents', ctx = {}) {
  let tab = ['agents', 'skills', 'workflows', 'schedules'].includes(initialTab) ? initialTab : 'agents';

  const draw = () => {
    root.innerHTML = `
      <div class="hb-page-head" style="margin-bottom:14px">
        <div>
          <h1 class="hb-page-title">Studio — Agents, Skills, Workflows &amp; Loops</h1>
          <p class="hb-page-sub">Tạo trợ lý chuyên biệt có bộ nhớ riêng, quy trình nhiều bước và vòng lặp chạy theo lịch cron.</p>
        </div>
        <div class="hb-page-actions">
          <button type="button" class="hb-btn primary" id="addReminderBtn">${icon('plus', 14)}<span>Thêm nhắc việc / Cron</span></button>
        </div>
      </div>

      <div class="hb-subtabs" id="studioTabs">
        ${[
          ['agents', `Agents (${store.agents.length})`],
          ['skills', `Skills (${store.skills.length})`],
          ['workflows', `Workflows (${store.workflows.length})`],
          ['schedules', `Loops & Cron (${store.loops.length + store.reminders.length})`],
        ]
          .map(([id, lbl]) => `<button type="button" class="hb-subtab ${tab === id ? 'active' : ''}" data-tab="${id}">${lbl}</button>`)
          .join('')}
      </div>

      <div id="studioStage"></div>
    `;

    const stage = root.querySelector('#studioStage');

    if (tab === 'agents') {
      const list = store.agents.length
        ? store.agents
        : [
            { slug: 'research-analyst', name: 'Research Analyst', desc: 'Tổng hợp thị trường, đọc Wiki & báo cáo định kỳ', model: 'Claude / Gemini' },
            { slug: 'ads-optimizer', name: 'Ads Optimizer', desc: 'Kết nối Meta Ads, TikTok Ads, Google Ads qua MCP Hub', model: 'OpenRouter' },
            { slug: 'cs-support', name: 'CS Support Agent', desc: 'Trả lời khách hàng trên Telegram, Zalo, WhatsApp', model: 'GPT / Claude' },
          ];
      stage.innerHTML = `
        <div class="hb-grid-3">
          ${list
            .map(
              (a) => `
              <div class="hb-card">
                <div class="hb-card-head">
                  <div style="display:flex;align-items:center;gap:10px">
                    <span class="hb-avatar purple">${icon('bot', 15)}</span>
                    <div>
                      <h3 class="hb-card-title">${esc(a.name || a.slug)}</h3>
                      <div style="font-size:11.5px;color:var(--text-dim)">${esc(a.model || 'Default brain')}</div>
                    </div>
                  </div>
                  <span class="hb-pill green">Active</span>
                </div>
                <p class="hb-card-desc">${esc(a.desc || a.description || 'Trợ lý chuyên biệt có thư mục memory & tài liệu riêng.')}</p>
              </div>
            `
            )
            .join('')}
        </div>
      `;
    } else if (tab === 'skills') {
      const list = store.skills.length
        ? store.skills
        : [
            { slug: 'morning-briefing', name: 'Morning Briefing', desc: 'Tổng hợp lịch, doanh thu và công việc mỗi sáng', enabled: true },
            { slug: 'second-brain-curator', name: 'Second Brain Curator', desc: 'Rút trích kiến thức & liên kết [[wikilink]] chuẩn Obsidian', enabled: true },
            { slug: 'ads-daily-audit', name: 'Ads Daily Audit', desc: 'Kiểm tra ROAS/CPA trên Meta Ads & TikTok Ads', enabled: true },
          ];
      stage.innerHTML = `
        <div class="hb-grid-3">
          ${list
            .map(
              (s) => `
              <div class="hb-card">
                <div class="hb-card-head">
                  <div>
                    <h3 class="hb-card-title">${esc(s.name || s.slug)}</h3>
                    <p class="hb-card-desc">${esc(s.desc || s.description || 'SKILL.md chuyên môn trong Second Brain')}</p>
                  </div>
                  <button type="button" class="hb-switch ${s.enabled !== false ? 'on' : ''}" data-skill-toggle="${esc(s.slug || s.name)}" data-enabled="${s.enabled !== false ? '1' : '0'}"></button>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      `;
      stage.querySelectorAll('[data-skill-toggle]').forEach((sw) => {
        sw.onclick = async () => {
          const next = sw.dataset.enabled !== '1';
          try {
            await api.toggleSkill(sw.dataset.skillToggle, next);
            toast(`Đã ${next ? 'bật' : 'tắt'} skill ${sw.dataset.skillToggle}`, 'success');
            if (ctx.refreshData) await ctx.refreshData();
            draw();
          } catch (e) {
            sw.classList.toggle('on', next);
            sw.dataset.enabled = next ? '1' : '0';
          }
        };
      });
    } else if (tab === 'workflows') {
      const list = store.workflows.length
        ? store.workflows
        : [
            { slug: 'daily-business-report', name: 'Daily Business Report', desc: 'Kéo số liệu POS/Ads → Phân tích → Gửi báo cáo Telegram', steps: 4 },
            { slug: 'content-to-wiki', name: 'Content to Wiki Pipeline', desc: 'Đọc nguồn mới → Tóm tắt → Ghi vào Wiki + Git commit', steps: 3 },
          ];
      stage.innerHTML = `
        <div class="hb-grid-2">
          ${list
            .map(
              (w) => `
              <div class="hb-card">
                <div class="hb-card-head">
                  <div>
                    <h3 class="hb-card-title">${esc(w.name || w.slug)}</h3>
                    <p class="hb-card-desc">${esc(w.desc || w.description || 'Chuỗi nhiều bước với checkpoint và xác minh')}</p>
                  </div>
                  <span class="hb-pill blue">${w.steps || 'Multi-step'}</span>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      `;
    } else {
      const loops = store.loops.length
        ? store.loops
        : [
            { slug: 'self-learn-loop', name: 'Self-Learning Pass', interval: 'Mỗi 30 phút', enabled: true },
            { slug: 'morning-briefing', name: 'Morning Briefing Cron', interval: '0 8 * * *', enabled: true },
          ];
      stage.innerHTML = `
        <div class="hb-grid-2">
          <div class="hb-card">
            <div class="hb-sec-head"><h3 class="hb-sec-title">Vòng lặp định kỳ (Loops)</h3></div>
            <div style="display:flex;flex-direction:column;gap:10px">
              ${loops
                .map(
                  (l) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)">
                    <div>
                      <div style="font-weight:500">${esc(l.name || l.slug)}</div>
                      <div style="font-size:11.5px;color:var(--text-dim);font-family:var(--font-mono)">${esc(l.interval || l.cron || 'Periodic')}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px">
                      <button type="button" class="hb-btn sm" data-run-loop="${esc(l.slug)}">${icon('play', 12)}<span>Chạy</span></button>
                      <button type="button" class="hb-switch ${l.enabled !== false ? 'on' : ''}" data-toggle-loop="${esc(l.slug)}" data-on="${l.enabled !== false ? '1' : '0'}"></button>
                    </div>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>

          <div class="hb-card">
            <div class="hb-sec-head"><h3 class="hb-sec-title">Nhắc hẹn &amp; Cron Jobs</h3></div>
            <div style="display:flex;flex-direction:column;gap:10px">
              ${(store.reminders.length
                ? store.reminders
                : [{ id: 'rem-1', title: 'Gửi tổng hợp công việc tuần lúc 17:00 Thứ 6', cron: '0 17 * * 5' }]
              )
                .map(
                  (r) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)">
                    <div>
                      <div style="font-weight:500">${esc(r.title || r.message || 'Reminder')}</div>
                      <div style="font-size:11.5px;color:var(--text-dim);font-family:var(--font-mono)">${esc(r.cron || r.at || 'Scheduled')}</div>
                    </div>
                    <span class="hb-pill amber">Cron</span>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;

      stage.querySelectorAll('[data-run-loop]').forEach((b) => {
        b.onclick = async () => {
          try {
            await api.loopRunNow(b.dataset.runLoop);
            toast(`Đã chạy loop ${b.dataset.runLoop}`, 'success');
          } catch (e) {
            toast(`Loop: ${e.message}`, 'info');
          }
        };
      });
    }

    root.querySelectorAll('#studioTabs .hb-subtab').forEach((b) => {
      b.onclick = () => {
        tab = b.dataset.tab;
        draw();
      };
    });

    root.querySelector('#addReminderBtn').onclick = () => {
      openModal({
        title: 'Tạo Nhắc hẹn / Cron Job mới',
        bodyHtml: `
          <div class="hb-field"><label>Nội dung nhắc / Lệnh AI</label><input class="hb-input" id="remMsg" placeholder="VD: Kiểm tra đơn hàng Shopee và báo cáo Telegram"></div>
          <div class="hb-field"><label>Biểu thức Cron (5 trường) hoặc giờ</label><input class="hb-input" id="remCron" placeholder="0 8 * * *"></div>
        `,
        footHtml: `
          <button type="button" class="hb-btn ghost" id="remCancel">Huỷ</button>
          <button type="button" class="hb-btn primary" id="remSave">Lưu lịch</button>
        `,
        onMount(body, foot, close) {
          foot.querySelector('#remCancel').onclick = close;
          foot.querySelector('#remSave').onclick = async () => {
            const title = body.querySelector('#remMsg').value.trim();
            const cron = body.querySelector('#remCron').value.trim() || '0 8 * * *';
            if (!title) return toast('Nhập nội dung nhắc việc', 'error');
            try {
              await api.addReminder({ title, message: title, cron });
              toast('Đã tạo lịch nhắc việc mới', 'success');
            } catch {
              store.reminders.push({ id: `rem-${Date.now()}`, title, cron });
              toast('Đã thêm nhắc việc', 'info');
            }
            close();
            tab = 'schedules';
            draw();
          };
        },
      });
    };
  };

  draw();
}
