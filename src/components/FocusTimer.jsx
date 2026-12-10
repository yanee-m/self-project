import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MODES } from '../lib/areas';
import { dateKey } from '../lib/date';
import { sessionAt, sessionMinutes, sessionTitle } from '../lib/sessions';

function dayHeading(key, todayKey, yesterdayKey) {
  if (key === todayKey) return 'today';
  if (key === yesterdayKey) return 'yesterday';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).toLowerCase();
}

function SessionHistory({ sessionLog }) {
  const recent = sessionLog.slice(-30).reverse();
  if (recent.length === 0) {
    return <div className="dump-empty">no focus sessions yet — finished ones show up here</div>;
  }
  const now = new Date();
  const todayKey = dateKey(now);
  const yesterdayKey = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const days = [];
  recent.forEach(entry => {
    const at = new Date(sessionAt(entry));
    const key = dateKey(at);
    let day = days.find(d => d.key === key);
    if (!day) { day = { key, items: [] }; days.push(day); }
    day.items.push(entry);
  });
  return (
    <div className="session-history">
      {days.map(day => {
        const total = day.items.reduce((n, e) => n + sessionMinutes(e), 0);
        return (
          <div key={day.key} className="session-day">
            <div className="session-day-head">
              <span>{dayHeading(day.key, todayKey, yesterdayKey)}</span>
              <span>{day.items.length} × · {total} min</span>
            </div>
            {day.items.map((e, i) => (
              <div key={i} className="session-row">
                <span className="session-time">
                  {new Date(sessionAt(e)).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).toLowerCase()}
                </span>
                <span className="session-title">{sessionTitle(e) || 'unlinked focus'}</span>
                <span className="session-mins">{sessionMinutes(e)}m</span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export default function FocusTimer({ timer, sessionLog }) {
  const { mode, remaining, running, linkedTaskId, setLinkedTaskId, openTasks, linkedTask, start, pauseOrReset, changeMode, lengths, setLength } = timer;
  const [editingLengths, setEditingLengths] = useState(false);
  const sessionsCompleted = sessionLog.length;

  const now = new Date();
  let idleHour = now.getHours() % 12;
  if (idleHour === 0) idleHour = 12;
  const idleSuffix = now.getHours() >= 12 ? 'pm' : 'am';

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  const blockA = running ? String(mins).padStart(2, '0') : String(idleHour).padStart(2, '0');
  const blockB = running ? String(secs).padStart(2, '0') : String(now.getMinutes()).padStart(2, '0');
  const labelA = running ? 'min' : idleSuffix;
  const labelB = running ? 'sec' : 'min';
  const noteText = running
    ? (linkedTask ? 'focus — ' + linkedTask.title : MODES[mode].label)
    : (linkedTask ? 'ready — ' + linkedTask.title : 'now — tap start to focus');

  const pipPos = sessionsCompleted % 4;

  return (
    <>
    <div className="focus-card" id="focus">
      <select
        className="focus-task-select"
        value={linkedTaskId}
        disabled={running}
        onChange={e => setLinkedTaskId(e.target.value)}
      >
        <option value="">no task — just focus</option>
        {openTasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
      </select>
      <div className="mode-chips">
        {Object.keys(MODES).map(key => (
          <button
            key={key}
            className={mode === key ? 'active' : ''}
            disabled={running}
            onClick={() => changeMode(key)}
          >
            {lengths[key]}m
          </button>
        ))}
      </div>
      <button type="button" className="link-btn" disabled={running} onClick={() => setEditingLengths(v => !v)}>
        {editingLengths ? 'done' : '✎ custom lengths'}
      </button>
      {editingLengths && !running && (
        <div className="length-editor">
          {Object.keys(MODES).map(key => (
            <label key={key}>
              <span>{MODES[key].label}</span>
              <input
                type="number"
                min={1}
                max={180}
                value={lengths[key]}
                onChange={e => setLength(key, e.target.value)}
              />
              <span>min</span>
            </label>
          ))}
        </div>
      )}
      <div className="blocks">
        <div className="block"><div className="n">{blockA}</div><div className="l">{labelA}</div></div>
        <div className="block"><div className="n">{blockB}</div><div className="l">{labelB}</div></div>
      </div>
      <div className="focus-note" title={linkedTask ? linkedTask.title : ''}>{noteText}</div>
      <div className="timer-controls">
        <button className="btn-start" onClick={() => (running ? pauseOrReset(false) : start())}>
          {running ? 'pause' : 'start'}
        </button>
        <button className="btn-reset" onClick={() => pauseOrReset(true)}>reset</button>
      </div>
      <div className="pips">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={'pip' + (i < pipPos ? ' filled' : '')} />
        ))}
      </div>
    </div>
    <div className="card history-card">
      <h3>session history</h3>
      <SessionHistory sessionLog={sessionLog} />
    </div>
    </>
  );
}

export function FocusSummary({ timer }) {
  const { mode, remaining, running, linkedTask, lengths } = timer;
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const stat = running
    ? `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} · ${linkedTask ? linkedTask.title : MODES[mode].label}`
    : `${String(lengths[mode]).padStart(2, '0')}:00 · ready`;

  return (
    <Link to="/focus" className="card tile">
      <h3>focus</h3>
      <p className="tile-stat">{stat}</p>
      <span className="tile-cta">{running ? 'open →' : 'start →'}</span>
    </Link>
  );
}
