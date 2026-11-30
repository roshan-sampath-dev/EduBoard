import { describe, expect, it, vi } from "vitest";
import { drawBackground } from "../backgroundEngine.js";
import {
  cloneForPaste,
  copyObjects,
  pasteObjects,
} from "../clipboardEngine.js";
import {
  recordSnapshot,
  redoSnapshot,
  undoSnapshot,
} from "../historyEngine.js";
import {
  selectObjectsInLasso,
  selectObjectsInRectangle,
} from "../selectionEngine.js";
import {
  hitObject,
  moveObject,
  objectBounds,
  resizeObjects,
} from "../../utils/geometry.js";
import {
  DEFAULT_APPEARANCE,
  normalizeDocument,
  serializeDocument,
} from "../../utils/documentUtils.js";

describe("geometry and object editing", () => {
  it("calculates stroke bounds and hit-tests the stroke", () => {
    const stroke = {
      id: "s1",
      kind: "stroke",
      width: 4,
      points: [{ x: 2, y: 5 }, { x: 12, y: 15 }],
    };

    expect(objectBounds(stroke)).toEqual({
      x: 0,
      y: 3,
      width: 14,
      height: 14,
    });
    expect(hitObject(stroke, { x: 7, y: 10 })).toBe(true);
    expect(hitObject(stroke, { x: 50, y: 50 })).toBe(false);
  });

  it("handles long strokes without spreading coordinates into function arguments", () => {
    const points = Array.from({ length: 150_000 }, (_, x) => ({ x, y: -x }));
    expect(objectBounds({ kind: "stroke", width: 2, points })).toEqual({
      x: -1,
      y: -150_000,
      width: 150_001,
      height: 150_001,
    });
  });

  it("moves and resizes objects without mutating their source", () => {
    const source = { id: "shape", kind: "rectangle", x1: 10, y1: 20, x2: 30, y2: 40, width: 2 };
    const moved = moveObject(source, 5, -5);
    expect(moved).toMatchObject({ x1: 15, y1: 15, x2: 35, y2: 35 });
    expect(source).toMatchObject({ x1: 10, y1: 20, x2: 30, y2: 40 });

    expect(resizeObjects([source], 50, 60)[0]).toMatchObject({
      x1: 10,
      y1: 20,
      x2: 50,
      y2: 60,
    });
  });
});

describe("selection", () => {
  const objects = [
    { id: "inside", kind: "rectangle", x1: 10, y1: 10, x2: 20, y2: 20 },
    { id: "outside", kind: "rectangle", x1: 80, y1: 80, x2: 90, y2: 90 },
  ];

  it("selects objects fully inside a rectangle", () => {
    expect(
      selectObjectsInRectangle(objects, { x1: 0, y1: 0, x2: 40, y2: 40 }),
    ).toEqual(["inside"]);
  });

  it("selects lasso-contained objects and rejects incomplete lassos", () => {
    const square = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
    ];
    expect(selectObjectsInLasso(objects, square)).toEqual(["inside"]);
    expect(selectObjectsInLasso(objects, square.slice(0, 2))).toEqual([]);
  });
});

describe("clipboard operations", () => {
  it("copies selected objects and pastes fresh, offset copies", () => {
    const objects = [
      { id: "s1", kind: "stroke", points: [{ x: 2, y: 3 }], color: "#123456" },
      { id: "s2", kind: "text", x: 10, y: 20, text: "lesson" },
    ];
    const copied = copyObjects(objects, ["s1"]);
    const next = pasteObjects(
      copied,
      24,
      24,
      () => "pasted",
    );

    expect(copied).toHaveLength(1);
    expect(next[0]).toMatchObject({
      id: "pasted",
      kind: "stroke",
      color: "#123456",
      points: [{ x: 26, y: 27 }],
    });
    expect(objects[0].points[0]).toEqual({ x: 2, y: 3 });
  });

  it("clones text objects with unique IDs and offsets", () => {
    expect(cloneForPaste(
      { id: "text", kind: "text", x: 4, y: 8, text: "Hi" },
      3,
      6,
      () => "copy",
    )).toMatchObject({ id: "copy", x: 7, y: 14, text: "Hi" });
  });
});

describe("history", () => {
  it("records bounded snapshots and supports undo/redo", () => {
    const initial = ["a"];
    const updated = ["a", "b"];
    const past = recordSnapshot([], initial, 1);
    const undone = undoSnapshot(past, [], updated);
    expect(undone.current).toBe(initial);
    expect(redoSnapshot(undone.past, undone.future, undone.current).current).toBe(updated);
    expect(recordSnapshot([1, 2], 3, 2)).toEqual([2, 3]);
  });
});

describe("board appearance rendering", () => {
  it("uses the saved color and grid options when drawing the background", () => {
    const fillStyles = [];
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      set fillStyle(value) {
        this._fillStyle = value;
        fillStyles.push(value);
      },
      get fillStyle() { return this._fillStyle; },
      set strokeStyle(value) { this._strokeStyle = value; },
      get strokeStyle() { return this._strokeStyle; },
      globalAlpha: 1,
      lineWidth: 1,
    };
    const appearance = {
      ...DEFAULT_APPEARANCE,
      color: "#fef3c7",
      pattern: "grid",
      patternColor: "#334155",
      patternOpacity: 0.3,
      spacing: 20,
    };

    drawBackground(ctx, appearance, 100, 80, 1, { x: 0, y: 0 });

    expect(fillStyles).toContain("#fef3c7");
    expect(ctx.fillRect).toHaveBeenCalledOnce();
    expect(ctx.strokeStyle).toBe("#334155");
    expect(ctx.stroke).toHaveBeenCalled();
    expect(ctx.restore).toHaveBeenCalledOnce();
  });
});

describe("document serialization", () => {
  it("normalizes legacy page backgrounds and preserves editable objects", () => {
    const document = {
      title: "Science",
      pages: [{
        background: "grid",
        objects: [{ id: "text", kind: "text", text: "Sinhala", x: 10, y: 20 }],
      }],
    };

    const normalized = normalizeDocument(document);
    const serialized = serializeDocument(document);
    expect(normalized.pages[0].appearance).toEqual({
      ...DEFAULT_APPEARANCE,
      pattern: "grid",
    });
    expect(JSON.parse(serialized).pages[0].objects).toEqual(document.pages[0].objects);
  });

  it("rejects malformed documents rather than silently saving them", () => {
    expect(() => normalizeDocument({ pages: [] })).toThrow(/pages are required/);
    expect(() => serializeDocument({ pages: [{ objects: null }] })).toThrow(/page 1 is invalid/);
  });
});


describe("advanced selection transforms", () => {
  it("computes union bounds for mixed selected objects", async () => {
    const { selectionBounds } = await import("../../utils/geometry.js");
    expect(selectionBounds([{kind:"rectangle",x1:10,y1:20,x2:30,y2:40},{kind:"text",x:50,y:5,width:20,height:10}])).toEqual({x:10,y:-17,width:60,height:57});
  });
  it("resizes objects against a fixed original selection rectangle", async () => {
    const { resizeObjectsToBounds } = await import("../../utils/geometry.js");
    const result=resizeObjectsToBounds([{id:"r",kind:"rectangle",x1:10,y1:10,x2:30,y2:30,width:2},{id:"s",kind:"stroke",width:2,points:[{x:10,y:10},{x:30,y:30}]}],{x:10,y:10,width:20,height:20},{x:0,y:0,width:40,height:40});
    expect(result[0]).toMatchObject({x1:0,y1:0,x2:40,y2:40});
    expect(result[1].points).toEqual([{x:0,y:0},{x:40,y:40}]);
  });
  it("rotates editable shape endpoints around a pivot", async () => {
    const { rotateObject } = await import("../../utils/geometry.js");
    const result=rotateObject({kind:"line",x1:10,y1:0,x2:20,y2:0},Math.PI/2,{x:0,y:0});
    expect(result.x1).toBeCloseTo(0); expect(result.y1).toBeCloseTo(10);
    expect(result.x2).toBeCloseTo(0); expect(result.y2).toBeCloseTo(20);
  });
});
