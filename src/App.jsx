import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Image as ImageIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Eraser,
  GraduationCap,
  Hand,
  Layers,
  Maximize,
  Minus,
  Moon,
  MousePointer2,
  Plus,
  Redo2,
  Scissors,
  Square,
  Sun,
  Trash2,
  Triangle,
  Type,
  Undo2,
  Upload,
  PanelRightClose,
  Pencil,
  Pentagon,
  Printer,
  Slash,
  Sparkles,
  Star,
  Shapes,
  Lasso,
  Group,
  Ungroup,
} from "lucide-react";

const COLORS = [
  "#172554",
  "#111827",
  "#dc2626",
  "#ea580c",
  "#d97706",
  "#16a34a",
  "#0891b2",
  "#2563eb",
  "#7c3aed",
  "#db2777",
  "#ffffff",
];
const STORAGE_KEY = "eduboard-document-v2";
const FAVORITES_KEY = "eduboard-background-favorites";
const BACKGROUND_PRESETS = [
  ["White", "#ffffff"],
  ["Black", "#000000"],
  ["Navy", "#172554"],
  ["Light gray", "#f1f5f9"],
  ["Cream", "#fff7e6"],
  ["Light blue", "#eaf5ff"],
  ["Light green", "#ecfdf3"],
];
const PATTERNS = [
  ["Plain", "plain"],
  ["Grid", "grid"],
  ["Small grid", "small-grid"],
  ["Dotted grid", "dots"],
  ["Ruled lines", "ruled"],
  ["Wide ruled", "wide-ruled"],
  ["Graph paper", "graph"],
  ["Engineering", "engineering"],
  ["Math coordinates", "coordinates"],
  ["Isometric", "isometric"],
];
const TOOL_DEFAULTS = {
  pen: {
    color: "#172554",
    width: 4,
    opacity: 1,
    pressure: true,
    smoothing: 0.45,
  },
  finePen: {
    color: "#172554",
    width: 2,
    opacity: 1,
    pressure: true,
    smoothing: 0.35,
  },
  pencil: {
    color: "#334155",
    width: 3,
    opacity: 0.72,
    pressure: true,
    smoothing: 0.2,
  },
  marker: {
    color: "#172554",
    width: 16,
    opacity: 0.88,
    pressure: false,
    smoothing: 0.25,
  },
  highlighter: {
    color: "#facc15",
    width: 16,
    opacity: 0.32,
    pressure: false,
    smoothing: 0.2,
  },
  calligraphy: {
    color: "#172554",
    width: 8,
    opacity: 1,
    pressure: true,
    smoothing: 0.35,
  },
  eraser: {
    color: "#ffffff",
    width: 18,
    opacity: 1,
    pressure: false,
    smoothing: 0,
  },
  custom: {
    color: "#172554",
    width: 4,
    opacity: 1,
    pressure: true,
    smoothing: 0.45,
    roundCap: true,
    roundJoin: true,
  },
  shapes: {
    color: "#172554",
    fillColor: "#ffffff",
    fillEnabled: false,
    width: 3,
    opacity: 1,
  },
};
const PEN_PRESETS = [
  ["Fine", "finePen"],
  ["Normal", "pen"],
  ["Pencil", "pencil"],
  ["Marker", "marker"],
  ["Highlighter", "highlighter"],
  ["Calligraphy", "calligraphy"],
  ["Custom", "custom"],
];
const SHAPE_TOOLS = [
  "rectangle",
  "roundedRectangle",
  "circle",
  "ellipse",
  "triangle",
  "diamond",
  "polygon",
  "star",
  "line",
  "arrow",
];
const imageCache = new Map();
const DEFAULT_APPEARANCE = {
  color: "#ffffff",
  pattern: "plain",
  patternColor: "#94a3b8",
  patternOpacity: 0.42,
  spacing: 24,
  lineWidth: 1,
};
const EMPTY_PAGE = () => ({
  id: crypto.randomUUID?.() || String(Date.now()),
  title: "Untitled lesson",
  appearance: { ...DEFAULT_APPEARANCE },
  objects: [],
});

function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
function uid() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}
function toolConfigKey(tool) {
  if (["rectangle", "roundedRectangle", "circle", "ellipse", "triangle", "diamond", "polygon", "star", "line", "arrow"].includes(tool)) return "shapes";
  return TOOL_DEFAULTS[tool] ? tool : "pen";
}
function rgbFromHex(hex) {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return match
    ? match.slice(1).map((value) => parseInt(value, 16))
    : [255, 255, 255];
}

function drawBackground(ctx, appearance, width, height, zoom, pan) {
  const settings = { ...DEFAULT_APPEARANCE, ...appearance };
  const left = -pan.x / zoom,
    top = -pan.y / zoom,
    right = (width - pan.x) / zoom,
    bottom = (height - pan.y) / zoom;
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
    for (let x = xStart; x <= right; x += spacing)
      for (let y = yStart; y <= bottom; y += spacing) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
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
    const step = renderSpacing,
      diagonal = step * Math.sqrt(3);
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

function objectBounds(object) {
  if (object.kind === "stroke") {
    if (!object.points.length) return { x: 0, y: 0, width: 0, height: 0 };
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    object.points.forEach((p) => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    });
    return {
      x: minX - object.width / 2,
      y: minY - object.width / 2,
      width: maxX - minX + object.width,
      height: maxY - minY + object.width,
    };
  }
  if (object.kind === "text")
    return {
      x: object.x,
      y: object.y - 22,
      width: object.width || 180,
      height: object.height || 28,
    };
  if (object.kind === "image")
    return {
      x: object.x,
      y: object.y,
      width: object.width,
      height: object.height,
    };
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

function cloneObject(object) {
  return JSON.parse(JSON.stringify(object));
}
function cloneForPaste(object, dx = 24, dy = 24) {
  const copy = cloneObject(object);
  copy.id = uid();
  if (copy.kind === "stroke")
    copy.points = copy.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
  else if (copy.kind === "text") {
    copy.x += dx;
    copy.y += dy;
  } else if (copy.kind === "image") {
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

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    length = dx * dx + dy * dy;
  if (!length) return Math.hypot(px - ax, py - ay);
  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length),
  );
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function hitObject(object, point) {
  const b = objectBounds(object);
  if (object.kind === "stroke") {
    if (object.points.length === 1)
      return (
        Math.hypot(
          point.x - object.points[0].x,
          point.y - object.points[0].y,
        ) <=
        object.width / 2 + 7
      );
    for (let i = 1; i < object.points.length; i++)
      if (
        distanceToSegment(
          point.x,
          point.y,
          object.points[i - 1].x,
          object.points[i - 1].y,
          object.points[i].x,
          object.points[i].y,
        ) <=
        object.width / 2 + 7
      )
        return true;
    return false;
  }
  if (object.kind === "line" || object.kind === "arrow")
    return (
      distanceToSegment(
        point.x,
        point.y,
        object.x1,
        object.y1,
        object.x2,
        object.y2,
      ) <=
      object.width / 2 + 7
    );
  if (object.kind === "text")
    return (
      point.x >= b.x &&
      point.x <= b.x + b.width &&
      point.y >= b.y &&
      point.y <= b.y + b.height
    );
  return (
    point.x >= b.x - 7 &&
    point.x <= b.x + b.width + 7 &&
    point.y >= b.y - 7 &&
    point.y <= b.y + b.height + 7
  );
}

function drawSmoothStroke(ctx, stroke) {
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
      const prev = points[i - 1],
        point = points[i];
      ctx.lineWidth =
        stroke.width *
        (0.55 + (((prev.pressure || 0.5) + (point.pressure || 0.5)) / 2) * 0.9);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      const mid = midpoint(prev, point);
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
      const current = points[i],
        mid = midpoint(current, points[i + 1]),
        control = {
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

function drawObject(ctx, object) {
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
    if (image.complete && image.naturalWidth)
      ctx.drawImage(image, object.x, object.y, object.width, object.height);
    ctx.restore();
    return;
  }
  ctx.beginPath();
  const left = Math.min(object.x1, object.x2);
  const top = Math.min(object.y1, object.y2);
  const shapeWidth = Math.abs(object.x2 - object.x1);
  const shapeHeight = Math.abs(object.y2 - object.y1);
  if (object.kind === "rectangle") ctx.rect(object.x1, object.y1, object.x2 - object.x1, object.y2 - object.y1);
  else if (object.kind === "roundedRectangle") {
    const radius = Math.min(18, shapeWidth / 4, shapeHeight / 4);
    ctx.roundRect(left, top, shapeWidth, shapeHeight, radius);
  } else if (object.kind === "circle" || object.kind === "ellipse") {
    const centerX = (object.x1 + object.x2) / 2;
    const centerY = (object.y1 + object.y2) / 2;
    const radius = Math.min(shapeWidth, shapeHeight) / 2;
    const rx = object.kind === "circle" ? radius : shapeWidth / 2;
    const ry = object.kind === "circle" ? radius : shapeHeight / 2;
    ctx.ellipse(
      centerX,
      centerY,
      rx,
      ry,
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
      const radius = object.kind === "star" && i % 2 ? outerRadius * 0.45 : outerRadius;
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
      const angle = Math.atan2(object.y2 - object.y1, object.x2 - object.x1),
        head = 12 + object.width;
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
    const cx = (object.x1 + object.x2) / 2;
    ctx.moveTo(cx, object.y1);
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

export default function App() {
  const canvasRef = useRef(null),
    wrapRef = useRef(null),
    imageInputRef = useRef(null),
    activeRef = useRef(null),
    rafRef = useRef(0),
    interactionRef = useRef(null),
    clipboardRef = useRef([]),
    pasteCountRef = useRef(0),
    spaceRef = useRef(false);
  const [pages, setPages] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const doc = raw && JSON.parse(raw);
      if (doc?.pages?.length)
        return doc.pages.map((p) => ({
          ...p,
          appearance: {
            ...DEFAULT_APPEARANCE,
            ...(p.appearance || {}),
            ...(p.background === "dark" ? { color: "#111827" } : {}),
            ...(p.background === "grid" ? { pattern: "grid" } : {}),
          },
        }));
    } catch (error) {
      console.warn("Could not restore the board:", error);
    }
    return [EMPTY_PAGE()];
  });
  const [pageIndex, setPageIndex] = useState(0),
    [selected, setSelected] = useState([]),
    [tool, setTool] = useState("pen"),
    [penPreset, setPenPreset] = useState("pen"),
    [color, setColor] = useState("#172554"),
    [width, setWidth] = useState(4),
    [opacity, setOpacity] = useState(1),
    [eraserMode, setEraserMode] = useState("stroke"),
    [theme, setTheme] = useState("light"),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [saved, setSaved] = useState(true),
    [showSettings, setShowSettings] = useState(true),
    [past, setPast] = useState([]),
    [future, setFuture] = useState([]),
    [laser, setLaser] = useState(null),
    [showShortcuts, setShowShortcuts] = useState(false),
    [contextMenu, setContextMenu] = useState(null);
  const [documentTitle, setDocumentTitle] = useState("Untitled lesson");
  const [toolConfigs, setToolConfigs] = useState(() => {
    try {
      return {
        ...TOOL_DEFAULTS,
        ...JSON.parse(localStorage.getItem("eduboard-tool-configs") || "{}"),
      };
    } catch {
      return TOOL_DEFAULTS;
    }
  });
  const [favorites, setFavorites] = useState(() => {
    try {
      const value = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
      return Array.isArray(value)
        ? value.filter((c) => /^#[\da-f]{6}$/i.test(c))
        : [];
    } catch {
      return [];
    }
  });
  const [backgroundHex, setBackgroundHex] = useState("");
  const pagesRef = useRef(pages);
  const page = pages[pageIndex] || pages[0];
  const appearance = { ...DEFAULT_APPEARANCE, ...(page?.appearance || {}) };
  const backgroundRgb = rgbFromHex(appearance.color);
  const activeConfigKey = tool === "pen" ? penPreset : toolConfigKey(tool);
  const activeToolConfig =
    toolConfigs[activeConfigKey] || TOOL_DEFAULTS[activeConfigKey] || TOOL_DEFAULTS.pen;

  const selectTool = (nextTool) => {
    setTool(nextTool);
    const configKey = nextTool === "pen" ? penPreset : toolConfigKey(nextTool);
    const config = toolConfigs[configKey] || TOOL_DEFAULTS[configKey] || TOOL_DEFAULTS.pen;
    setColor(config.color);
    setWidth(config.width);
    setOpacity(config.opacity);
  };
  const selectPenPreset = (preset) => {
    setPenPreset(preset);
    setTool("pen");
    const config = toolConfigs[preset] || TOOL_DEFAULTS[preset];
    setColor(config.color);
    setWidth(config.width);
    setOpacity(config.opacity);
  };
  const updateToolConfig = (patch) => {
    const key = activeConfigKey;
    setToolConfigs((current) => ({
      ...current,
      [key]: { ...current[key], ...patch },
    }));
    if (patch.color !== undefined) setColor(patch.color);
    if (patch.width !== undefined) setWidth(patch.width);
    if (patch.opacity !== undefined) setOpacity(patch.opacity);
  };
  const importImage = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      window.alert("Choose a supported image file.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => window.alert("The image could not be read.");
    reader.onload = () => {
      const source = String(reader.result);
      const image = new Image();
      image.onerror = () => window.alert("The selected image could not be loaded.");
      image.onload = () => {
        const scale = Math.min(1, 420 / image.naturalWidth, 320 / image.naturalHeight);
        const imageWidth = image.naturalWidth * scale;
        const imageHeight = image.naturalHeight * scale;
        const rect = wrapRef.current?.getBoundingClientRect();
        const x = ((rect?.width || imageWidth) / 2 - pan.x) / zoom - imageWidth / 2;
        const y = ((rect?.height || imageHeight) / 2 - pan.y) / zoom - imageHeight / 2;
        updatePageObjects((objects) => [
          ...objects,
          { id: uid(), kind: "image", src: source, x, y, width: imageWidth, height: imageHeight },
        ]);
      };
      image.src = source;
    };
    reader.readAsDataURL(file);
  };
  const updateAppearance = (patch) =>
    commitPages((current) =>
      current.map((p, i) =>
        i === pageIndex
          ? {
              ...p,
              appearance: { ...DEFAULT_APPEARANCE, ...p.appearance, ...patch },
            }
          : p,
      ),
    );
  useEffect(
    () => setBackgroundHex(appearance.color),
    [pageIndex, appearance.color],
  );

  const commitPages = useCallback((nextOrFn, recordHistory = true) => {
    const current = pagesRef.current;
    const next = typeof nextOrFn === "function" ? nextOrFn(current) : nextOrFn;
    if (next === current) return;
    pagesRef.current = next;
    if (recordHistory) {
      setPast((p) => [...p.slice(-49), current]);
      setFuture([]);
    }
    setPages(next);
  }, []);
  const updatePageObjects = useCallback(
    (updater, recordHistory = true) => {
      commitPages(
        (current) =>
          current.map((p, i) =>
            i === pageIndex
              ? {
                  ...p,
                  objects:
                    typeof updater === "function"
                      ? updater(p.objects)
                      : updater,
                }
              : p,
          ),
        recordHistory,
      );
    },
    [commitPages, pageIndex],
  );

  const undo = useCallback(() => {
    if (!past.length) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [pagesRef.current, ...f]);
    pagesRef.current = previous;
    setPages(previous);
    setSelected([]);
  }, [past]);
  const redo = useCallback(() => {
    if (!future.length) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, pagesRef.current]);
    pagesRef.current = next;
    setPages(next);
    setSelected([]);
  }, [future]);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current,
      wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect(),
      dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    drawBackground(ctx, page?.appearance, rect.width, rect.height, zoom, pan);
    ctx.save();
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);
    page?.objects.forEach((o) => drawObject(ctx, o));
    if (activeRef.current) drawObject(ctx, activeRef.current);
    if (laser) {
      ctx.save();
      ctx.fillStyle = "#ef4444";
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(laser.x, laser.y, 9 / zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2 / zoom;
      ctx.stroke();
      ctx.restore();
    }
    if (selected.length) {
      ctx.save();
      ctx.strokeStyle = "#f97316";
      ctx.fillStyle = "#fff";
      ctx.lineWidth = 1 / zoom;
      ctx.setLineDash([5 / zoom, 4 / zoom]);
      selected.forEach((id) => {
        const o = page?.objects.find((x) => x.id === id);
        if (!o) return;
        const b = objectBounds(o);
        ctx.strokeRect(b.x, b.y, b.width, b.height);
        ctx.setLineDash([]);
        for (const [x, y] of [
          [b.x, b.y],
          [b.x + b.width / 2, b.y],
          [b.x + b.width, b.y],
          [b.x + b.width, b.y + b.height / 2],
          [b.x + b.width, b.y + b.height],
          [b.x + b.width / 2, b.y + b.height],
          [b.x, b.y + b.height],
          [b.x, b.y + b.height / 2],
        ]) {
          ctx.beginPath();
          ctx.rect(x - 4 / zoom, y - 4 / zoom, 8 / zoom, 8 / zoom);
          ctx.fill();
          ctx.stroke();
        }
        ctx.setLineDash([5 / zoom, 4 / zoom]);
      });
      ctx.restore();
    }
    if (interactionRef.current?.kind === "selectionRect") {
      const r = interactionRef.current;
      ctx.save();
      ctx.fillStyle = "#2563eb18";
      ctx.strokeStyle = "#2563eb";
      ctx.setLineDash([6, 4]);
      ctx.fillRect(r.x, r.y, r.x2 - r.x, r.y2 - r.y);
      ctx.strokeRect(r.x, r.y, r.x2 - r.x, r.y2 - r.y);
      ctx.restore();
    }
    ctx.restore();
  }, [pages, pageIndex, page, zoom, pan, selected, laser]);
  const scheduleRender = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(renderCanvas);
  }, [renderCanvas]);
  useEffect(() => {
    scheduleRender();
    return () => cancelAnimationFrame(rafRef.current);
  }, [scheduleRender]);
  useEffect(() => {
    const observer = new ResizeObserver(scheduleRender);
    if (wrapRef.current) observer.observe(wrapRef.current);
    return () => observer.disconnect();
  }, [scheduleRender]);
  useEffect(() => {
    window.addEventListener("eduboard-image-loaded", scheduleRender);
    return () => window.removeEventListener("eduboard-image-loaded", scheduleRender);
  }, [scheduleRender]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const doc = JSON.parse(raw);
        if (typeof doc.title === "string") setDocumentTitle(doc.title);
        if (doc.theme === "dark" || doc.theme === "light") setTheme(doc.theme);
        if (Number.isFinite(doc.zoom))
          setZoom(Math.max(0.1, Math.min(5, doc.zoom)));
      }
    } catch (error) {
      console.warn("Could not restore document preferences:", error);
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(
        "eduboard-tool-configs",
        JSON.stringify(toolConfigs),
      );
    } catch (error) {
      console.warn("Could not save tool preferences:", error);
    }
  }, [toolConfigs]);
  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch (error) {
      console.warn("Could not save background favorites:", error);
    }
  }, [favorites]);
  useEffect(() => {
    setSaved(false);
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            version: 2,
            title: documentTitle,
            pages: pages.map((p) => ({
              ...p,
              appearance: { ...DEFAULT_APPEARANCE, ...p.appearance },
            })),
            theme,
            zoom,
          }),
        );
        setSaved(true);
      } catch (e) {
        console.warn("Autosave failed:", e);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [pages, theme, zoom, documentTitle]);

  const pointFromEvent = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - pan.x) / zoom,
      y: (event.clientY - rect.top - pan.y) / zoom,
      pressure: event.pointerType === "mouse" ? 0.5 : event.pressure || 0.5,
    };
  };
  const startDrawing = (event) => {
    setContextMenu(null);
    if (event.button !== 0 && event.button !== 1) return;
    const point = pointFromEvent(event);
    if (event.button === 1 || spaceRef.current) {
      canvasRef.current.setPointerCapture(event.pointerId);
      interactionRef.current = {
        kind: "pan",
        sx: event.clientX,
        sy: event.clientY,
        startPan: { ...pan },
      };
      event.preventDefault();
      return;
    }
    if (tool === "laser") {
      setLaser(point);
      canvasRef.current.setPointerCapture(event.pointerId);
      return;
    }
    canvasRef.current.setPointerCapture(event.pointerId);
    event.preventDefault();
    if (tool === "pan") {
      interactionRef.current = {
        kind: "pan",
        sx: event.clientX,
        sy: event.clientY,
        startPan: { ...pan },
      };
      return;
    }
    if (tool === "text") {
      const text = window.prompt("Enter text");
      if (text) {
        updatePageObjects((o) => [
          ...o,
          {
            id: uid(),
            kind: "text",
            text,
            x: point.x,
            y: point.y,
            color,
            width,
            opacity,
            fontSize: 22,
          },
        ]);
      }
      return;
    }
    if (tool === "select") {
      if (selected.length) {
        const selectedObjects = page.objects.filter((o) =>
          selected.includes(o.id),
        );
        if (selectedObjects.length) {
          const bounds = selectedObjects
            .map(objectBounds)
            .reduce(
              (acc, b) => ({
                x: Math.min(acc.x, b.x),
                y: Math.min(acc.y, b.y),
                right: Math.max(acc.right ?? acc.x + b.width, b.x + b.width),
                bottom: Math.max(
                  acc.bottom ?? acc.y + b.height,
                  b.y + b.height,
                ),
              }),
              { x: Infinity, y: Infinity, right: -Infinity, bottom: -Infinity },
            );
          const handle = { x: bounds.right, y: bounds.bottom };
          if (Math.hypot(point.x - handle.x, point.y - handle.y) <= 10 / zoom) {
            canvasRef.current.setPointerCapture(event.pointerId);
            interactionRef.current = {
              kind: "resize",
              start: point,
              handle,
              ids: selectedObjects.map((o) => o.id),
              originals: selectedObjects.map(cloneObject),
              before: pagesRef.current,
            };
            scheduleRender();
            return;
          }
        }
      }
      const hit = [...page.objects].reverse().find((o) => hitObject(o, point));
      if (hit) {
        const grouped = hit.groupId
          ? page.objects
              .filter((o) => o.groupId === hit.groupId)
              .map((o) => o.id)
          : [hit.id];
        const add = event.shiftKey;
        let next = add
          ? selected.some((id) => grouped.includes(id))
            ? selected.filter((id) => !grouped.includes(id))
            : [...selected, ...grouped]
          : selected.includes(hit.id)
            ? selected
            : grouped;
        setSelected(next);
        interactionRef.current = {
          kind: "move",
          start: point,
          ids: next,
          originals: page.objects
            .filter((o) => next.includes(o.id))
            .map(cloneObject),
          before: pagesRef.current,
        };
      } else {
        setSelected([]);
        interactionRef.current = event.shiftKey
          ? null
          : {
              kind: "selectionRect",
              x: point.x,
              y: point.y,
              x2: point.x,
              y2: point.y,
            };
      }
    } else if (tool === "lasso") {
      interactionRef.current = { kind: "lasso", points: [point] };
    } else if (tool === "eraser") {
      interactionRef.current = { kind: "erase", before: pagesRef.current };
      activeRef.current = null;
      if (eraserMode === "stroke") {
        if (
          page.objects.some((o) => o.kind === "stroke" && hitObject(o, point))
        )
          updatePageObjects(
            (objects) =>
              objects.filter(
                (o) => o.kind !== "stroke" || !hitObject(o, point),
              ),
            false,
          );
        setSelected([]);
      } else if (eraserMode === "object") {
        updatePageObjects((objects) => objects.filter((o) => !hitObject(o, point)), false);
        setSelected([]);
      } else erasePrecision(point);
    } else {
      if (SHAPE_TOOLS.includes(tool)) {
        const shapeConfig = toolConfigs.shapes || TOOL_DEFAULTS.shapes;
        activeRef.current = {
          id: uid(),
          kind: tool,
          type: tool,
          x1: point.x,
          y1: point.y,
          x2: point.x,
          y2: point.y,
          color: shapeConfig.color,
          fillColor: shapeConfig.fillColor,
          fillEnabled: shapeConfig.fillEnabled,
          width: shapeConfig.width,
          opacity: shapeConfig.opacity,
        };
      } else {
        const configKey = tool === "pen" ? penPreset : toolConfigKey(tool);
        const config = toolConfigs[configKey] || TOOL_DEFAULTS[configKey] || TOOL_DEFAULTS.pen;
        activeRef.current = {
          id: uid(),
          kind: "stroke",
          tool: "pen",
          toolType: "pen",
          penPreset,
          color: config.color,
          width: config.width,
          opacity: config.opacity,
          pressureSensitive: config.pressure,
          smoothing: config.smoothing,
          roundCap: config.roundCap,
          roundJoin: config.roundJoin,
          points: [point],
        };
      }
    }
    scheduleRender();
  };

  const erasePrecision = (point) => {
    const radius = width / 2;
    if (
      !page.objects.some(
        (o) =>
          o.kind === "stroke" &&
          o.points.some(
            (p) => Math.hypot(p.x - point.x, p.y - point.y) <= radius,
          ),
      )
    )
      return;
    updatePageObjects(
      (objects) =>
        objects.flatMap((o) => {
          if (o.kind !== "stroke") return [o];
          const kept = [],
            segment = [];
          o.points.forEach((p) => {
            if (Math.hypot(p.x - point.x, p.y - point.y) <= radius) {
              if (segment.length) kept.push(segment.splice(0));
            } else segment.push(p);
          });
          if (segment.length) kept.push(segment);
          return kept
            .filter((s) => s.length)
            .map((s) => ({ ...cloneObject(o), id: uid(), points: s }));
        }),
      false,
    );
  };

  const moveDrawing = (event) => {
    if (tool === "laser") {
      setLaser(pointFromEvent(event));
      return;
    }
    const point = pointFromEvent(event);
    if (interactionRef.current?.kind === "pan") {
      const ix = interactionRef.current;
      setPan({
        x: ix.startPan.x + (event.clientX - ix.sx),
        y: ix.startPan.y + (event.clientY - ix.sy),
      });
      return;
    }
    if (activeRef.current) {
      const a = activeRef.current;
      if (a.kind === "stroke") {
        const prev = a.points.at(-1),
          distance = Math.hypot(point.x - prev.x, point.y - prev.y);
        if (distance > 0.35) {
          a.points.push(point);
          scheduleRender();
        }
      } else {
        a.x2 = point.x;
        a.y2 = point.y;
        scheduleRender();
      }
      return;
    }
    if (!interactionRef.current) return;
    const ix = interactionRef.current;
    if (ix.kind === "move") {
      const dx = point.x - ix.start.x,
        dy = point.y - ix.start.y;
      updatePageObjects(
        (objects) =>
          objects
            .map((o) => {
              const original = ix.originals.find((v) => v.id === o.id);
              if (!original) return o;
              if (original.kind === "stroke")
                return {
                  ...original,
                  points: original.points.map((p) => ({
                    ...p,
                    x: p.x + dx,
                    y: p.y + dy,
                  })),
                };
              if (original.kind === "text" || original.kind === "image")
                return { ...original, x: original.x + dx, y: original.y + dy };
              return {
                ...original,
                x1: original.x1 + dx,
                x2: original.x2 + dx,
                y1: original.y1 + dy,
                y2: original.y2 + dy,
              };
            })
            .filter(Boolean),
        false,
      );
      scheduleRender();
    } else if (ix.kind === "resize") {
      const bounds = ix.originals.map(objectBounds);
      const left = Math.min(...bounds.map((b) => b.x)),
        top = Math.min(...bounds.map((b) => b.y)),
        right = Math.max(...bounds.map((b) => b.x + b.width)),
        bottom = Math.max(...bounds.map((b) => b.y + b.height));
      const scaleX =
          right === left
            ? 1
            : Math.max(0.05, (point.x - left) / (right - left)),
        scaleY =
          bottom === top ? 1 : Math.max(0.05, (point.y - top) / (bottom - top));
      updatePageObjects(
        (objects) =>
          objects.map((o) => {
            const original = ix.originals.find((v) => v.id === o.id);
            if (!original) return o;
            if (original.kind === "stroke")
              return {
                ...original,
                width: original.width * Math.sqrt(scaleX * scaleY),
                points: original.points.map((p) => ({
                  ...p,
                  x: left + (p.x - left) * scaleX,
                  y: top + (p.y - top) * scaleY,
                })),
              };
            if (original.kind === "text")
              return {
                ...original,
                x: left + (original.x - left) * scaleX,
                y: top + (original.y - top) * scaleY,
                fontSize: (original.fontSize || 22) * Math.max(scaleX, scaleY),
              };
            if (original.kind === "image")
              return {
                ...original,
                x: left + (original.x - left) * scaleX,
                y: top + (original.y - top) * scaleY,
                width: original.width * scaleX,
                height: original.height * scaleY,
              };
            return {
              ...original,
              x1: left + (original.x1 - left) * scaleX,
              x2: left + (original.x2 - left) * scaleX,
              y1: top + (original.y1 - top) * scaleY,
              y2: top + (original.y2 - top) * scaleY,
              width: original.width * Math.sqrt(scaleX * scaleY),
            };
          }),
        false,
      );
      scheduleRender();
    } else if (ix.kind === "selectionRect") {
      ix.x2 = point.x;
      ix.y2 = point.y;
      scheduleRender();
    } else if (ix.kind === "lasso") {
      ix.points.push(point);
      scheduleRender();
    } else if (ix.kind === "erase") {
      if (eraserMode === "stroke") {
        if (
          page.objects.some((o) => o.kind === "stroke" && hitObject(o, point))
        )
          updatePageObjects(
            (objects) =>
              objects.filter(
                (o) => o.kind !== "stroke" || !hitObject(o, point),
              ),
            false,
          );
      } else if (eraserMode === "object") {
        updatePageObjects((objects) => objects.filter((o) => !hitObject(o, point)), false);
      } else erasePrecision(point);
      scheduleRender();
    }
  };

  const finishDrawing = (event) => {
    if (tool === "laser") {
      return;
    }
    if (canvasRef.current.hasPointerCapture(event.pointerId))
      canvasRef.current.releasePointerCapture(event.pointerId);
    const ix = interactionRef.current;
    if (activeRef.current) {
      const completed = activeRef.current;
      activeRef.current = null;
      updatePageObjects((objects) => [...objects, completed]);
      setRedoStackSafe();
    } else if (ix?.kind === "selectionRect") {
      const x1 = Math.min(ix.x, ix.x2),
        x2 = Math.max(ix.x, ix.x2),
        y1 = Math.min(ix.y, ix.y2),
        y2 = Math.max(ix.y, ix.y2);
      setSelected(
        page.objects
          .filter((o) => {
            const b = objectBounds(o);
            return (
              b.x >= x1 &&
              b.x + b.width <= x2 &&
              b.y >= y1 &&
              b.y + b.height <= y2
            );
          })
          .map((o) => o.id),
      );
    } else if (ix?.kind === "lasso") {
      const pointIn = ix.points;
      const inside = (p) => {
        let c = false;
        for (let i = 0, j = pointIn.length - 1; i < pointIn.length; j = i++) {
          const a = pointIn[i],
            b = pointIn[j];
          if (
            a.y > p.y != b.y > p.y &&
            p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
          )
            c = !c;
        }
        return c;
      };
      setSelected(
        page.objects
          .filter((o) => {
            const b = objectBounds(o);
            return inside({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
          })
          .map((o) => o.id),
      );
    }
    if (
      ["move", "resize", "erase"].includes(ix?.kind) &&
      ix.before !== pagesRef.current
    ) {
      setPast((p) => [...p.slice(-49), ix.before]);
      setFuture([]);
    }
    interactionRef.current = null;
  };
  const setRedoStackSafe = () => {}; // redo is cleared by commitPages

  const copy = useCallback(() => {
    clipboardRef.current = page.objects
      .filter((o) => selected.includes(o.id))
      .map(cloneObject);
    pasteCountRef.current = 0;
  }, [page, selected]);
  const paste = useCallback(() => {
    if (!clipboardRef.current.length) return;
    pasteCountRef.current += 1;
    const dx = 24 * pasteCountRef.current,
      dy = 24 * pasteCountRef.current;
    const objects = clipboardRef.current.map((o) => cloneForPaste(o, dx, dy));
    updatePageObjects((current) => [...current, ...objects]);
    setSelected(objects.map((o) => o.id));
  }, [updatePageObjects]);
  const duplicate = useCallback(() => {
    if (!selected.length) return;
    const objects = page.objects
      .filter((o) => selected.includes(o.id))
      .map((o) => cloneForPaste(o, 24, 24));
    updatePageObjects((current) => [...current, ...objects]);
    setSelected(objects.map((o) => o.id));
  }, [page, selected, updatePageObjects]);
  const deleteSelected = useCallback(() => {
    if (!selected.length) return;
    updatePageObjects((objects) =>
      objects.filter((o) => !selected.includes(o.id)),
    );
    setSelected([]);
  }, [selected, updatePageObjects]);
  const cut = useCallback(() => {
    copy();
    deleteSelected();
  }, [copy, deleteSelected]);

  useEffect(() => {
    const onKey = (event) => {
      const tag = event.target.tagName;
      if (["INPUT", "TEXTAREA"].includes(tag) || event.target.isContentEditable)
        return;
      const key = event.key.toLowerCase();
      if (event.code === "Space") {
        event.preventDefault();
        spaceRef.current = true;
      }
      if (event.ctrlKey || event.metaKey) {
        if (key === "a") {
          event.preventDefault();
          setSelected(page.objects.map((o) => o.id));
        } else if (key === "c") {
          event.preventDefault();
          copy();
        } else if (key === "x") {
          event.preventDefault();
          cut();
        } else if (key === "v") {
          event.preventDefault();
          paste();
        } else if (key === "d") {
          event.preventDefault();
          duplicate();
        } else if (key === "z") {
          event.preventDefault();
          event.shiftKey ? redo() : undo();
        } else if (key === "y") {
          event.preventDefault();
          redo();
        } else if (event.key === "0") {
          event.preventDefault();
          setZoom(1);
          setPan({ x: 0, y: 0 });
        } else if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          setZoom((z) => Math.min(5, z + 0.1));
        } else if (event.key === "-") {
          event.preventDefault();
          setZoom((z) => Math.max(0.1, z - 0.1));
        }
      } else {
        if (key === "escape") setSelected([]);
        if (key === "delete" || key === "backspace") deleteSelected();
        if (key === "p") selectTool("pen");
        if (key === "e") selectTool("eraser");
        if (key === "v") setTool("select");
        if (key === "l") setTool("laser");
        if (key === "t") setTool("text");
        if (key === "h") selectPenPreset("highlighter");
      }
    };
    const onKeyUp = (event) => {
      if (event.code === "Space") spaceRef.current = false;
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [
    page,
    copy,
    cut,
    paste,
    duplicate,
    undo,
    redo,
    deleteSelected,
    selectTool,
  ]);

  const onWheel = (event) => {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey || true) {
      const rect = canvasRef.current.getBoundingClientRect();
      const sx = event.clientX - rect.left,
        sy = event.clientY - rect.top;
      const old = zoom,
        next = Math.max(
          0.1,
          Math.min(5, +(old * (event.deltaY < 0 ? 1.1 : 0.9)).toFixed(3)),
        );
      const worldX = (sx - pan.x) / old,
        worldY = (sy - pan.y) / old;
      setPan({ x: sx - worldX * next, y: sy - worldY * next });
      setZoom(next);
    }
  };
  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };
  const addPage = () => {
    const next = EMPTY_PAGE();
    commitPages((c) => [...c, next]);
    setPageIndex(pages.length);
    setSelected([]);
  };
  const duplicatePage = () => {
    const clone = {
      ...page,
      id: uid(),
      title: `${page.title} copy`,
      objects: page.objects.map(cloneForPaste),
    };
    commitPages((c) => [
      ...c.slice(0, pageIndex + 1),
      clone,
      ...c.slice(pageIndex + 1),
    ]);
    setPageIndex(pageIndex + 1);
  };
  const deletePage = () => {
    if (pages.length === 1) return;
    commitPages((c) => c.filter((_, i) => i !== pageIndex));
    setPageIndex((i) => Math.max(0, i - 1));
    setSelected([]);
  };
  const renamePage = () => {
    const title = window.prompt("Page title", page.title);
    if (title)
      commitPages((c) =>
        c.map((p, i) => (i === pageIndex ? { ...p, title } : p)),
      );
  };
  const clearBoard = () => {
    if (page.objects.length && window.confirm("Clear this page?")) {
      updatePageObjects([]);
      setSelected([]);
    }
  };
  const exportPNG = () => {
    const canvas = canvasRef.current;
    const link = document.createElement("a");
    link.download = `${documentTitle || "eduboard"}-page-${pageIndex + 1}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  const exportJSON = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          { version: 1, title: documentTitle, pages, theme },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = `${documentTitle || "eduboard"}.eduboard.json`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const importJSON = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const doc = JSON.parse(reader.result);
        if (!Array.isArray(doc.pages) || !doc.pages.length)
          throw new Error("Invalid EduBoard document");
        commitPages(doc.pages);
        setDocumentTitle(doc.title || "Untitled lesson");
        if (doc.theme) setTheme(doc.theme);
        setPageIndex(0);
        setSelected([]);
      } catch (error) {
        window.alert(error.message || "Could not import document");
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };
  const updateSelected = (patch) => {
    if (!selected.length) return;
    updatePageObjects((objects) =>
      objects.map((o) => (selected.includes(o.id) ? { ...o, ...patch } : o)),
    );
  };
  const bringTo = (direction) => {
    updatePageObjects((objects) => {
      const moving = new Set(selected),
        others = objects.filter((o) => !moving.has(o.id)),
        movingItems = objects.filter((o) => moving.has(o.id));
      return direction === "front"
        ? [...others, ...movingItems]
        : [...movingItems, ...others];
    });
  };
  const groupSelected = () => {
    if (selected.length < 2) return;
    const groupId = uid();
    updatePageObjects((objects) =>
      objects.map((o) => (selected.includes(o.id) ? { ...o, groupId } : o)),
    );
  };
  const ungroupSelected = () => {
    const groups = new Set(
      page.objects
        .filter((o) => selected.includes(o.id))
        .map((o) => o.groupId)
        .filter(Boolean),
    );
    if (!groups.size) return;
    updatePageObjects((objects) =>
      objects.map((o) => {
        if (!groups.has(o.groupId)) return o;
        const { groupId, ...rest } = o;
        return rest;
      }),
    );
  };
  const openContextMenu = (event) => {
    event.preventDefault();
    const p = pointFromEvent(event);
    const hit = [...page.objects].reverse().find((o) => hitObject(o, p));
    if (hit && !selected.includes(hit.id))
      setSelected(
        hit.groupId
          ? page.objects
              .filter((o) => o.groupId === hit.groupId)
              .map((o) => o.id)
          : [hit.id],
      );
    setContextMenu({ x: event.clientX, y: event.clientY, hasObject: !!hit });
  };
  const editSelectedText = () => {
    const item = page.objects.find(
      (o) => selected.includes(o.id) && o.kind === "text",
    );
    if (!item) return;
    const text = window.prompt("Edit text", item.text);
    if (text !== null)
      updatePageObjects((objects) =>
        objects.map((o) => (o.id === item.id ? { ...o, text } : o)),
      );
  };
  const toggleFullscreen = async () => {
    if (!document.fullscreenElement)
      await document.documentElement.requestFullscreen?.();
    else await document.exitFullscreen?.();
  };

  const toolGroups = [
    { title: "Selection", icon: MousePointer2, tools: [["select", MousePointer2, "Select (V)"], ["lasso", Lasso, "Lasso"]] },
    { title: "Drawing", icon: Pencil, tools: [["pen", Pencil, "Pen (P)"], ["eraser", Eraser, "Eraser (E)"]] },
    { title: "Shapes", icon: Shapes, tools: [["rectangle", Square, "Shapes"], ["line", Slash, "Line"], ["arrow", ArrowRight, "Arrow"]] },
    { title: "Content", icon: Type, tools: [["text", Type, "Text (T)"], ["image", ImageIcon, "Insert image"]] },
    { title: "Geometry", icon: Pentagon, tools: [["triangle", Triangle, "Triangle"], ["diamond", Square, "Diamond"], ["polygon", Pentagon, "Polygon"], ["star", Star, "Star"]] },
    { title: "Navigation", icon: Hand, tools: [["pan", Hand, "Hand / pan"], ["laser", Sparkles, "Laser pointer (L)"]] },
  ];

  return (
    <main
      className={`app ${theme === "dark" ? "dark" : ""}`}
      onClick={(event) => {
        if (contextMenu && !event.target.closest(".context-menu"))
          setContextMenu(null);
      }}
    >
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <GraduationCap size={21} />
          </div>
          <div>
            <strong>EduBoard</strong>
            <span>SMART TEACHING BOARD</span>
          </div>
        </div>
        <div className="top-actions">
          <span className={`save-status ${saved ? "is-saved" : ""}`}>
            <i /> {saved ? "Saved locally" : "Saving…"}
          </span>
          <button
            className="icon-button"
            title="Undo (Ctrl+Z)"
            onClick={undo}
            disabled={!past.length}
          >
            <Undo2 />
          </button>
          <button
            className="icon-button"
            title="Redo (Ctrl+Y)"
            onClick={redo}
            disabled={!future.length}
          >
            <Redo2 />
          </button>
          <button
            className="icon-button"
            title="Copy (Ctrl+C)"
            onClick={copy}
            disabled={!selected.length}
          >
            <Copy />
          </button>
          <span className="toolbar-divider" />
          <button
            className="icon-button"
            title="Toggle theme"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Sun /> : <Moon />}
          </button>
          <button
            className="icon-button"
            title="Fullscreen"
            onClick={toggleFullscreen}
          >
            <Maximize />
          </button>
          <button className="export-button" onClick={exportPNG}>
            <Download size={16} /> Export PNG
          </button>
        </div>
      </header>
      <section className="workspace">
        <aside className="tool-rail">
          <div className="tool-group">
            {toolGroups.map(({ title, icon: CategoryIcon, tools }) => (
              <div className="toolbar-category" key={title}>
                <div className="toolbar-category-title" title={title}>
                  <CategoryIcon size={12} />
                  <span>{title}</span>
                </div>
                <div className="toolbar-category-tools">
                  {tools.map(([name, Icon, label]) => (
                    <button
                      key={name}
                      className={`tool-button ${name === "image" ? "" : tool === name ? "active" : ""}`}
                      onClick={() => name === "image" ? imageInputRef.current?.click() : selectTool(name)}
                      title={label}
                      aria-label={label}
                      aria-pressed={name !== "image" && tool === name}
                    >
                      <Icon />
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <input ref={imageInputRef} type="file" accept="image/*" hidden onChange={importImage} />
          </div>
          <div className="rail-bottom">
            <button
              className="tool-button"
              title="Clear board"
              onClick={clearBoard}
            >
              <Trash2 />
            </button>
            <button
              className="tool-button"
              title="Keyboard shortcuts"
              onClick={() => setShowShortcuts((v) => !v)}
            >
              <span className="shortcut-key">?</span>
            </button>
            <button
              className="tool-button"
              title="Settings"
              onClick={() => setShowSettings((v) => !v)}
            >
              <PanelRightClose />
            </button>
          </div>
        </aside>
        <section className="board-area">
          <div className="board-heading">
            <div>
              <input
                className="title-input"
                value={documentTitle}
                onChange={(e) => setDocumentTitle(e.target.value)}
                aria-label="Document title"
              />
              <p>
                {page.title} · {page.objects.length} objects
              </p>
            </div>
            <div className="board-meta">
              <span className="live-dot" /> Ready to teach
            </div>
          </div>
          <div
            className={`canvas-wrap ${theme === "dark" ? "canvas-dark" : ""}`}
            ref={wrapRef}
          >
            <canvas
              ref={canvasRef}
              aria-label="EduBoard drawing canvas"
              onPointerDown={startDrawing}
              onPointerMove={moveDrawing}
              onPointerUp={finishDrawing}
              onPointerCancel={finishDrawing}
              onWheel={onWheel}
              onContextMenu={openContextMenu}
            />
            {page.objects.length === 0 && !activeRef.current && (
              <div className="canvas-hint" aria-hidden="true">
                <Pencil size={25} />
                <strong>Start drawing here</strong>
                <span>Use your mouse, stylus or touch screen</span>
              </div>
            )}
            {selected.length > 0 && (
              <div className="selection-actions">
                <button onClick={duplicate} title="Duplicate">
                  <Copy />
                </button>
                <button onClick={deleteSelected} title="Delete">
                  <Trash2 />
                </button>
                <button onClick={() => bringTo("front")} title="Bring forward">
                  <Layers />
                </button>
              </div>
            )}
            <div className="canvas-footer">
              <span>
                {page.objects.length}{" "}
                {page.objects.length === 1 ? "object" : "objects"}
              </span>
              <div className="zoom-controls">
                <button
                  onClick={() =>
                    setZoom((z) => Math.max(0.1, +(z - 0.1).toFixed(1)))
                  }
                  title="Zoom out"
                >
                  <Minus size={14} />
                </button>
                <button onClick={resetZoom} title="Reset zoom">
                  <span>{Math.round(zoom * 100)}%</span>
                </button>
                <button
                  onClick={() =>
                    setZoom((z) => Math.min(5, +(z + 0.1).toFixed(1)))
                  }
                  title="Zoom in"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          </div>
          <div className="page-controls">
            <button
              onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
              disabled={pageIndex === 0}
              title="Previous page"
            >
              <ChevronLeft />
            </button>
            <button
              onClick={renamePage}
              className="page-name"
              title="Rename page"
            >
              {pageIndex + 1} / {pages.length} · {page.title}
            </button>
            <button
              onClick={() =>
                setPageIndex((i) => Math.min(pages.length - 1, i + 1))
              }
              disabled={pageIndex === pages.length - 1}
              title="Next page"
            >
              <ChevronRight />
            </button>
            <button onClick={addPage} title="Add page">
              <Plus />
            </button>
            <button onClick={duplicatePage} title="Duplicate page">
              <Copy />
            </button>
            <button
              onClick={deletePage}
              title="Delete page"
              disabled={pages.length === 1}
            >
              <Trash2 />
            </button>
          </div>
          <div className="tip">
            <span>TIP</span> Use the wheel to zoom, middle mouse or Space-drag
            to pan.
          </div>
        </section>
        {showSettings && (
          <aside className="settings-panel">
            <div className="panel-title">
              <div>
                <h2>Tool settings</h2>
                <p>Customize your drawing</p>
              </div>
              <ChevronDown size={17} />
            </div>
            {tool === "pen" && (
              <>
                <details className="setting-section" open>
                  <summary>Pen preset</summary>
                  <div className="preset-grid">
                    {PEN_PRESETS.map(([label, key]) => (
                      <button key={key} className={penPreset === key ? "active" : ""} onClick={() => selectPenPreset(key)}>
                        {label}
                      </button>
                    ))}
                  </div>
                </details>
                <details className="setting-section" open>
                  <summary>Thickness</summary>
                  <div className="setting-label"><label>STROKE WIDTH</label><strong>{width}px</strong></div>
                  <div className="size-presets pen-size-presets">
                    {[1, 2, 4, 8, 16, 24, 32, 50].map((size) => (
                      <button key={size} className={width === size ? "active" : ""} onClick={() => updateToolConfig({ width: size })}>{size}px</button>
                    ))}
                  </div>
                  <input type="range" min="1" max="50" value={width} aria-label="Pen thickness" onChange={(e) => updateToolConfig({ width: Number(e.target.value) })} />
                  <input className="number-input" type="number" min="1" max="50" value={width} aria-label="Stroke width in pixels" onChange={(e) => updateToolConfig({ width: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })} />
                  <div className="stroke-preview"><span style={{ height: `${Math.max(1, width)}px`, background: color, opacity }} /></div>
                </details>
                <details className="setting-section" open>
                  <summary>Color and opacity</summary>
                  <div className="setting-label"><label>OPACITY</label><strong>{Math.round(opacity * 100)}%</strong></div>
                  <input type="range" min="0" max="100" value={opacity * 100} aria-label="Pen opacity" onChange={(e) => updateToolConfig({ opacity: Number(e.target.value) / 100 })} />
                  <div className="color-grid">
                    {COLORS.map((c) => <button key={c} aria-label={`Select ${c}`} title={c} className={`color-swatch ${color === c ? "selected" : ""}`} style={{ background: c }} onClick={() => updateToolConfig({ color: c })} />)}
                  </div>
                  <div className="custom-color"><input type="color" value={color} aria-label="Pen color" onChange={(e) => updateToolConfig({ color: e.target.value })} /><span>Custom color</span><code>{color.toUpperCase()}</code></div>
                </details>
                <details className="setting-section pen-behavior" open>
                  <summary>Stroke behavior</summary>
                  <label className="check-setting"><input type="checkbox" checked={!!activeToolConfig.pressure} onChange={(e) => updateToolConfig({ pressure: e.target.checked })} /> Pressure sensitivity</label>
                  <div className="setting-label"><label>SMOOTHING</label><strong>{Math.round(activeToolConfig.smoothing * 100)}%</strong></div>
                  <input type="range" min="0" max="100" value={activeToolConfig.smoothing * 100} aria-label="Stroke smoothing" onChange={(e) => updateToolConfig({ smoothing: Number(e.target.value) / 100 })} />
                  <label className="check-setting"><input type="checkbox" checked={activeToolConfig.roundCap !== false} onChange={(e) => updateToolConfig({ roundCap: e.target.checked })} /> Round caps</label>
                  <label className="check-setting"><input type="checkbox" checked={activeToolConfig.roundJoin !== false} onChange={(e) => updateToolConfig({ roundJoin: e.target.checked })} /> Round joins</label>
                </details>
              </>
            )}
            {tool === "eraser" && (
              <>
                <details className="setting-section" open>
                  <summary>Eraser mode</summary>
                  <div className="segmented eraser-modes">
                    {[["stroke", "Whole stroke"], ["precision", "Precision"], ["object", "Object"]].map(([mode, label]) => (
                      <button key={mode} className={eraserMode === mode ? "active" : ""} onClick={() => setEraserMode(mode)}>{label}</button>
                    ))}
                  </div>
                </details>
                <details className="setting-section" open>
                  <summary>Eraser size</summary>
                  <div className="setting-label"><label>DIAMETER</label><strong>{width}px</strong></div>
                  <input type="range" min="1" max="50" value={width} aria-label="Eraser size" onChange={(e) => updateToolConfig({ width: Number(e.target.value) })} />
                  <input className="number-input" type="number" min="1" max="50" value={width} aria-label="Eraser size in pixels" onChange={(e) => updateToolConfig({ width: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })} />
                  <div className="eraser-preview"><span style={{ width: `${width}px`, height: `${width}px` }} /></div>
                </details>
              </>
            )}
            {SHAPE_TOOLS.includes(tool) && (
              <>
                <details className="setting-section" open>
                  <summary>Shape</summary>
                  <div className="shape-grid">
                    {[
                      ["rectangle", "Rectangle"], ["roundedRectangle", "Rounded rect"], ["circle", "Circle"], ["ellipse", "Ellipse"],
                      ["triangle", "Triangle"], ["diamond", "Diamond"], ["polygon", "Polygon"], ["star", "Star"],
                    ].map(([name, label]) => <button key={name} className={tool === name ? "active" : ""} onClick={() => selectTool(name)}>{label}</button>)}
                  </div>
                </details>
                <details className="setting-section" open>
                  <summary>Fill and border</summary>
                  <label className="check-setting"><input type="checkbox" checked={!!activeToolConfig.fillEnabled} onChange={(e) => updateToolConfig({ fillEnabled: e.target.checked })} /> Fill shape</label>
                  <div className="custom-color"><input type="color" value={activeToolConfig.fillColor || "#ffffff"} aria-label="Shape fill color" onChange={(e) => updateToolConfig({ fillColor: e.target.value })} /><span>Fill color</span><code>{(activeToolConfig.fillColor || "#ffffff").toUpperCase()}</code></div>
                  <div className="custom-color"><input type="color" value={activeToolConfig.color} aria-label="Shape border color" onChange={(e) => updateToolConfig({ color: e.target.value })} /><span>Border color</span><code>{activeToolConfig.color.toUpperCase()}</code></div>
                  <div className="setting-label"><label>BORDER THICKNESS</label><strong>{width}px</strong></div>
                  <input type="range" min="1" max="50" value={width} aria-label="Shape border thickness" onChange={(e) => updateToolConfig({ width: Number(e.target.value) })} />
                  <div className="setting-label"><label>OPACITY</label><strong>{Math.round(opacity * 100)}%</strong></div>
                  <input type="range" min="0" max="100" value={opacity * 100} aria-label="Shape opacity" onChange={(e) => updateToolConfig({ opacity: Number(e.target.value) / 100 })} />
                </details>
              </>
            )}
            {selected.length > 0 && (
              <div className="setting-block edit-actions">
                <label>SELECTION</label>
                <button onClick={duplicate}>
                  <Copy /> Duplicate
                </button>
                <button onClick={cut}>
                  <Scissors /> Cut
                </button>
                <button onClick={groupSelected} disabled={selected.length < 2}>
                  <Group /> Group
                </button>
                <button onClick={ungroupSelected}>
                  <Ungroup /> Ungroup
                </button>
                <button onClick={() => bringTo("front")}>
                  <Layers /> Front
                </button>
                <button onClick={() => bringTo("back")}>
                  <Layers /> Back
                </button>
                <button className="danger" onClick={deleteSelected}>
                  <Trash2 /> Delete
                </button>
              </div>
            )}
            <details className="setting-section appearance-section">
              <summary>Board appearance</summary>
              <div className="appearance-panel">
              <div className="appearance-heading">
                <div>
                  <strong>Board appearance</strong>
                  <span>Independent of drawing colors</span>
                </div>
                <button
                  title="Reset appearance"
                  onClick={() => updateAppearance({ ...DEFAULT_APPEARANCE })}
                >
                  Reset
                </button>
              </div>
              <div
                className="background-preview"
                style={{
                  backgroundColor: appearance.color,
                  backgroundImage:
                    appearance.pattern === "plain" ? "none" : undefined,
                }}
              >
                <span>{appearance.color.toUpperCase()}</span>
              </div>
              <div className="background-presets">
                {BACKGROUND_PRESETS.map(([label, value]) => (
                  <button
                    key={value}
                    title={label}
                    aria-label={`Board background ${label}`}
                    className={
                      appearance.color.toLowerCase() === value ? "selected" : ""
                    }
                    style={{ background: value }}
                    onClick={() => {
                      updateAppearance({ color: value });
                      setBackgroundHex(value);
                    }}
                  />
                ))}
              </div>
              <div className="background-color-inputs">
                <label>
                  HEX
                  <input
                    value={backgroundHex}
                    onChange={(e) => {
                      const value = e.target.value;
                      setBackgroundHex(value);
                      if (/^#[\da-f]{6}$/i.test(value))
                        updateAppearance({ color: value });
                    }}
                    onBlur={() => {
                      if (!/^#[\da-f]{6}$/i.test(backgroundHex))
                        setBackgroundHex(appearance.color);
                    }}
                    aria-label="Board background HEX"
                  />
                </label>
                <label>RGB</label>
                <div className="rgb-inputs">
                  {backgroundRgb.map((value, index) => (
                    <input
                      key={index}
                      type="number"
                      min="0"
                      max="255"
                      value={value}
                      aria-label={["Red", "Green", "Blue"][index]}
                      onChange={(e) => {
                        const rgb = [...backgroundRgb];
                        rgb[index] = Math.max(
                          0,
                          Math.min(255, Number(e.target.value) || 0),
                        );
                        const hex = `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
                        updateAppearance({ color: hex });
                        setBackgroundHex(hex);
                      }}
                    />
                  ))}
                </div>
              </div>
              <button
                className="favorite-action"
                onClick={() =>
                  setFavorites((current) =>
                    current.includes(appearance.color)
                      ? current.filter((c) => c !== appearance.color)
                      : [...current, appearance.color],
                  )
                }
              >
                {favorites.includes(appearance.color)
                  ? "Remove favorite"
                  : "Save favorite color"}
              </button>
              {favorites.length > 0 && (
                <div className="favorite-colors">
                  {favorites.map((c) => (
                    <button
                      key={c}
                      aria-label={`Favorite ${c}`}
                      title={c}
                      style={{ background: c }}
                      onClick={() => {
                        updateAppearance({ color: c });
                        setBackgroundHex(c);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setFavorites((items) =>
                          items.filter((item) => item !== c),
                        );
                      }}
                    />
                  ))}
                </div>
              )}
              <label className="appearance-label">
                PATTERN
                <select
                  value={appearance.pattern}
                  onChange={(e) =>
                    updateAppearance({ pattern: e.target.value })
                  }
                >
                  {PATTERNS.map(([label, value]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="appearance-label">
                PATTERN COLOR
                <input
                  type="color"
                  value={appearance.patternColor}
                  onChange={(e) =>
                    updateAppearance({ patternColor: e.target.value })
                  }
                />
              </label>
              <div className="setting-label">
                <label>PATTERN OPACITY</label>
                <strong>{Math.round(appearance.patternOpacity * 100)}%</strong>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={appearance.patternOpacity * 100}
                onChange={(e) =>
                  updateAppearance({
                    patternOpacity: Number(e.target.value) / 100,
                  })
                }
              />
              <div className="setting-label">
                <label>GRID SPACING</label>
                <strong>{appearance.spacing}px</strong>
              </div>
              <input
                type="range"
                min="8"
                max="80"
                value={appearance.spacing}
                onChange={(e) =>
                  updateAppearance({ spacing: Number(e.target.value) })
                }
              />
              <div className="setting-label">
                <label>LINE THICKNESS</label>
                <strong>{appearance.lineWidth}px</strong>
              </div>
              <input
                type="range"
                min="0.5"
                max="3"
                step="0.5"
                value={appearance.lineWidth}
                onChange={(e) =>
                  updateAppearance({ lineWidth: Number(e.target.value) })
                }
              />
            </div>
            </details>
            <div className="document-actions">
              <button onClick={exportJSON}>
                <Download /> Save JSON
              </button>
              <label className="import-button">
                <Upload /> Import JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={importJSON}
                />
              </label>
              <button onClick={() => window.print()}>
                <Printer /> Print / PDF
              </button>
            </div>
          </aside>
        )}
      </section>
      {contextMenu && (
        <div
          className="context-menu"
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - 220),
            top: Math.min(contextMenu.y, window.innerHeight - 340),
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <button
            disabled={
              !contextMenu.hasObject ||
              !page.objects.some(
                (o) => selected.includes(o.id) && o.kind === "text",
              )
            }
            onClick={() => {
              editSelectedText();
              setContextMenu(null);
            }}
          >
            Edit text
          </button>
          <button
            onClick={() => {
              copy();
              setContextMenu(null);
            }}
          >
            Copy
          </button>
          <button
            disabled={!contextMenu.hasObject}
            onClick={() => {
              cut();
              setContextMenu(null);
            }}
          >
            Cut
          </button>
          <button
            onClick={() => {
              paste();
              setContextMenu(null);
            }}
          >
            Paste
          </button>
          <button
            disabled={!contextMenu.hasObject}
            onClick={() => {
              duplicate();
              setContextMenu(null);
            }}
          >
            Duplicate
          </button>
          <button
            disabled={!contextMenu.hasObject}
            onClick={() => {
              deleteSelected();
              setContextMenu(null);
            }}
          >
            Delete
          </button>
          <hr />
          <button
            disabled={!selected.length}
            onClick={() => {
              bringTo("front");
              setContextMenu(null);
            }}
          >
            Bring to front
          </button>
          <button
            disabled={!selected.length}
            onClick={() => {
              bringTo("back");
              setContextMenu(null);
            }}
          >
            Send to back
          </button>
          <button
            disabled={selected.length < 2}
            onClick={() => {
              groupSelected();
              setContextMenu(null);
            }}
          >
            Group
          </button>
          <button
            disabled={
              !page.objects.some((o) => selected.includes(o.id) && o.groupId)
            }
            onClick={() => {
              ungroupSelected();
              setContextMenu(null);
            }}
          >
            Ungroup
          </button>
        </div>
      )}
      {showShortcuts && (
        <div
          className="shortcut-modal"
          role="dialog"
          aria-label="Keyboard shortcuts"
        >
          <button
            className="modal-close"
            onClick={() => setShowShortcuts(false)}
          >
            ×
          </button>
          <h2>Keyboard shortcuts</h2>
          <div>
            <b>P</b>
            <span>Pen</span>
            <b>E</b>
            <span>Eraser</span>
            <b>V</b>
            <span>Selection</span>
            <b>H</b>
            <span>Highlighter</span>
            <b>T</b>
            <span>Text</span>
            <b>L</b>
            <span>Laser</span>
            <b>Ctrl+A</b>
            <span>Select all</span>
            <b>Ctrl+C/X/V</b>
            <span>Copy / Cut / Paste</span>
            <b>Ctrl+D</b>
            <span>Duplicate</span>
            <b>Ctrl+Z/Y</b>
            <span>Undo / Redo</span>
            <b>Delete</b>
            <span>Delete selection</span>
            <b>Ctrl+0</b>
            <span>Reset zoom</span>
          </div>
        </div>
      )}
      <footer className="app-footer">
        <span>
          EduBoard <b>v0.2.0</b>
        </span>
        <span>Local autosave enabled · Your work stays on this device</span>
      </footer>
    </main>
  );
}
