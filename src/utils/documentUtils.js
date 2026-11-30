export const DEFAULT_APPEARANCE = Object.freeze({
  color: "#ffffff",
  pattern: "plain",
  patternColor: "#94a3b8",
  patternOpacity: 0.42,
  spacing: 24,
  lineWidth: 1,
});

export function normalizeDocument(document) {
  if (!document || !Array.isArray(document.pages) || !document.pages.length) {
    throw new Error("Invalid EduBoard document: pages are required.");
  }
  const pages = document.pages.map((page, index) => {
    if (!page || !Array.isArray(page.objects)) {
      throw new Error(`Invalid EduBoard document: page ${index + 1} is invalid.`);
    }
    const legacyAppearance =
      page.background === "dark"
        ? { color: "#111827" }
        : page.background === "grid"
          ? { pattern: "grid" }
          : {};
    return {
      ...page,
      id: page.id || `page-${index + 1}`,
      title: typeof page.title === "string" ? page.title : "Untitled lesson",
      appearance: {
        ...DEFAULT_APPEARANCE,
        ...legacyAppearance,
        ...(page.appearance || {}),
      },
      objects: page.objects,
    };
  });
  return {
    ...document,
    version: 2,
    title: typeof document.title === "string" ? document.title : "Untitled lesson",
    pages,
  };
}

export function serializeDocument(document) {
  return JSON.stringify(normalizeDocument(document), null, 2);
}
