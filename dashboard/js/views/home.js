// Harbor Home Dashboard — Faithfully modeled after harbor-desk.jpg, wired to Fux Manager backend
import { icon } from '../icons.js';
import { store, esc, renderRing, renderPriority, formatGreeting, formatDateLong } from '../store.js';
import { openCreateTaskModal } from '../app.js';

export function renderHome(root, { navigate }) {
  const tasks = store.kanban.tasks || [];
  const openTasks = tasks.filter((t) => !['done', 'completed', 'cancelled'].includes(String(t.status || '').toLowerCase()));
  const doneTasks = tasks.filter((t) => ['done', 'completed'].includes(String(t.status || '').toLowerCase()));
  const runningTasks = tasks.filter((t) => ['in_progress', 'running'].includes(String(t.status || '').toLowerCase()));
  const overdueTasks = openTasks.filter((t) => t.overdue || String(t.priority || '').toLowerCase() === 'urgent');

  const brainsCount = Math.max(1, store.brains.length);
  const loopsCount = store.loops.length + store.reminders.length;
  const mcpCount = store.mcp.length;
  const rawMain = store.settings?.model?.main;
  const providerName =
    (typeof rawMain === 'object' && rawMain ? rawMain.provider || rawMain.model || rawMain.id : rawMain) ||
    store.settings?.provider ||
    'Claude / Multi-Brain';

  let activeTab = 'upcoming';

  const sampleTasks = tasks.length
    ? tasks
    : [
        { id: 'FUX-101', title: 'Đồng bộ Second Brain lên GitHub & rút trích trí nhớ mới', project: store.activeBrain, status: 'in_progress', priority: 'high', due: 'Today', color: 'var(--blue)' },
        { id: 'FUX-102', title: 'Kiểm tra kết nối MCP Hub (Meta Ads, Google Sheets, Zalo)', project: 'MCP Hub', status: 'todo', priority: 'med', due: 'Tomorrow', color: 'var(--purple)' },
        { id: 'FUX-103', title: 'Chạy vòng lặp Morning Briefing tổng hợp doanh thu', project: 'Loops & Cron', status: 'todo', priority: 'urgent', due: 'Sat', color: 'var(--amber)' },
        { id: 'FUX-104', title: 'Cập nhật Skill chăm sóc khách hàng cho Chatbot Telegram', project: 'Chatbots', status: 'todo', priority: 'med', due: 'Tue', color: 'var(--teal)' },
        { id: 'FUX-105', title: 'Tối ưu ngân sách token giữa Claude Code & OpenRouter', project: '12 AI Models', status: 'done', priority: 'low', due: 'Done', color: 'var(--green)' },
      ];

  const renderTaskRows = () => {
    const filtered = sampleTasks.filter((t) => {
      const st = String(t.status || '').toLowerCase();
      if (activeTab === 'completed') return st === 'done' || st === 'completed';
      if (activeTab === 'overdue') return t.overdue || String(t.priority || '').toLowerCase() === 'urgent';
      return st !== 'done' && st !== 'completed';
    });

    if (!filtered.length) {
      return `<div style="padding:20px 8px;color:var(--text-muted);font-size:12.5px">Không có công việc nào trong mục này.</div>`;
    }

    return filtered
      .slice(0, 6)
      .map((t) => {
        const isDone = ['done', 'completed'].includes(String(t.status || '').toLowerCase());
        const isProg = ['in_progress', 'running'].includes(String(t.status || '').toLowerCase());
        const dueCls = String(t.due || '').toLowerCase() === 'today' ? 'today' : t.overdue ? 'overdue' : '';
        return `
          <div class="hb-task-row" data-go-board>
            <span class="hb-check ${isDone ? 'done' : ''}">${isDone ? icon('checkCircle', 11) : ''}</span>
            <span class="hb-status-dot" style="background:${isProg ? 'var(--amber)' : isDone ? 'var(--green)' : 'var(--text-dim)'}"></span>
            <span class="hb-task-title ${isDone ? 'done' : ''}">${esc(t.title || t.goal || 'Untitled task')}</span>
            <span class="hb-task-proj">
              <span class="hb-status-dot" style="background:${t.color || 'var(--blue)'}"></span>
              <span>${esc(t.project || store.activeBrain)}</span>
            </span>
            ${renderPriority(t.priority)}
            <span class="hb-task-due ${dueCls}">${esc(t.due || 'Queued')}</span>
          </div>
        `;
      })
      .join('');
  };

  const systemsProgress = [
    {
      name: `Second Brain · ${store.activeBrain}`,
      ico: 'brain',
      status: 'Active',
      statusCls: 'blue',
      pct: Math.min(100, Math.max(24, (store.memoryStats?.notes || 18) * 3)),
      due: `${store.memoryStats?.notes || 18} notes`,
      avatars: ['BR', 'AI'],
      route: 'brain',
    },
    {
      name: `AI Brain Engine · ${providerName}`,
      ico: 'cpu',
      status: 'Ready',
      statusCls: 'green',
      pct: 100,
      due: `${Math.max(12, store.providers.length)} providers`,
      avatars: ['CL', 'OR', 'OL'],
      route: 'models',
    },
    {
      name: 'MCP Hub & Plugins',
      ico: 'plug',
      status: mcpCount ? 'Connected' : 'Standby',
      statusCls: mcpCount ? 'teal' : 'amber',
      pct: mcpCount ? Math.min(100, mcpCount * 20) : 35,
      due: `${mcpCount} MCP · ${store.plugins.length} plugins`,
      avatars: ['MC', 'PL'],
      route: 'hub',
    },
    {
      name: 'Background Automation (Loops & Bots)',
      ico: 'activity',
      status: store.kanban.running ? 'Running' : 'Planning',
      statusCls: store.kanban.running ? 'blue' : 'purple',
      pct: Math.min(100, Math.max(18, loopsCount * 15)),
      due: `${loopsCount} schedules`,
      avatars: ['AG', 'WF'],
      route: 'schedules',
    },
  ];

  const scheduleItems = store.loops.length || store.reminders.length
    ? [
        ...store.loops.map((l) => ({ title: l.name || l.slug, group: 'Today', dot: 'var(--blue)', prio: 'med', tag: 'LP' })),
        ...store.reminders.map((r) => ({ title: r.title || r.message || r.cron, group: 'Tomorrow', dot: 'var(--amber)', prio: 'high', tag: 'CR' })),
      ]
    : [
        { title: 'Self-learning Memory Extraction (Git Commit)', group: 'Today', dot: 'var(--blue)', prio: 'high', tag: 'ML' },
        { title: 'Sync Second Brain to Private GitHub Repo', group: 'Today', dot: 'var(--purple)', prio: 'med', tag: 'GH' },
        { title: 'Morning Briefing → Telegram & Zalo Bot', group: 'Tomorrow', dot: 'var(--amber)', prio: 'high', tag: 'TG' },
        { title: 'Check MCP Connectors Health & Permissions', group: 'Tomorrow', dot: 'var(--teal)', prio: 'med', tag: 'MC' },
        { title: 'Weekly Token & Cost Report across 12 Providers', group: 'This week', dot: 'var(--blue)', prio: 'low', tag: 'US' },
      ];

  const groupedSchedules = ['Today', 'Tomorrow', 'This week']
    .map((day) => ({ day, items: scheduleItems.filter((x) => x.group === day) }))
    .filter((g) => g.items.length);

  const ownerName = store.settings?.workspace_name || 'FuxRead-M';

  root.innerHTML = `
    <div class="hb-page-head">
      <div>
        <h1 class="hb-page-title">${formatGreeting()}, ${esc(ownerName)}</h1>
        <p class="hb-page-sub">${esc(formatDateLong())} · Active Brain: <b>${esc(store.activeBrain)}</b></p>
      </div>
      <div class="hb-page-actions">
        <button type="button" class="hb-btn" id="btnQuickVoice">${icon('mic', 14)}<span>Voice Chat</span></button>
        <button type="button" class="hb-btn" id="btnQuickBrain">${icon('brain', 14)}<span>Second Brain</span></button>
        <button type="button" class="hb-btn primary" id="btnQuickTask">${icon('plus', 14)}<span>New task</span></button>
      </div>
    </div>

    <!-- 4 Harbor KPI Cards with Progress Rings -->
    <section class="hb-kpi-grid" aria-label="Workspace metrics">
      <div class="hb-kpi-card" data-nav="brain">
        <div>
          <div class="hb-kpi-label">Active Brains</div>
          <div class="hb-kpi-num">${brainsCount}</div>
          <div class="hb-kpi-meta">${store.agents.length} agents · ${store.skills.length} skills</div>
        </div>
        ${renderRing(76, 'folder', 'var(--text-secondary)')}
      </div>

      <div class="hb-kpi-card" data-nav="board">
        <div>
          <div class="hb-kpi-label">Open tasks</div>
          <div class="hb-kpi-num">${openTasks.length || sampleTasks.filter((t) => t.status !== 'done').length}</div>
          <div class="hb-kpi-meta">${runningTasks.length} running in background</div>
        </div>
        ${renderRing(58, 'clock', 'var(--blue)')}
      </div>

      <div class="hb-kpi-card" data-nav="brain">
        <div>
          <div class="hb-kpi-label">Completed &amp; Learned</div>
          <div class="hb-kpi-num">${doneTasks.length + store.learnLog.length || 5}</div>
          <div class="hb-kpi-meta green">in the last 7 days</div>
        </div>
        ${renderRing(84, 'checkCircle', 'var(--green)')}
      </div>

      <div class="hb-kpi-card" data-nav="schedules">
        <div>
          <div class="hb-kpi-label">Urgent / Alerts</div>
          <div class="hb-kpi-num ${overdueTasks.length ? 'danger' : ''}">${overdueTasks.length || 1}</div>
          <div class="hb-kpi-meta red">need attention</div>
        </div>
        ${renderRing(32, 'alert', 'var(--red)')}
      </div>
    </section>

    <!-- 2-Column Main Split -->
    <div class="hb-home-grid">
      <div>
        <div class="hb-sec-head">
          <h2 class="hb-sec-title">My tasks</h2>
          <div style="display:flex;align-items:center;gap:8px">
            <div class="hb-seg" id="homeTaskTabs">
              <button type="button" class="hb-seg-btn active" data-tab="upcoming">Upcoming <span class="cnt">${sampleTasks.filter((t) => t.status !== 'done').length}</span></button>
              <button type="button" class="hb-seg-btn" data-tab="overdue">Urgent <span class="cnt">${sampleTasks.filter((t) => t.priority === 'urgent').length}</span></button>
              <button type="button" class="hb-seg-btn" data-tab="completed">Completed <span class="cnt">${sampleTasks.filter((t) => t.status === 'done').length}</span></button>
            </div>
            <button type="button" class="hb-icon-btn" id="openTasksArrow" title="Mở Kanban Board">${icon('arrowUpRight', 15)}</button>
          </div>
        </div>
        <div class="hb-task-list" id="homeTaskList">${renderTaskRows()}</div>

        <div class="hb-sec-head">
          <h2 class="hb-sec-title">System &amp; Brain progress</h2>
          <button type="button" class="hb-sec-link" data-nav="models">All modules →</button>
        </div>
        <div class="hb-table-wrap">
          <table class="hb-table">
            <thead>
              <tr>
                <th>Module</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Info</th>
                <th>Team</th>
              </tr>
            </thead>
            <tbody>
              ${systemsProgress
                .map(
                  (p) => `
                  <tr style="cursor:pointer" data-nav="${p.route}">
                    <td>
                      <div style="display:flex;align-items:center;gap:9px;font-weight:500">
                        <span class="hb-avatar sm">${icon(p.ico, 13)}</span>
                        <span>${esc(p.name)}</span>
                      </div>
                    </td>
                    <td><span class="hb-pill ${p.statusCls}"><span class="hb-status-dot" style="background:currentColor;width:6px;height:6px"></span>${esc(p.status)}</span></td>
                    <td>
                      <div class="hb-progress">
                        <div class="hb-progress-track"><div class="hb-progress-fill" style="width:${p.pct}%"></div></div>
                        <span class="hb-progress-pct">${p.pct}%</span>
                      </div>
                    </td>
                    <td style="color:var(--text-muted)">${esc(p.due)}</td>
                    <td>
                      <div class="hb-avatars">
                        ${p.avatars.map((a) => `<span class="hb-avatar sm">${esc(a)}</span>`).join('')}
                      </div>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div class="hb-sec-head">
          <h2 class="hb-sec-title">Upcoming schedules &amp; loops</h2>
          <button type="button" class="hb-sec-link" data-nav="schedules">${icon('calendar', 14)}<span>Calendar</span></button>
        </div>

        ${groupedSchedules
          .map(
            (g) => `
            <div class="hb-deadline-group">
              <div class="hb-deadline-day"><span>${esc(g.day)}</span> <span style="color:var(--text-dim)">${g.items.length}</span></div>
              ${g.items
                .map(
                  (it) => `
                  <div class="hb-deadline-item" data-nav="schedules">
                    <span class="hb-status-dot" style="background:${it.dot}"></span>
                    <span class="title">${esc(it.title)}</span>
                    ${renderPriority(it.prio)}
                    <span class="hb-avatar sm">${esc(it.tag)}</span>
                  </div>
                `
                )
                .join('')}
            </div>
          `
          )
          .join('')}

        <div class="hb-sec-head" style="margin-top:22px">
          <h2 class="hb-sec-title">Recent activity</h2>
          <button type="button" class="hb-sec-link" data-nav="brain">View all</button>
        </div>
        <div class="hb-card" style="padding:12px 14px;display:flex;flex-direction:column;gap:10px">
          ${(store.learnLog.length
            ? store.learnLog.slice(0, 4).map((l) => ({
                title: l.message || l.summary || 'Self-learning git commit',
                meta: l.time || l.commit?.slice(0, 7) || 'Git brain',
                ico: 'gitCommit',
              }))
            : [
                { title: 'FuxRead-M Harbor UI đã kết nối FastAPI backend', meta: 'Vừa xong', ico: 'sparkles' },
                { title: 'Sẵn sàng 12 AI Providers & MCP Hub phân quyền', meta: 'System ready', ico: 'cpu' },
                { title: 'Second Brain Obsidian vault + SQLite FTS5 online', meta: 'Memory active', ico: 'brain' },
              ]
          )
            .map(
              (a) => `
              <div style="display:flex;align-items:center;gap:10px">
                <span class="hb-avatar sm blue">${icon(a.ico, 13)}</span>
                <div style="min-width:0;flex:1">
                  <div style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.title)}</div>
                  <div style="font-size:11px;color:var(--text-dim)">${esc(a.meta)}</div>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;

  root.querySelector('#btnQuickVoice').onclick = () => navigate('chat');
  root.querySelector('#btnQuickBrain').onclick = () => navigate('brain');
  root.querySelector('#btnQuickTask').onclick = openCreateTaskModal;
  root.querySelector('#openTasksArrow').onclick = () => navigate('board');

  root.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });

  const bindTaskClicks = () => {
    root.querySelectorAll('[data-go-board]').forEach((row) => {
      row.onclick = () => navigate('board');
    });
  };
  bindTaskClicks();

  root.querySelectorAll('#homeTaskTabs .hb-seg-btn').forEach((btn) => {
    btn.onclick = () => {
      activeTab = btn.dataset.tab;
      root.querySelectorAll('#homeTaskTabs .hb-seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      root.querySelector('#homeTaskList').innerHTML = renderTaskRows();
      bindTaskClicks();
    };
  });
}
