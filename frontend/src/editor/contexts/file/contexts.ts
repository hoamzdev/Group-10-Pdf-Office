

import { createContext } from "react";
import {
  FileContextState,
  FileContextSelectors,
  FileContextStateValue,
  FileContextActionsValue,
} from "@editor/types/fileContext";

export interface FileStateStore {
  getState: () => FileContextState;
  subscribe: (listener: () => void) => () => void;
  
  selectors: FileContextSelectors;
}

export const FileStoreContext = createContext<FileStateStore | undefined>(
  undefined,
);

export const FileActionsContext = createContext<
  FileContextActionsValue | undefined
>(undefined);

export type { FileContextStateValue, FileContextActionsValue };
