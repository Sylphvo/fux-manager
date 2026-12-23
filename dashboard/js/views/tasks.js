// Harbor Kanban Board, List, Table & Timeline Gantt — Modeled after harbor-1.jpg & harbor-2.jpg
import { api } from '../api.js';
import { icon } from '../icons.js';
import { store, esc, toast, renderPriority, openModal } from '../store.js';
import { openCreateTaskModal } from '../app.js';

const COLS = [
  { id: 'backlog', label: 'Backlog', dot: 'var(--text-dim)' },
  { id: 'todo', label: 'To Do', dot: 'var(--text-secondary)' },
  { id: 'in_progress', label: 'In Progress', dot: 'var(--amber)' },
  { id: 'review', label: 'Review', dot: 'var(--purple)' },
  { id: 'done', label: 'Done', dot: 'var(--green)' },
];

const TAG_TONES = ['purple', 'blue', 'teal', 'amber', 'pink', 'green'];

function normalizeTasks() {
  if (store.kanban.tasks && store.kanban.tasks.length) {
    return store.kanban.tasks.map((t, i) => ({
      id: t.id || `FUX-${100 + i}`,
      title: t.title || t.goal || 'Untitled task',
      description: t.description || t.spec || '',
      status: normalizeStatus(t.status),
      priority: t.priority || 'med',
      tags: Array.isArray(t.tags) && t.tags.length ? t.tags : [t.worker || 'AI Work'],
      due: t.due || t.created_at?.slice(0, 10) || 'Queued',
      subtasks: t.subtasks || null,
      owner: (t.worker || 'AI').slice(0, 2).toUpperCase(),
      startDay: (i * 2) % 14,
      span: 3 + (i % 4),
    }));
  }
  return [
    { id: 'FUX-130', title: 'Tổng hợp ghi chú Second Brain & liên kết [[wikilink]]', status: 'backlog', priority: 'low', tags: ['Second Brain'], due: 'Jan 3', owner: 'AI', startDay: 14, span: 4 },
    { id: 'FUX-133', title: 'Theo dõi báo cáo chi phí token theo từng nhà cung cấp', status: 'backlog', priority: 'med', tags: ['Backend', 'Cost'], due: 'Jan 5', owner: 'US', startDay: 15, span: 5 },
    { id: 'FUX-118', title: 'Cấu hình quyền safe/readonly cho MCP Hub Ads', status: 'todo', priority: 'high', tags: ['MCP Hub'], due: 'Tue', owner: 'MC', startDay: 6, span: 4 },
    { id: 'FUX-121', title: 'Kiểm thử luồng Voice rảnh tay với Edge TTS & Groq STT', status: 'todo', priority: 'med', tags: ['Voice', 'QA'], due: 'Dec 24', owner: 'VC', startDay: 8, span: 3 },
    { id: 'FUX-112', title: 'Chạy quy trình Morning Briefing gửi qua Telegram & Zalo', status: 'in_progress', priority: 'high', tags: ['Workflow', 'Bot'], due: 'Today', subtasks: [2, 3], owner: 'TG', startDay: 3, span: 4 },
    { id: 'FUX-115', title: 'Tự học sau hội thoại & tạo Git Commit đồng bộ GitHub', status: 'in_progress', priority: 'med', tags: ['Self-Learn'], due: 'Sat', subtasks: [1, 2], owner: 'GH', startDay: 4, span: 5 },
    { id: 'FUX-109', title: 'Duyệt câu trả lời Chatbot chăm sóc khách hàng Shopee', status: 'review', priority: 'urgent', tags: ['Chatbot'], due: 'Tomorrow', subtasks: [3, 4], owner: 'CB', startDay: 5, span: 4 },
    { id: 'FUX-104', title: 'Thiết lập 2FA (TOTP) và mã hoá API key tại máy chủ', status: 'done', priority: 'high', tags: ['Security'], due: 'Done', subtasks: [4, 4], owner: 'SC', startDay: 1, span: 3 },
  ];
}

function normalizeStatus(st) {
  const s = String(st || 'todo').toLowerCase();
  if (s === 'queued' || s === 'pending' || s === 'open') return 'todo';
  if (s === 'running' || s === 'working' || s === 'active') return 'in_progress';
  if (s === 'completed') return 'done';
  if (COLS.some((c) => c.id === s)) return s;
  return 'backlog';
}

export function renderTasks(root, initialTab = null, ctx = {}) {
  let tab = initialTab || store.subtab || 'board';
  if (!['board', 'list', 'table', 'timeline'].includes(tab)) tab = 'board';
  let query = '';
  let prioFilter = 'all';

  const draw = () => {
    const allTasks = normalizeTasks();
    const tasks = allTasks.filter((t) => {
      const matchQ = !query || t.title.toLowerCase().includes(query) || t.id.toLowerCase().includes(query);
      const matchP = prioFilter === 'all' || t.priority === prioFilter;
      return matchQ && matchP;
    });

    root.innerHTML = `
      <div class="hb-page-head" style="margin-bottom:14px">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <span class="hb-avatar blue" style="width:34px;height:34px">${icon('board', 17)}</span>
          <h1 class="hb-page-title">${esc(store.activeBrain)} · Kanban Tasks</h1>
          <span class="hb-pill ${store.kanban.running ? 'green' : 'blue'}">
            <span class="hb-status-dot" style="background:currentColor;width:6px;height:6px"></span>
            ${store.kanban.running ? 'Dispatcher Running' : 'In Progress'}
          </span>
        </div>
        <div class="hb-page-actions">
          <button type="button" class="hb-btn" id="toggleDispatcherBtn">
            ${icon(store.kanban.running ? 'stop' : 'play', 14)}
            <span>${store.kanban.running ? 'Dừng chạy ngầm' : 'Chạy Dispatcher'}</span>
          </button>
          <button type="button" class="hb-btn primary" id="boardNewTaskBtn">${icon('plus', 14)}<span>New task</span></button>
        </div>
      </div>

      <div class="hb-subtabs" id="taskSubtabs">
        ${[
          ['board', 'Board'],
          ['list', 'List'],
          ['table', 'Table'],
          ['timeline', 'Timeline'],
        ]
          .map(([id, lbl]) => `<button type="button" class="hb-subtab ${tab === id ? 'active' : ''}" data-st="${id}">${lbl}</button>`)
          .join('')}
      </div>

      <div class="hb-toolbar">
        <div class="hb-toolbar-left">
          <input class="hb-input" id="taskSearch" value="${esc(query)}" placeholder="Search tasks..." style="width:220px">
          <select class="hb-select" id="taskPrio">
            <option value="all" ${prioFilter === 'all' ? 'selected' : ''}>Filter: All priority</option>
            <option value="urgent" ${prioFilter === 'urgent' ? 'selected' : ''}>Urgent</option>
            <option value="high" ${prioFilter === 'high' ? 'selected' : ''}>High</option>
            <option value="med" ${prioFilter === 'med' ? 'selected' : ''}>Medium</option>
            <option value="low" ${prioFilter === 'low' ? 'selected' : ''}>Low</option>
          </select>
        </div>
        <div style="font-size:12px;color:var(--text-muted)">${tasks.length} tasks</div>
      </div>

      <div id="taskStage"></div>
    `;

    const stage = root.querySelector('#taskStage');

    if (tab === 'board') {
      stage.innerHTML = `
        <div class="hb-board">
          ${COLS.map((col) => {
            const items = tasks.filter((t) => t.status === col.id);
            return `
              <div class="hb-col">
                <div class="hb-col-head">
                  <div class="hb-col-title">
                    <span class="hb-status-dot" style="background:${col.dot}"></span>
                    <span>${col.label}</span>
                    <span class="hb-col-cnt">${items.length}</span>
                  </div>
                  <button type="button" class="hb-icon-btn" data-add-col="${col.id}" title="Thêm task">${icon('plus', 14)}</button>
                </div>
                ${items
                  .map((t, idx) => {
                    const pct = t.subtasks ? Math.round((t.subtasks[0] / t.subtasks[1]) * 100) : null;
                    return `
                      <div class="hb-kcard" data-tid="${esc(t.id)}">
                        <div class="hb-kcard-tags">
                          ${t.tags
                            .map((tg, j) => `<span class="hb-tag ${TAG_TONES[(idx + j) % TAG_TONES.length]}">${esc(tg)}</span>`)
                            .join('')}
                        </div>
                        <div class="hb-kcard-title">${esc(t.title)}</div>
                        ${
                          pct !== null
                            ? `<div class="hb-progress">
                                <span style="font-size:11px;color:var(--text-muted)">${t.subtasks[0]}/${t.subtasks[1]}</span>
                                <div class="hb-progress-track"><div class="hb-progress-fill" style="width:${pct}%"></div></div>
                              </div>`
                            : ''
                        }
                        <div class="hb-kcard-foot">
                          <div class="hb-kcard-meta">
                            <span class="hb-kcard-id">${esc(t.id)}</span>
                            ${renderPriority(t.priority)}
                            <span>${esc(t.due)}</span>
                          </div>
                          <span class="hb-avatar sm">${esc(t.owner)}</span>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
                <button type="button" class="hb-add-col-btn" data-add-col="${col.id}">${icon('plus', 14)}<span>Add task</span></button>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (tab === 'list') {
      stage.innerHTML = `
        <div class="hb-task-list">
          ${tasks
            .map(
              (t) => `
              <div class="hb-task-row" data-tid="${esc(t.id)}">
                <span class="hb-check ${t.status === 'done' ? 'done' : ''}"></span>
                <span class="hb-kcard-id" style="width:68px">${esc(t.id)}</span>
                <span class="hb-task-title ${t.status === 'done' ? 'done' : ''}">${esc(t.title)}</span>
                <span class="hb-pill">${esc(t.status)}</span>
                ${renderPriority(t.priority)}
                <span class="hb-task-due">${esc(t.due)}</span>
                <span class="hb-avatar sm">${esc(t.owner)}</span>
              </div>
            `
            )
            .join('')}
        </div>
      `;
    } else if (tab === 'table') {
      stage.innerHTML = `
        <div class="hb-table-wrap">
          <table class="hb-table">
            <thead><tr><th>ID</th><th>Task</th><th>Status</th><th>Tags</th><th>Priority</th><th>Due</th><th>Worker</th></tr></thead>
            <tbody>
              ${tasks
                .map(
                  (t) => `
                  <tr style="cursor:pointer" data-tid="${esc(t.id)}">
                    <td style="font-family:var(--font-mono);color:var(--text-dim)">${esc(t.id)}</td>
                    <td style="font-weight:500">${esc(t.title)}</td>
                    <td><span class="hb-pill blue">${esc(t.status)}</span></td>
                    <td>${t.tags.map((tg) => `<span class="hb-tag purple">${esc(tg)}</span>`).join(' ')}</td>
                    <td>${renderPriority(t.priority)}</td>
                    <td style="color:var(--text-muted)">${esc(t.due)}</td>
                    <td><span class="hb-avatar sm">${esc(t.owner)}</span></td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (tab === 'timeline') {
      const days = Array.from({ length: 21 }, (_, i) => i + 11);
      const todayIdx = 5;
      const todayLeft = ((todayIdx + 0.5) / 21) * 100;
      stage.innerHTML = `
        <div class="hb-gantt">
          <div class="hb-gantt-inner">
            <div class="hb-gantt-head">
              <div style="padding:8px 14px;font-weight:600">Task / Schedule</div>
              <div class="hb-gantt-days">
                ${days.map((d, i) => `<div class="hb-gantt-day ${i === todayIdx ? 'today' : ''}">${d > 31 ? d - 31 : d}</div>`).join('')}
              </div>
            </div>
            <div style="position:relative">
              <div class="hb-gantt-today-line" style="left:calc(260px + (100% - 260px) * ${todayLeft / 100})"></div>
              ${tasks
                .map((t, i) => {
                  const leftPct = (t.startDay / 21) * 100;
                  const widthPct = Math.min(100 - leftPct, (t.span / 21) * 100);
                  const tone = t.status === 'done' ? 'green' : t.status === 'in_progress' ? 'amber' : t.status === 'review' ? 'purple' : '';
                  return `
                    <div class="hb-gantt-row" data-tid="${esc(t.id)}">
                      <div class="hb-gantt-label">
                        <span class="hb-status-dot" style="background:var(--blue)"></span>
                        <span style="overflow:hidden;text-overflow:ellipsis">${esc(t.title)}</span>
                      </div>
                      <div class="hb-gantt-track">
                        <div class="hb-gantt-bar ${tone}" style="left:${leftPct}%;width:${widthPct}%">
                          <span class="hb-avatar sm" style="width:16px;height:16px;font-size:8.5px">${esc(t.owner)}</span>
                          <span>${esc(t.title)}</span>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    // Bind events
    root.querySelector('#boardNewTaskBtn').onclick = openCreateTaskModal;
    root.querySelectorAll('[data-add-col]').forEach((b) => (b.onclick = openCreateTaskModal));
    root.querySelectorAll('#taskSubtabs .hb-subtab').forEach((b) => {
      b.onclick = () => {
        tab = b.dataset.st;
        store.subtab = tab;
        draw();
      };
    });
    root.querySelector('#taskSearch').oninput = (e) => {
      query = e.target.value.trim().toLowerCase();
      draw();
    };
    root.querySelector('#taskPrio').onchange = (e) => {
      prioFilter = e.target.value;
      draw();
    };

    root.querySelector('#toggleDispatcherBtn').onclick = async () => {
      try {
        if (store.kanban.running) {
          await api.kanbanStop();
          store.kanban.running = false;
          toast('Đã dừng Kanban Dispatcher', 'info');
        } else {
          await api.kanbanRun();
          store.kanban.running = true;
          toast('Đã bật Kanban Dispatcher chạy ngầm', 'success');
        }
        draw();
      } catch (e) {
        toast(`Dispatcher: ${e.message}`, 'error');
      }
    };

    root.querySelectorAll('[data-tid]').forEach((card) => {
      card.onclick = () => {
        const t = tasks.find((x) => x.id === card.dataset.tid);
        if (!t) return;
        openModal({
          title: `${t.id} · ${t.title}`,
          bodyHtml: `
            <div class="hb-field">
              <label>Mô tả / Kế hoạch thực thi</label>
              <div class="hb-card" style="padding:12px;font-size:13px;color:var(--text-secondary)">${esc(t.description || 'AI sẽ tự phân tích mục tiêu, gọi các công cụ MCP Hub và báo cáo kết quả vào Hộp thư.')}</div>
            </div>
            <div class="hb-field">
              <label>Chuyển trạng thái cột</label>
              <select class="hb-select" id="moveTaskSel">
                ${COLS.map((c) => `<option value="${c.id}" ${c.id === t.status ? 'selected' : ''}>${c.label}</option>`).join('')}
              </select>
            </div>
          `,
          footHtml: `
            <button type="button" class="hb-btn danger" id="delTaskBtn">${icon('trash', 14)}<span>Xoá</span></button>
            <button type="button" class="hb-btn primary" id="saveMoveBtn">Cập nhật trạng thái</button>
          `,
          onMount(body, foot, close) {
            foot.querySelector('#saveMoveBtn').onclick = async () => {
              const nextStatus = body.querySelector('#moveTaskSel').value;
              try {
                await api.kanbanMoveTask(t.id, nextStatus);
              } catch {}
              const raw = store.kanban.tasks.find((x) => x.id === t.id);
              if (raw) raw.status = nextStatus;
              toast(`Đã chuyển ${t.id} → ${nextStatus}`, 'success');
              close();
              if (ctx.refreshData) await ctx.refreshData();
              draw();
            };
            foot.querySelector('#delTaskBtn').onclick = async () => {
              try {
                await api.kanbanDeleteTask(t.id);
              } catch {}
              store.kanban.tasks = store.kanban.tasks.filter((x) => x.id !== t.id);
              toast(`Đã xoá task ${t.id}`, 'info');
              close();
              draw();
            };
          },
        });
      };
    });
  };

  draw();
}
