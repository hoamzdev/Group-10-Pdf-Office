import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";

import { Icon } from "@editor/ui/Icon";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Tooltip as AppTooltip } from "@editor/components/shared/Tooltip";
import { useWorkbenchBar } from "@editor/contexts/WorkbenchBarContext";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useNavigationGuard } from "@editor/contexts/NavigationContext";
import {
  useAllFiles,
  useFileManagement,
} from "@editor/contexts/file/fileHooks";
import "@editor/components/viewer/readerRail/ReaderRail.css";

const SIZE = "1.125rem";

interface RailItem {
  
  id: string;
  icon: React.ReactNode;
}

const RAIL_GROUPS: readonly (readonly RailItem[])[] = [
  [
    {
      id: "viewer-toggle-bookmarks",
      icon: <Icon name="bookmark" size={SIZE} />,
    },
    {
      id: "viewer-toggle-sidebar",
      icon: <Icon name="rows-2" size={SIZE} />,
    },
    {
      id: "viewer-search",
      icon: <Icon name="search" size={SIZE} />,
    },
  ],
  [
    {
      id: "viewer-rotate-left",
      icon: <Icon name="rotate-ccw" size={SIZE} />,
    },
    {
      id: "viewer-rotate-right",
      icon: <Icon name="rotate-cw" size={SIZE} />,
    },
  ],
];

export function ReaderRail() {
  const { t } = useTranslation();
  const { buttons, actions } = useWorkbenchBar();
  const { activeFileId } = useViewer();
  const { removeFiles } = useFileManagement();
  const { requestNavigation } = useNavigationGuard();
  const { fileIds } = useAllFiles();

  const openFileId = useMemo(
    () => fileIds.find((id) => (id as string) === activeFileId) ?? null,
    [fileIds, activeFileId],
  );

  const closeDocument = useCallback(() => {
    if (!openFileId) return;
    requestNavigation(() => {
      void removeFiles([openFileId], false);
    });
  }, [openFileId, removeFiles, requestNavigation]);

  const labels: Record<string, string> = useMemo(
    () => ({
      "viewer-toggle-bookmarks": t("reader.rail.bookmarks", "Bookmarks"),
      "viewer-toggle-sidebar": t("reader.rail.thumbnails", "Pages"),
      "viewer-search": t("reader.rail.search", "Find in document"),
      "viewer-rotate-left": t("reader.rail.rotateLeft", "Rotate left"),
      "viewer-rotate-right": t("reader.rail.rotateRight", "Rotate right"),
    }),
    [t],
  );

  const closeLabel = t("reader.rail.close", "Close document");

  const registered = useMemo(
    () => new Map(buttons.map((button) => [button.id, button])),
    [buttons],
  );

  return (
    <nav
      className="reader-rail"
      aria-label={t("reader.rail.label", "Reading tools")}
    >
      {/* The document-level controls lead the rail; the groups below act on how it
          is read. */}
      <div className="reader-rail__group">
        <AppTooltip content={closeLabel} position="left" arrow delay={0}>
          <ActionIcon
            variant="tertiary"
            size="md"
            shape="circle"
            aria-label={closeLabel}
            onClick={closeDocument}
          >
            <Icon name="x" size={SIZE} />
          </ActionIcon>
        </AppTooltip>
        <div className="reader-rail__divider" />
      </div>
      {RAIL_GROUPS.map((group, index) => (
        <div className="reader-rail__group" key={group[0].id}>
          {index > 0 && <div className="reader-rail__divider" />}
          {group.map((item) => {
            const label = labels[item.id] ?? item.id;
            const button = registered.get(item.id);
            const action = button ? actions[button.id] : undefined;

            if (button?.render) {
              return (
                <div className="reader-rail__item" key={item.id}>
                  {button.render({
                    id: button.id,
                    disabled: Boolean(button.disabled),
                    allButtonsDisabled: false,
                    action,
                    triggerAction: () => action?.(),
                    active: Boolean(button.active),
                  })}
                </div>
              );
            }

            return (
              <AppTooltip
                key={item.id}
                content={label}
                position="left"
                arrow
                
                delay={0}
              >
                <ActionIcon
                  variant={button?.active ? "primary" : "tertiary"}
                  size="md"
                  shape="circle"
                  aria-label={label}
                  aria-pressed={button?.active}
                  
                  disabled={!action || Boolean(button?.disabled)}
                  onClick={() => action?.()}
                >
                  {item.icon}
                </ActionIcon>
              </AppTooltip>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export default ReaderRail;
