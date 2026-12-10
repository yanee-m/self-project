import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AREA_COLORS, DEFAULT_AREAS } from '../lib/areas';
import { getItem, setItem } from '../lib/storage';
import { PRIORITIES, RECURRENCES, SORTS, dueStatus, matchesQuery, matchesStatus, sortTasks } from '../lib/tasks';
import TaskRow from './TaskRow';

const STATUS_FILTERS = [
  { key: 'all', label: 'all' },
  { key: 'open', label: 'open' },
  { key: 'today', label: 'due today' },
  { key: 'overdue', label: 'overdue' },
  { key: 'done', label: 'done' },
];

export default function TaskBoard({ tasks, timer, onAdd, onUpdate, onToggle, onDelete, onRestore, onReorder }) {
  const navigate = useNavigate();
  const [areas, setAreas] = useState(() => getItem('taskAreas', DEFAULT_AREAS));
  const [title, setTitle] = useState('');
  const [area, setArea] = useState(areas[0]?.key || '');
  const [due, setDue] = useState('');
  const [priority, setPriority] = useState('');
  const [recur, setRecur] = useState('');
  const [showManager, setShowManager] = useState(false);
  const [editingKey, setEditingKey] = useState(null);
  const [editLabel, setEditLabel] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState(AREA_COLORS[0]);
  const [poppedId, setPoppedId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('');
  const [sort, setSort] = useState(() => getItem('taskSort', 'manual'));
  const [collapsed, setCollapsed] = useState(() => getItem('collapsedAreas', {}));
  const [undo, setUndo] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const popTimer = useRef(null);
  const undoTimer = useRef(null);

  useEffect(() => { setItem('taskAreas', areas); }, [areas]);
  useEffect(() => { setItem('taskSort', sort); }, [sort]);
  useEffect(() => { setItem('collapsedAreas', collapsed); }, [collapsed]);
  useEffect(() => {
    if (!areas.find(a => a.key === area)) setArea(areas[0]?.key || '');
  }, [areas, area]);
  useEffect(() => () => { clearTimeout(popTimer.current); clearTimeout(undoTimer.current); }, []);

  function handleAdd() {
    const t = title.trim();
    if (!t || !area) return;
    onAdd({ title: t, area, due, priority, recur });
    setTitle('');
    setDue('');
    setPriority('');
    setRecur('');
    // make sure the new task is visible even if its area was collapsed
    setCollapsed(prev => ({ ...prev, [area]: false }));
  }
  function handleToggle(id, wasDone) {
    onToggle(id);
    if (!wasDone) {
      setPoppedId(id);
      clearTimeout(popTimer.current);
      popTimer.current = setTimeout(() => setPoppedId(null), 600);
    }
  }
  function deleteWithUndo(ids, label) {
    const removed = onDelete(ids);
    if (!removed.length) return;
    setUndo({ removed, label });
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), 7000);
  }
  function handleUndo() {
    if (!undo) return;
    onRestore(undo.removed);
    setUndo(null);
    clearTimeout(undoTimer.current);
  }
  function clearCompleted() {
    const ids = tasks.filter(t => t.done).map(t => t.id);
    deleteWithUndo(ids, `cleared ${ids.length} completed task${ids.length === 1 ? '' : 's'}`);
  }
  function quickFocus(id) {
    if (timer.quickStart(id)) navigate('/focus');
  }
  function toggleCollapsed(key, isCollapsed) {
    setCollapsed(prev => ({ ...prev, [key]: !isCollapsed }));
  }
  // ↑/↓ buttons in the details panel: same reorder path as drag-and-drop, for touch screens
  function moveTask(task, dir) {
    const column = tasks.filter(t => t.area === task.area && !t.done).sort((a, b) => a.order - b.order);
    const i = column.findIndex(t => t.id === task.id);
    if (dir < 0 && i > 0) onReorder(task.id, task.area, column[i - 1].id);
    if (dir > 0 && i < column.length - 1) onReorder(task.id, task.area, column[i + 2]?.id ?? null);
    if (sort !== 'manual') setSort('manual');
  }
  function endDrag() {
    setDragId(null);
    setDropTarget(null);
  }
  function dropOn(areaKey, beforeId) {
    if (dragId != null) {
      onReorder(dragId, areaKey, beforeId);
      setCollapsed(prev => ({ ...prev, [areaKey]: false }));
    }
    endDrag();
  }

  function areaHasTasks(key) {
    return tasks.some(t => t.area === key);
  }
  function addArea() {
    const label = newLabel.trim();
    if (!label) return;
    const key = 'area-' + Date.now();
    setAreas(prev => [...prev, { key, label, icon: newIcon.trim() || '🏷️', color: newColor }]);
    setNewLabel('');
    setNewIcon('');
    setNewColor(AREA_COLORS[(areas.length + 1) % AREA_COLORS.length]);
  }
  function removeArea(key) {
    if (areaHasTasks(key)) return;
    setAreas(prev => prev.filter(a => a.key !== key));
  }
  function setAreaColor(key, color) {
    setAreas(prev => prev.map(a => (a.key === key ? { ...a, color } : a)));
  }
  function startEditLabel(a) {
    setEditingKey(a.key);
    setEditLabel(a.label);
  }
  function saveEditLabel() {
    const label = editLabel.trim();
    if (label) {
      setAreas(prev => prev.map(a => (a.key === editingKey ? { ...a, label } : a)));
    }
    setEditingKey(null);
  }

  const filtering = query.trim() !== '' || statusFilter !== 'all' || areaFilter !== '';
  const doneCount = tasks.filter(t => t.done).length;
  const canDrag = sort === 'manual' && !filtering;
  const visibleAreas = areas.filter(a => !areaFilter || a.key === areaFilter);
  const groups = visibleAreas.map(a => {
    const all = tasks.filter(t => t.area === a.key);
    const shown = sortTasks(all.filter(t => matchesQuery(t, query) && matchesStatus(t, statusFilter)), sort);
    return { area: a, all, shown };
  });
  const totalShown = groups.reduce((n, g) => n + g.shown.length, 0);

  return (
    <>
      <div className="add-row">
        <input
          type="text"
          placeholder="add a task…"
          maxLength={120}
          value={title}
          onChange={e => setTitle(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
        />
        <select value={area} onChange={e => setArea(e.target.value)} aria-label="area">
          {areas.map(a => <option key={a.key} value={a.key}>{a.icon} {a.label}</option>)}
        </select>
        <button onClick={handleAdd}>add</button>
      </div>
      <div className="add-extras">
        <label>due <input type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
        <label>priority
          <select value={priority} onChange={e => setPriority(e.target.value)}>
            <option value="">none</option>
            {PRIORITIES.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </label>
        <label>repeat
          <select value={recur} onChange={e => setRecur(e.target.value)}>
            {RECURRENCES.map(r => <option key={r.key} value={r.key}>{r.key ? r.label : 'no'}</option>)}
          </select>
        </label>
      </div>

      <div className="task-toolbar">
        <input
          type="search"
          className="task-search"
          placeholder="search… (try #tag)"
          value={query}
          onChange={e => setQuery(e.target.value)}
          aria-label="search tasks"
        />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="filter by status">
          {STATUS_FILTERS.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
        </select>
        <select value={areaFilter} onChange={e => setAreaFilter(e.target.value)} aria-label="filter by area">
          <option value="">all areas</option>
          {areas.map(a => <option key={a.key} value={a.key}>{a.icon} {a.label}</option>)}
        </select>
        <select value={sort} onChange={e => setSort(e.target.value)} aria-label="sort">
          {SORTS.map(s => <option key={s.key} value={s.key}>sort: {s.label}</option>)}
        </select>
      </div>
      <div className="toolbar-sub">
        {filtering ? (
          <button type="button" className="link-btn" onClick={() => { setQuery(''); setStatusFilter('all'); setAreaFilter(''); }}>
            ✕ clear filters ({totalShown} shown)
          </button>
        ) : <span className="toolbar-hint">{canDrag && <span className="hint-drag">drag ⋮⋮ to reorder · </span>}click a title to edit</span>}
        <button type="button" className="link-btn" disabled={doneCount === 0} onClick={clearCompleted}>
          clear completed{doneCount ? ` (${doneCount})` : ''}
        </button>
      </div>

      <button type="button" className="areas-toggle" onClick={() => setShowManager(s => !s)}>
        {showManager ? '‹ hide areas' : '✎ manage areas'}
      </button>

      {showManager && (
        <div className="areas-manager">
          {areas.map(a => (
            <div key={a.key} className="area-edit-row">
              <span className="area-icon">{a.icon}</span>
              {editingKey === a.key ? (
                <input
                  autoFocus
                  className="area-label-input"
                  value={editLabel}
                  onChange={e => setEditLabel(e.target.value)}
                  onBlur={saveEditLabel}
                  onKeyDown={e => { if (e.key === 'Enter') saveEditLabel(); }}
                  maxLength={24}
                />
              ) : (
                <span className="area-label" onClick={() => startEditLabel(a)}>{a.label}</span>
              )}
              <div className="swatch-row">
                {AREA_COLORS.map(c => (
                  <button
                    type="button"
                    key={c}
                    className={'swatch swatch-' + c + (a.color === c ? ' active' : '')}
                    aria-label={c}
                    onClick={() => setAreaColor(a.key, c)}
                  />
                ))}
              </div>
              <button
                type="button"
                className="row-del"
                disabled={areaHasTasks(a.key)}
                title={areaHasTasks(a.key) ? 'move or delete its tasks first' : 'delete area'}
                onClick={() => removeArea(a.key)}
              >×</button>
            </div>
          ))}
          <div className="area-add-row">
            <input
              type="text"
              className="icon-input"
              value={newIcon}
              onChange={e => setNewIcon(e.target.value)}
              maxLength={2}
              placeholder="🏷️"
              aria-label="area icon"
            />
            <input
              type="text"
              placeholder="new area name…"
              maxLength={24}
              value={newLabel}
              onChange={e => setNewLabel(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addArea(); }}
            />
            <div className="swatch-row">
              {AREA_COLORS.map(c => (
                <button
                  type="button"
                  key={c}
                  className={'swatch swatch-' + c + (newColor === c ? ' active' : '')}
                  aria-label={c}
                  onClick={() => setNewColor(c)}
                />
              ))}
            </div>
            <button type="button" onClick={addArea}>+</button>
          </div>
        </div>
      )}

      <div id="task-groups">
        {filtering && totalShown === 0 && <div className="row-empty rounded">no tasks match these filters</div>}
        {groups.map(({ area: a, all, shown }) => {
          if (filtering && shown.length === 0) return null;
          const open = all.filter(t => !t.done).length;
          const done = all.length - open;
          const pct = all.length ? Math.round((done / all.length) * 100) : 0;
          const isCollapsed = filtering ? false : (collapsed[a.key] ?? all.length === 0);
          const isDropHere = dragId != null && dropTarget === 'area:' + a.key;
          return (
            <div
              key={a.key}
              className={'list-group' + (isCollapsed ? ' collapsed' : '') + (isDropHere ? ' drag-over-group' : '')}
              onDragOver={canDrag ? e => { e.preventDefault(); setDropTarget('area:' + a.key); } : undefined}
              onDrop={canDrag ? e => { e.preventDefault(); dropOn(a.key, null); } : undefined}
            >
              <button
                type="button"
                className={'list-title lt-' + a.color}
                aria-expanded={!isCollapsed}
                onClick={() => toggleCollapsed(a.key, isCollapsed)}
              >
                <span className="caret">{isCollapsed ? '▸' : '▾'}</span>
                {a.icon} {a.label} <span className="area-count">({open})</span>
                {all.length > 0 && (
                  <span className="area-progress" title={`${done} of ${all.length} done`}>
                    <span className={'area-progress-fill fill-' + a.color} style={{ width: pct + '%' }} />
                  </span>
                )}
                {all.length > 0 && <span className="area-pct">{pct}%</span>}
              </button>
              {!isCollapsed && (
                <div className="list-rows">
                  {shown.length === 0 ? (
                    <div className="row-empty">nothing here yet</div>
                  ) : (
                    shown.map(t => (
                      <TaskRow
                        key={t.id}
                        task={t}
                        area={a}
                        areas={areas}
                        popped={poppedId === t.id}
                        expanded={expandedId === t.id}
                        draggable={canDrag && !t.done}
                        dragOver={dragId != null && dropTarget === t.id && dragId !== t.id}
                        canFocus={!timer.running}
                        onToggle={() => handleToggle(t.id, t.done)}
                        onUpdate={onUpdate}
                        onDelete={() => deleteWithUndo([t.id], `deleted "${t.title}"`)}
                        onFocus={() => quickFocus(t.id)}
                        onExpand={() => setExpandedId(id => (id === t.id ? null : t.id))}
                        onMove={filtering ? null : dir => moveTask(t, dir)}
                        onTagClick={tag => setQuery('#' + tag)}
                        onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.title); setDragId(t.id); }}
                        onDragEnd={endDrag}
                        onDragOver={canDrag && !t.done ? e => { e.preventDefault(); e.stopPropagation(); setDropTarget(t.id); } : undefined}
                        onDrop={canDrag && !t.done ? e => { e.preventDefault(); e.stopPropagation(); dropOn(a.key, t.id); } : undefined}
                      />
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {undo && (
        <div className="toast toast-bottom" role="status">
          {undo.label}
          <button type="button" onClick={handleUndo}>undo</button>
        </div>
      )}
    </>
  );
}

export function TasksSummary({ tasks }) {
  const open = tasks.filter(t => !t.done).length;
  const done = tasks.filter(t => t.done).length;
  const overdue = tasks.filter(t => dueStatus(t) === 'overdue').length;
  const today = tasks.filter(t => dueStatus(t) === 'today').length;
  const stat = tasks.length === 0 ? 'no tasks yet' : `${open} open · ${done} done`;

  return (
    <Link to="/tasks" className="card tile">
      <h3>tasks</h3>
      <p className="tile-stat">{stat}</p>
      {(overdue > 0 || today > 0) && (
        <div className="tile-badges">
          {overdue > 0 && <span className="chip due due-overdue">{overdue} overdue</span>}
          {today > 0 && <span className="chip due due-today">{today} due today</span>}
        </div>
      )}
      <span className="tile-cta">view →</span>
    </Link>
  );
}
