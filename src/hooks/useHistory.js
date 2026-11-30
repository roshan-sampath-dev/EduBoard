import { useCallback, useRef, useState } from "react";
import {
  recordSnapshot,
  redoSnapshot,
  undoSnapshot,
} from "../engine/historyEngine.js";

export function useHistory(limit = 50) {
  const pastRef = useRef([]);
  const futureRef = useRef([]);
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);

  const record = useCallback(
    (snapshot) => {
      const next = recordSnapshot(pastRef.current, snapshot, limit);
      pastRef.current = next;
      futureRef.current = [];
      setPast(next);
      setFuture([]);
    },
    [limit],
  );
  const undo = useCallback((current) => {
    const result = undoSnapshot(pastRef.current, futureRef.current, current);
    if (result.current === current) return null;
    pastRef.current = result.past;
    futureRef.current = result.future;
    setPast(result.past);
    setFuture(result.future);
    return result.current;
  }, []);
  const redo = useCallback((current) => {
    const result = redoSnapshot(pastRef.current, futureRef.current, current);
    if (result.current === current) return null;
    pastRef.current = result.past;
    futureRef.current = result.future;
    setPast(result.past);
    setFuture(result.future);
    return result.current;
  }, []);

  return { past, future, record, undo, redo };
}
