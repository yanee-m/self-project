import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getItem, setItem } from '../lib/storage';
import { getAreas } from '../lib/areas';

export default function BrainDump({ onAddTask }) {
  const [notes, setNotes] = useState(() => getItem('braindump', []));
  const [input, setInput] = useState('');
  const [promotingId, setPromotingId] = useState(null);
  const [promoted, setPromoted] = useState(null);
  const areas = getAreas();

  useEffect(() => { setItem('braindump', notes); }, [notes]);

  function addNote() {
    const text = input.trim();
    if (!text) return;
    setNotes(prev => [...prev, { id: Date.now() + Math.random(), text, createdAt: Date.now() }]);
    setInput('');
  }
  function removeNote(id) {
    setNotes(prev => prev.filter(n => n.id !== id));
  }
  // Turn a note into a task in the chosen area, and take it off the dump list.
  function promote(note, area) {
    onAddTask({ title: note.text.slice(0, 120), area: area.key });
    removeNote(note.id);
    setPromotingId(null);
    setPromoted(`${area.icon} ${area.label}`);
  }

  const ordered = notes.slice().reverse();

  return (
    <div className="card" id="braindump">
      <h3>brain dump</h3>
      {promoted && (
        <div className="inline-note">added to tasks in {promoted} · <Link to="/tasks">view tasks →</Link></div>
      )}
      <div id="braindump-list">
        {ordered.length === 0 ? (
          <div className="dump-empty">nothing captured yet</div>
        ) : (
          ordered.map(d => (
            <div key={d.id} className="dump-item">
              <div className="dump-row">
                <span>{d.text}</span>
                <button
                  className="dump-promote"
                  aria-label="turn into a task"
                  title="turn into a task"
                  aria-expanded={promotingId === d.id}
                  onClick={() => setPromotingId(id => (id === d.id ? null : d.id))}
                >→ task</button>
                <button aria-label="delete note" onClick={() => removeNote(d.id)}>×</button>
              </div>
              {promotingId === d.id && (
                <div className="promote-picker">
                  <span>add to:</span>
                  {areas.map(a => (
                    <button key={a.key} type="button" className={'category-chip chip-' + a.color} onClick={() => promote(d, a)}>
                      {a.icon} {a.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
      <div className="reminder-add">
        <input
          type="text"
          placeholder="jot something down…"
          maxLength={140}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') addNote(); }}
        />
        <button onClick={addNote}>+</button>
      </div>
    </div>
  );
}

export function BrainDumpSummary() {
  const notes = getItem('braindump', []);
  const stat = notes.length === 0 ? 'nothing captured yet' : `${notes.length} note${notes.length === 1 ? '' : 's'} captured`;

  return (
    <Link to="/braindump" className="card tile">
      <h3>brain dump</h3>
      <p className="tile-stat">{stat}</p>
      <span className="tile-cta">view →</span>
    </Link>
  );
}
