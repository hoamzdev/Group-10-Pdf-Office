import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { WorkbenchType, getDefaultWorkbench } from "@editor/types/workbench";
import { ToolId, isValidToolId } from "@editor/types/toolId";
import { useToolRegistry } from "@editor/contexts/ToolRegistryContext";
import { registerUnsavedWorkChecker } from "@editor/services/unsavedWork";

interface NavigationContextState {
  workbench: WorkbenchType;
  selectedTool: ToolId | null;
  hasUnsavedChanges: boolean;
  pendingNavigation: (() => void) | null;
  showNavigationWarning: boolean;
}

type NavigationAction =
  | { type: "SET_WORKBENCH"; payload: { workbench: WorkbenchType } }
  | { type: "SET_SELECTED_TOOL"; payload: { toolId: ToolId | null } }
  | {
      type: "SET_TOOL_AND_WORKBENCH";
      payload: { toolId: ToolId | null; workbench: WorkbenchType };
    }
  | { type: "SET_UNSAVED_CHANGES"; payload: { hasChanges: boolean } }
  | {
      type: "SET_PENDING_NAVIGATION";
      payload: { navigationFn: (() => void) | null };
    }
  | { type: "SHOW_NAVIGATION_WARNING"; payload: { show: boolean } };

const navigationReducer = (
  state: NavigationContextState,
  action: NavigationAction,
): NavigationContextState => {
  switch (action.type) {
    case "SET_WORKBENCH":
      return { ...state, workbench: action.payload.workbench };

    case "SET_SELECTED_TOOL":
      return { ...state, selectedTool: action.payload.toolId };

    case "SET_TOOL_AND_WORKBENCH":
      return {
        ...state,
        selectedTool: action.payload.toolId,
        workbench: action.payload.workbench,
      };

    case "SET_UNSAVED_CHANGES":
      return { ...state, hasUnsavedChanges: action.payload.hasChanges };

    case "SET_PENDING_NAVIGATION":
      return { ...state, pendingNavigation: action.payload.navigationFn };

    case "SHOW_NAVIGATION_WARNING":
      return { ...state, showNavigationWarning: action.payload.show };

    default:
      return state;
  }
};

const initialState: NavigationContextState = {
  workbench: getDefaultWorkbench(),
  selectedTool: null,
  hasUnsavedChanges: false,
  pendingNavigation: null,
  showNavigationWarning: false,
};

export interface NavigationWarningHandlers {
  onApplyAndContinue?: () => Promise<void>;
  onExportAndContinue?: () => Promise<void>;
  onDiscardAndContinue?: () => Promise<void>;
}

export interface NavigationContextActions {
  setWorkbench: (workbench: WorkbenchType) => void;
  
  restoreWorkbench: (workbench: WorkbenchType) => void;
  setSelectedTool: (toolId: ToolId | null) => void;
  setToolAndWorkbench: (
    toolId: ToolId | null,
    workbench: WorkbenchType,
  ) => void;
  setHasUnsavedChanges: (hasChanges: boolean) => void;
  registerUnsavedChangesChecker: (checker: () => boolean) => void;
  unregisterUnsavedChangesChecker: () => void;
  showNavigationWarning: (show: boolean) => void;
  requestNavigation: (navigationFn: () => void) => void;
  confirmNavigation: () => void;
  cancelNavigation: () => void;
  clearToolSelection: () => void;
  handleToolSelect: (toolId: string) => void;
  registerNavigationWarningHandlers: (
    handlers: NavigationWarningHandlers,
  ) => void;
  unregisterNavigationWarningHandlers: () => void;
  navigationWarningHandlersRef: React.RefObject<NavigationWarningHandlers | null>;
  
  viewDerivedFromPathRef: React.RefObject<string | null>;
}

export interface NavigationContextStateValue {
  workbench: WorkbenchType;
  selectedTool: ToolId | null;
  hasUnsavedChanges: boolean;
  pendingNavigation: (() => void) | null;
  showNavigationWarning: boolean;
}

export interface NavigationContextActionsValue {
  actions: NavigationContextActions;
}

const NavigationStateContext = createContext<
  NavigationContextStateValue | undefined
>(undefined);

export const NavigationActionsContext = createContext<
  NavigationContextActionsValue | undefined
>(undefined);

export const NavigationProvider: React.FC<{
  children: React.ReactNode;
  enableUrlSync?: boolean;
}> = ({ children }) => {
  const [state, dispatch] = useReducer(navigationReducer, initialState);
  const { allTools: toolRegistry } = useToolRegistry();
  const unsavedChangesCheckerRef = React.useRef<(() => boolean) | null>(null);
  const viewDerivedFromPathRef = useRef<string | null>(null);
  const navigationWarningHandlersRef = useRef<NavigationWarningHandlers | null>(
    null,
  );

  const setWorkbench = useCallback(
    (workbench: WorkbenchType) => {
      
      const hasUnsavedChanges =
        unsavedChangesCheckerRef.current?.() || state.hasUnsavedChanges;
      console.log("[NavigationContext] setWorkbench:", {
        from: state.workbench,
        to: workbench,
        hasChecker: !!unsavedChangesCheckerRef.current,
        hasUnsavedChanges,
      });

      const leavingWorkbenchWithChanges =
        (state.workbench === "pageEditor" &&
          workbench !== "pageEditor" &&
          hasUnsavedChanges) ||
        ((state.workbench === "viewer" || state.workbench === "signing") &&
          workbench !== state.workbench &&
          hasUnsavedChanges) ||
        (state.workbench.startsWith("custom:") &&
          workbench !== state.workbench &&
          hasUnsavedChanges);

      if (leavingWorkbenchWithChanges) {
        
        if (!state.hasUnsavedChanges) {
          dispatch({
            type: "SET_UNSAVED_CHANGES",
            payload: { hasChanges: true },
          });
        }
        const performWorkbenchChange = () => {
          
          console.log("[NavigationContext] performWorkbenchChange executing", {
            from: state.workbench,
            to: workbench,
            isCustom: state.workbench.startsWith("custom:"),
          });
          if (state.workbench.startsWith("custom:")) {
            console.log(
              "[NavigationContext] Clearing tool and changing workbench to:",
              workbench,
            );
            dispatch({
              type: "SET_TOOL_AND_WORKBENCH",
              payload: { toolId: null, workbench },
            });
          } else {
            console.log(
              "[NavigationContext] Just changing workbench to:",
              workbench,
            );
            dispatch({ type: "SET_WORKBENCH", payload: { workbench } });
          }
        };
        dispatch({
          type: "SET_PENDING_NAVIGATION",
          payload: { navigationFn: performWorkbenchChange },
        });
        dispatch({ type: "SHOW_NAVIGATION_WARNING", payload: { show: true } });
      } else {
        dispatch({ type: "SET_WORKBENCH", payload: { workbench } });
      }
    },
    [state.workbench, state.hasUnsavedChanges],
  );

  const restoreWorkbench = useCallback((workbench: WorkbenchType) => {
    dispatch({ type: "SET_WORKBENCH", payload: { workbench } });
  }, []);

  const setSelectedTool = useCallback((toolId: ToolId | null) => {
    dispatch({ type: "SET_SELECTED_TOOL", payload: { toolId } });
  }, []);

  const setToolAndWorkbench = useCallback(
    (toolId: ToolId | null, workbench: WorkbenchType) => {
      
      const hasUnsavedChanges =
        unsavedChangesCheckerRef.current?.() || state.hasUnsavedChanges;

      const leavingWorkbenchWithChanges =
        (state.workbench === "pageEditor" &&
          workbench !== "pageEditor" &&
          hasUnsavedChanges) ||
        ((state.workbench === "viewer" || state.workbench === "signing") &&
          workbench !== state.workbench &&
          hasUnsavedChanges) ||
        (state.workbench.startsWith("custom:") &&
          workbench !== state.workbench &&
          hasUnsavedChanges);

      if (leavingWorkbenchWithChanges) {
        const performWorkbenchChange = () => {
          dispatch({
            type: "SET_TOOL_AND_WORKBENCH",
            payload: { toolId, workbench },
          });
        };
        dispatch({
          type: "SET_PENDING_NAVIGATION",
          payload: { navigationFn: performWorkbenchChange },
        });
        dispatch({ type: "SHOW_NAVIGATION_WARNING", payload: { show: true } });
      } else {
        dispatch({
          type: "SET_TOOL_AND_WORKBENCH",
          payload: { toolId, workbench },
        });
      }
    },
    [state.workbench, state.hasUnsavedChanges],
  );

  const setHasUnsavedChanges = useCallback((hasChanges: boolean) => {
    dispatch({ type: "SET_UNSAVED_CHANGES", payload: { hasChanges } });
  }, []);

  React.useEffect(
    () =>
      registerUnsavedWorkChecker(
        () =>
          unsavedChangesCheckerRef.current?.() === true ||
          state.hasUnsavedChanges,
      ),
    [state.hasUnsavedChanges],
  );

  const registerUnsavedChangesChecker = useCallback(
    (checker: () => boolean) => {
      unsavedChangesCheckerRef.current = checker;
    },
    [],
  );

  const unregisterUnsavedChangesChecker = useCallback(() => {
    unsavedChangesCheckerRef.current = null;
  }, []);

  const registerNavigationWarningHandlers = useCallback(
    (handlers: NavigationWarningHandlers) => {
      navigationWarningHandlersRef.current = handlers;
    },
    [],
  );

  const unregisterNavigationWarningHandlers = useCallback(() => {
    navigationWarningHandlersRef.current = null;
  }, []);

  const showNavigationWarning = useCallback((show: boolean) => {
    dispatch({ type: "SHOW_NAVIGATION_WARNING", payload: { show } });
  }, []);

  const requestNavigation = useCallback(
    (navigationFn: () => void) => {
      const hasUnsavedChanges =
        unsavedChangesCheckerRef.current?.() || state.hasUnsavedChanges;
      if (!hasUnsavedChanges) {
        navigationFn();
        return;
      }

      dispatch({ type: "SET_UNSAVED_CHANGES", payload: { hasChanges: true } });
      dispatch({ type: "SET_PENDING_NAVIGATION", payload: { navigationFn } });
      dispatch({ type: "SHOW_NAVIGATION_WARNING", payload: { show: true } });
    },
    [state.hasUnsavedChanges],
  );

  const confirmNavigation = useCallback(() => {
    console.log("[NavigationContext] confirmNavigation called", {
      hasPendingNav: !!state.pendingNavigation,
      currentWorkbench: state.workbench,
      currentTool: state.selectedTool,
    });
    if (state.pendingNavigation) {
      state.pendingNavigation();
    }

    dispatch({
      type: "SET_PENDING_NAVIGATION",
      payload: { navigationFn: null },
    });
    dispatch({ type: "SHOW_NAVIGATION_WARNING", payload: { show: false } });
    console.log("[NavigationContext] confirmNavigation completed");
  }, [state.pendingNavigation, state.workbench, state.selectedTool]);

  const cancelNavigation = useCallback(() => {
    dispatch({
      type: "SET_PENDING_NAVIGATION",
      payload: { navigationFn: null },
    });
    dispatch({ type: "SHOW_NAVIGATION_WARNING", payload: { show: false } });
  }, []);

  const clearToolSelection = useCallback(() => {
    dispatch({
      type: "SET_TOOL_AND_WORKBENCH",
      payload: { toolId: null, workbench: getDefaultWorkbench() },
    });
  }, []);

  const handleToolSelect = useCallback(
    (toolId: string) => {
      const performToolSelect = () => {
        if (toolId === "allTools") {
          dispatch({
            type: "SET_TOOL_AND_WORKBENCH",
            payload: { toolId: null, workbench: getDefaultWorkbench() },
          });
          return;
        }

        if (toolId === "read" || toolId === "view-pdf") {
          dispatch({
            type: "SET_TOOL_AND_WORKBENCH",
            payload: { toolId: null, workbench: "viewer" },
          });
          return;
        }

        const tool = isValidToolId(toolId) ? toolRegistry[toolId] : null;
        const workbench =
          tool && tool.workbench ? tool.workbench : state.workbench;

        const validToolId = isValidToolId(toolId) ? toolId : null;
        dispatch({
          type: "SET_TOOL_AND_WORKBENCH",
          payload: { toolId: validToolId, workbench },
        });
      };

      const hasUnsavedChanges =
        unsavedChangesCheckerRef.current?.() || state.hasUnsavedChanges;

      if (
        hasUnsavedChanges &&
        state.selectedTool &&
        state.selectedTool !== toolId
      ) {
        dispatch({
          type: "SET_PENDING_NAVIGATION",
          payload: { navigationFn: performToolSelect },
        });
        dispatch({ type: "SHOW_NAVIGATION_WARNING", payload: { show: true } });
      } else {
        performToolSelect();
      }
    },
    [toolRegistry, state.hasUnsavedChanges, state.selectedTool],
  );

  const actions: NavigationContextActions = useMemo(
    () => ({
      setWorkbench,
      restoreWorkbench,
      setSelectedTool,
      setToolAndWorkbench,
      setHasUnsavedChanges,
      registerUnsavedChangesChecker,
      unregisterUnsavedChangesChecker,
      showNavigationWarning,
      requestNavigation,
      confirmNavigation,
      cancelNavigation,
      clearToolSelection,
      handleToolSelect,
      registerNavigationWarningHandlers,
      unregisterNavigationWarningHandlers,
      navigationWarningHandlersRef,
      viewDerivedFromPathRef,
    }),
    [
      setWorkbench,
      restoreWorkbench,
      setSelectedTool,
      setToolAndWorkbench,
      setHasUnsavedChanges,
      registerUnsavedChangesChecker,
      unregisterUnsavedChangesChecker,
      showNavigationWarning,
      requestNavigation,
      confirmNavigation,
      cancelNavigation,
      clearToolSelection,
      handleToolSelect,
      registerNavigationWarningHandlers,
      unregisterNavigationWarningHandlers,
    ],
  );

  const stateValue: NavigationContextStateValue = {
    workbench: state.workbench,
    selectedTool: state.selectedTool,
    hasUnsavedChanges: state.hasUnsavedChanges,
    pendingNavigation: state.pendingNavigation,
    showNavigationWarning: state.showNavigationWarning,
  };

  const actionsValue: NavigationContextActionsValue = useMemo(
    () => ({
      actions,
    }),
    [actions],
  );

  return (
    <NavigationStateContext.Provider value={stateValue}>
      <NavigationActionsContext.Provider value={actionsValue}>
        {children}
      </NavigationActionsContext.Provider>
    </NavigationStateContext.Provider>
  );
};

export const useNavigationState = () => {
  const context = useContext(NavigationStateContext);
  if (context === undefined) {
    throw new Error(
      "useNavigationState must be used within NavigationProvider",
    );
  }
  return context;
};

export const useNavigationActions = () => {
  const context = useContext(NavigationActionsContext);
  if (context === undefined) {
    throw new Error(
      "useNavigationActions must be used within NavigationProvider",
    );
  }
  return context;
};

export const useNavigation = () => {
  const state = useNavigationState();
  const { actions } = useNavigationActions();
  return { ...state, ...actions };
};

export const useNavigationGuard = () => {
  const state = useNavigationState();
  const { actions } = useNavigationActions();

  return {
    pendingNavigation: state.pendingNavigation,
    showNavigationWarning: state.showNavigationWarning,
    hasUnsavedChanges: state.hasUnsavedChanges,
    requestNavigation: actions.requestNavigation,
    confirmNavigation: actions.confirmNavigation,
    cancelNavigation: actions.cancelNavigation,
    setHasUnsavedChanges: actions.setHasUnsavedChanges,
    setShowNavigationWarning: actions.showNavigationWarning,
    registerUnsavedChangesChecker: actions.registerUnsavedChangesChecker,
    unregisterUnsavedChangesChecker: actions.unregisterUnsavedChangesChecker,
    registerNavigationWarningHandlers:
      actions.registerNavigationWarningHandlers,
    unregisterNavigationWarningHandlers:
      actions.unregisterNavigationWarningHandlers,
    navigationWarningHandlersRef: actions.navigationWarningHandlersRef,
    viewDerivedFromPathRef: actions.viewDerivedFromPathRef,
  };
};
