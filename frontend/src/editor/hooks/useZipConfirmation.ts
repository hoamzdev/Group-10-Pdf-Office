import { useState, useCallback, useRef } from "react";

interface ZipConfirmationState {
  opened: boolean;
  fileCount: number;
  fileName: string;
}

export const useZipConfirmation = () => {
  const [confirmationState, setConfirmationState] =
    useState<ZipConfirmationState>({
      opened: false,
      fileCount: 0,
      fileName: "",
    });

  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const requestConfirmation = useCallback(
    (fileCount: number, fileName: string): Promise<boolean> => {
      return new Promise((resolve) => {
        resolveRef.current = resolve;
        setConfirmationState({
          opened: true,
          fileCount,
          fileName,
        });
      });
    },
    [],
  );

  const handleConfirm = useCallback(() => {
    if (resolveRef.current) {
      resolveRef.current(true);
      resolveRef.current = null;
    }
    setConfirmationState({
      opened: false,
      fileCount: 0,
      fileName: "",
    });
  }, []);

  const handleCancel = useCallback(() => {
    if (resolveRef.current) {
      resolveRef.current(false);
      resolveRef.current = null;
    }
    setConfirmationState({
      opened: false,
      fileCount: 0,
      fileName: "",
    });
  }, []); 

  return {
    confirmationState,
    requestConfirmation,
    handleConfirm,
    handleCancel,
  };
};
