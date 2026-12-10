import { Link } from 'react-router-dom';
import { getAreas } from '../lib/areas';
import { startOfWeek } from '../lib/date';
import { sessionAt, sessionMinutes } from '../lib/sessions';

const WEEKS = 4;

// Last 4 calendar weeks (Sunday-start, matching startOfWeek), oldest first.
function weeklyTrend(tasks, sessionLog) {
  const thisWeek = startOfWeek();
  return Array.from({ length: WEEKS }, (_, i) => {
    const from = new Date(thisWeek);
    from.setDate(thisWeek.getDate() - 7 * (WEEKS - 1 - i));
    const to = new Date(from);
    to.setDate(from.getDate() + 7);
    const inWeek = ts => ts >= from.getTime() && ts < to.getTime();
    const sessions = sessionLog.filter(e => inWeek(sessionAt(e)));
    return {
      label: i === WEEKS - 1 ? 'this wk' : from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toLowerCase(),
      long: i === WEEKS - 1 ? 'this week' : 'week of ' + from.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }),
      tasks: tasks.filter(t => t.done && t.doneAt && inWeek(t.doneAt)).length,
      sessions: sessions.length,
      minutes: sessions.reduce((n, e) => n + sessionMinutes(e), 0),
    };
  });
}

// One small single-series bar chart. Two measures get two charts (never a shared dual axis).
function TrendChart({ title, weeks, field, unit, tone }) {
  const max = Math.max(1, ...weeks.map(w => w[field]));
  return (
    <figure className="trend">
      <figcaption className="trend-title">{title}</figcaption>
      <div className="trend-plot" role="img" aria-label={`${title}: ` + weeks.map(w => `${w.long} ${w[field]}`).join(', ')}>
        {weeks.map((w, i) => {
          const isCurrent = i === weeks.length - 1;
          return (
            <div key={w.label} className="trend-col" tabIndex={0} aria-label={`${w.long}: ${w[field]} ${unit}`}>
              <span className="trend-tip" role="tooltip">{w.long}<b>{w[field]} {unit}</b></span>
              {isCurrent && <span className="trend-value">{w[field]}</span>}
              <span className={'trend-bar trend-' + tone} style={{ height: `${(w[field] / max) * 100}%` }} />
            </div>
          );
        })}
      </div>
      <div className="trend-axis">
        {weeks.map(w => <span key={w.label}>{w.label}</span>)}
      </div>
    </figure>
  );
}

export default function Stats({ tasks, sessionLog }) {
  const start = startOfWeek().getTime();
  const tasksDone = tasks.filter(t => t.done && t.doneAt && t.doneAt >= start).length;
  const sessions = sessionLog.filter(e => sessionAt(e) >= start).length;
  const weeks = weeklyTrend(tasks, sessionLog);

  const areas = getAreas();
  const byArea = {};
  tasks.forEach(t => {
    if (t.done && t.doneAt && t.doneAt >= start) {
      byArea[t.area] = (byArea[t.area] || 0) + 1;
    }
  });
  let topArea = '—';
  let topCount = 0;
  Object.keys(byArea).forEach(k => {
    if (byArea[k] > topCount) {
      topCount = byArea[k];
      const def = areas.find(a => a.key === k);
      topArea = def ? def.label : k;
    }
  });

  return (
    <div className="card" id="stats">
      <h3>this week</h3>
      <div className="stat-row"><span className="stat-num">{tasksDone}</span><span className="stat-label">tasks done</span></div>
      <div className="stat-row"><span className="stat-num">{sessions}</span><span className="stat-label">focus sessions</span></div>
      <div className="stat-row"><span className="stat-word">{topCount ? topArea : '—'}</span><span className="stat-label">top area</span></div>

      <h3 className="trend-heading">last 4 weeks</h3>
      <div className="trend-grid">
        <TrendChart title="tasks done" weeks={weeks} field="tasks" unit="tasks" tone="a" />
        <TrendChart title="focus sessions" weeks={weeks} field="sessions" unit="sessions" tone="b" />
      </div>
      <details className="trend-table">
        <summary>show as a table</summary>
        <table>
          <thead><tr><th>week</th><th>tasks done</th><th>focus sessions</th><th>focus minutes</th></tr></thead>
          <tbody>
            {weeks.map(w => (
              <tr key={w.label}><td>{w.long}</td><td>{w.tasks}</td><td>{w.sessions}</td><td>{w.minutes}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export function StatsSummary({ tasks, sessionLog }) {
  const start = startOfWeek().getTime();
  const tasksDone = tasks.filter(t => t.done && t.doneAt && t.doneAt >= start).length;

  return (
    <Link to="/stats" className="card tile">
      <h3>stats</h3>
      <p className="tile-stat">{tasksDone} done this week</p>
      <span className="tile-cta">view →</span>
    </Link>
  );
}
