export function dateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function habitStreak(history) {
  const set = new Set(history);
  let streak = 0;
  let d = new Date();
  if (!set.has(dateKey(d))) d.setDate(d.getDate() - 1);
  while (set.has(dateKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export function startOfWeek(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - start.getDay());
  return start;
}

// Longest run of consecutive days anywhere in the history (not just the current one).
export function bestStreak(history) {
  const days = [...new Set(history)].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  days.forEach(key => {
    const [y, m, d] = key.split('-').map(Number);
    const t = new Date(y, m - 1, d);
    if (prev) {
      const next = new Date(prev);
      next.setDate(next.getDate() + 1);
      run = dateKey(next) === key ? run + 1 : 1;
    } else {
      run = 1;
    }
    best = Math.max(best, run);
    prev = t;
  });
  return best;
}
