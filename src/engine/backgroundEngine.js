import { DEFAULT_APPEARANCE } from "../utils/documentUtils.js";

export function drawBackground(ctx, appearance, width, height, zoom, pan) {
  const settings = { ...DEFAULT_APPEARANCE, ...appearance };
  const left = -pan.x / zoom;
  const top = -pan.y / zoom;
  const right = (width - pan.x) / zoom;
  const bottom = (height - pan.y) / zoom;
  ctx.save();
  ctx.fillStyle = settings.color;
  ctx.fillRect(left, top, right - left, bottom - top);
  const spacing = Math.max(6, Number(settings.spacing) || 24);
  const renderSpacing = Math.max(spacing, 8 / zoom);
  const pattern = settings.pattern;
  if (pattern === "plain") {
    ctx.restore();
    return;
  }
  ctx.globalAlpha = Math.max(
    0,
    Math.min(1, Number(settings.patternOpacity) || 0),
  );
  ctx.strokeStyle = settings.patternColor;
  ctx.fillStyle = settings.patternColor;
  ctx.lineWidth = Math.max(0.2, Number(settings.lineWidth) || 1) / zoom;
  const xStart = Math.floor(left / renderSpacing) * renderSpacing;
  const yStart = Math.floor(top / renderSpacing) * renderSpacing;
  const drawGrid = (step, heavyEvery = 0) => {
    for (let x = xStart; x <= right; x += step) {
      const major = heavyEvery && Math.round(x / step) % heavyEvery === 0;
      ctx.lineWidth =
        (major ? Math.max(1, settings.lineWidth * 1.6) : settings.lineWidth) /
        zoom;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }
    for (let y = yStart; y <= bottom; y += step) {
      const major = heavyEvery && Math.round(y / step) % heavyEvery === 0;
      ctx.lineWidth =
        (major ? Math.max(1, settings.lineWidth * 1.6) : settings.lineWidth) /
        zoom;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }
  };
  if (
    ["grid", "small-grid", "graph", "engineering", "coordinates"].includes(
      pattern,
    )
  ) {
    const step =
      pattern === "small-grid" ? Math.max(6, renderSpacing / 2) : renderSpacing;
    drawGrid(step, pattern === "graph" ? 5 : pattern === "engineering" ? 4 : 0);
    if (pattern === "engineering") drawGrid(step / 4, 0);
  } else if (pattern === "dots") {
    const radius = Math.max(0.6, settings.lineWidth * 1.2) / zoom;
    for (let x = xStart; x <= right; x += renderSpacing) {
      for (let y = yStart; y <= bottom; y += renderSpacing) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === "ruled" || pattern === "wide-ruled") {
    const gap = renderSpacing * (pattern === "wide-ruled" ? 1.7 : 1);
    for (let y = Math.floor(top / gap) * gap; y <= bottom; y += gap) {
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }
  } else if (pattern === "isometric") {
    const step = renderSpacing;
    const diagonal = step * Math.sqrt(3);
    for (
      let x = xStart - (bottom - top);
      x < right + (bottom - top);
      x += step
    ) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + (bottom - top) / Math.sqrt(3), bottom);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x - (bottom - top) / Math.sqrt(3), bottom);
      ctx.stroke();
    }
    for (let y = yStart; y <= bottom; y += diagonal) {
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }
  }
  if (pattern === "coordinates") {
    ctx.globalAlpha = Math.min(1, settings.patternOpacity * 1.8);
    ctx.lineWidth = Math.max(1.5, settings.lineWidth * 2) / zoom;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(0, bottom);
    ctx.moveTo(left, 0);
    ctx.lineTo(right, 0);
    ctx.stroke();
  }
  ctx.restore();
}
