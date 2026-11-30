export function objectBounds(object) {
  if (object.kind === "stroke") {
    if (!object.points?.length) return { x: 0, y: 0, width: 0, height: 0 };
    const padding = (object.width || 0) / 2;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const point of object.points) {
      left = Math.min(left, point.x);
      top = Math.min(top, point.y);
      right = Math.max(right, point.x);
      bottom = Math.max(bottom, point.y);
    }
    return {
      x: left - padding,
      y: top - padding,
      width: right - left + padding * 2,
      height: bottom - top + padding * 2,
    };
  }
  if (object.kind === "text") {
    return {
      x: object.x,
      y: object.y - 22,
      width: object.width || 180,
      height: object.height || 28,
    };
  }
  if (object.kind === "image") {
    return {
      x: object.x,
      y: object.y,
      width: object.width,
      height: object.height,
    };
  }
  if (object.kind === "line" || object.kind === "arrow") {
    return {
      x: Math.min(object.x1, object.x2) - object.width,
      y: Math.min(object.y1, object.y2) - object.width,
      width: Math.abs(object.x2 - object.x1) + object.width * 2,
      height: Math.abs(object.y2 - object.y1) + object.width * 2,
    };
  }
  return {
    x: Math.min(object.x1, object.x2),
    y: Math.min(object.y1, object.y2),
    width: Math.abs(object.x2 - object.x1),
    height: Math.abs(object.y2 - object.y1),
  };
}

export function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return Math.hypot(px - ax, py - ay);
  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared),
  );
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function hitObject(object, point, tolerance = 7) {
  const bounds = objectBounds(object);
  if (object.kind === "stroke") {
    const points = object.points || [];
    if (points.length === 1) {
      return (
        Math.hypot(point.x - points[0].x, point.y - points[0].y) <=
        object.width / 2 + tolerance
      );
    }
    for (let i = 1; i < points.length; i++) {
      if (
        distanceToSegment(
          point.x,
          point.y,
          points[i - 1].x,
          points[i - 1].y,
          points[i].x,
          points[i].y,
        ) <=
        object.width / 2 + tolerance
      ) {
        return true;
      }
    }
    return false;
  }
  if (object.kind === "line" || object.kind === "arrow") {
    return (
      distanceToSegment(
        point.x,
        point.y,
        object.x1,
        object.y1,
        object.x2,
        object.y2,
      ) <=
      object.width / 2 + tolerance
    );
  }
  return (
    point.x >= bounds.x - tolerance &&
    point.x <= bounds.x + bounds.width + tolerance &&
    point.y >= bounds.y - tolerance &&
    point.y <= bounds.y + bounds.height + tolerance
  );
}

export function moveObject(object, dx, dy) {
  if (object.kind === "stroke") {
    return {
      ...object,
      points: object.points.map((point) => ({
        ...point,
        x: point.x + dx,
        y: point.y + dy,
      })),
    };
  }
  if (object.kind === "text" || object.kind === "image") {
    return { ...object, x: object.x + dx, y: object.y + dy };
  }
  return {
    ...object,
    x1: object.x1 + dx,
    x2: object.x2 + dx,
    y1: object.y1 + dy,
    y2: object.y2 + dy,
  };
}

export function resizeObjects(objects, targetX, targetY) {
  if (!objects.length) return [];
  const bounds = objects.map(objectBounds);
  const left = Math.min(...bounds.map((item) => item.x));
  const top = Math.min(...bounds.map((item) => item.y));
  const right = Math.max(...bounds.map((item) => item.x + item.width));
  const bottom = Math.max(...bounds.map((item) => item.y + item.height));
  const scaleX =
    right === left ? 1 : Math.max(0.05, (targetX - left) / (right - left));
  const scaleY =
    bottom === top ? 1 : Math.max(0.05, (targetY - top) / (bottom - top));

  return objects.map((object) => {
    if (object.kind === "stroke") {
      return {
        ...object,
        width: object.width * Math.sqrt(scaleX * scaleY),
        points: object.points.map((point) => ({
          ...point,
          x: left + (point.x - left) * scaleX,
          y: top + (point.y - top) * scaleY,
        })),
      };
    }
    if (object.kind === "text") {
      return {
        ...object,
        x: left + (object.x - left) * scaleX,
        y: top + (object.y - top) * scaleY,
        fontSize: (object.fontSize || 22) * Math.max(scaleX, scaleY),
      };
    }
    if (object.kind === "image") {
      return {
        ...object,
        x: left + (object.x - left) * scaleX,
        y: top + (object.y - top) * scaleY,
        width: object.width * scaleX,
        height: object.height * scaleY,
      };
    }
    return {
      ...object,
      x1: left + (object.x1 - left) * scaleX,
      x2: left + (object.x2 - left) * scaleX,
      y1: top + (object.y1 - top) * scaleY,
      y2: top + (object.y2 - top) * scaleY,
      width: object.width * Math.sqrt(scaleX * scaleY),
    };
  });
}


/** Return the union bounds for a collection of canvas objects. */
export function selectionBounds(objects) {
  if (!objects?.length) return null;
  const bounds = objects.map(objectBounds);
  const left = Math.min(...bounds.map((item) => item.x));
  const top = Math.min(...bounds.map((item) => item.y));
  const right = Math.max(...bounds.map((item) => item.x + item.width));
  const bottom = Math.max(...bounds.map((item) => item.y + item.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}
export function resizeObjectsToBounds(objects, originalBounds, nextBounds) {
  if (!objects?.length || !originalBounds) return [];
  const sx = originalBounds.width > 0 ? nextBounds.width / originalBounds.width : 1;
  const sy = originalBounds.height > 0 ? nextBounds.height / originalBounds.height : 1;
  const mapX = (x) => nextBounds.x + (x - originalBounds.x) * sx;
  const mapY = (y) => nextBounds.y + (y - originalBounds.y) * sy;
  return objects.map((object) => {
    if (object.kind === "stroke") return { ...object, width: object.width * Math.sqrt(Math.abs(sx * sy)), points: object.points.map((point) => ({ ...point, x: mapX(point.x), y: mapY(point.y) })) };
    if (object.kind === "text") return { ...object, x: mapX(object.x), y: mapY(object.y), width: object.width ? object.width * Math.abs(sx) : object.width, height: object.height ? object.height * Math.abs(sy) : object.height, fontSize: (object.fontSize || 22) * Math.sqrt(Math.abs(sx * sy)) };
    if (object.kind === "image") return { ...object, x: mapX(object.x), y: mapY(object.y), width: object.width * Math.abs(sx), height: object.height * Math.abs(sy) };
    return { ...object, x1: mapX(object.x1), x2: mapX(object.x2), y1: mapY(object.y1), y2: mapY(object.y2), width: object.width * Math.sqrt(Math.abs(sx * sy)) };
  });
}
export function rotateObject(object, angle, pivot) {
  const rotatePoint = (point) => {
    const dx = point.x - pivot.x, dy = point.y - pivot.y;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return { ...point, x: pivot.x + dx * cos - dy * sin, y: pivot.y + dx * sin + dy * cos };
  };
  if (object.kind === "stroke") return { ...object, points: object.points.map(rotatePoint) };
  if (object.kind === "text" || object.kind === "image") {
    const center = rotatePoint({ x: object.x + (object.width || 0) / 2, y: object.y + (object.height || 0) / 2 });
    return { ...object, x: center.x - (object.width || 0) / 2, y: center.y - (object.height || 0) / 2, rotation: (object.rotation || 0) + angle };
  }
  const first = rotatePoint({ x: object.x1, y: object.y1 }), second = rotatePoint({ x: object.x2, y: object.y2 });
  return { ...object, x1: first.x, y1: first.y, x2: second.x, y2: second.y };
}
