

import { useEffect, useCallback, useRef, type MutableRefObject } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ToolId } from "@editor/types/toolId";
import {
  parseToolRoute,
  toolRoute,
  editorHomeRoute,
} from "@editor/utils/urlRouting";
import { ToolRegistry } from "@editor/data/toolsTaxonomy";
import { useAppConfig } from "@editor/contexts/AppConfigContext";

export function useNavigationUrlSync(
  selectedTool: ToolId | null,
  handleToolSelect: (toolId: ToolId) => void,
  clearToolSelection: () => void,
  registry: ToolRegistry,
  enableSync: boolean = true,
  
  startupSelectedToolRef?: MutableRefObject<ToolId | null>,
) {
  const { config } = useAppConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const hasInitialized = useRef(false);
  const prevSelectedTool = useRef<ToolId | null>(null);
  const lastReadLocation = useRef<typeof location | null>(null);

  const here = useRef(location);
  useEffect(() => {
    here.current = location;
  }, [location]);

  const checkPremiumAndSelect = useCallback(
    (toolId: ToolId) => {
      handleToolSelect(toolId);
    },
    [handleToolSelect],
  );

  useEffect(() => {
    if (!enableSync) return;
    
    if (config === null) return;
    
    if (hasInitialized.current) return;

    lastReadLocation.current = here.current;
    const route = parseToolRoute(registry, here.current);
    if (route.toolId) {
      
      if (route.toolId !== selectedTool) {
        checkPremiumAndSelect(route.toolId);
      }
    }

    hasInitialized.current = true;
  }, [
    checkPremiumAndSelect,
    config,
    enableSync,
    registry,
    selectedTool,
  ]);

  useEffect(() => {
    if (!enableSync) return;
    if (!hasInitialized.current) return;

    if (lastReadLocation.current === location) return;

    if (prevSelectedTool.current !== selectedTool) return;
    lastReadLocation.current = location;

    const route = parseToolRoute(registry, here.current);
    if (route.toolId === selectedTool) return;
    if (route.toolId) {
      checkPremiumAndSelect(route.toolId);
    } else {
      clearToolSelection();
    }
  }, [
    location,
    selectedTool,
    clearToolSelection,
    registry,
    enableSync,
    checkPremiumAndSelect,
  ]);

  useEffect(() => {
    if (!enableSync) return;

    if (!hasInitialized.current) return;

    const startupTool = startupSelectedToolRef?.current ?? null;
    const previous = prevSelectedTool.current;

    if (selectedTool !== previous) {
      if (selectedTool) {

        if (startupTool !== selectedTool) {
          const target = toolRoute(selectedTool, registry, here.current);
          if (target) navigate(target);
        }
      } else if (previous !== null) {

        if (parseToolRoute(registry, here.current).toolId !== null) {
          const target = editorHomeRoute(here.current);
          if (target) navigate(target);
        }
      }
    }

    if (
      startupSelectedToolRef &&
      startupTool !== null &&
      previous === startupTool &&
      selectedTool !== startupTool
    ) {
      startupSelectedToolRef.current = null;
    }

    prevSelectedTool.current = selectedTool;
  }, [selectedTool, registry, enableSync, startupSelectedToolRef, navigate]);
}
