import React, {
  createContext,
  useContext,
  ReactNode,
  useRef,
  useState,
  useCallback,
} from "react";
import type {
  AnnotationAPI,
  AnnotationToolId,
} from "@editor/components/viewer/viewerTypes";

interface AnnotationContextValue {
  annotationApiRef: React.RefObject<AnnotationAPI | null>;
  
  activateAnnotationToolRef: React.RefObject<
    ((toolId: AnnotationToolId) => void) | null
  >;
  
  activeAnnotationToolId: AnnotationToolId | null;
  setActiveAnnotationToolId: (id: AnnotationToolId | null) => void;
}

const AnnotationContext = createContext<AnnotationContextValue | undefined>(
  undefined,
);

export const AnnotationProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const annotationApiRef = useRef<AnnotationAPI>(null);
  const activateAnnotationToolRef = useRef<
    ((toolId: AnnotationToolId) => void) | null
  >(null);
  const [activeAnnotationToolId, setActiveAnnotationToolIdState] =
    useState<AnnotationToolId | null>(null);
  const setActiveAnnotationToolId = useCallback(
    (id: AnnotationToolId | null) => {
      setActiveAnnotationToolIdState(id);
    },
    [],
  );

  const value: AnnotationContextValue = {
    annotationApiRef,
    activateAnnotationToolRef,
    activeAnnotationToolId,
    setActiveAnnotationToolId,
  };

  return (
    <AnnotationContext.Provider value={value}>
      {children}
    </AnnotationContext.Provider>
  );
};

export const useAnnotation = (): AnnotationContextValue => {
  const context = useContext(AnnotationContext);
  if (!context) {
    throw new Error("useAnnotation must be used within an AnnotationProvider");
  }
  return context;
};
