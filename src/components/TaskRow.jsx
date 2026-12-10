import { useState } from 'react';
import { PRIORITIES, RECURRENCES, dueLabel, dueStatus, parseTags } from '../lib/tasks';

// One task: the compact row plus its expandable details panel. All mutations go through
// `onUpdate(id, patch)` so App.jsx stays the single owner of the tasks array.
export default function TaskRow({
  task, area, areas, popped, expanded, draggable, dragOver, canFocus,
  onToggle, onUpdate, onDelete, onFocus, onExpand, onMove, onTagClick,
  onDragStart, onDragEnd, onDragOver, onDrop,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const [subInput, setSubInput] = useState('');
  const [tagDraft, setTagDraft] = useState(null);

  const status = dueStatus(task);
  const subsDone = task.subtasks.filter(s => s.done).length;

  function saveTitle() {
    const t = draft.trim();
    if (t && t !== task.title) onUpdate(task.id, { title: t });
    else setDraft(task.title);
    setEditing(false);
  }
  function addSubtask() {
    const text = subInput.trim();
    if (!text) return;
    onUpdate(task.id, { subtasks: [...task.subtasks, { id: Date.now() + Math.random(), text, done: false }] });
    setSubInput('');
  }
  function toggleSubtask(id) {
    onUpdate(task.id, { subtasks: task.subtasks.map(s => (s.id === id ? { ...s, done: !s.done } : s)) });
  }
  function removeSubtask(id) {
    onUpdate(task.id, { subtasks: task.subtasks.filter(s => s.id !== id) });
  }
  function saveTags() {
    if (tagDraft !== null) onUpdate(task.id, { tags: parseTags(tagDraft) });
    setTagDraft(null);
  }

  const rowClass = 'row-item row-' + area.color
    + (task.done ? ' done' : '')
    + (popped ? ' pop' : '')
    + (dragOver ? ' drag-over' : '')
    + (expanded ? ' expanded' : '');

  return (
    <div
      className="task-wrap"
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className={rowClass}>
        {draggable ? (
          <span
            className="drag-handle"
            draggable
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            title="drag to reorder or move to another area"
            aria-hidden="true"
          >⋮⋮</span>
        ) : null}
        <button
          type="button"
          className="row-arrow"
          aria-label={task.done ? 'mark not done' : 'mark done'}
          onClick={onToggle}
        >{task.done ? '✓' : '▸'}</button>

        <div className="row-main">
          {editing ? (
            <input
              autoFocus
              className="row-title-input"
              value={draft}
              maxLength={120}
              onChange={e => setDraft(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={e => {
                if (e.key === 'Enter') saveTitle();
                if (e.key === 'Escape') { setDraft(task.title); setEditing(false); }
              }}
            />
          ) : (
            <span className="row-text" title="click to edit" onClick={() => { setDraft(task.title); setEditing(true); }}>
              {task.title}
            </span>
          )}
          <div className="row-meta">
            {task.priority && <span className={'chip prio prio-' + task.priority}>{task.priority}</span>}
            {task.due && <span className={'chip due' + (status ? ' due-' + status : '')}>{dueLabel(task)}</span>}
            {task.recur && <span className="chip" title={RECURRENCES.find(r => r.key === task.recur)?.label}>↻ {task.recur}</span>}
            {task.subtasks.length > 0 && <span className="chip">☑ {subsDone}/{task.subtasks.length}</span>}
            {task.notes && <span className="chip" title={task.notes}>✎ note</span>}
            {task.tags.map(tag => (
              <button type="button" key={tag} className="chip tag" onClick={() => onTagClick(tag)} title={'filter by #' + tag}>#{tag}</button>
            ))}
            {task.focusSessions ? <span className="chip">{task.focusSessions}× focus</span> : null}
          </div>
        </div>

        {!task.done && (
          <button
            type="button"
            className="row-btn"
            aria-label="start a focus session on this task"
            title={canFocus ? 'start a focus session on this' : 'a timer is already running'}
            disabled={!canFocus}
            onClick={onFocus}
          >▶</button>
        )}
        <button
          type="button"
          className={'row-btn' + (expanded ? ' active' : '')}
          aria-label={expanded ? 'hide details' : 'show details'}
          aria-expanded={expanded}
          onClick={onExpand}
        >{expanded ? '▴' : '▾'}</button>
        <button type="button" className="row-del" aria-label="delete task" onClick={onDelete}>×</button>
      </div>

      {expanded && (
        <div className="task-details">
          <div className="detail-grid">
            <label>
              <span>due</span>
              <input type="date" value={task.due} onChange={e => onUpdate(task.id, { due: e.target.value })} />
            </label>
            <label>
              <span>priority</span>
              <select value={task.priority} onChange={e => onUpdate(task.id, { priority: e.target.value })}>
                <option value="">none</option>
                {PRIORITIES.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </label>
            <label>
              <span>repeat</span>
              <select value={task.recur} onChange={e => onUpdate(task.id, { recur: e.target.value })}>
                {RECURRENCES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
              </select>
            </label>
            <label>
              <span>area</span>
              <select value={task.area} onChange={e => onUpdate(task.id, { area: e.target.value })}>
                {areas.map(a => <option key={a.key} value={a.key}>{a.icon} {a.label}</option>)}
              </select>
            </label>
          </div>

          <label className="detail-block">
            <span>tags</span>
            <input
              type="text"
              placeholder="e.g. urgent, errands"
              value={tagDraft ?? task.tags.join(', ')}
              onChange={e => setTagDraft(e.target.value)}
              onBlur={saveTags}
              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            />
          </label>

          <label className="detail-block">
            <span>notes</span>
            <textarea
              rows={3}
              maxLength={1000}
              placeholder="anything worth remembering…"
              value={task.notes}
              onChange={e => onUpdate(task.id, { notes: e.target.value })}
            />
          </label>

          <div className="detail-block">
            <span>checklist</span>
            {task.subtasks.map(s => (
              <div key={s.id} className={'subtask' + (s.done ? ' done' : '')}>
                <input type="checkbox" checked={s.done} onChange={() => toggleSubtask(s.id)} aria-label={'toggle ' + s.text} />
                <span>{s.text}</span>
                <button type="button" aria-label="remove step" onClick={() => removeSubtask(s.id)}>×</button>
              </div>
            ))}
            <div className="subtask-add">
              <input
                type="text"
                placeholder="add a step…"
                maxLength={80}
                value={subInput}
                onChange={e => setSubInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') addSubtask(); }}
              />
              <button type="button" onClick={addSubtask}>+</button>
            </div>
          </div>

          {!task.done && onMove && (
            <div className="detail-move">
              <button type="button" onClick={() => onMove(-1)}>↑ move up</button>
              <button type="button" onClick={() => onMove(1)}>↓ move down</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
