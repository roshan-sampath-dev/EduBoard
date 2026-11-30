# EduBoard

EduBoard is a browser-based teaching whiteboard with an optional Windows desktop shell powered by Electron.

## Requirements

- Node.js 20 or newer
- npm
- Windows 10/11 for the desktop packaging command

## Install

```bash
npm install
```

## Run in a browser

```bash
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

## Run as a desktop application

```bash
npm run desktop:dev
```

This starts Vite and opens the Electron desktop window.

## Build

```bash
npm run build
```

Web output is created in `dist/`.

To package a Windows installer:

```bash
npm run desktop:build
```

The installer is generated in `dist/` or the Electron Builder output directory shown in the terminal.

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
