import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { alert } from "@editor/components/toast";
import { useFileActions } from "@editor/contexts/FileContext";
import { useSaveTargets } from "@editor/hooks/useSaveTargets";
import { downloadFile } from "@editor/services/downloadService";
import { fileStorage } from "@editor/services/fileStorage";
import { enforceExportPolicies } from "@editor/services/policyExport";
import type { SaveOutcome, SaveTarget } from "@editor/services/saveTargets";
import type { HVHFileStub } from "@editor/types/fileContext";

export interface SaveOptions {
  
  policiesEnforced?: boolean;
}

export interface SaveStoredFile {
  
  targetFor: (stub: HVHFileStub) => SaveTarget | undefined;
  
  isUnsaved: (stub: HVHFileStub) => boolean;
  
  saveStoredFile: (
    stub: HVHFileStub,
    file?: File,
    options?: SaveOptions,
  ) => Promise<SaveOutcome>;
  
  saveLocalCopy: (
    stub: HVHFileStub,
    file?: File,
    options?: SaveOptions,
  ) => Promise<SaveOutcome>;
}

export function useSaveStoredFile(): SaveStoredFile {
  const { t } = useTranslation();
  const { actions } = useFileActions();
  const targets = useSaveTargets();

  const targetFor = useCallback(
    (stub: HVHFileStub) => targets.find((target) => target.handles(stub)),
    [targets],
  );

  const isUnsaved = useCallback(
    (stub: HVHFileStub) => {
      const target = targetFor(stub);
      return target
        ? target.isUnsaved(stub)
        : Boolean(stub.isDirty && stub.localFilePath);
    },
    [targetFor],
  );

  const write = useCallback(
    async (
      stub: HVHFileStub,
      file: File | undefined,
      local: "save" | "copy",
      { policiesEnforced = false }: SaveOptions = {},
    ): Promise<SaveOutcome> => {
      const fail = (body: string): SaveOutcome => {
        alert({
          alertType: "error",
          title: t("fileEditor.saveFailed", "Save failed"),
          body,
          privateBody: true,
          expandable: false,
        });
        return "failed";
      };

      const homeCurrent =
        local === "save" &&
        Boolean(targetFor(stub) || stub.localFilePath) &&
        !isUnsaved(stub) &&
        !stub.diskConflictAt;
      if (homeCurrent) return "saved";
      try {
        const source = file ?? (await fileStorage.getHVHFile(stub.id));
        if (!source)
          return fail(
            t(
              "fileSidebar.dataLostBody",
              "Couldn't find this file's contents. Add it again to keep working with it.",
            ),
          );
        const [enforced] = policiesEnforced
          ? [source]
          : await enforceExportPolicies([source], [stub.id]);
        const data = enforced ?? source;
        const target = local === "save" ? targetFor(stub) : undefined;
        if (target) {
          const outcome = await target.save(stub, data);
          if (outcome !== "fallback") return outcome;
        }
        const linksToDisk = local === "save" && !target;
        const result = await downloadFile({
          data,
          
          filename: stub.name,
          localPath: linksToDisk ? stub.localFilePath : undefined,
          fileId: stub.id,
        });
        if (result.cancelled) return "cancelled";
        if (linksToDisk && result.savedPath)
          actions.updateHVHFileStub(stub.id, {
            localFilePath: stub.localFilePath ?? result.savedPath,
            isDirty: false,
          });
        return "saved";
      } catch (error) {
        return fail(error instanceof Error ? error.message : String(error));
      }
    },
    [actions, targetFor, isUnsaved, t],
  );

  const saveStoredFile = useCallback(
    (stub: HVHFileStub, file?: File, options?: SaveOptions) =>
      write(stub, file, "save", options),
    [write],
  );
  const saveLocalCopy = useCallback(
    (stub: HVHFileStub, file?: File, options?: SaveOptions) =>
      write(stub, file, "copy", options),
    [write],
  );

  return useMemo(
    () => ({ targetFor, isUnsaved, saveStoredFile, saveLocalCopy }),
    [targetFor, isUnsaved, saveStoredFile, saveLocalCopy],
  );
}
