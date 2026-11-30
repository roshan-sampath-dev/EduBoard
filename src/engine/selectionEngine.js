import { objectBounds } from "../utils/geometry.js";

export function selectObjectsInRectangle(objects, rectangle) {
  const left = Math.min(rectangle.x1, rectangle.x2);
  const right = Math.max(rectangle.x1, rectangle.x2);
  const top = Math.min(rectangle.y1, rectangle.y2);
  const bottom = Math.max(rectangle.y1, rectangle.y2);
  return objects
    .filter((object) => {
      const bounds = objectBounds(object);
      return (
        bounds.x >= left &&
        bounds.x + bounds.width <= right &&
        bounds.y >= top &&
        bounds.y + bounds.height <= bottom
      );
    })
    .map((object) => object.id);
}

export function selectObjectsInLasso(objects, points) {
  if (points.length < 3) return [];
  const contains = (point) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const current = points[i];
      const previous = points[j];
      const crosses =
        current.y > point.y !== previous.y > point.y &&
        point.x <
          ((previous.x - current.x) * (point.y - current.y)) /
            (previous.y - current.y) +
            current.x;
      if (crosses) inside = !inside;
    }
    return inside;
  };
  return objects
    .filter((object) => {
      const bounds = objectBounds(object);
      return contains({
        x: bounds.x + bounds.width / 2,
        y: bounds.y + bounds.height / 2,
      });
    })
    .map((object) => object.id);
}
