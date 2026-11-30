import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { drawBackground } from "./engine/backgroundEngine.js";
import { drawObject } from "./engine/drawingEngine.js";
import {
  cloneForPaste,
  cloneObject,
  copyObjects,
  pasteObjects,
} from "./engine/clipboardEngine.js";
import {
  hitObject,
  moveObject,
  objectBounds,
  resizeObjects,
  selectionBounds,
  resizeObjectsToBounds,
  rotateObject,
} from "./utils/geometry.js";
import {
  selectObjectsInLasso,
  selectObjectsInRectangle,
} from "./engine/selectionEngine.js";
import { screenToBoardPoint, zoomAtPoint } from "./engine/viewportEngine.js";
import {
  DEFAULT_APPEARANCE,
  normalizeDocument,
  serializeDocument,
} from "./utils/documentUtils.js";
import { hexFromRgb, rgbFromHex } from "./utils/colorUtils.js";
import {
  getToolConfigKey,
  PEN_PRESETS,
  SHAPE_TOOLS,
  TOOL_DEFAULTS,
} from "./utils/toolSettings.js";
import { useAutosave } from "./hooks/useAutosave.js";
import { useHistory } from "./hooks/useHistory.js";
import { useToolSettings } from "./hooks/useToolSettings.js";
import TopToolbar from "./components/Toolbar/TopToolbar.jsx";
import PageNavigation from "./components/Pages/PageNavigation.jsx";
import {
  ArrowRight,
  Image as ImageIcon,
  ChevronDown,
  Circle,
  Copy,
  Download,
  Eraser,
  Hand,
  Layers,
  Minus,
  MousePointer2,
  Plus,
  Redo2,
  Scissors,
  Square,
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
const EMPTY_PAGE = () => ({
  id: crypto.randomUUID?.() || String(Date.now()),
  title: "Untitled lesson",
  appearance: { ...DEFAULT_APPEARANCE },
  objects: [],
});

function uid() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`;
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
      const doc = raw && normalizeDocument(JSON.parse(raw));
      if (doc?.pages?.length)
        return doc.pages;
    } catch (error) {
      console.warn("Could not restore the board:", error);
    }
    return [EMPTY_PAGE()];
  });
  const [pageIndex, setPageIndex] = useState(0),
    [selected, setSelected] = useState([]),
    [eraserMode, setEraserMode] = useState("stroke"),
    [theme, setTheme] = useState("light"),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [showSettings, setShowSettings] = useState(true),
    [laser, setLaser] = useState(null),
    [showShortcuts, setShowShortcuts] = useState(false),
    [contextMenu, setContextMenu] = useState(null);
  const [documentTitle, setDocumentTitle] = useState("Untitled lesson");
  const toolSettings = useToolSettings();
  const {
    tool, penPreset, toolConfigs, color, width, opacity,
    activeToolConfig, selectTool, selectPenPreset, updateToolConfig,
  } = toolSettings;
  const history = useHistory();
  const {
    past,
    future,
    record: recordHistory,
    undo: undoHistory,
    redo: redoHistory,
  } = history;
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
  const autosaveDocument = useMemo(
    () => ({
      version: 2,
      title: documentTitle,
      pages: pages.map((p) => ({
        ...p,
        appearance: { ...DEFAULT_APPEARANCE, ...p.appearance },
      })),
      theme,
      zoom,
    }),
    [documentTitle, pages, theme, zoom],
  );
  const saved = useAutosave(STORAGE_KEY, autosaveDocument);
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

  const commitPages = useCallback(
    (nextOrFn, shouldRecordHistory = true) => {
      const current = pagesRef.current;
      const next =
        typeof nextOrFn === "function" ? nextOrFn(current) : nextOrFn;
      if (next === current) return;
      pagesRef.current = next;
      if (shouldRecordHistory) recordHistory(current);
      setPages(next);
    },
    [recordHistory],
  );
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
    const previous = undoHistory(pagesRef.current);
    if (!previous) return;
    pagesRef.current = previous;
    setPages(previous);
    setSelected([]);
  }, [undoHistory]);
  const redo = useCallback(() => {
    const next = redoHistory(pagesRef.current);
    if (!next) return;
    pagesRef.current = next;
    setPages(next);
    setSelected([]);
  }, [redoHistory]);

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
      const selectedObjects = page?.objects.filter((object) => selected.includes(object.id)) || [];
      const bounds = selectionBounds(selectedObjects);
      if (bounds) {
        const { x, y, width: w, height: h } = bounds;
        const handles = [[x,y],[x+w/2,y],[x+w,y],[x+w,y+h/2],[x+w,y+h],[x+w/2,y+h],[x,y+h],[x,y+h/2]];
        ctx.save(); ctx.strokeStyle = "#f97316"; ctx.fillStyle = "#fff"; ctx.lineWidth = 1 / zoom;
        ctx.setLineDash([5 / zoom, 4 / zoom]); ctx.strokeRect(x,y,w,h); ctx.setLineDash([]);
        handles.forEach(([hx,hy]) => { ctx.beginPath(); ctx.rect(hx-4/zoom,hy-4/zoom,8/zoom,8/zoom); ctx.fill(); ctx.stroke(); });
        const rh = { x:x+w/2, y:y-24/zoom };
        ctx.beginPath(); ctx.moveTo(x+w/2,y); ctx.lineTo(rh.x,rh.y); ctx.stroke();
        ctx.beginPath(); ctx.arc(rh.x,rh.y,6/zoom,0,Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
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
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch (error) {
      console.warn("Could not save background favorites:", error);
    }
  }, [favorites]);
  const pointFromEvent = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      ...screenToBoardPoint(event.clientX, event.clientY, rect, pan, zoom),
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
        const selectedObjects = page.objects.filter((o) => selected.includes(o.id));
        const bounds = selectionBounds(selectedObjects);
        if (bounds) {
          const { x, y, width: w, height: h } = bounds;
          const handles = [
            {name:"nw",x,y},{name:"n",x:x+w/2,y},{name:"ne",x:x+w,y},
            {name:"e",x:x+w,y:y+h/2},{name:"se",x:x+w,y:y+h},
            {name:"s",x:x+w/2,y:y+h},{name:"sw",x,y:y+h},{name:"w",x,y:y+h/2},
          ];
          const originals = selectedObjects.map(cloneObject);
          const center = {x:x+w/2,y:y+h/2};
          const rotatePoint = {x:center.x,y:y-24/zoom};
          if (Math.hypot(point.x-rotatePoint.x,point.y-rotatePoint.y)<=11/zoom) {
            interactionRef.current = {kind:"rotate",center,startAngle:Math.atan2(point.y-center.y,point.x-center.x),originals,before:pagesRef.current};
            return;
          }
          const handle = handles.find((item)=>Math.hypot(point.x-item.x,point.y-item.y)<=10/zoom);
          if (handle) {
            interactionRef.current = {kind:"resizeHandle",handle:handle.name,startBounds:bounds,originals,before:pagesRef.current};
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
        const configKey = tool === "pen" ? penPreset : getToolConfigKey(tool);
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
              return original ? moveObject(original, dx, dy) : o;
            })
            .filter(Boolean),
        false,
      );
      scheduleRender();
    } else if (ix.kind === "resize" || ix.kind === "resizeHandle") {
      let nextBounds;
      if (ix.kind === "resize") nextBounds={...ix.startBounds,width:point.x-ix.startBounds.x,height:point.y-ix.startBounds.y};
      else {
        const b=ix.startBounds; let left=b.x,right=b.x+b.width,top=b.y,bottom=b.y+b.height;
        if(ix.handle.includes("w")) left=Math.min(point.x,right-8);
        if(ix.handle.includes("e")) right=Math.max(point.x,left+8);
        if(ix.handle.includes("n")) top=Math.min(point.y,bottom-8);
        if(ix.handle.includes("s")) bottom=Math.max(point.y,top+8);
        nextBounds={x:left,y:top,width:right-left,height:bottom-top};
      }
      const resizedById=new Map(resizeObjectsToBounds(ix.originals,ix.startBounds,nextBounds).map((object)=>[object.id,object]));
      updatePageObjects((objects)=>objects.map((object)=>resizedById.get(object.id)||object),false);
      scheduleRender();
    } else if (ix.kind === "rotate") {
      const angle=Math.atan2(point.y-ix.center.y,point.x-ix.center.x)-ix.startAngle;
      const rotatedById=new Map(ix.originals.map((object)=>[object.id,rotateObject(object,angle,ix.center)]));
      updatePageObjects((objects)=>objects.map((object)=>rotatedById.get(object.id)||object),false);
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
    } else if (ix?.kind === "selectionRect") {
      const x1 = Math.min(ix.x, ix.x2),
        x2 = Math.max(ix.x, ix.x2),
        y1 = Math.min(ix.y, ix.y2),
        y2 = Math.max(ix.y, ix.y2);
      setSelected(
        selectObjectsInRectangle(page.objects, { x1, y1, x2, y2 }),
      );
    } else if (ix?.kind === "lasso") {
      setSelected(selectObjectsInLasso(page.objects, ix.points));
    }
    if (
      ["move", "resize", "resizeHandle", "rotate", "erase"].includes(ix?.kind) &&
      ix.before !== pagesRef.current
    ) {
      recordHistory(ix.before);
    }
    interactionRef.current = null;
  };

  const copy = useCallback(() => {
    clipboardRef.current = copyObjects(page.objects, selected);
    pasteCountRef.current = 0;
  }, [page, selected]);
  const paste = useCallback(() => {
    if (!clipboardRef.current.length) return;
    pasteCountRef.current += 1;
    const dx = 24 * pasteCountRef.current,
      dy = 24 * pasteCountRef.current;
    const objects = pasteObjects(clipboardRef.current, dx, dy);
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
        if (key === "v") selectTool("select");
        if (key === "l") selectTool("laser");
        if (key === "t") selectTool("text");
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
    selectPenPreset,
  ]);

  const onWheel = (event) => {
    event.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    const nextZoom = Math.max(
      0.1,
      Math.min(5, +(zoom * (event.deltaY < 0 ? 1.1 : 0.9)).toFixed(3)),
    );
    const viewport = zoomAtPoint(
      zoom,
      nextZoom,
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      pan,
    );
    setPan(viewport.pan);
    setZoom(viewport.zoom);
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
      [serializeDocument({ version: 2, title: documentTitle, pages, theme, zoom })],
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
        const doc = normalizeDocument(JSON.parse(reader.result));
        commitPages(doc.pages);
        setDocumentTitle(doc.title || "Untitled lesson");
        if (doc.theme) setTheme(doc.theme);
        if (Number.isFinite(doc.zoom))
          setZoom(Math.max(0.1, Math.min(5, doc.zoom)));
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
      <TopToolbar
        saved={saved}
        undo={undo}
        redo={redo}
        copy={copy}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        canCopy={selected.length > 0}
        theme={theme}
        setTheme={setTheme}
        toggleFullscreen={toggleFullscreen}
        exportPNG={exportPNG}
      />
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
          <PageNavigation
            pageIndex={pageIndex}
            pages={pages}
            renamePage={renamePage}
            setPageIndex={setPageIndex}
            addPage={addPage}
            duplicatePage={duplicatePage}
            deletePage={deletePage}
          />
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
                        const hex = hexFromRgb(...rgb);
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
