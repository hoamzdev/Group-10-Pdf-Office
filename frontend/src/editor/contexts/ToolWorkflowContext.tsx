

import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useMemo,
  useEffect,
  useRef,
} from "react";
import { useLocation } from "react-router-dom";
import {
  useToolManagement,
  type ToolAvailabilityMap,
} from "@editor/hooks/useToolManagement";
import { ToolRegistryEntry, ToolRegistry } from "@editor/data/toolsTaxonomy";
import {
  useNavigationActions,
  useNavigationState,
} from "@editor/contexts/NavigationContext";
import { ToolId, isValidToolId } from "@editor/types/toolId";
import {
  WorkbenchType,
  getDefaultWorkbench,
  isBaseWorkbench,
} from "@editor/types/workbench";
import { useNavigationUrlSync } from "@editor/hooks/useUrlSync";
import { isAuthRoute } from "@editor/constants/routes";
import { EDITOR_BASENAME } from "@editor/routes/editorBasename";
import { filterToolRegistryByQuery } from "@editor/utils/toolSearch";
import { useToolHistory } from "@editor/hooks/tools/useUserToolActivity";
import { markReaderModeFromPreference } from "@editor/utils/pendingReaderMode";
import {
  ToolWorkflowState,
  createInitialState,
  toolWorkflowReducer,
} from "@editor/contexts/toolWorkflow/toolWorkflowState";
import type { ToolPanelMode } from "@editor/constants/toolPanel";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { READER_PATH } from "@editor/routes/readerRoute";
import { stripBasePath } from "@editor/constants/app";
import { usePreferences } from "@editor/contexts/PreferencesContext";
import { preferencesService } from "@editor/services/preferencesService";
import { useToolRegistry } from "@editor/contexts/ToolRegistryContext";
import { ToolFileEligibilityProvider } from "@editor/contexts/ToolFileEligibilityContext";

export interface CustomWorkbenchViewRegistration<T = unknown> {
  id: string;
  workbenchId: WorkbenchType;
  label: string;
  icon?: React.ReactNode;
  component: React.ComponentType<{ data: T }>;
  hideTopControls?: boolean;
  hideToolPanel?: boolean;
}

export interface CustomWorkbenchViewInstance<
  T = unknown,
> extends CustomWorkbenchViewRegistration<T> {
  data: T;
}

interface ToolWorkflowContextValue extends ToolWorkflowState {
  
  selectedToolKey: ToolId | null;
  selectedTool: ToolRegistryEntry | null;
  toolRegistry: Partial<ToolRegistry>;
  getSelectedTool: (toolId: ToolId | null) => ToolRegistryEntry | null;
  toolAvailability: ToolAvailabilityMap;

  setLeftPanelView: (view: "toolPicker" | "toolContent") => void;
  setReaderMode: (mode: boolean) => void;
  setToolPanelMode: (mode: ToolPanelMode) => void;
  setPreviewFile: (file: File | null) => void;
  
  registerPreviewImport: (importFile: (() => Promise<void>) | null) => void;
  setSearchQuery: (query: string) => void;

  selectTool: (toolId: ToolId | null) => void;
  clearToolSelection: () => void;

  toolResetFunctions: Record<string, () => void>;
  registerToolReset: (toolId: string, resetFunction: () => void) => void;
  resetTool: (toolId: string) => void;

  handleToolSelect: (toolId: ToolId) => void;
  
  handleToolSelectForced: (toolId: ToolId) => void;
  handleBackToTools: () => void;
  handleReaderToggle: () => void;

  filteredTools: Array<{
    item: [ToolId, ToolRegistryEntry];
    matchedText?: string;
  }>;

  favoriteTools: ToolId[];
  toggleFavorite: (toolId: ToolId) => void;
  isFavorite: (toolId: ToolId) => boolean;

  customWorkbenchViews: CustomWorkbenchViewInstance[];
  registerCustomWorkbenchView: <T>(
    view: CustomWorkbenchViewRegistration<T>,
  ) => void;
  unregisterCustomWorkbenchView: (id: string) => void;
  setCustomWorkbenchViewData: <T>(
    id: string,
    data: T | ((prev: T) => T),
  ) => void;
  clearCustomWorkbenchViewData: (id: string) => void;
}

const __GLOBAL_CONTEXT_KEY__ = "__ToolWorkflowContext__";
const existingContext = (globalThis as Record<string, unknown>)[
  __GLOBAL_CONTEXT_KEY__
] as React.Context<ToolWorkflowContextValue | undefined> | undefined;
const ToolWorkflowContext =
  existingContext ??
  createContext<ToolWorkflowContextValue | undefined>(undefined);
if (!existingContext) {
  (globalThis as Record<string, unknown>)[__GLOBAL_CONTEXT_KEY__] =
    ToolWorkflowContext;
}

export interface ToolWorkflowActionsValue {
  selectTool: (toolId: ToolId | null) => void;
  clearToolSelection: () => void;
  toggleFavorite: (toolId: ToolId) => void;
  handleToolSelect: (toolId: ToolId) => void;
  handleToolSelectForced: (toolId: ToolId) => void;
  handleBackToTools: () => void;
  handleReaderToggle: () => void;
  setLeftPanelView: (view: "toolPicker" | "toolContent") => void;
  setReaderMode: (mode: boolean) => void;
  setToolPanelMode: (mode: ToolPanelMode) => void;
  setPreviewFile: (file: File | null) => void;
  
  registerPreviewImport: (importFile: (() => Promise<void>) | null) => void;
  setSearchQuery: (query: string) => void;
  registerToolReset: (toolId: string, resetFunction: () => void) => void;
  resetTool: (toolId: string) => void;
}

export interface ToolWorkflowDataValue {
  toolAvailability: ToolAvailabilityMap;
  toolRegistry: Partial<ToolRegistry>;
  favoriteTools: ToolId[];
  getSelectedTool: (toolId: ToolId | null) => ToolRegistryEntry | null;
  isFavorite: (toolId: ToolId) => boolean;
}

const ToolWorkflowActionsContext = createContext<
  ToolWorkflowActionsValue | undefined
>(undefined);
const ToolWorkflowDataContext = createContext<
  ToolWorkflowDataValue | undefined
>(undefined);

function defersStartupView(pathname: string): boolean {
  if (isAuthRoute(pathname)) return true;
  return (
    pathname === "/link" ||
    pathname.startsWith("/link/") ||
    pathname === "/share" ||
    pathname.startsWith("/share/")
  );
}

function isEditorHome(pathname: string): boolean {
  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  return path === "/" || path === EDITOR_BASENAME;
}

interface ToolWorkflowProviderProps {
  children: React.ReactNode;
}

export function ToolWorkflowProvider({ children }: ToolWorkflowProviderProps) {
  const [state, dispatch] = useReducer(
    toolWorkflowReducer,
    undefined,
    createInitialState,
  );
  const { preferences, updatePreference } = usePreferences();
  const { pathname } = useLocation();
  const { config, configFromServer, loading: configLoading } = useAppConfig();
  const authLoading = false;
  const mustSignIn = false;

  const [toolResetFunctions, setToolResetFunctions] = React.useState<
    Record<string, () => void>
  >({});

  const [customViewRegistry, setCustomViewRegistry] = React.useState<
    Record<string, CustomWorkbenchViewRegistration>
  >({});
  const [customViewData, setCustomViewData] = React.useState<
    Record<string, unknown>
  >({});

  const { actions } = useNavigationActions();
  const navigationState = useNavigationState();

  const { toolRegistry, getSelectedTool, toolAvailability } =
    useToolManagement();
  const { allTools } = useToolRegistry();

  const { favoriteTools, toggleFavorite, isFavorite } = useToolHistory();

  const selectedTool = getSelectedTool(navigationState.selectedTool);

  const setLeftPanelView = useCallback((view: "toolPicker" | "toolContent") => {
    dispatch({ type: "SET_LEFT_PANEL_VIEW", payload: view });
  }, []);

  const setReaderMode = useCallback(
    (mode: boolean) => {
      if (mode) {
        
        actions.setWorkbench("viewer");
      }
      dispatch({ type: "SET_READER_MODE", payload: mode });
    },
    [actions],
  );

  const setToolPanelMode = useCallback(
    (mode: ToolPanelMode) => {
      dispatch({ type: "SET_TOOL_PANEL_MODE", payload: mode });
      updatePreference("defaultToolPanelMode", mode);
      updatePreference("hasSelectedToolPanelMode", true);
    },
    [updatePreference],
  );

  const setPreviewFile = useCallback(
    (file: File | null) => {
      dispatch({ type: "SET_PREVIEW_FILE", payload: file });
      if (file) {
        actions.setWorkbench("viewer");
      }
    },
    [actions],
  );

  const previewImportRef = useRef<(() => Promise<void>) | null>(null);
  const registerPreviewImport = useCallback(
    (importFile: (() => Promise<void>) | null) => {
      previewImportRef.current = importFile;
    },
    [],
  );

  const setSearchQuery = useCallback((query: string) => {
    dispatch({ type: "SET_SEARCH_QUERY", payload: query });
  }, []);

  const registerCustomWorkbenchView = useCallback(
    <T,>(view: CustomWorkbenchViewRegistration<T>) => {
      setCustomViewRegistry((prev) => ({
        ...prev,

        [view.id]: view as CustomWorkbenchViewRegistration,
      }));
    },
    [],
  );

  const unregisterCustomWorkbenchView = useCallback(
    (id: string) => {
      let removedView: CustomWorkbenchViewRegistration | undefined;

      setCustomViewRegistry((prev) => {
        const existing = prev[id];
        if (!existing) {
          return prev;
        }
        removedView = existing;
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });

      setCustomViewData((prev) => {
        if (!(id in prev)) {
          return prev;
        }
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });

      if (
        removedView &&
        navigationState.workbench === removedView.workbenchId
      ) {
        actions.setWorkbench(getDefaultWorkbench());
      }
    },
    [actions, navigationState.workbench],
  );

  const setCustomWorkbenchViewData = useCallback(
    <T,>(id: string, dataOrUpdater: T | ((prev: T) => T)) => {
      setCustomViewData((prev) => {
        const currentData = prev[id] as T;
        const newData =
          typeof dataOrUpdater === "function"
            ? (dataOrUpdater as (prev: T) => T)(currentData)
            : dataOrUpdater;
        return { ...prev, [id]: newData };
      });
    },
    [],
  );

  const clearCustomWorkbenchViewData = useCallback((id: string) => {
    setCustomViewData((prev) => {
      if (!(id in prev)) {
        return prev;
      }
      const updated = { ...prev };
      delete updated[id];
      return updated;
    });
  }, []);

  const customWorkbenchViews = useMemo<CustomWorkbenchViewInstance[]>(() => {
    return Object.values(customViewRegistry).map((view) => ({
      ...view,
      data: Object.prototype.hasOwnProperty.call(customViewData, view.id)
        ? customViewData[view.id]
        : null,
    }));
  }, [customViewRegistry, customViewData]);

  useEffect(() => {
    if (isBaseWorkbench(navigationState.workbench)) {
      return;
    }

    if (
      navigationState.pendingNavigation ||
      navigationState.showNavigationWarning
    ) {
      return;
    }

    const currentCustomView = customWorkbenchViews.find(
      (view) => view.workbenchId === navigationState.workbench,
    );
    if (!currentCustomView || currentCustomView.data == null) {
      actions.setWorkbench(getDefaultWorkbench());
    }
  }, [
    actions,
    customWorkbenchViews,
    navigationState.workbench,
    navigationState.pendingNavigation,
    navigationState.showNavigationWarning,
  ]);

  useEffect(() => {
    const preferredMode = preferences.defaultToolPanelMode;
    if (preferredMode !== state.toolPanelMode) {
      dispatch({ type: "SET_TOOL_PANEL_MODE", payload: preferredMode });
    }
  }, [preferences.defaultToolPanelMode, state.toolPanelMode]);

  const hasAppliedStartupView = React.useRef(false);

  const deferredStartupForAuth = React.useRef(false);

  const startupSelectedToolRef = React.useRef<ToolId | null>(null);
  useEffect(() => {
    if (authLoading || configLoading) return;
    if (hasAppliedStartupView.current) return;
    if (defersStartupView(pathname)) {
      deferredStartupForAuth.current = true;
      return;
    }
    const navigation = performance.getEntriesByType?.("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    const reloaded =
      !deferredStartupForAuth.current && navigation?.type === "reload";
    if (reloaded || !isEditorHome(stripBasePath(pathname))) {
      hasAppliedStartupView.current = true;
      return;
    }
    if (mustSignIn) {
      hasAppliedStartupView.current = true;
      markReaderModeFromPreference();
      setReaderMode(true);
      return;
    }
    if (
      !preferencesService.hasStoredPreference("defaultStartupView") &&
      (!configFromServer || !preferencesService.hasServerDefaults())
    ) {
      return;
    }

    const startupView = preferencesService.hasStoredPreference(
      "defaultStartupView",
    )
      ? preferences.defaultStartupView
      : preferencesService.getPreference("defaultStartupView");
    if (startupView === "read") {

      hasAppliedStartupView.current = true;
      markReaderModeFromPreference();
      setReaderMode(true);
    }
    
    if (startupView === "tools") {
      hasAppliedStartupView.current = true;
    }
  }, [
    authLoading,
    configLoading,
    mustSignIn,
    pathname,
    preferences,
    configFromServer,
    actions,
    setReaderMode,
    setLeftPanelView,
  ]);

  useEffect(() => {
    if (!mustSignIn) return;
    const path = stripBasePath(pathname);
    if (defersStartupView(path)) return;
    const isFreePath =
      path === READER_PATH ||
      path.startsWith(`${READER_PATH}/`) ||
      path.startsWith("/settings");
    if (isFreePath) return;

    if (isEditorHome(path)) {
      if (
        (navigationState.selectedTool &&
          navigationState.selectedTool !== "read") ||
        navigationState.workbench === "pageEditor" ||
        navigationState.workbench === "signing"
      ) {
        return;
      }
      if (!state.readerMode) {
        markReaderModeFromPreference();
        setReaderMode(true);
      }
      return;
    }
  }, [
    mustSignIn,
    pathname,
    navigationState.selectedTool,
    navigationState.workbench,
    state.readerMode,
    setReaderMode,
  ]);

  const registerToolReset = useCallback(
    (toolId: string, resetFunction: () => void) => {
      setToolResetFunctions((prev) => ({ ...prev, [toolId]: resetFunction }));
    },
    [],
  );

  const resetTool = useCallback((toolId: string) => {
    
    setToolResetFunctions((current) => {
      const resetFunction = current[toolId];
      if (resetFunction) {
        resetFunction();
      }
      return current; 
    });
  }, []);

  const handleToolSelect = useCallback(
    (toolId: ToolId) => {
      const availabilityInfo = toolAvailability[toolId];
      const isExplicitlyDisabled = availabilityInfo
        ? availabilityInfo.available === false
        : false;
      if (toolId !== "read" && isExplicitlyDisabled) {
        return;
      }

      const hasUnsavedChanges = navigationState.hasUnsavedChanges;
      if (
        hasUnsavedChanges &&
        navigationState.selectedTool &&
        navigationState.selectedTool !== toolId
      ) {
        actions.requestNavigation(() => handleToolSelectRef.current(toolId));
        return;
      }

      const importPreview = previewImportRef.current;
      if (importPreview) {
        previewImportRef.current = null;
        void importPreview().then(() => handleToolSelect(toolId));
        return;
      }

      const wasInCustomWorkbench = !isBaseWorkbench(navigationState.workbench);

      if (toolId === "read") {
        setReaderMode(true);
        actions.setSelectedTool("read");
        actions.setWorkbench(
          wasInCustomWorkbench ? getDefaultWorkbench() : "viewer",
        );
        setSearchQuery("");
        return;
      }

      const validToolId = isValidToolId(toolId) ? toolId : null;
      actions.setSelectedTool(validToolId);

      const tool = getSelectedTool(toolId);
      if (wasInCustomWorkbench) {
        actions.setWorkbench(getDefaultWorkbench());
      } else if (tool && tool.workbench) {
        actions.setWorkbench(tool.workbench);
      }

      setSearchQuery("");
      setLeftPanelView("toolContent");
      setReaderMode(false); 
    },
    [
      actions,
      getSelectedTool,
      navigationState.workbench,
      navigationState.hasUnsavedChanges,
      navigationState.selectedTool,
      setLeftPanelView,
      setReaderMode,
      setSearchQuery,
      toolAvailability,
      mustSignIn,
    ],
  );

  const handleToolSelectForced = useCallback(
    (toolId: ToolId) => {
      const validToolId = isValidToolId(toolId) ? toolId : null;
      actions.setSelectedTool(validToolId);
      const tool = getSelectedTool(toolId);
      const wasInCustomWorkbench = !isBaseWorkbench(navigationState.workbench);
      if (wasInCustomWorkbench) {
        actions.setWorkbench(getDefaultWorkbench());
      } else if (tool && tool.workbench) {
        actions.setWorkbench(tool.workbench);
      }
      setSearchQuery("");
      setLeftPanelView("toolContent");
      setReaderMode(false);
    },
    [
      actions,
      getSelectedTool,
      navigationState.workbench,
      setLeftPanelView,
      setReaderMode,
      setSearchQuery,
      mustSignIn,
    ],
  );

  const handleBackToTools = useCallback(() => {
    actions.requestNavigation(() => {
      setLeftPanelView("toolPicker");
      setReaderMode(false);
      actions.setSelectedTool(null);
    });
  }, [setLeftPanelView, setReaderMode, actions]);

  const handleReaderToggle = useCallback(() => {
    setReaderMode(true);
  }, [setReaderMode]);

  const filteredTools = useMemo(() => {
    if (!toolRegistry) return [];
    return filterToolRegistryByQuery(toolRegistry, state.searchQuery);
  }, [toolRegistry, state.searchQuery]);

  const clearToolFromAddress = useCallback(() => {
    setLeftPanelView("toolPicker");
    actions.setSelectedTool(null);
  }, [setLeftPanelView, actions.setSelectedTool]);

  useNavigationUrlSync(
    navigationState.selectedTool,
    handleToolSelect,
    clearToolFromAddress,
    allTools,
    true,
    startupSelectedToolRef,
  );

  const handleToolSelectRef = useRef(handleToolSelect);
  handleToolSelectRef.current = handleToolSelect;
  const stableHandleToolSelect = useCallback(
    (id: ToolId) => handleToolSelectRef.current(id),
    [],
  );

  const handleToolSelectForcedRef = useRef(handleToolSelectForced);
  handleToolSelectForcedRef.current = handleToolSelectForced;
  const stableHandleToolSelectForced = useCallback(
    (id: ToolId) => handleToolSelectForcedRef.current(id),
    [],
  );

  const handleBackToToolsRef = useRef(handleBackToTools);
  handleBackToToolsRef.current = handleBackToTools;
  const stableHandleBackToTools = useCallback(
    () => handleBackToToolsRef.current(),
    [],
  );

  const handleReaderToggleRef = useRef(handleReaderToggle);
  handleReaderToggleRef.current = handleReaderToggle;
  const stableHandleReaderToggle = useCallback(
    () => handleReaderToggleRef.current(),
    [],
  );

  const setReaderModeRef = useRef(setReaderMode);
  setReaderModeRef.current = setReaderMode;
  const stableSetReaderMode = useCallback(
    (mode: boolean) => setReaderModeRef.current(mode),
    [],
  );

  const setPreviewFileRef = useRef(setPreviewFile);
  setPreviewFileRef.current = setPreviewFile;
  const stableSetPreviewFile = useCallback(
    (file: File | null) => setPreviewFileRef.current(file),
    [],
  );

  const setToolPanelModeRef = useRef(setToolPanelMode);
  setToolPanelModeRef.current = setToolPanelMode;
  const stableSetToolPanelMode = useCallback(
    (mode: ToolPanelMode) => setToolPanelModeRef.current(mode),
    [],
  );

  const selectToolRef = useRef(actions.setSelectedTool);
  selectToolRef.current = actions.setSelectedTool;
  const stableSelectTool = useCallback(
    (id: ToolId | null) => selectToolRef.current(id),
    [],
  );

  const stableClearToolSelection = useCallback(
    () => selectToolRef.current(null),
    [],
  );

  const actionsValue = useMemo<ToolWorkflowActionsValue>(
    () => ({
      selectTool: stableSelectTool,
      clearToolSelection: stableClearToolSelection,
      toggleFavorite,
      handleToolSelect: stableHandleToolSelect,
      handleToolSelectForced: stableHandleToolSelectForced,
      handleBackToTools: stableHandleBackToTools,
      handleReaderToggle: stableHandleReaderToggle,
      setLeftPanelView,
      setReaderMode: stableSetReaderMode,
      setToolPanelMode: stableSetToolPanelMode,
      setPreviewFile: stableSetPreviewFile,
      registerPreviewImport,
      setSearchQuery,
      registerToolReset,
      resetTool,
    }),
    [
      stableSelectTool,
      stableClearToolSelection,
      toggleFavorite,
      stableHandleToolSelect,
      stableHandleToolSelectForced,
      stableHandleBackToTools,
      stableHandleReaderToggle,
      setLeftPanelView,
      stableSetReaderMode,
      stableSetToolPanelMode,
      stableSetPreviewFile,
      setSearchQuery,
      registerToolReset,
      resetTool,
    ],
  );

  const dataValue = useMemo<ToolWorkflowDataValue>(
    () => ({
      toolAvailability,
      toolRegistry,
      favoriteTools,
      getSelectedTool,
      isFavorite,
    }),
    [
      toolAvailability,
      toolRegistry,
      favoriteTools,
      getSelectedTool,
      isFavorite,
    ],
  );

  const contextValue = useMemo(
    (): ToolWorkflowContextValue => ({
      
      ...state,
      selectedToolKey: navigationState.selectedTool,
      selectedTool,
      toolRegistry,
      getSelectedTool,

      setLeftPanelView,
      setReaderMode,
      setToolPanelMode,
      setPreviewFile,
      registerPreviewImport,
      setSearchQuery,
      selectTool: actions.setSelectedTool,
      clearToolSelection: () => actions.setSelectedTool(null),

      toolResetFunctions,
      registerToolReset,
      resetTool,
      toolAvailability,

      handleToolSelect,
      handleToolSelectForced,
      handleBackToTools,
      handleReaderToggle,

      filteredTools,

      favoriteTools,
      toggleFavorite,
      isFavorite,

      customWorkbenchViews,
      registerCustomWorkbenchView,
      unregisterCustomWorkbenchView,
      setCustomWorkbenchViewData,
      clearCustomWorkbenchViewData,
    }),
    [
      state,
      navigationState.selectedTool,
      selectedTool,
      toolRegistry,
      getSelectedTool,
      toolAvailability,
      setLeftPanelView,
      setReaderMode,
      setToolPanelMode,
      setPreviewFile,
      setSearchQuery,
      actions.setSelectedTool,
      registerToolReset,
      resetTool,
      handleToolSelect,
      handleBackToTools,
      handleReaderToggle,
      filteredTools,
      favoriteTools,
      toggleFavorite,
      isFavorite,
      customWorkbenchViews,
      registerCustomWorkbenchView,
      unregisterCustomWorkbenchView,
      setCustomWorkbenchViewData,
      clearCustomWorkbenchViewData,
    ],
  );

  return (
    <ToolWorkflowActionsContext.Provider value={actionsValue}>
      <ToolWorkflowDataContext.Provider value={dataValue}>
        <ToolWorkflowContext.Provider value={contextValue}>
          <ToolFileEligibilityProvider>{children}</ToolFileEligibilityProvider>
        </ToolWorkflowContext.Provider>
      </ToolWorkflowDataContext.Provider>
    </ToolWorkflowActionsContext.Provider>
  );
}

export function useToolWorkflowActions(): ToolWorkflowActionsValue {
  const ctx = useContext(ToolWorkflowActionsContext);
  if (!ctx) {
    throw new Error(
      "useToolWorkflowActions must be used within ToolWorkflowProvider",
    );
  }
  return ctx;
}

export function useToolWorkflowData(): ToolWorkflowDataValue {
  const ctx = useContext(ToolWorkflowDataContext);
  if (!ctx) {
    throw new Error(
      "useToolWorkflowData must be used within ToolWorkflowProvider",
    );
  }
  return ctx;
}

export function useToolWorkflow(): ToolWorkflowContextValue {
  const context = useContext(ToolWorkflowContext);
  if (!context) {
    console.error(
      "ToolWorkflowContext not found. Current stack:",
      new Error().stack,
    );
    throw new Error(
      "useToolWorkflow must be used within a ToolWorkflowProvider",
    );
  }
  return context;
}
