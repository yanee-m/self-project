import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, NavLink } from 'react-router-dom';
import TaskBoard from './components/TaskBoard';
import FocusTimer from './components/FocusTimer';
import RemindersCard from './components/RemindersCard';
import BrainDump from './components/BrainDump';
import Habits from './components/Habits';
import Stats from './components/Stats';
import Calendar from './components/Calendar';
import Page from './components/Page';
import Dashboard from './pages/Dashboard';
import Settings from './components/Settings';
import { useFocusTimer } from './hooks/useFocusTimer';
import { getItem, setItem } from './lib/storage';
import { getProfile } from './lib/profile';
import { dailyQuote } from './lib/quotes';
import { newTask, nextDue, normalizeTask } from './lib/tasks';

const NAV_ITEMS = [
  { to: '/', label: 'dashboard', end: true },
  { to: '/reminders', label: 'reminders' },
  { to: '/tasks', label: 'tasks' },
  { to: '/focus', label: 'focus' },
  { to: '/braindump', label: 'brain dump' },
  { to: '/habits', label: 'habits' },
  { to: '/stats', label: 'stats' },
  { to: '/calendar', label: 'calendar' },
  { to: '/settings', label: 'settings' },
];

function timeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'good morning';
  if (h < 18) return 'good afternoon';
  return 'good evening';
}

export default function App() {
  const [theme, setTheme] = useState(() => getItem('theme', 'light'));
  const [tasks, setTasks] = useState(() => getItem('tasks', []).map(normalizeTask));
  const [sessionLog, setSessionLog] = useState(() => getItem('sessionLog', []));
  const [profile, setProfile] = useState(() => getProfile());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
    setItem('theme', theme);
  }, [theme]);

  useEffect(() => { setItem('tasks', tasks); }, [tasks]);
  useEffect(() => { setItem('sessionLog', sessionLog); }, [sessionLog]);
  useEffect(() => {
    document.documentElement.setAttribute('data-palette', profile.palette);
    document.documentElement.setAttribute('data-font', profile.font);
    setItem('profile', profile);
  }, [profile]);

  function addTask(fields) {
    const task = newTask(fields);
    setTasks(prev => [...prev, task]);
    return task;
  }
  function updateTask(id, patch) {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, ...patch } : t)));
  }
  // Completing a recurring task spawns its next occurrence; un-completing it removes that
  // copy again (as long as the copy hasn't been finished itself), so a misclick is harmless.
  function toggleTask(id) {
    setTasks(prev => {
      const t = prev.find(x => x.id === id);
      if (!t) return prev;
      if (!t.done) {
        let spawned = null;
        if (t.recur) {
          spawned = newTask({
            title: t.title, area: t.area, priority: t.priority, notes: t.notes, tags: t.tags, recur: t.recur,
            due: nextDue(t), order: t.order,
            subtasks: t.subtasks.map(s => ({ ...s, done: false })),
          });
        }
        const updated = prev.map(x => (x.id === id ? { ...x, done: true, doneAt: Date.now(), spawnedId: spawned ? spawned.id : null } : x));
        return spawned ? [...updated, spawned] : updated;
      }
      const copy = t.spawnedId ? prev.find(x => x.id === t.spawnedId) : null;
      return prev
        .filter(x => !(copy && x.id === copy.id && !copy.done))
        .map(x => (x.id === id ? { ...x, done: false, doneAt: null, spawnedId: null } : x));
    });
  }
  // Returns the removed tasks (with their original index) so the caller can offer undo.
  function deleteTasks(ids) {
    const idSet = new Set(ids);
    const removed = tasks.map((t, index) => ({ task: t, index })).filter(x => idSet.has(x.task.id));
    setTasks(prev => prev.filter(t => !idSet.has(t.id)));
    return removed;
  }
  function restoreTasks(removed) {
    setTasks(prev => {
      const next = prev.slice();
      removed.slice().sort((a, b) => a.index - b.index).forEach(({ task, index }) => {
        if (!next.some(t => t.id === task.id)) next.splice(Math.min(index, next.length), 0, task);
      });
      return next;
    });
  }
  // Drag-and-drop: move `dragId` into `areaKey`, placed just before `beforeId` (or at the end
  // of that area's open tasks when beforeId is null), then renumber that area's manual order.
  function reorderTask(dragId, areaKey, beforeId) {
    setTasks(prev => {
      const dragged = prev.find(t => t.id === dragId);
      if (!dragged || dragId === beforeId) return prev;
      const column = prev
        .filter(t => t.area === areaKey && !t.done && t.id !== dragId)
        .sort((a, b) => a.order - b.order);
      const idx = beforeId == null ? -1 : column.findIndex(t => t.id === beforeId);
      column.splice(idx === -1 ? column.length : idx, 0, { ...dragged, area: areaKey });
      const newOrder = new Map(column.map((t, i) => [t.id, i]));
      return prev.map(t => (newOrder.has(t.id) ? { ...t, area: areaKey, order: newOrder.get(t.id) } : t));
    });
  }
  function recordFocusSession(taskId, minutes) {
    const task = taskId ? tasks.find(t => String(t.id) === String(taskId)) : null;
    setSessionLog(prev => [...prev, { at: Date.now(), minutes, taskTitle: task ? task.title : null }]);
    if (taskId) {
      setTasks(prev => prev.map(t => (String(t.id) === String(taskId) ? { ...t, focusSessions: (t.focusSessions || 0) + 1 } : t)));
    }
  }

  // lives at the App level (not the /focus route) so the timer keeps running while you're on another page
  const timer = useFocusTimer(tasks, recordFocusSession);

  const tagline = profile.heroTagline.trim() || dailyQuote();
  const heroLine = profile.userName.trim() ? `${timeGreeting()}, ${profile.userName.trim()} — ${tagline}` : tagline;

  return (
    <BrowserRouter>
      <div className="hero">
        <button
          className="theme-toggle"
          aria-label="toggle dark mode"
          onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
        >
          {theme === 'dark' ? '☀' : '☾'}
        </button>
        <div className="hero-inner">
          <span className="sparkle" role="img" aria-label="sparkle">{profile.sparkle}</span>
          <Link to="/" className="hero-title-link"><h1>{profile.heroTitle || 'my focus dashboard'}</h1></Link>
          <p>{heroLine}</p>
        </div>
      </div>

      <div className="nav-bar-wrap">
        <nav className="nav-bar">
          {NAV_ITEMS.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'active' : undefined)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <Routes>
        <Route path="/" element={<Dashboard tasks={tasks} sessionLog={sessionLog} timer={timer} />} />
        <Route path="/reminders" element={<Page><RemindersCard /></Page>} />
        <Route
          path="/tasks"
          element={
            <Page wide>
              <TaskBoard
                tasks={tasks}
                timer={timer}
                onAdd={addTask}
                onUpdate={updateTask}
                onToggle={toggleTask}
                onDelete={deleteTasks}
                onRestore={restoreTasks}
                onReorder={reorderTask}
              />
            </Page>
          }
        />
        <Route path="/focus" element={<Page><FocusTimer timer={timer} sessionLog={sessionLog} /></Page>} />
        <Route path="/braindump" element={<Page><BrainDump onAddTask={addTask} /></Page>} />
        <Route path="/habits" element={<Page><Habits /></Page>} />
        <Route path="/stats" element={<Page><Stats tasks={tasks} sessionLog={sessionLog} /></Page>} />
        <Route path="/calendar" element={<Page><Calendar /></Page>} />
        <Route path="/settings" element={<Page><Settings profile={profile} onChange={setProfile} /></Page>} />
      </Routes>
    </BrowserRouter>
  );
}
