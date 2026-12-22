import type { ToolId } from "@editor/types/toolId";
import {
  EMPTY_QUICK_NAV_ACCOUNT,
  updateQuickNavAccount,
  type QuickNavAccount,
  type QuickNavAccountUpdate,
} from "@editor/contexts/quickNavAccount";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type QuickNavEntryId = ToolId | "sharedSign";
export type QuickNavToolReasons = Partial<Record<QuickNavEntryId, string>>;

export type { QuickNavIdentity } from "@editor/contexts/quickNavAccount";

export interface QuickNavViewData {
  readerMode: boolean;
  
  fileLibrary: boolean;
  activeTool: ToolId | null;
  
  notificationsOpen: boolean;
  
  toolReasons: QuickNavToolReasons;
  
  hasOpenFromComputer: boolean;
}

export interface QuickNavHostActions {
  
  selectTool?: (toolId: ToolId) => void;
  setReaderMode?: (on: boolean) => void;
  showFileLibrary?: () => void;
  createProcessingFolder?: () => void;
  toggleNotifications?: () => void;
  goToDefaultState?: () => void;
  
  goToStartupView?: () => void;
  requestNavigation?: (go: () => void) => void;
  openFromComputer?: () => void;
  
  onBrandFlourish?: (originRect: DOMRect | null) => void;
}

interface QuickNavHostValue extends QuickNavAccount, QuickNavViewData {
  
  appMounted: boolean;
  
  chromeless: boolean;
  setChromeless: (chromeless: boolean) => void;
  
  actions: React.RefObject<QuickNavHostActions>;
  updateAccount: (update: QuickNavAccountUpdate) => void;
  setViewData: (data: Partial<QuickNavViewData>) => void;
  setActions: (actions: QuickNavHostActions) => void;
}

const EMPTY_REASONS: QuickNavToolReasons = {};

const EMPTY_VIEW: QuickNavViewData = {
  toolReasons: EMPTY_REASONS,
  readerMode: false,
  fileLibrary: false,
  activeTool: null,
  notificationsOpen: false,
  hasOpenFromComputer: false,
};

function sameReasons(
  next: QuickNavToolReasons,
  prev: QuickNavToolReasons,
): boolean {
  const nextKeys = Object.keys(next);
  if (nextKeys.length !== Object.keys(prev).length) return false;
  return nextKeys.every(
    (key) => next[key as QuickNavEntryId] === prev[key as QuickNavEntryId],
  );
}

const QuickNavHostContext = createContext<QuickNavHostValue | null>(null);

export function QuickNavHostProvider({ children }: { children: ReactNode }) {
  const [account, updateAccount] = useReducer(
    updateQuickNavAccount,
    EMPTY_QUICK_NAV_ACCOUNT,
  );
  const [view, setViewState] = useState({ ...EMPTY_VIEW, appMounted: false });
  const [chromeless, setChromelessState] = useState(false);
  const actions = useRef<QuickNavHostActions>({});

  const setViewData = useCallback((next: Partial<QuickNavViewData>) => {
    setViewState((prev) => {
      const merged = {
        appMounted: true,
        readerMode: next.readerMode ?? false,
        fileLibrary: next.fileLibrary ?? false,
        activeTool: next.activeTool ?? null,
        notificationsOpen: next.notificationsOpen ?? false,
        toolReasons: next.toolReasons ?? prev.toolReasons,
        hasOpenFromComputer: next.hasOpenFromComputer ?? false,
      };
      const unchanged =
        merged.appMounted === prev.appMounted &&
        merged.readerMode === prev.readerMode &&
        merged.fileLibrary === prev.fileLibrary &&
        merged.activeTool === prev.activeTool &&
        merged.notificationsOpen === prev.notificationsOpen &&
        merged.hasOpenFromComputer === prev.hasOpenFromComputer &&
        
        sameReasons(merged.toolReasons, prev.toolReasons);
      return unchanged ? prev : merged;
    });
  }, []);

  const setActions = useCallback((next: QuickNavHostActions) => {
    actions.current = next;
  }, []);

  const setChromeless = useCallback((next: boolean) => {
    setChromelessState(next);
  }, []);

  const value = useMemo<QuickNavHostValue>(
    () => ({
      ...account,
      ...view,
      chromeless,
      actions,
      updateAccount,
      setViewData,
      setActions,
      setChromeless,
    }),
    [
      account,
      view,
      chromeless,
      updateAccount,
      setViewData,
      setActions,
      setChromeless,
    ],
  );

  return (
    <QuickNavHostContext.Provider value={value}>
      {children}
    </QuickNavHostContext.Provider>
  );
}

export function useQuickNavHost(): QuickNavHostValue | null {
  return useContext(QuickNavHostContext);
}

export function useRegisterQuickNavView(
  data: Partial<QuickNavViewData>,
  actions: QuickNavHostActions,
): void {
  const host = useQuickNavHost();
  const setViewData = host?.setViewData;
  const {
    readerMode,
    fileLibrary,
    activeTool,
    notificationsOpen,
    toolReasons,
  } = data;
  const hasOpenFromComputer = Boolean(actions.openFromComputer);
  useEffect(() => {
    setViewData?.({
      readerMode,
      fileLibrary,
      activeTool,
      notificationsOpen,
      toolReasons,
      hasOpenFromComputer,
    });
  }, [
    setViewData,
    readerMode,
    fileLibrary,
    activeTool,
    notificationsOpen,
    toolReasons,
    hasOpenFromComputer,
  ]);

  const setActions = host?.setActions;

  useEffect(() => {
    setActions?.(actions);
  });

  useEffect(
    () => () => {
      setActions?.({});
    },
    [setActions],
  );
}

export function useSuppressQuickNavRail(active = true): void {
  const host = useQuickNavHost();
  const setChromeless = host?.setChromeless;
  useEffect(() => {
    if (!active) return;
    setChromeless?.(true);
    return () => setChromeless?.(false);
  }, [active, setChromeless]);
}
