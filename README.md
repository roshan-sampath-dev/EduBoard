# EduBoard

EduBoard is a browser-based teaching whiteboard with an optional Windows desktop shell powered by Electron.

## Requirements

- Node.js 20 or newer
- npm

## Install

```bash
npm install
```

## Run in a browser

```bash
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

## Build

```bash
npm run build
```

Web output is created in `dist/`.

## Desktop status

An Electron main-process file is present, but Electron and a packaging toolchain
are not configured as project dependencies. There are no supported desktop
development or installer scripts yet. Use the browser version until desktop
packaging is configured.

## Implemented features

- Smooth freehand pen and highlighter using quadratic curve interpolation
- Mouse, stylus and touch input through Pointer Events
- Independent pen, fine pen, pencil, marker, highlighter, calligraphy and eraser presets
- Pressure-aware strokes, configurable smoothing, 1–50px width and opacity
- High-DPI canvas rendering
- Rectangle, ellipse, line, arrow and triangle tools
- Text insertion and selectable objects
- Stroke and precision eraser modes
- Selection, lasso selection, move and resize
- Copy, cut, paste, duplicate and delete shortcuts
- Context menu editing, object grouping and z-order controls
- Undo and redo
- Cursor-centered zoom and mouse/Spacebar panning
- Multiple pages with rename, duplicate and delete
- PNG export, printable/PDF output and editable JSON import/export
- Local browser autosave
- Light and dark board themes
- Per-page background color, HEX/RGB input, favorites and ten configurable patterns
- Fullscreen and teaching laser pointer

## Notes

- Local autosave uses browser localStorage. In the desktop build it is stored in the Electron app's local browser profile.
- The canvas remains locally stored without requiring an internet connection.
- Tool preferences and background-color favorites are stored separately from the active document; page backgrounds are saved with each document.
- Google Fonts are used when internet access is available; the system falls back to local sans-serif fonts.

## Tests

Run the unit tests with:

```bash
npm test
```


## Phase 3 – Advanced selection

- Unified multi-object selection bounding box
- Eight resize handles for edge and corner resizing
- Rotation handle for rotating selected objects around their shared center
- Geometry helpers and regression tests for selection transforms
