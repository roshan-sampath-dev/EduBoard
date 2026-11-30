export const TOOL_DEFAULTS = {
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

export const PEN_PRESETS = [
  ["Fine", "finePen"],
  ["Normal", "pen"],
  ["Pencil", "pencil"],
  ["Marker", "marker"],
  ["Highlighter", "highlighter"],
  ["Calligraphy", "calligraphy"],
  ["Custom", "custom"],
];

export const SHAPE_TOOLS = [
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

export function getToolConfigKey(tool) {
  if (SHAPE_TOOLS.includes(tool)) return "shapes";
  return TOOL_DEFAULTS[tool] ? tool : "pen";
}
