import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ReactNode } from "react";
import type { FileId, HVHFile } from "@editor/types/fileContext";

type EligibleFileIds = ReadonlySet<FileId> | null;

const EligibleFileIdsContext = createContext<EligibleFileIds>(null);
const RegisterEligibilityContext = createContext<
  (ids: EligibleFileIds) => () => void
>(() => () => {});

export function ToolFileEligibilityProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [eligibleFileIds, setEligibleFileIds] = useState<EligibleFileIds>(null);
  const register = useCallback((ids: EligibleFileIds) => {
    setEligibleFileIds(ids);
    return () =>
      setEligibleFileIds((current) => (current === ids ? null : current));
  }, []);

  return (
    <RegisterEligibilityContext.Provider value={register}>
      <EligibleFileIdsContext.Provider value={eligibleFileIds}>
        {children}
      </EligibleFileIdsContext.Provider>
    </RegisterEligibilityContext.Provider>
  );
}

export function ToolFileEligibility({
  files,
}: {
  files: readonly HVHFile[] | null;
}) {
  const register = useContext(RegisterEligibilityContext);
  useEffect(
    () => register(files && new Set(files.map((file) => file.fileId))),
    [files, register],
  );
  return null;
}

export function useToolEligibleFileIds(): EligibleFileIds {
  return useContext(EligibleFileIdsContext);
}
