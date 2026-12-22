import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useCallback,
  useRef,
} from "react";
import { SignParameters } from "@editor/hooks/tools/sign/useSignParameters";
import type {
  SignatureAPI,
  HistoryAPI,
  AnnotationAPI,
} from "@editor/components/viewer/viewerTypes";

export interface PlacedSignature {
  id: string;
  pageIndex: number;
  imageSrc?: string;
}

interface SignatureState {
  
  signatureConfig: SignParameters | null;
  
  isPlacementMode: boolean;
  
  signaturesApplied: boolean;
  
  placementPreviewSize: { width: number; height: number } | null;
  placedSignatures: PlacedSignature[];
  
  isSignatureApiReady: boolean;
  isApplyingSignatures: boolean;
}

interface SignatureActions {
  setSignatureConfig: (config: SignParameters | null) => void;
  setPlacementMode: (enabled: boolean) => void;
  activateDrawMode: () => void;
  deactivateDrawMode: () => void;
  activateSignaturePlacementMode: () => void;
  activateDeleteMode: () => void;
  updateDrawSettings: (color: string, size: number) => void;
  undo: () => void;
  redo: () => void;
  storeImageData: (id: string, data: string) => void;
  getImageData: (id: string) => string | undefined;
  setSignaturesApplied: (applied: boolean) => void;
  setPlacementPreviewSize: (
    size: { width: number; height: number } | null,
  ) => void;
  setPlacedSignatures: (placed: PlacedSignature[]) => void;
  setSignatureApiReady: (ready: boolean) => void;
  setApplyingSignatures: (applying: boolean) => void;
}

interface SignatureContextValue extends SignatureState, SignatureActions {
  
  applySignaturesRef: React.RefObject<(() => Promise<void>) | null>;
  signatureApiRef: React.RefObject<SignatureAPI | null>;
  annotationApiRef: React.RefObject<AnnotationAPI | null>;
  historyApiRef: React.RefObject<HistoryAPI | null>;
}

const SignatureContext = createContext<SignatureContextValue | undefined>(
  undefined,
);

const initialState: SignatureState = {
  signatureConfig: null,
  isPlacementMode: false,
  signaturesApplied: true, // Start as true (no signatures placed yet)
  placementPreviewSize: null,
  placedSignatures: [],
  isSignatureApiReady: false,
  isApplyingSignatures: false,
};

export const SignatureProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [state, setState] = useState<SignatureState>(initialState);
  const applySignaturesRef = useRef<(() => Promise<void>) | null>(null);
  const signatureApiRef = useRef<SignatureAPI>(null);
  const annotationApiRef = useRef<AnnotationAPI>(null);
  const historyApiRef = useRef<HistoryAPI>(null);
  const imageDataStore = useRef<Map<string, string>>(new Map());

  const setSignatureConfig = useCallback((config: SignParameters | null) => {
    setState((prev) => ({
      ...prev,
      signatureConfig: config,
    }));
  }, []);

  const setPlacementMode = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      isPlacementMode: enabled,
    }));
  }, []);

  const activateDrawMode = useCallback(() => {
    if (signatureApiRef.current) {
      signatureApiRef.current.activateDrawMode();
      setPlacementMode(true);
    }
  }, [setPlacementMode]);

  const deactivateDrawMode = useCallback(() => {
    if (signatureApiRef.current) {
      signatureApiRef.current.deactivateTools();
    }
    setPlacementMode(false);
  }, [setPlacementMode]);

  const activateSignaturePlacementMode = useCallback(() => {
    if (signatureApiRef.current) {
      signatureApiRef.current.activateSignaturePlacementMode();
      setPlacementMode(true);
    }
  }, [setPlacementMode]);

  const activateDeleteMode = useCallback(() => {
    if (signatureApiRef.current) {
      signatureApiRef.current.activateDeleteMode();
      setPlacementMode(true);
    }
  }, [setPlacementMode]);

  const updateDrawSettings = useCallback((color: string, size: number) => {
    if (signatureApiRef.current) {
      signatureApiRef.current.updateDrawSettings(color, size);
    }
  }, []);

  const undo = useCallback(() => {
    if (historyApiRef.current) {
      historyApiRef.current.undo();
    }
  }, []);

  const redo = useCallback(() => {
    if (historyApiRef.current) {
      historyApiRef.current.redo();
    }
  }, []);

  const storeImageData = useCallback((id: string, data: string) => {
    imageDataStore.current.set(id, data);
  }, []);

  const getImageData = useCallback((id: string) => {
    return imageDataStore.current.get(id);
  }, []);

  const setSignaturesApplied = useCallback((applied: boolean) => {
    setState((prev) => ({
      ...prev,
      signaturesApplied: applied,
    }));
  }, []);

  const setPlacementPreviewSize = useCallback(
    (size: { width: number; height: number } | null) => {
      setState((prev) => {
        const prevSize = prev.placementPreviewSize;
        const same =
          (prevSize === null && size === null) ||
          (prevSize !== null &&
            size !== null &&
            Math.abs(prevSize.width - size.width) < 0.5 &&
            Math.abs(prevSize.height - size.height) < 0.5);

        if (same) {
          return prev;
        }

        return {
          ...prev,
          placementPreviewSize: size,
        };
      });
    },
    [],
  );

  const setPlacedSignatures = useCallback((placed: PlacedSignature[]) => {
    setState((prev) => ({ ...prev, placedSignatures: placed }));
  }, []);

  const setSignatureApiReady = useCallback((ready: boolean) => {
    setState((prev) =>
      prev.isSignatureApiReady === ready
        ? prev
        : { ...prev, isSignatureApiReady: ready },
    );
  }, []);

  const setApplyingSignatures = useCallback((applying: boolean) => {
    setState((prev) => ({ ...prev, isApplyingSignatures: applying }));
  }, []);

  const contextValue: SignatureContextValue = {
    ...state,
    applySignaturesRef,
    signatureApiRef,
    annotationApiRef,
    historyApiRef,
    setSignatureConfig,
    setPlacementMode,
    activateDrawMode,
    deactivateDrawMode,
    activateSignaturePlacementMode,
    activateDeleteMode,
    updateDrawSettings,
    undo,
    redo,
    storeImageData,
    getImageData,
    setSignaturesApplied,
    setPlacementPreviewSize,
    setPlacedSignatures,
    setSignatureApiReady,
    setApplyingSignatures,
  };

  return (
    <SignatureContext.Provider value={contextValue}>
      {children}
    </SignatureContext.Provider>
  );
};

export const useSignature = (): SignatureContextValue => {
  const context = useContext(SignatureContext);
  if (context === undefined) {
    throw new Error("useSignature must be used within a SignatureProvider");
  }
  return context;
};
