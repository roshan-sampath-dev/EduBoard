function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

const imageCache = new Map();

export function drawSmoothStroke(ctx, stroke) {
  const points = stroke.points;
  if (!points?.length) return;
  ctx.save();
  ctx.globalAlpha = stroke.opacity ?? 1;
  ctx.globalCompositeOperation =
    stroke.tool === "eraser" ? "destination-out" : "source-over";
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = stroke.roundCap === false ? "butt" : "round";
  ctx.lineJoin = stroke.roundJoin === false ? "miter" : "round";
  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, stroke.width / 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (stroke.pressureSensitive) {
    for (let i = 1; i < points.length; i++) {
      const previous = points[i - 1];
      const point = points[i];
      ctx.lineWidth =
        stroke.width *
        (0.55 +
          (((previous.pressure || 0.5) + (point.pressure || 0.5)) / 2) * 0.9);
      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      const mid = midpoint(previous, point);
      const smoothing = Math.max(0, Math.min(1, stroke.smoothing ?? 0.45));
      const control = {
        x: mid.x + (point.x - mid.x) * smoothing,
        y: mid.y + (point.y - mid.y) * smoothing,
      };
      ctx.quadraticCurveTo(control.x, control.y, point.x, point.y);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    const smoothing = Math.max(0, Math.min(1, stroke.smoothing ?? 0.45));
    for (let i = 1; i < points.length - 1; i++) {
      const current = points[i];
      const mid = midpoint(current, points[i + 1]);
      const control = {
        x: mid.x + (current.x - mid.x) * smoothing,
        y: mid.y + (current.y - mid.y) * smoothing,
      };
      ctx.quadraticCurveTo(control.x, control.y, mid.x, mid.y);
    }
    ctx.lineTo(points.at(-1).x, points.at(-1).y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawObject(ctx, object) {
  if (object.kind === "stroke") return drawSmoothStroke(ctx, object);
  ctx.save();
  ctx.globalAlpha = object.opacity ?? 1;
  ctx.strokeStyle = object.color;
  ctx.fillStyle = object.color;
  ctx.lineWidth = object.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (object.kind === "text") {
    ctx.font = `700 ${object.fontSize || 22}px DM Sans, sans-serif`;
    ctx.fillText(object.text, object.x, object.y);
    ctx.restore();
    return;
  }
  if (object.kind === "image") {
    let image = imageCache.get(object.src);
    if (!image) {
      image = new Image();
      image.onload = () => window.dispatchEvent(new Event("eduboard-image-loaded"));
      image.src = object.src;
      imageCache.set(object.src, image);
    }
    if (image.complete && image.naturalWidth) {
      ctx.drawImage(image, object.x, object.y, object.width, object.height);
    }
    ctx.restore();
    return;
  }
  ctx.beginPath();
  const left = Math.min(object.x1, object.x2);
  const top = Math.min(object.y1, object.y2);
  const shapeWidth = Math.abs(object.x2 - object.x1);
  const shapeHeight = Math.abs(object.y2 - object.y1);
  if (object.kind === "rectangle") {
    ctx.rect(object.x1, object.y1, object.x2 - object.x1, object.y2 - object.y1);
  } else if (object.kind === "roundedRectangle") {
    const radius = Math.min(18, shapeWidth / 4, shapeHeight / 4);
    ctx.roundRect(left, top, shapeWidth, shapeHeight, radius);
  } else if (object.kind === "circle" || object.kind === "ellipse") {
    const centerX = (object.x1 + object.x2) / 2;
    const centerY = (object.y1 + object.y2) / 2;
    const radius = Math.min(shapeWidth, shapeHeight) / 2;
    ctx.ellipse(
      centerX,
      centerY,
      object.kind === "circle" ? radius : shapeWidth / 2,
      object.kind === "circle" ? radius : shapeHeight / 2,
      0,
      0,
      Math.PI * 2,
    );
  } else if (object.kind === "diamond") {
    ctx.moveTo(left + shapeWidth / 2, top);
    ctx.lineTo(left + shapeWidth, top + shapeHeight / 2);
    ctx.lineTo(left + shapeWidth / 2, top + shapeHeight);
    ctx.lineTo(left, top + shapeHeight / 2);
    ctx.closePath();
  } else if (object.kind === "polygon" || object.kind === "star") {
    const sides = object.kind === "star" ? 10 : 6;
    const centerX = left + shapeWidth / 2;
    const centerY = top + shapeHeight / 2;
    const outerRadius = Math.min(shapeWidth, shapeHeight) / 2;
    for (let i = 0; i < sides; i++) {
      const radius =
        object.kind === "star" && i % 2 ? outerRadius * 0.45 : outerRadius;
      const angle = (i * Math.PI * 2) / sides - Math.PI / 2;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else if (object.kind === "line" || object.kind === "arrow") {
    ctx.moveTo(object.x1, object.y1);
    ctx.lineTo(object.x2, object.y2);
    if (object.kind === "arrow") {
      const angle = Math.atan2(object.y2 - object.y1, object.x2 - object.x1);
      const head = 12 + object.width;
      ctx.moveTo(object.x2, object.y2);
      ctx.lineTo(
        object.x2 - Math.cos(angle - Math.PI / 6) * head,
        object.y2 - Math.sin(angle - Math.PI / 6) * head,
      );
      ctx.moveTo(object.x2, object.y2);
      ctx.lineTo(
        object.x2 - Math.cos(angle + Math.PI / 6) * head,
        object.y2 - Math.sin(angle + Math.PI / 6) * head,
      );
    }
  } else if (object.kind === "triangle") {
    ctx.moveTo((object.x1 + object.x2) / 2, object.y1);
    ctx.lineTo(object.x2, object.y2);
    ctx.lineTo(object.x1, object.y2);
    ctx.closePath();
  }
  if (object.fillEnabled && object.fillColor) {
    ctx.fillStyle = object.fillColor;
    ctx.fill();
  }
  ctx.stroke();
  ctx.restore();
}
