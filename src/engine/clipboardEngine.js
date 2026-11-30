export function cloneObject(object) {
  return JSON.parse(JSON.stringify(object));
}

export function cloneForPaste(object, dx = 24, dy = 24, idFactory = createId) {
  const copy = cloneObject(object);
  copy.id = idFactory();
  if (copy.kind === "stroke") {
    copy.points = copy.points.map((point) => ({
      ...point,
      x: point.x + dx,
      y: point.y + dy,
    }));
  } else if (copy.kind === "text" || copy.kind === "image") {
    copy.x += dx;
    copy.y += dy;
  } else {
    copy.x1 += dx;
    copy.x2 += dx;
    copy.y1 += dy;
    copy.y2 += dy;
  }
  return copy;
}

export function copyObjects(objects, selectedIds) {
  const selected = new Set(selectedIds);
  return objects.filter((object) => selected.has(object.id)).map(cloneObject);
}

export function pasteObjects(objects, dx = 24, dy = 24, idFactory = createId) {
  return objects.map((object) => cloneForPaste(object, dx, dy, idFactory));
}

function createId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}
