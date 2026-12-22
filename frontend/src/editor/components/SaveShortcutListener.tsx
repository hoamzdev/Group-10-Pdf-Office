import { useSaveShortcut } from "@editor/hooks/useSaveShortcut";
import { useExitWarning } from "@editor/hooks/useExitWarning";
import { useNewWindowShortcut } from "@editor/hooks/useNewWindowShortcut";
import { useOpenWindowFiles } from "@editor/hooks/useOpenWindowFiles";
import { useDiskWatcher } from "@editor/hooks/useDiskWatcher";

export function SaveShortcutListener() {
  useSaveShortcut();
  useNewWindowShortcut();
  useOpenWindowFiles();
  useExitWarning();
  useDiskWatcher();
  return null;
}
