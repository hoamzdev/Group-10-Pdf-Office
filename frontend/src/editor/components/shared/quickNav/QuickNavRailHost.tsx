import { useTranslation } from "react-i18next";
import { useLocalProcessingOnly } from "@editor/hooks/useLocalProcessingOnly";
import { useLocation, useNavigate } from "react-router-dom";
import { QuickNavRailContainer } from "@editor/components/shared/quickNav/QuickNavRailContainer";
import type { QuickNavEntry } from "@editor/components/shared/quickNav/QuickNavRailBase";
import { useQuickNavHost } from "@editor/contexts/QuickNavHostContext";
import { requestReaderMode } from "@editor/utils/pendingReaderMode";
import {
  saveEditorReturnPath,
  takeEditorReturnPath,
} from "@editor/services/workbenchSession";
import { EDITOR_BASENAME } from "@editor/routes/editorBasename";
import { PORTAL_BASENAME } from "@editor/routes/portalBasename";
import { HAS_PORTAL } from "@editor/routes/hasPortal";
import { stripBasePath } from "@editor/constants/app";
import { canCreateProcessingFolders } from "@editor/hooks/useProcessingFolderCreation";
import { requestProcessingFolderCreation } from "@editor/utils/pendingProcessingFolderCreation";
import { useConnectedServer } from "@editor/hooks/useConnectedServer";

import { Icon } from "@editor/ui/Icon";
const SIZE = "1.125rem";

const ACCOUNT_ANCHOR = "account";

export function QuickNavRailHost() {
  const { t } = useTranslation();
  const localOnly = useLocalProcessingOnly();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const host = useQuickNavHost();

  const connectedServer = useConnectedServer();

  const appMounted = Boolean(host?.appMounted);

  const path = stripBasePath(pathname);
  const inSettings = path.startsWith("/settings");
  const inPortal = path.startsWith(PORTAL_BASENAME);
  
  const inEditor = !inPortal && !inSettings;

  const returnHome = () => {
    const reset = host?.actions.current?.goToDefaultState;
    if (reset) reset();
    else navigate(inPortal ? PORTAL_BASENAME : EDITOR_BASENAME);
  };

  const goToStartupView = () => {
    const start = host?.actions.current?.goToStartupView;
    if (start) start();
    else returnHome();
  };

  const guarded = (leave: () => void) => {
    const guard = host?.actions.current?.requestNavigation;
    if (guard) guard(leave);
    else leave();
  };

  const go = (to: string) => guarded(() => navigate(to));

  const reader: QuickNavEntry = {
    id: "reader",
    label: t("quickNav.reader", "Reader"),
    icon: <Icon name="book-open" size={SIZE} />,

    current: inEditor && Boolean(host?.readerMode),
    
    onClick: () => {
      const setMode = host?.actions.current?.setReaderMode;
      if (setMode) {
        setMode(!host?.readerMode);
        return;
      }
      requestReaderMode();
      go(EDITOR_BASENAME);
    },
  };

  const editor: QuickNavEntry = {
    id: "editor",
    label: t("quickNav.editor", "Editor"),
    icon: <Icon name="pencil" size={SIZE} />,

    current:
      inEditor &&
      !host?.fileLibrary &&
      !host?.readerMode &&
      path !== "/shared-sign",
    onClick: () => {
      if (inEditor) {
        returnHome();
        return;
      }
      
      navigate(takeEditorReturnPath() ?? EDITOR_BASENAME);
    },
  };

  const processor: QuickNavEntry = {
    id: "processor",
    label: t("quickNav.processor", "Processor"),
    icon: <Icon name="cpu" size={SIZE} />,
    current: inPortal,
    disabled:
      HAS_PORTAL && !inPortal && !host?.portalAccess && !host?.isAnonymous,
    reason:
      HAS_PORTAL && !inPortal && !host?.portalAccess && !host?.isAnonymous
        ? t("quickNav.noProcessorAccess", "Ask an admin for processor access")
        : undefined,
    onClick: () => {
      if (inPortal) {
        returnHome();
        return;
      }
      if (inEditor) saveEditorReturnPath();
      go(PORTAL_BASENAME);
    },
  };

  const surfaces: QuickNavEntry[] = [
    reader,
    editor,
    ...(HAS_PORTAL && !localOnly ? [processor] : []),
  ];

  const within: QuickNavEntry[] = [
    {
      id: "files",
      label: t("fileSidebar.myFiles", "File library"),
      icon: <Icon name="folder" size={SIZE} />,
      current: Boolean(host?.fileLibrary),
      testId: "my-files-button",

      onClick: () => {
        const show = host?.actions.current?.showFileLibrary;

        if (show) show();
        else go("/files");
      },
    },
    ...(canCreateProcessingFolders && !localOnly
      ? [
          {
            id: "createProcessingFolder",
            label: t("processingFolders.setup.title"),
            icon: <Icon name="folder-plus" size={SIZE} />,
            disabled: !connectedServer,
            reason: connectedServer
              ? undefined
              : t("quickNav.signInToUse", "Sign in to use this"),
            onClick: () => {
              const open = host?.actions.current?.createProcessingFolder;
              if (open) open();
              else
                guarded(() => {
                  requestProcessingFolderCreation();
                  navigate(EDITOR_BASENAME);
                });
            },
          },
        ]
      : []),
  ];

  const openAccount = () => {
    const target = "/settings/general";
    if (inSettings) {
      navigate(target, { replace: true });
      return;
    }
    go(target);
  };

  if (!appMounted || host?.chromeless) return null;

  return (
    <QuickNavRailContainer
      groups={[surfaces, within]}
      onReturnHome={() => guarded(goToStartupView)}
      identity={host?.identity ?? null}
      onOpenAccount={openAccount}
      
      accountActive={inSettings}
      onInvite={
        
        HAS_PORTAL && host?.portalAccess
          ? () => go(`${PORTAL_BASENAME}/users`)
          : undefined
      }
      onToggleNotifications={() =>
        host?.actions.current?.toggleNotifications?.()
      }
      notificationsOpen={host?.notificationsOpen}
    />
  );
}
