import type { IconName } from "@editor/ui/Icon";

export function useFileActionIcons(): {
  upload: IconName;
  download: IconName;
} {
  return {
    upload: "folder-open",
    download: "save",
  };
}
