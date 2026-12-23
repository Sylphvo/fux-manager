// Harbor Second Brain — Obsidian Markdown Vault, Interactive Knowledge Graph ([[wikilink]]), Self-Learning Git Commits & GitHub Sync
import { api } from '../api.js';
import { icon } from '../icons.js';
import { store, esc, toast } from '../store.js';

export async function renderBrain(root) {
  let mode = 'graph'; // 'graph' | 'editor' | 'learn'
  let files = [];
  let activeFile = null;
  let activeContent = '';
  let graphData = { nodes: [], edges: [] };

  const loadVault = async () => {
    const [fl, gr] = await Promise.allSettled([api.filesList(''), api.graph()]);
    if (fl.status === 'fulfilled') {
      const raw = fl.value;
      files = Array.isArray(raw) ? raw : raw?.files || raw?.items || [];
    }
    if (gr.status === 'fulfilled' && gr.value) {
      graphData = {
        nodes: gr.value.nodes || [],
        edges: gr.value.edges || gr.value.links || [],
      };
    }
  };

  await loadVault();

  if (!files.length) {
    files = [
      { path: 'memory/MEMORY.md', name: 'MEMORY.md' },
      { path: 'wiki/Workspace-Overview.md', name: 'Workspace-Overview.md' },
      { path: 'wiki/AI-Workflows.md', name: 'AI-Workflows.md' },
      { path: 'skills/customer-care/SKILL.md', name: 'customer-care/SKILL.md' },
    ];
  }
  if (!graphData.nodes.length) {
    graphData = {
      nodes: [
        { id: 'MEMORY.md', label: 'MEMORY.md', group: 'memory' },
        { id: 'Workspace', label: 'Workspace Overview', group: 'wiki' },
        { id: 'MCP-Hub', label: 'MCP Hub', group: 'tools' },
        { id: 'Kanban', label: 'Kanban Tasks', group: 'ops' },
        { id: 'Voice', label: 'Hands-Free Voice', group: 'ui' },
        { id: 'Self-Learn', label: 'Self-Learning Git', group: 'memory' },
        { id: 'Chatbots', label: 'Omnichannel Bots', group: 'ops' },
        { id: '12-Models', label: '12 AI Providers', group: 'tools' },
      ],
      edges: [
        { source: 'MEMORY.md', target: 'Workspace' },
        { source: 'MEMORY.md', target: 'Self-Learn' },
        { source: 'Workspace', target: 'MCP-Hub' },
        { source: 'Workspace', target: 'Kanban' },
        { source: 'Workspace', target: '12-Models' },
        { source: '12-Models', target: 'Voice' },
        { source: 'MCP-Hub', target: 'Chatbots' },
        { source: 'Kanban', target: 'Self-Learn' },
      ],
    };
  }

  const drawGraphCanvas = (canvas) => {
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = (canvas.width = Math.max(480, rect.width));
    const h = (canvas.height = Math.max(420, rect.height));
    const ctx = canvas.getContext('2d');
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * 0.34;
    const nodes = graphData.nodes.slice(0, 60).map((n, i, arr) => {
      const angle = (i / arr.length) * Math.PI * 2;
      return {
        ...n,
        x: cx + Math.cos(angle) * radius * (0.72 + (i % 3) * 0.16),
        y: cy + Math.sin(angle) * radius * (0.72 + (i % 2) * 0.2),
      };
    });
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const isLight = store.theme === 'light';

    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.2;
    graphData.edges.forEach((e) => {
      const a = byId.get(e.source || e.from);
      const b = byId.get(e.target || e.to);
      if (!a || !b) return;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    const palette = ['#6384ff', '#ee672e', '#34d399', '#a78bfa', '#f59e0b'];
    nodes.forEach((n, i) => {
      ctx.beginPath();
      ctx.arc(n.x, n.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = palette[i % palette.length];
      ctx.fill();
      ctx.strokeStyle = isLight ? '#ffffff' : '#111214';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '500 11.5px Inter, Be Vietnam Pro, sans-serif';
      ctx.fillStyle = isLight ? '#111318' : '#d1d5db';
      ctx.textAlign = 'center';
      ctx.fillText(String(n.label || n.id).slice(0, 22), n.x, n.y + 20);
    });
  };

  const render = () => {
    root.innerHTML = `
      <div class="hb-brain-layout">
        <aside class="hb-vault-pane">
          <div class="hb-chat-sessions-top">
            <div style="display:flex;align-items:center;justify-content:space-between">
              <span style="font-weight:600;font-size:13px">Vault · ${esc(store.activeBrain)}</span>
              <button type="button" class="hb-btn sm" id="syncGithubBtn" title="Đồng bộ 2 chiều GitHub">${icon('refresh', 13)}<span>Sync</span></button>
            </div>
            <input class="hb-input" id="vaultFilter" placeholder="Lọc file Markdown...">
          </div>
          <div class="hb-vault-tree" id="vaultTree">
            ${files
              .slice(0, 80)
              .map((f) => {
                const p = typeof f === 'string' ? f : f.path || f.name;
                return `<button type="button" class="hb-file-row ${activeFile === p ? 'active' : ''}" data-fpath="${esc(p)}">${icon('file', 14)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p)}</span></button>`;
              })
              .join('')}
          </div>
        </aside>

        <div style="display:flex;flex-direction:column;min-height:0;overflow:hidden">
          <div class="hb-chat-bar">
            <div class="hb-seg" id="brainModeTabs">
              <button type="button" class="hb-seg-btn ${mode === 'graph' ? 'active' : ''}" data-bm="graph">Knowledge Graph (${graphData.nodes.length})</button>
              <button type="button" class="hb-seg-btn ${mode === 'editor' ? 'active' : ''}" data-bm="editor">Markdown Note</button>
              <button type="button" class="hb-seg-btn ${mode === 'learn' ? 'active' : ''}" data-bm="learn">Tự học &amp; Git Commits</button>
            </div>
            <button type="button" class="hb-btn sm primary" id="runLearnNowBtn">${icon('sparkles', 13)}<span>Tự học ngay</span></button>
          </div>
          <div id="brainStage" style="flex:1;overflow-y:auto;display:flex;flex-direction:column"></div>
        </div>
      </div>
    `;

    const stage = root.querySelector('#brainStage');
    if (mode === 'graph') {
      stage.innerHTML = `
        <div class="hb-graph-canvas-wrap">
          <canvas id="brainGraphCanvas"></canvas>
          <div style="position:absolute;bottom:14px;left:16px" class="hb-pill">
            ${icon('brain', 13)}<span>${graphData.nodes.length} notes · ${graphData.edges.length} [[wikilink]] connections</span>
          </div>
        </div>
      `;
      requestAnimationFrame(() => drawGraphCanvas(stage.querySelector('#brainGraphCanvas')));
    } else if (mode === 'editor') {
      stage.innerHTML = `
        <div style="padding:18px 22px;display:flex;flex-direction:column;gap:12px;height:100%">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <span style="font-family:var(--font-mono);font-size:12.5px;color:var(--text-muted)">${esc(activeFile || 'Chọn một file .md từ cột Vault bên trái')}</span>
            <span class="hb-pill green">Obsidian Compatible</span>
          </div>
          <textarea class="hb-textarea" id="mdEditor" style="flex:1;font-family:var(--font-mono);font-size:13px">${esc(activeContent || '# Second Brain Note\n\nViết ghi chú bằng Markdown với liên kết [[wikilink]].')}</textarea>
        </div>
      `;
    } else {
      const commits = store.learnLog.length
        ? store.learnLog
        : [
            { commit: 'a1b2c3d', message: 'learn: cập nhật ngữ cảnh dự án & ưu tiên công việc', time: 'Hôm nay' },
            { commit: '9f8e7d6', message: 'learn: ghi nhớ quy tắc phân quyền MCP Hub', time: 'Hôm qua' },
          ];
      stage.innerHTML = `
        <div style="padding:20px 24px">
          <div class="hb-sec-head">
            <h2 class="hb-sec-title">Lịch sử tự học (Git Commits — hoàn tác 1 chạm)</h2>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${commits
              .map(
                (c) => `
                <div class="hb-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0">
                    <span class="hb-avatar sm purple">${icon('gitCommit', 14)}</span>
                    <div style="min-width:0">
                      <div style="font-weight:500;font-size:13px">${esc(c.message || c.summary || 'Learning pass')}</div>
                      <div style="font-size:11.5px;color:var(--text-dim);font-family:var(--font-mono)">${esc(String(c.commit || '').slice(0, 8))} · ${esc(c.time || '')}</div>
                    </div>
                  </div>
                  <button type="button" class="hb-btn sm" data-undo="${esc(c.commit || '')}">Hoàn tác</button>
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      `;
      stage.querySelectorAll('[data-undo]').forEach((b) => {
        b.onclick = async () => {
          try {
            await api.learnUndo(b.dataset.undo);
            toast('Đã hoàn tác commit tự học', 'success');
          } catch (e) {
            toast(`Hoàn tác: ${e.message}`, 'error');
          }
        };
      });
    }

    root.querySelectorAll('#brainModeTabs .hb-seg-btn').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.bm;
        render();
      };
    });

    root.querySelectorAll('[data-fpath]').forEach((btn) => {
      btn.onclick = async () => {
        activeFile = btn.dataset.fpath;
        mode = 'editor';
        try {
          const data = await api.fileRead(activeFile);
          activeContent = typeof data === 'string' ? data : data?.content || '';
        } catch {
          activeContent = `# ${activeFile}\n\n(Không đọc được nội dung trực tiếp từ server — đang hiển thị chế độ xem trước)`;
        }
        render();
      };
    });

    root.querySelector('#syncGithubBtn').onclick = async () => {
      try {
        await api.backupNow();
        toast('Đã kích hoạt đồng bộ 2 chiều với GitHub', 'success');
      } catch (e) {
        toast(`GitHub Sync: ${e.message}`, 'info');
      }
    };

    root.querySelector('#runLearnNowBtn').onclick = async () => {
      try {
        await api.learnRunNow();
        toast('Đã kích hoạt tiến trình tự học từ hội thoại gần nhất', 'success');
      } catch (e) {
        toast(`Self-learning: ${e.message}`, 'info');
      }
    };
  };

  render();
}
