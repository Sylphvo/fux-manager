// Lightweight reactive store + UI helpers for FuxRead-M Harbor UI
import { icon } from './icons.js';

export const store = {
  route: 'home',
  subtab: 'board',
  theme: localStorage.getItem('fuxread.theme') || 'dark',
  lang: localStorage.getItem('fuxread.lang') || 'vi',
  sidebarCollapsed: localStorage.getItem('fuxread.sidebar') === '1',
  activeBrain: 'default',
  brains: [],
  settings: {},
  providers: [],
  kanban: { tasks: [], running: false },
  loops: [],
  reminders: [],
  agents: [],
  skills: [],
  workflows: [],
  sessions: [],
  mcp: [],
  plugins: [],
  chatbots: [],
  conversations: [],
  notifications: [],
  inbox: [],
  usage: {},
  learnLog: [],
  memoryStats: {},
  connected: false,
  listeners: new Set(),
};

export function emit(ev = 'update') {
  store.listeners.forEach((fn) => fn(ev));
}

export function onStore(fn) {
  store.listeners.add(fn);
  return () => store.listeners.delete(fn);
}

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function toast(msg, tone = 'info') {
  const host = document.getElementById('toastHost');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'hb-toast';
  const color = tone === 'error' ? 'var(--red)' : tone === 'success' ? 'var(--green)' : 'var(--blue)';
  el.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:${color};flex-shrink:0"></span><span>${esc(msg)}</span>`;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity .2s';
    setTimeout(() => el.remove(), 220);
  }, 3000);
}

export function openModal({ title, bodyHtml, footHtml = '', onMount }) {
  const backdrop = document.getElementById('modalBackdrop');
  const titleEl = document.getElementById('modalTitle');
  const bodyEl = document.getElementById('modalBody');
  const footEl = document.getElementById('modalFoot');
  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  footEl.innerHTML = footHtml;
  footEl.style.display = footHtml ? 'flex' : 'none';
  backdrop.hidden = false;
  if (onMount) onMount(bodyEl, footEl, closeModal);
}

export function closeModal() {
  const backdrop = document.getElementById('modalBackdrop');
  if (backdrop) backdrop.hidden = true;
}

// Harbor circular progress ring SVG for KPI cards
export function renderRing(pct, iconName, color = 'var(--text-secondary)') {
  const r = 20;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = c * (1 - clamped / 100);
  return `
    <div class="hb-ring">
      <svg class="ring-svg" width="48" height="48" viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="${r}" fill="none" stroke="var(--border-strong)" stroke-width="2.4" opacity=".45"/>
        <circle cx="24" cy="24" r="${r}" fill="none" stroke="${color}" stroke-width="2.4"
          stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" stroke-linecap="round"/>
      </svg>
      <span class="ring-icon">${icon(iconName, 17)}</span>
    </div>
  `;
}

export function renderPriority(level = 'med') {
  const lv = String(level || 'med').toLowerCase();
  if (lv === 'urgent' || lv === 'critical') {
    return `<span class="hb-prio urgent" title="Urgent">${icon('alert', 13)}</span>`;
  }
  const cls = lv === 'high' ? 'high' : lv === 'low' ? 'low' : 'med';
  return `<span class="hb-prio ${cls}" title="Priority: ${esc(cls)}"><i></i><i></i><i></i></span>`;
}

export function formatGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function formatDateLong() {
  try {
    return new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  } catch {
    return new Date().toDateString();
  }
}
