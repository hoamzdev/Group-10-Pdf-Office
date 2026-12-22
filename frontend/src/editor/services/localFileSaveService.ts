import type {
  SaveResult,
  MultiFileSaveResult,
} from "@editor/services/localFileSaveService.core";
import i18n from "i18next";
import { invoke } from "@tauri-apps/api/core";
import { beginSelfWrite, endSelfWrite } from "@editor/services/diskFileSync";
export type { SaveResult, MultiFileSaveResult };

export async function saveToLocalPath(
  data: Blob | File,
  filePath: string,
): Promise<SaveResult> {

  beginSelfWrite(filePath);
  try {
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    const bytes = new Uint8Array(await data.arrayBuffer());

    const locked = await invoke<boolean>("holds_writable_lock", {
      path: filePath,
    });
    const wroteThroughLock =
      locked &&
      (await invoke<boolean>("write_locked_file", bytes, {
        headers: { path: encodeURIComponent(filePath) },
      }));
    if (!wroteThroughLock) await writeFile(filePath, bytes);
    return { success: true };
  } catch (error) {
    endSelfWrite(filePath);
    const message = error instanceof Error ? error.message : String(error);
    console.error("[LocalFileSave] Failed to save:", message);
    return { success: false, error: message };
  }
}

export async function showSaveDialog(
  defaultFilename: string,
  defaultDirectory?: string,
): Promise<string | null> {
  try {
    const { save } = await import("@tauri-apps/plugin-dialog");

    const ext = defaultFilename.split(".").pop()?.toLowerCase() ?? "";
    const filters = ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : [];

    const selectedPath = await save({
      defaultPath: defaultDirectory
        ? `${defaultDirectory}/${defaultFilename}`
        : defaultFilename,
      filters,
      title: i18n.t("workbenchBar.saveAs", "Save As"),
    });

    return selectedPath;
  } catch (error) {
    console.error("[SaveDialog] Failed to show dialog:", error);
    return null;
  }
}

export async function saveMultipleFilesWithPrompt(
  files: (Blob | File)[],
  defaultDirectory?: string,
): Promise<MultiFileSaveResult> {
  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    const { join } = await import("@tauri-apps/api/path");

    const selectedFolder = await open({
      directory: true,
      multiple: false,
      defaultPath: defaultDirectory,
      title: i18n.t("desktop.fileSave.saveFilesTitle", "Save {{count}} files", {
        count: files.length,
      }),
    });

    if (!selectedFolder) {
      return { success: false, savedCount: 0, cancelledByUser: true };
    }

    let savedCount = 0;
    const errors: string[] = [];

    for (const file of files) {
      try {
        const fileName =
          file instanceof File ? file.name : `output_${savedCount + 1}.pdf`;
        const filePath = await join(selectedFolder, fileName);
        const arrayBuffer = await file.arrayBuffer();
        await writeFile(filePath, new Uint8Array(arrayBuffer));
        savedCount++;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${file instanceof File ? file.name : "file"}: ${message}`);
      }
    }

    if (savedCount === files.length) {
      return { success: true, savedCount };
    } else if (savedCount > 0) {
      return {
        success: false,
        savedCount,
        error: `Saved ${savedCount}/${files.length} files. Errors: ${errors.join(", ")}`,
      };
    } else {
      return {
        success: false,
        savedCount: 0,
        error: `Failed to save files: ${errors.join(", ")}`,
      };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[LocalFileSave] Failed to save multiple files:", message);
    return { success: false, savedCount: 0, error: message };
  }
}
