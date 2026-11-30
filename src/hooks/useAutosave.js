import { useEffect, useState } from "react";

export function useAutosave(storageKey, value, delay = 350) {
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    setSaved(false);
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(value));
        setSaved(true);
      } catch (error) {
        console.warn("Autosave failed:", error);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [delay, storageKey, value]);

  return saved;
}
