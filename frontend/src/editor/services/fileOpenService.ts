import { invoke, isTauri } from "@tauri-apps/api/core";

export interface FileOpenService {
  getOpenedFiles(): Promise<string[]>;
  readFileAsArrayBuffer(
    filePath: string,
  ): Promise<{ fileName: string; arrayBuffer: ArrayBuffer } | null>;
  clearOpenedFiles(): Promise<void>;
  onFileOpened(callback: (filePath: string) => void): () => void; 
  openInNewWindow(paths?: string[]): Promise<void>;
  
  openFilesInNewWindow(fileIds: string[]): Promise<void>;
  
  popWindowFileIds(): Promise<string[]>;
}

class TauriFileOpenService implements FileOpenService {
  async getOpenedFiles(): Promise<string[]> {
    try {
      console.log("🔍 Calling invoke(pop_opened_files)...");
      const result = await invoke<string[]>("pop_opened_files");
      console.log("🔍 invoke(pop_opened_files) returned:", result);
      return result;
    } catch (error) {
      console.error("❌ Failed to get opened files:", error);
      return [];
    }
  }

  async readFileAsArrayBuffer(
    filePath: string,
  ): Promise<{ fileName: string; arrayBuffer: ArrayBuffer } | null> {
    try {
      const { readFile } = await import("@tauri-apps/plugin-fs");

      const fileData = await readFile(filePath);
      const fileName = filePath.split(/[\\/]/).pop() || "opened-file.pdf";

      const arrayBuffer =
        fileData.byteOffset === 0 &&
        fileData.byteLength === fileData.buffer.byteLength
          ? fileData.buffer
          : fileData.buffer.slice(
              fileData.byteOffset,
              fileData.byteOffset + fileData.byteLength,
            );

      return { fileName, arrayBuffer };
    } catch (error) {
      console.error("Failed to read file:", error);
      return null;
    }
  }

  async clearOpenedFiles(): Promise<void> {
    try {
      console.log("🔍 Calling invoke(clear_opened_files)...");
      await invoke("clear_opened_files");
      console.log("✅ Successfully cleared opened files");
    } catch (error) {
      console.error("❌ Failed to clear opened files:", error);
    }
  }

  async openInNewWindow(paths: string[] = []): Promise<void> {
    try {
      const label = await invoke<string>("open_in_new_window", { paths });
      console.log(`🪟 Spawned new window: ${label}`);
    } catch (error) {
      console.error("❌ Failed to open in new window:", error);
    }
  }

  async openFilesInNewWindow(fileIds: string[]): Promise<void> {
    try {
      const label = await invoke<string>("open_files_in_new_window", {
        fileIds,
      });
      console.log(`🪟 Spawned new window ${label} for stored files:`, fileIds);
    } catch (error) {
      console.error("❌ Failed to open files in new window:", error);
    }
  }

  async popWindowFileIds(): Promise<string[]> {
    try {
      return await invoke<string[]>("pop_window_file_ids");
    } catch (error) {
      console.error("❌ Failed to pop window file ids:", error);
      return [];
    }
  }

  onFileOpened(callback: (filePath: string) => void): () => void {
    let cleanup: (() => void) | null = null;
    let isCleanedUp = false;

    const setupEventListeners = async () => {
      try {
        
        if (isCleanedUp) {
          return;
        }

        if (isTauri()) {
          const { listen } = await import("@tauri-apps/api/event");

          if (isCleanedUp) {
            return;
          }

          const unlisten = await listen("file-opened", (event) => {
            console.log("📂 File open event received:", event.payload);
            callback(event.payload as string);
          });

          if (!isCleanedUp) {
            cleanup = () => {
              try {
                unlisten();
                console.log("✅ File event listeners cleaned up");
              } catch (error) {
                console.error("❌ Error during file event cleanup:", error);
              }
            };
          } else {
            
            try {
              unlisten();
            } catch (error) {
              console.error("❌ Error during immediate cleanup:", error);
            }
          }
        }
      } catch (error) {
        console.error("❌ Failed to setup file event listeners:", error);
      }
    };

    setupEventListeners();

    return () => {
      isCleanedUp = true;
      if (cleanup) {
        cleanup();
      }
    };
  }
}

class WebFileOpenService implements FileOpenService {
  async getOpenedFiles(): Promise<string[]> {
    
    return [];
  }

  async readFileAsArrayBuffer(
    _filePath: string,
  ): Promise<{ fileName: string; arrayBuffer: ArrayBuffer } | null> {
    
    return null;
  }

  async clearOpenedFiles(): Promise<void> {
    // In web mode, no file clearing needed
  }

  onFileOpened(_callback: (filePath: string) => void): () => void {
    
    console.log("ℹ️ Web mode: File event listeners not supported");
    return () => {
      // No-op cleanup for web mode
    };
  }

  async openInNewWindow(_paths: string[] = []): Promise<void> {
    // Multi-window isn't a thing in browser mode.
  }

  async openFilesInNewWindow(_fileIds: string[]): Promise<void> {
    // Multi-window isn't a thing in browser mode.
  }

  async popWindowFileIds(): Promise<string[]> {
    return [];
  }
}

export const fileOpenService: FileOpenService = isTauri()
  ? new TauriFileOpenService()
  : new WebFileOpenService();
