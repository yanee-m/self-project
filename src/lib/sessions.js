// sessionLog entries were plain timestamps before session history existed; newer ones are
// { at, minutes, taskTitle }. Always read them through these helpers.
export function sessionAt(entry) {
  return typeof entry === 'number' ? entry : entry.at;
}

export function sessionMinutes(entry, fallback = 25) {
  return typeof entry === 'number' ? fallback : entry.minutes || fallback;
}

export function sessionTitle(entry) {
  return typeof entry === 'number' ? null : entry.taskTitle;
}
