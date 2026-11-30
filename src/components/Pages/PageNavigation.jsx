import React from "react";
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from "lucide-react";

export default function PageNavigation({
  pageIndex,
  pages,
  renamePage,
  setPageIndex,
  addPage,
  duplicatePage,
  deletePage,
}) {
  return (
    <div className="page-controls">
      <button
        onClick={() => setPageIndex((index) => Math.max(0, index - 1))}
        disabled={pageIndex === 0}
        title="Previous page"
      >
        <ChevronLeft />
      </button>
      <button onClick={renamePage} className="page-name" title="Rename page">
        {pageIndex + 1} / {pages.length} · {pages[pageIndex]?.title}
      </button>
      <button
        onClick={() =>
          setPageIndex((index) => Math.min(pages.length - 1, index + 1))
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
  );
}
