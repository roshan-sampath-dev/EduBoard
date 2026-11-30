import { useCallback, useEffect, useMemo, useState } from "react";
import { getToolConfigKey, TOOL_DEFAULTS } from "../utils/toolSettings.js";

const STORAGE_KEY = "eduboard-tool-configs";

function readToolConfigs() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
      throw new Error("Saved tool settings must be an object.");
    }
    return {
      ...TOOL_DEFAULTS,
      ...stored,
    };
  } catch (error) {
    console.warn("Could not restore tool preferences:", error);
    return TOOL_DEFAULTS;
  }
}

export function useToolSettings() {
  const [tool, setTool] = useState("pen");
  const [penPreset, setPenPreset] = useState("pen");
  const [toolConfigs, setToolConfigs] = useState(readToolConfigs);
  const [color, setColor] = useState("#172554");
  const [width, setWidth] = useState(4);
  const [opacity, setOpacity] = useState(1);
  const activeConfigKey = tool === "pen" ? penPreset : getToolConfigKey(tool);
  const activeToolConfig = useMemo(
    () =>
      toolConfigs[activeConfigKey] ||
      TOOL_DEFAULTS[activeConfigKey] ||
      TOOL_DEFAULTS.pen,
    [activeConfigKey, toolConfigs],
  );

  const applyConfig = useCallback((config) => {
    setColor(config.color);
    setWidth(config.width);
    setOpacity(config.opacity);
  }, []);
  const selectTool = useCallback(
    (nextTool) => {
      setTool(nextTool);
      const key = nextTool === "pen" ? penPreset : getToolConfigKey(nextTool);
      applyConfig(toolConfigs[key] || TOOL_DEFAULTS[key] || TOOL_DEFAULTS.pen);
    },
    [applyConfig, penPreset, toolConfigs],
  );
  const selectPenPreset = useCallback(
    (preset) => {
      const config = toolConfigs[preset] || TOOL_DEFAULTS[preset];
      if (!config) return;
      setPenPreset(preset);
      setTool("pen");
      applyConfig(config);
    },
    [applyConfig, toolConfigs],
  );
  const updateToolConfig = useCallback(
    (patch) => {
      setToolConfigs((current) => ({
        ...current,
        [activeConfigKey]: { ...current[activeConfigKey], ...patch },
      }));
      if (patch.color !== undefined) setColor(patch.color);
      if (patch.width !== undefined) setWidth(patch.width);
      if (patch.opacity !== undefined) setOpacity(patch.opacity);
    },
    [activeConfigKey],
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toolConfigs));
    } catch (error) {
      console.warn("Could not save tool preferences:", error);
    }
  }, [toolConfigs]);

  return {
    tool,
    setTool,
    penPreset,
    toolConfigs,
    color,
    width,
    opacity,
    activeConfigKey,
    activeToolConfig,
    selectTool,
    selectPenPreset,
    updateToolConfig,
  };
}
