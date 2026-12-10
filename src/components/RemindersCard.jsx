import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getItem, setItem } from '../lib/storage';
import { dateKey } from '../lib/date';

const DEFAULT_REMINDERS = [
  { id: 1, text: 'drink water', doneOn: null },
  { id: 2, text: 'stretch or walk', doneOn: null },
];

// A reminder is "done" only for the calendar day it was checked (`doneOn` is a dateKey),
// so the list resets itself at midnight with no reset job. Legacy `done: true` entries
// (from before this field existed) carry no date, so they read as not done today.
export function isDoneToday(r, todayKey = dateKey(new Date())) {
  return r.doneOn === todayKey;
}

function computeBars() {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayPct = ((now - startOfDay) / 86400000) * 100;

  const dow = now.getDay();
  const startOfWeek = new Date(startOfDay);
  startOfWeek.setDate(startOfDay.getDate() - dow);
  const weekPct = ((now - startOfWeek) / (7 * 86400000)) * 100;

  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const monthPct = ((now.getDate() - 1 + (now - startOfDay) / 86400000) / daysInMonth) * 100;

  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const daysInYear = (new Date(now.getFullYear() + 1, 0, 1) - startOfYear) / 86400000;
  const yearPct = ((now - startOfYear) / 86400000 / daysInYear) * 100;

  return [
    ['day', dayPct],
    ['week', weekPct],
    ['month', monthPct],
    ['year', yearPct],
  ];
}

export default function RemindersCard() {
  const [reminders, setReminders] = useState(() => getItem('reminders', DEFAULT_REMINDERS));
  const [input, setInput] = useState('');
  const [poppedId, setPoppedId] = useState(null);
  const [, setTick] = useState(0);
  const popTimer = useRef(null);

  useEffect(() => { setItem('reminders', reminders); }, [reminders]);
  useEffect(() => () => clearTimeout(popTimer.current), []);
  // re-render every minute: keeps the progress bars moving and flips the checklist over at midnight
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  const todayKey = dateKey(new Date());

  function addReminder() {
    const text = input.trim();
    if (!text) return;
    setReminders(prev => [...prev, { id: Date.now(), text, doneOn: null }]);
    setInput('');
  }
  function toggleReminder(id) {
    const r = reminders.find(x => x.id === id);
    const wasDone = r && isDoneToday(r, todayKey);
    setReminders(prev => prev.map(x => {
      if (x.id !== id) return x;
      const { done: _legacy, ...rest } = x;
      return { ...rest, doneOn: wasDone ? null : todayKey };
    }));
    if (r && !wasDone) {
      setPoppedId(id);
      clearTimeout(popTimer.current);
      popTimer.current = setTimeout(() => setPoppedId(null), 600);
    }
  }
  function removeReminder(id) {
    setReminders(prev => prev.filter(r => r.id !== id));
  }

  const bars = computeBars();

  return (
    <div className="card" id="reminders">
      <h3>daily reminders</h3>
      <p className="card-hint">checks clear themselves at midnight</p>
      <div id="reminder-list">
        {reminders.map(r => {
          const done = isDoneToday(r, todayKey);
          return (
          <div key={r.id} className={'reminder-row' + (done ? ' done' : '') + (poppedId === r.id ? ' pop' : '')}>
            <input type="checkbox" checked={done} onChange={() => toggleReminder(r.id)} />
            <span>{r.text}</span>
            <button aria-label="remove reminder" onClick={() => removeReminder(r.id)}>×</button>
          </div>
          );
        })}
      </div>
      <div className="reminder-add">
        <input
          type="text"
          placeholder="add a reminder…"
          maxLength={60}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') addReminder(); }}
        />
        <button onClick={addReminder}>+</button>
      </div>
      <div className="bars">
        {bars.map(([label, pct]) => {
          const clamped = Math.max(0, Math.min(100, pct));
          return (
            <div key={label} className="bar-row">
              <span className="bar-label">{label}</span>
              <span className="bar-track"><span className="bar-fill" style={{ width: clamped + '%' }} /></span>
              <span className="bar-pct">{Math.round(clamped)}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RemindersSummary() {
  const reminders = getItem('reminders', DEFAULT_REMINDERS);
  const left = reminders.filter(r => !isDoneToday(r)).length;
  const stat = reminders.length === 0 ? 'no reminders yet' : left === 0 ? 'all done today' : `${left} left today`;

  return (
    <Link to="/reminders" className="card tile">
      <h3>reminders</h3>
      <p className="tile-stat">{stat}</p>
      <span className="tile-cta">view →</span>
    </Link>
  );
}
