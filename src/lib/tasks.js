import { dateKey } from './date';
import { parseDateKey } from './calendarEvents';

export const PRIORITIES = [
  { key: 'high', label: 'high', rank: 0 },
  { key: 'med', label: 'med', rank: 1 },
  { key: 'low', label: 'low', rank: 2 },
];
const PRIORITY_RANK = { high: 0, med: 1, low: 2 };

export const RECURRENCES = [
  { key: '', label: 'does not repeat' },
  { key: 'daily', label: 'every day' },
  { key: 'weekly', label: 'every week' },
  { key: 'monthly', label: 'every month' },
];

export const SORTS = [
  { key: 'manual', label: 'my order' },
  { key: 'due', label: 'due date' },
  { key: 'priority', label: 'priority' },
  { key: 'alpha', label: 'a → z' },
  { key: 'newest', label: 'newest' },
];

// Fills in fields added after v1 so older saved tasks behave like new ones.
export function normalizeTask(t) {
  return {
    due: '',
    priority: '',
    notes: '',
    tags: [],
    subtasks: [],
    recur: '',
    order: -(t.createdAt || 0),
    focusSessions: 0,
    ...t,
  };
}

export function newTask(fields) {
  const now = Date.now();
  return normalizeTask({
    id: now + Math.random(),
    done: false,
    createdAt: now,
    doneAt: null,
    order: -now, // negative timestamp: newest lands on top in manual order
    ...fields,
  });
}

// 'overdue' | 'today' | 'soon' (within 3 days) | 'later' | null (no due date or already done)
export function dueStatus(task, today = new Date()) {
  if (!task.due || task.done) return null;
  const todayKey = dateKey(today);
  if (task.due < todayKey) return 'overdue';
  if (task.due === todayKey) return 'today';
  const days = Math.round((parseDateKey(task.due) - parseDateKey(todayKey)) / 86400000);
  return days <= 3 ? 'soon' : 'later';
}

export function dueLabel(task, today = new Date()) {
  if (!task.due) return '';
  const status = dueStatus(task, today);
  if (status === 'today') return 'due today';
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (task.due === dateKey(tomorrow) && !task.done) return 'due tomorrow';
  const d = parseDateKey(task.due);
  const opts = d.getFullYear() === today.getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' };
  const pretty = d.toLocaleDateString(undefined, opts).toLowerCase();
  return status === 'overdue' ? 'overdue · ' + pretty : pretty;
}

// Next due date for a recurring task, counted from its old due date (or today if it had none).
// Skips forward past today so finishing a long-overdue daily task doesn't spawn another overdue copy.
export function nextDue(task, today = new Date()) {
  const base = task.due ? parseDateKey(task.due) : new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const step = d => {
    if (task.recur === 'daily') d.setDate(d.getDate() + 1);
    else if (task.recur === 'weekly') d.setDate(d.getDate() + 7);
    else if (task.recur === 'monthly') {
      const day = base.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + 1);
      d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    }
  };
  const d = new Date(base);
  step(d);
  while (d < todayStart) step(d);
  return dateKey(d);
}

export function parseTags(text) {
  return [...new Set(
    text.split(/[,\s]+/).map(s => s.replace(/^#/, '').trim().toLowerCase()).filter(Boolean)
  )].slice(0, 8);
}

// Search text: plain words match title/notes/tags; "#tag" tokens must match a tag exactly.
export function matchesQuery(task, query) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return tokens.every(tok => {
    if (tok.startsWith('#') && tok.length > 1) return (task.tags || []).includes(tok.slice(1));
    return (
      task.title.toLowerCase().includes(tok) ||
      (task.notes || '').toLowerCase().includes(tok) ||
      (task.tags || []).some(tag => tag.includes(tok))
    );
  });
}

export function matchesStatus(task, status) {
  if (status === 'open') return !task.done;
  if (status === 'done') return task.done;
  if (status === 'overdue') return dueStatus(task) === 'overdue';
  if (status === 'today') return ['overdue', 'today'].includes(dueStatus(task));
  return true;
}

const byManual = (a, b) => a.order - b.order;
const COMPARATORS = {
  manual: byManual,
  due: (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || byManual(a, b),
  priority: (a, b) => (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3) || byManual(a, b),
  alpha: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
  newest: (a, b) => b.createdAt - a.createdAt,
};

// Open tasks first (in the chosen order), completed ones after, most recently finished first.
export function sortTasks(list, sort) {
  const cmp = COMPARATORS[sort] || byManual;
  return list.slice().sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.done) return (b.doneAt || 0) - (a.doneAt || 0);
    return cmp(a, b);
  });
}
