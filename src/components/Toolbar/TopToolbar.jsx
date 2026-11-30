import React from "react";
import {
  Download,
  GraduationCap,
  Maximize,
  Moon,
  Redo2,
  Sun,
  Undo2,
  Copy,
} from "lucide-react";

export default function TopToolbar({
  saved,
  undo,
  redo,
  copy,
  canUndo,
  canRedo,
  canCopy,
  theme,
  setTheme,
  toggleFullscreen,
  exportPNG,
}) {
  return (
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
        <button className="icon-button" title="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
          <Undo2 />
        </button>
        <button className="icon-button" title="Redo (Ctrl+Y)" onClick={redo} disabled={!canRedo}>
          <Redo2 />
        </button>
        <button className="icon-button" title="Copy (Ctrl+C)" onClick={copy} disabled={!canCopy}>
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
        <button className="icon-button" title="Fullscreen" onClick={toggleFullscreen}>
          <Maximize />
        </button>
        <button className="export-button" onClick={exportPNG}>
          <Download size={16} /> Export PNG
        </button>
      </div>
    </header>
  );
}
