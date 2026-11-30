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
