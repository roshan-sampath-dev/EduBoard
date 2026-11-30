export function recordSnapshot(history, snapshot, limit = 50) {
  return [...history, snapshot].slice(-limit);
}

export function undoSnapshot(past, future, current) {
  if (!past.length) return { past, future, current };
  return {
    past: past.slice(0, -1),
    future: [current, ...future],
    current: past[past.length - 1],
  };
}

export function redoSnapshot(past, future, current) {
  if (!future.length) return { past, future, current };
  return {
    past: [...past, current],
    future: future.slice(1),
    current: future[0],
  };
}
