import { useContext, useEffect } from "react";
import { FileStoreContext } from "@editor/contexts/file/contexts";
import { startEagerWasmCompilation } from "@editor/services/wasmPrecompiler";

export function usePdfEngineWarmUp(): void {
  const store = useContext(FileStoreContext);

  useEffect(() => {
    const warmUp = () => startEagerWasmCompilation();
    if (store && store.getState().files.ids.length > 0) {
      warmUp();
      return;
    }

    let warmed = false;
    const warmUpOnce = () => {
      if (warmed) {
        return;
      }
      warmed = true;
      warmUp();
    };

    const unsubscribe = store
      ? store.subscribe(() => {
          if (store.getState().files.ids.length > 0) {
            warmUpOnce();
          }
        })
      : undefined;

    const onDragEnter = (event: DragEvent) => {

      if (event.dataTransfer?.types.includes("Files")) {
        warmUpOnce();
      }
    };

    const onFilePickerIntent = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.matches?.('input[type="file"]')) {
        warmUpOnce();
      }
    };

    window.addEventListener("dragenter", onDragEnter, { passive: true });
    window.addEventListener("click", onFilePickerIntent, { passive: true });
    window.addEventListener("focusin", onFilePickerIntent);

    return () => {
      unsubscribe?.();
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("click", onFilePickerIntent);
      window.removeEventListener("focusin", onFilePickerIntent);
    };
  }, [store]);
}
