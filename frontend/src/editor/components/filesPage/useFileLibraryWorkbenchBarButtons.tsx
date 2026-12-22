import { useMemo, type ReactNode } from "react";
import {
  useWorkbenchBarButtons,
  type WorkbenchBarButtonWithAction,
} from "@editor/hooks/useWorkbenchBarButtons";

export interface FileLibraryWorkbenchBarButtonsOptions {
  
  path: ReactNode;
  
  actions: ReactNode;
}

export function useFileLibraryWorkbenchBarButtons({
  path,
  actions,
}: FileLibraryWorkbenchBarButtonsOptions): void {
  const buttons = useMemo<WorkbenchBarButtonWithAction[]>(
    () => [
      ...(path
        ? [
            {
              id: "fileLibraryPath",
              section: "bar-lead" as const,
              order: 10,
              render: () => path,
            },
          ]
        : []),
      ...(actions
        ? [
            {
              id: "fileLibraryActions",
              section: "bar" as const,
              order: 20,
              render: () => actions,
            },
          ]
        : []),
    ],
    [path, actions],
  );

  useWorkbenchBarButtons(buttons);
}
