import React, {
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
  forwardRef,
  type RefCallback,
} from "react";
import { Loader, Tooltip } from "@mantine/core";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { NavSurface } from "@editor/ui/NavSurface";
import { Button } from "@editor/ui/Button";
import { Icon, type IconName } from "@editor/ui/Icon";
import { useTranslation } from "react-i18next";
import { useFileState, useFileActions } from "@editor/contexts/file/fileHooks";
import {
  useNavigationState,
  useNavigationActions,
  useNavigationGuard,
} from "@editor/contexts/NavigationContext";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useFileHandler } from "@editor/hooks/useFileHandler";
import { openFilesFromDisk } from "@editor/services/openFilesFromDisk";
import { NavFooter } from "@editor/components/shared/navFooter/NavFooter";
import {
  useIndexedDB,
  useIndexedDBRevision,
} from "@editor/contexts/IndexedDBContext";
import { SidebarHeader } from "@editor/components/shared/SidebarHeader";
import type { HVHFileStub } from "@editor/types/fileContext";
import type { FileId } from "@editor/types/file";
import { FileItem } from "@editor/components/shared/FileSidebarFileItem";
import { useLabelName } from "@editor/data/labelDisplay";
import {
  FileSidebarGroupControls,
  useFileSidebarGroups,
  type FileSidebarGroup,
} from "@editor/components/shared/fileSidebarGrouping";
import { VersionHistoryModal } from "@editor/components/filesPage/VersionHistoryModal";
import { DeleteFilesDialog } from "@editor/components/filesPage/DeleteFilesDialog";
import { ClearRecentsDialog } from "@editor/components/shared/ClearRecentsDialog";
import { RenameFileDialog } from "@editor/components/shared/RenameFileDialog";
import { duplicateStoredFile } from "@editor/utils/duplicateFile";
import {
  deleteServerFile,
  type DeleteScope,
} from "@editor/services/serverStorageDelete";
import { fileStorage, onRecordUnreadable } from "@editor/services/fileStorage";
import { renameStoredFile } from "@editor/services/renameStoredFile";
import { downloadFileWithPolicy } from "@editor/services/exportWithPolicy";
import { useOpenInNewWindow } from "@editor/extensions/openInNewWindow";
import { openSuperSearch } from "@editor/components/shared/superSearch/openSuperSearch";
import { alert } from "@editor/components/toast";
import { useBulkAddProgress } from "@editor/services/bulkAddProgress";
import { useIsScrolled } from "@editor/hooks/useIsScrolled";
import { usePolicyFileBadges } from "@editor/hooks/usePolicyFileBadges";
import { useCoalescedCallback } from "@editor/hooks/useCoalescedCallback";
import { FolderTreeSidebar } from "@editor/components/filesPage/FolderTreeSidebar";
import { useFilesPage } from "@editor/contexts/FilesPageContext";
import type { FolderId, FolderRecord } from "@editor/types/folder";
import { useToolEligibleFileIds } from "@editor/contexts/ToolFileEligibilityContext";
import { useWorkbenchFileDrop } from "@editor/components/layout/useWorkbenchFileDrop";
import "@editor/components/shared/FileSidebar.css";

const SIDEBAR_WIDTH = "var(--sidebar-w)";

const NO_POLICIES: never[] = [];

const BULK_ADD_INDICATOR_MIN = 8;

export interface FileSidebarProps {
  onOpenSettings?: () => void;
  
  accountHoisted?: boolean;
  
  onUploadFiles?: (files: File[]) => void | Promise<void>;
  
  onRegisterOpenFromComputer?: (open: (() => void) | null) => void;
  
  width?: number | null;
  
  extraActions?: Array<{
    icon: React.ReactNode;
    label: string;
    onClick: () => void;
    disabled?: boolean;
    disabledTooltip?: string;
    testId?: string;
    render?: () => React.ReactNode;
  }>;
}

function BulkAddProgressRow() {
  const { t } = useTranslation();
  const bulkAdd = useBulkAddProgress();
  if (bulkAdd.total < BULK_ADD_INDICATOR_MIN || bulkAdd.done >= bulkAdd.total) {
    return null;
  }
  return (
    <div className="file-sidebar-bulk-add" role="status" aria-live="polite">
      <div className="file-sidebar-bulk-add-label">
        <span>{t("fileSidebar.addingFiles", "Adding files…")}</span>
        <span className="file-sidebar-bulk-add-count">
          {bulkAdd.done}/{bulkAdd.total}
        </span>
      </div>
      <div className="file-sidebar-bulk-add-track">
        <div
          className="file-sidebar-bulk-add-bar"
          style={{
            width: `${Math.round((bulkAdd.done / bulkAdd.total) * 100)}%`,
          }}
        />
      </div>
    </div>
  );
}

function FolderTreeSection() {
  const filesPage = useFilesPage();
  return (
    <div className="file-sidebar-folders-section sidebar-content-fade">
      <FolderTreeSidebar
        fileCounts={filesPage.fileCountsByFolder}
        onRequestNewFolder={filesPage.openNewFolderDialog}
        onRenameFolder={(folder: FolderRecord) =>
          filesPage.openRenameFolderDialog(folder)
        }
        onDeleteFolder={filesPage.promptDeleteFolder}
        onMoveFilesIntoFolder={async (
          targetId: FolderId | null,
          fileIds: FileId[],
        ) => {
          if (fileIds.length === 0) return;
          await filesPage.moveFilesTo(fileIds, targetId);
        }}
      />
    </div>
  );
}

type SidebarAction = NonNullable<FileSidebarProps["extraActions"]>[number];

function SidebarActionRow({ action }: { action: SidebarAction }) {
  if (action.render) return <>{action.render()}</>;
  const explainsDisabled = Boolean(action.disabled && action.disabledTooltip);
  return (
    <Tooltip
      label={action.disabledTooltip ?? action.label}
      position="right"
      withinPortal
      multiline={explainsDisabled}
      w={explainsDisabled ? 220 : undefined}
      
      disabled={!explainsDisabled}
    >
      <div
        className={`file-sidebar-action-row${action.disabled ? " disabled" : ""}`}
        data-testid={action.testId}
        onClick={() => {
          if (action.disabled) return;
          action.onClick();
        }}
        role="button"
        tabIndex={action.disabled ? -1 : 0}
        aria-disabled={action.disabled}
        aria-label={action.label}
        onKeyDown={(e) => {
          if (action.disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            action.onClick();
          }
        }}
      >
        <span className="file-sidebar-action-icon">{action.icon}</span>
        <span className="file-sidebar-action-label sidebar-content-fade">
          {action.label}
        </span>
      </div>
    </Tooltip>
  );
}

function ClearRecentsButton({
  onClick,
  className,
}: {
  onClick: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <ActionIcon
      variant="quiet"
      className={`file-sidebar-section-btn${className ? ` ${className}` : ""}`}
      onClick={onClick}
      title={t("fileSidebar.clearRecents.button", "Clear recents")}
      aria-label={t("fileSidebar.clearRecents.button", "Clear recents")}
      data-testid="file-sidebar-clear-recents"
    >
      <Icon name="trash" size={"1rem"} />
    </ActionIcon>
  );
}

interface LibraryHeaderProps {
  stubs: HVHFileStub[];
  scrolled: boolean;
  onOpenFilesPage: () => void;
  
  onClearRecents?: () => void;
}

function LibraryHeader({
  stubs,
  scrolled,
  onOpenFilesPage,
  onClearRecents,
}: LibraryHeaderProps) {
  const { t } = useTranslation();
  return (
    <div
      className="file-sidebar-section-header"
      data-scrolled={scrolled || undefined}
    >
      <span className="file-sidebar-section-label">
        {t("fileSidebar.library", "PDF Library")}
      </span>
      <FileSidebarGroupControls stubs={stubs} />
      <ActionIcon
        variant="quiet"
        className="file-sidebar-section-btn file-sidebar-section-btn-external"
        onClick={onOpenFilesPage}
        title={t("fileSidebar.openFileManager", "Browse all files & folders")}
        aria-label={t(
          "fileSidebar.openFileManager",
          "Browse all files & folders",
        )}
        data-testid="open-files-page"
      >
        <Icon name="maximize-2" size={"1rem"} />
      </ActionIcon>
      <ActionIcon
        variant="quiet"
        className="file-sidebar-section-btn file-sidebar-section-btn-search"
        onClick={() => openSuperSearch(["files"])}
        title={t("fileSidebar.searchFiles", "Search files")}
        aria-label={t("fileSidebar.searchFiles", "Search files")}
        data-testid="file-sidebar-search"
      >
        <Icon name="search" size={"1rem"} />
      </ActionIcon>
      {onClearRecents && <ClearRecentsButton onClick={onClearRecents} />}
    </div>
  );
}

interface FileGroupSymbolProps {
  icon?: IconName;
  color?: string;
  isOpen: boolean;
}

function FileGroupSymbol({ icon, color, isOpen }: FileGroupSymbolProps) {
  return (
    <span
      className="file-sidebar-group-symbol"
      data-has-icon={!!icon}
      aria-hidden="true"
    >
      {icon && (
        <Icon
          name={icon}
          size="1.05rem"
          className="file-sidebar-group-icon"
          style={color ? { color } : undefined}
        />
      )}
      <Icon
        name={isOpen ? "chevron-down" : "chevron-right"}
        size="1.1rem"
        className="file-sidebar-group-disclosure"
      />
    </span>
  );
}

type RenderFileRow = (stub: HVHFileStub) => React.ReactNode;

interface FileGroupProps {
  group: FileSidebarGroup;
  isOpen: boolean;
  onToggle: () => void;
  renderFileRow: RenderFileRow;
  
  action?: React.ReactNode;
}

function FileGroup({
  group,
  isOpen,
  onToggle,
  renderFileRow,
  action,
}: FileGroupProps) {
  return (
    <div className="file-sidebar-group">
      <div className="file-sidebar-group-header-row">
        <Button
          variant="quiet"
          fullWidth
          justify="between"
          className="file-sidebar-group-header"
          onClick={onToggle}
          aria-expanded={isOpen}
          leftSection={
            <FileGroupSymbol
              icon={group.icon}
              color={group.color}
              isOpen={isOpen}
            />
          }
          rightSection={
            <span className="file-sidebar-group-count">
              {group.stubs.length}
            </span>
          }
        >
          <span className="file-sidebar-group-label">{group.label}</span>
        </Button>
        {action}
      </div>
      <div className="file-sidebar-group-items">
        {isOpen && group.stubs.map(renderFileRow)}
      </div>
    </div>
  );
}

interface GroupedFileListProps {
  groups: FileSidebarGroup[];
  
  groupOpen: Record<string, boolean>;
  onGroupOpenChange: (id: string, open: boolean) => void;
  renderFileRow: RenderFileRow;
  total: number;
  onViewAll: () => void;
  
  onClearRecents?: () => void;
}

function GroupedFileList({
  groups,
  groupOpen,
  onGroupOpenChange,
  renderFileRow,
  total,
  onViewAll,
  onClearRecents,
}: GroupedFileListProps) {
  const { t } = useTranslation();
  return (
    <>
      {groups.map((group) => {
        const isOpen = groupOpen[group.id] ?? group.defaultExpanded;
        return (
          <FileGroup
            key={group.id}
            group={group}
            isOpen={isOpen}
            onToggle={() => onGroupOpenChange(group.id, !isOpen)}
            renderFileRow={renderFileRow}
            action={
              group.id === "recent" && onClearRecents ? (
                <ClearRecentsButton
                  onClick={onClearRecents}
                  className="file-sidebar-group-action"
                />
              ) : undefined
            }
          />
        );
      })}
      <Button
        variant="quiet"
        fullWidth
        justify="between"
        className="file-sidebar-view-all"
        onClick={onViewAll}
        rightSection={<Icon name="chevron-right" size={"1rem"} />}
      >
        {t("fileSidebar.viewAll", "View all {{count}} files", {
          count: total,
        })}
      </Button>
    </>
  );
}

interface LibraryFileListProps extends Omit<
  GroupedFileListProps,
  "groups" | "total" | "onViewAll"
> {
  loaded: boolean;
  stubs: HVHFileStub[];
  groups: FileSidebarGroup[] | null;
  scrollRef: RefCallback<HTMLElement>;
  onOpenFilesPage: () => void;
}

function LibraryFileList({
  loaded,
  stubs,
  groups,
  scrollRef,
  onOpenFilesPage,
  ...grouping
}: LibraryFileListProps) {
  const { t } = useTranslation();
  if (!loaded) {
    return (
      <div className="file-sidebar-loading">
        <Loader size="sm" color="var(--c-text-subtle)" />
      </div>
    );
  }
  if (stubs.length === 0) {
    return (
      <div className="file-sidebar-empty">
        <p className="file-sidebar-empty-text">
          {t("fileSidebar.noFiles", "No files yet")}
        </p>
        <p className="file-sidebar-empty-hint">
          {t("fileSidebar.dropHint", "Open files to get started")}
        </p>
      </div>
    );
  }
  return (
    <div className="file-sidebar-file-list" ref={scrollRef}>
      {groups ? (
        <GroupedFileList
          groups={groups}
          total={stubs.length}
          onViewAll={onOpenFilesPage}
          {...grouping}
        />
      ) : (
        stubs.map(grouping.renderFileRow)
      )}
    </div>
  );
}

type FileLibrarySectionProps = Omit<LibraryFileListProps, "scrollRef">;

function FileLibrarySection(list: FileLibrarySectionProps) {
  const { scrolled, scrollRef } = useIsScrolled();
  return (
    <div className="file-sidebar-files-section sidebar-content-fade">
      <LibraryHeader
        stubs={list.stubs}
        scrolled={scrolled}
        onOpenFilesPage={list.onOpenFilesPage}
        onClearRecents={list.groups ? undefined : list.onClearRecents}
      />
      <BulkAddProgressRow />
      <LibraryFileList scrollRef={scrollRef} {...list} />
    </div>
  );
}

const FileSidebar = forwardRef<HTMLDivElement, FileSidebarProps>(
  function FileSidebar(
    {
      onOpenSettings,
      accountHoisted = false,
      onUploadFiles,
      onRegisterOpenFromComputer,
      extraActions,
      width,
    },
    ref,
  ) {
    const { t } = useTranslation();
    const labelName = useLabelName();

    const classificationEnabled = false;
    const nativeFileInputRef = useRef<HTMLInputElement>(null);
    
    const [pendingViewFileId, setPendingViewFileId] = useState<string | null>(
      null,
    );

    const { state } = useFileState();
    const { actions: fileActions } = useFileActions();
    const { actions: navActions } = useNavigationActions();
    const { workbench: currentWorkbench } = useNavigationState();
    const policyFileBadges = usePolicyFileBadges();
    
    const staysOnAdd = currentWorkbench === "pageEditor";
    const { requestNavigation } = useNavigationGuard();
    const { activeFileId, setActiveFileId } = useViewer();
    const { addFiles } = useFileHandler();
    const indexedDB = useIndexedDB();

    const displayName: string | null = t("settings.title", "Settings");
    const profilePictureUrl: string | null = null;

    const [allFileStubs, setAllFileStubs] = useState<HVHFileStub[]>([]);
    
    const [lostFileIds, setLostFileIds] = useState<ReadonlySet<string>>(
      () => new Set(),
    );
    useEffect(
      () =>
        onRecordUnreadable((fileId) =>
          setLostFileIds((prev) => new Set(prev).add(fileId)),
        ),
      [],
    );
    const [stubsLoaded, setStubsLoaded] = useState(false);
    const [ingestsInFlight, setIngestsInFlight] = useState(0);
    const trackIngest = useCallback(async (ingest: () => Promise<void>) => {
      setIngestsInFlight((n) => n + 1);
      try {
        await ingest();
      } finally {
        setIngestsInFlight((n) => n - 1);
      }
    }, []);
    const [versionHistoryTarget, setVersionHistoryTarget] =
      useState<HVHFileStub | null>(null);

    const [deleteTarget, setDeleteTarget] = useState<HVHFileStub | null>(null);
    
    const [clearTargets, setClearTargets] = useState<HVHFileStub[] | null>(
      null,
    );
    const [renameTarget, setRenameTarget] = useState<HVHFileStub | null>(null);

    const stubsGenRef = useRef(0);
    const refreshStubs = useCallback(async () => {
      const gen = ++stubsGenRef.current;

      let stubs: HVHFileStub[] = [];
      try {
        stubs = await indexedDB.loadLeafMetadata();
      } catch (error) {

        console.error("Failed to read the file library from storage:", error);
      }
      if (gen !== stubsGenRef.current) return;

      try {
        const idbIds = new Set(stubs.map((s) => s.id as string));

        const pendingStubs = state.files.ids
          .map((id) => state.files.byId[id])
          .filter(
            (stub): stub is NonNullable<typeof stub> =>
              !!stub && stub.isLeaf !== false && !idbIds.has(stub.id as string),
          );

        const allStubs = [...stubs, ...pendingStubs];
        
        const superseded = new Set(
          allStubs.map((s) => s.parentFileId as string | undefined),
        );
        const currentStubs = allStubs.filter(
          (s) => !superseded.has(s.id as string),
        );
        setAllFileStubs(
          currentStubs.sort(
            (a, b) => (b.lastModified ?? 0) - (a.lastModified ?? 0),
          ),
        );
      } finally {
        if (gen === stubsGenRef.current) setStubsLoaded(true);
      }
    }, [indexedDB, state.files.ids, state.files.byId]);

    const indexedDBRevision = useIndexedDBRevision();
    useCoalescedCallback(refreshStubs, indexedDBRevision);

    useEffect(() => {
      return () => {
        stubsGenRef.current++;
      };
    }, []);

    const handleSidebarDelete = useCallback(
      async (fileId: FileId) => {
        const stub = allFileStubs.find((s) => s.id === fileId);
        const hasCloud =
          !!stub &&
          typeof stub.remoteStorageId === "number" &&
          stub.remoteOwnedByCurrentUser === true;
        if (hasCloud && stub) {
          setDeleteTarget(stub);
          return;
        }
        
        const orphans = await fileStorage.orphanedAncestorIds([fileId]);
        await fileActions.removeFiles([fileId, ...orphans], true);
        await refreshStubs();
      },
      [allFileStubs, fileActions, refreshStubs],
    );

    const handleConfirmSidebarDelete = useCallback(
      async (scope: DeleteScope) => {
        const stub = deleteTarget;
        if (!stub) return;
        if (
          (scope === "cloud" || scope === "everywhere") &&
          typeof stub.remoteStorageId === "number" &&
          stub.remoteOwnedByCurrentUser === true
        ) {
          await deleteServerFile(stub.remoteStorageId);
        }
        if (scope === "device" || scope === "everywhere") {
          const orphans = await fileStorage.orphanedAncestorIds([stub.id]);
          await fileActions.removeFiles([stub.id, ...orphans], true);
        } else if (scope === "cloud") {

          const cleared = {
            remoteStorageId: undefined,
            remoteStorageUpdatedAt: undefined,
            remoteOwnedByCurrentUser: undefined,
            remoteSharedViaLink: false,
            remoteHasShareLinks: undefined,
          };
          fileActions.updateHVHFileStub(stub.id, cleared);
          await fileStorage.updateFileMetadata(stub.id, cleared);
        }
        setDeleteTarget(null);
        await refreshStubs();
      },
      [deleteTarget, fileActions, refreshStubs],
    );

    const handleVersionHistory = useCallback(
      (fileId: FileId) => {
        const stub = allFileStubs.find((s) => s.id === fileId);
        if (stub) setVersionHistoryTarget(stub);
      },
      [allFileStubs],
    );

    const warnDataUnavailable = useCallback(() => {
      alert({
        alertType: "warning",
        title: t("fileSidebar.dataLostTitle", "File data is unavailable"),
        body: t(
          "fileSidebar.dataLostBody",
          "Couldn't find this file's contents. Add it again to keep working with it.",
        ),
        expandable: false,
        durationMs: 6000,
      });
    }, [t]);

    const handleDownload = useCallback(
      async (fileId: FileId) => {
        const stub = allFileStubs.find((s) => s.id === fileId);
        const file = await fileStorage.getHVHFile(fileId);
        if (!file) {
          warnDataUnavailable();
          return;
        }
        try {
          await downloadFileWithPolicy({
            data: file,
            filename: stub?.name ?? file.name,
            fileId: fileId,
          });
        } catch (error) {
          console.error("[FileSidebar] Download failed:", error);
          alert({
            alertType: "error",
            title: t("fileSidebar.downloadFailed", "Download failed"),
            body: error instanceof Error ? error.message : String(error),
            expandable: false,
          });
        }
      },
      [allFileStubs, warnDataUnavailable, t],
    );

    const handleDuplicate = useCallback(
      async (fileId: FileId) => {
        const stub = allFileStubs.find((s) => s.id === fileId);
        if (!stub) return;
        try {
          const copyId = await duplicateStoredFile(
            stub,
            allFileStubs.map((s) => s.name),
            addFiles,
          );
          if (!copyId) {
            warnDataUnavailable();
            return;
          }
          await refreshStubs();
        } catch (error) {
          console.error("[FileSidebar] Duplicate failed:", error);
          alert({
            alertType: "error",
            title: t("fileSidebar.duplicateFailed", "Could not duplicate file"),
            body: error instanceof Error ? error.message : String(error),
            expandable: false,
          });
        }
      },
      [allFileStubs, addFiles, refreshStubs, warnDataUnavailable, t],
    );

    const handleRename = useCallback(
      (fileId: FileId) => {
        const stub = allFileStubs.find((s) => s.id === fileId);
        if (stub) setRenameTarget(stub);
      },
      [allFileStubs],
    );

    const handleConfirmRename = useCallback(
      async (name: string) => {
        const stub = renameTarget;
        if (!stub) return;
        const saved = await renameStoredFile(
          stub,
          name,
          fileActions.updateHVHFileStub,
        );
        if (!saved) {
          throw new Error(
            t("fileSidebar.rename.error", "Could not rename the file."),
          );
        }
        setRenameTarget(null);
        await refreshStubs();
      },
      [renameTarget, fileActions, refreshStubs, t],
    );

    const { canOpenInNewWindow, openInNewWindow } = useOpenInNewWindow();
    const handleOpenInNewWindow = useCallback(
      (fileId: FileId) => {
        const stub = allFileStubs.find((s) => s.id === fileId);
        if (stub) openInNewWindow(stub);
      },
      [allFileStubs, openInNewWindow],
    );

    useEffect(() => {
      if (!pendingViewFileId) return;
      const isInWorkbench = state.files.ids.some(
        (id) => (id as string) === pendingViewFileId,
      );
      if (isInWorkbench) {
        setPendingViewFileId(null);
        setActiveFileId(pendingViewFileId);
        navActions.setWorkbench("viewer");
      }
    }, [pendingViewFileId, state.files.ids, setActiveFileId, navActions]);

    const fileGroups = useFileSidebarGroups(allFileStubs);
    const workbenchIds = useMemo(
      () => new Set(state.files.ids.map((id) => id as string)),
      [state.files.ids],
    );

    const lineageCounts = useMemo(() => {
      const counts = new Map<string, number>();
      for (const s of allFileStubs) {
        const k = s.originalFileId ?? s.id;
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
      return counts;
    }, [allFileStubs]);
    
    const clearableStubs = useMemo(
      () => allFileStubs.filter((s) => s.folderId == null),
      [allFileStubs],
    );
    const openClearTargetIds = useMemo(() => {
      const open = new Set(state.files.ids.map(String));
      return new Set(
        (clearTargets ?? []).filter((s) => open.has(s.id)).map((s) => s.id),
      );
    }, [clearTargets, state.files.ids]);
    const handleConfirmClearRecents = useCallback(
      async (skipOpen: boolean) => {
        const removed = await fileActions.clearRecentFiles(
          (clearTargets ?? []).map((s) => s.id),
          skipOpen ? new Set(state.files.ids.map(String)) : undefined,
        );

        if (activeFileId && removed.includes(activeFileId as FileId)) {
          navActions.setHasUnsavedChanges(false);
        }
        await refreshStubs();
      },
      [
        clearTargets,
        state.files.ids,
        fileActions,
        refreshStubs,
        activeFileId,
        navActions,
      ],
    );

    const [groupOpen, setGroupOpen] = useState<Record<string, boolean>>({});
    const setGroupOpenState = useCallback(
      (id: string, open: boolean) =>
        setGroupOpen((prev) => ({ ...prev, [id]: open })),
      [],
    );

    const viewedWorkbenchId =
      currentWorkbench === "viewer" ? activeFileId : null;

    const openInViewer = useCallback(
      async (stub: HVHFileStub) => {
        
        const performSwitch = async () => {
          const alreadyInWorkbench = state.files.ids.some(
            (id) => (id as string) === (stub.id as string),
          );

          if (!alreadyInWorkbench) {
            
            if (state.files.ids.length > 0 && currentWorkbench === "viewer") {
              navActions.setWorkbench("fileEditor");
            }
            await fileActions.addHVHFileStubs([stub], {
              selectFiles: true,
            });
          }

          setPendingViewFileId(stub.id);
        };

        if (currentWorkbench === "viewer" && viewedWorkbenchId) {
          requestNavigation(() => {
            void performSwitch();
          });
        } else {
          await performSwitch();
        }
      },
      [
        viewedWorkbenchId,
        state.files.ids,
        fileActions,
        navActions,
        currentWorkbench,
        setPendingViewFileId,
        requestNavigation,
      ],
    );

    const handleFileClick = useCallback(
      async (fileId: FileId) => {
        const stub = allFileStubs.find((s) => s.id === fileId);
        if (!stub) return;

        if (stub.dataUnavailable || lostFileIds.has(fileId)) {
          alert({
            alertType: "warning",
            title: t("fileSidebar.dataLostTitle", "File data is unavailable"),
            body: t(
              "fileSidebar.dataLostBody",
              "Couldn't find this file's contents. Add it again to keep working with it.",
            ),
            expandable: false,
            durationMs: 6000,
          });
          return;
        }

        const alreadyInWorkbench = state.files.ids.some(
          (id) => (id as string) === (stub.id as string),
        );

        if (staysOnAdd) {
          if (!alreadyInWorkbench) {
            await fileActions.addHVHFileStubs([stub], { selectFiles: true });
          }
          return;
        }

        if (currentWorkbench === "fileEditor" && !alreadyInWorkbench) {
          await fileActions.addHVHFileStubs([stub], { selectFiles: true });
          return;
        }

        if (viewedWorkbenchId && viewedWorkbenchId === (stub.id as string)) {
          return;
        }

        await openInViewer(stub);
      },
      [
        allFileStubs,
        lostFileIds,
        t,
        state.files.ids,
        fileActions,
        currentWorkbench,
        staysOnAdd,
        viewedWorkbenchId,
        openInViewer,
      ],
    );

    const handleEyeClick = useCallback(
      async (fileId: FileId, _e: React.MouseEvent) => {
        const stub = allFileStubs.find((s) => s.id === fileId);
        if (!stub) return;

        const isCurrentlyViewed = !!(
          viewedWorkbenchId && viewedWorkbenchId === (stub.id as string)
        );

        if (isCurrentlyViewed) {
          
          navActions.setWorkbench("fileEditor");
          return;
        }

        await openInViewer(stub);
      },
      [allFileStubs, viewedWorkbenchId, navActions, openInViewer],
    );

    const ingestFiles = useCallback(
      async (files: File[]) => {
        if (files.length === 0) return;
        await trackIngest(async () => {
          if (onUploadFiles) {
            await onUploadFiles(files);
            return;
          }
          await addFiles(files);

          if (!staysOnAdd && !currentWorkbench.startsWith("custom:")) {
            navActions.setWorkbench(
              files.length === 1 ? "viewer" : "fileEditor",
            );
          }
        });
      },
      [
        trackIngest,
        addFiles,
        navActions,
        staysOnAdd,
        onUploadFiles,
        currentWorkbench,
      ],
    );

    const handleNativeFilePick = useCallback(
      async (e: React.ChangeEvent<HTMLInputElement>) => {
        await ingestFiles(Array.from(e.target.files ?? []));
        e.target.value = "";
      },
      [ingestFiles],
    );

    const openNativeFilePicker = useCallback(() => {
      void openFilesFromDisk({
        onFallbackOpen: () => nativeFileInputRef.current?.click(),
      })
        .then(ingestFiles)
        .catch((err) => {
          console.error("[FileSidebar] Native file pick failed", err);
          alert({
            alertType: "error",
            title: t("fileSidebar.uploadFailedTitle", "Upload failed"),
            body:
              err instanceof Error
                ? err.message
                : t(
                    "fileSidebar.uploadFailedBody",
                    "Could not add the selected files.",
                  ),
            isPersistentPopup: false,
          });
        });
    }, [ingestFiles, t]);

    useEffect(() => {
      if (!onRegisterOpenFromComputer) return;
      onRegisterOpenFromComputer(openNativeFilePicker);
      return () => onRegisterOpenFromComputer(null);
    }, [onRegisterOpenFromComputer, openNativeFilePicker]);

    const dropHandlers = useWorkbenchFileDrop(true);

    const eligibleFileIds = useToolEligibleFileIds();

    const renderFileRow = (stub: HVHFileStub) => {
      const isInWorkbench = workbenchIds.has(stub.id);
      const workbenchFileId = isInWorkbench ? stub.id : undefined;
      const isViewedInViewer = !!(
        viewedWorkbenchId && viewedWorkbenchId === (stub.id as string)
      );
      const isActive = isViewedInViewer;
      const isEncryptedFile = stub.processedFile?.isEncrypted === true;
      const thumbnailUrl =
        (workbenchFileId
          ? state.files.byId[workbenchFileId]?.thumbnailUrl
          : undefined) || stub.thumbnailUrl;
      const dataUnavailable =
        stub.dataUnavailable === true || lostFileIds.has(stub.id);
      
      const isDamaged = workbenchFileId
        ? state.files.byId[workbenchFileId]?.processedFile?.isDamaged === true
        : false;
      
      const lineageKey = stub.originalFileId ?? stub.id;
      const rowKey =
        (lineageCounts.get(lineageKey) ?? 0) > 1
          ? (stub.id as string)
          : lineageKey;
      return (
        <FileItem
          isToolSkipped={
            isInWorkbench &&
            eligibleFileIds !== null &&
            !eligibleFileIds.has(stub.id)
          }
          key={rowKey}
          fileId={stub.id}
          name={stub.name}
          size={stub.size}
          lastModified={stub.lastModified}
          isSelected={isInWorkbench}
          isActive={isActive}
          isViewedInViewer={isViewedInViewer}
          thumbnailUrl={thumbnailUrl}
          isEncrypted={isEncryptedFile}
          onClick={handleFileClick}
          onEyeClick={handleEyeClick}
          dataUnavailable={dataUnavailable}
          isDamaged={isDamaged}
          policies={policyFileBadges.get(stub.id) ?? NO_POLICIES}
          onDelete={handleSidebarDelete}
          onDownload={handleDownload}
          onRename={handleRename}
          onDuplicate={handleDuplicate}
          onOpenInNewWindow={
            canOpenInNewWindow(stub) ? handleOpenInNewWindow : undefined
          }
          onVersionHistory={handleVersionHistory}
          hasVersionHistory={(stub.versionNumber ?? 1) > 1}
          primaryLabel={
            classificationEnabled && stub.classificationLabels?.[0]
              ? labelName(stub.classificationLabels[0])
              : undefined
          }
        />
      );
    };

    const sidebarActions: NonNullable<FileSidebarProps["extraActions"]> = [
      ...(currentWorkbench === "myFiles"
        ? [
            {
              icon: <Icon name="plus" />,
              label: t("fileSidebar.addFiles", "Add files"),
              onClick: openNativeFilePicker,
              testId: "pdf-library-add-files",
            },
          ]
        : []),
      ...(extraActions ?? []),
    ];

    const resolvedWidth = width != null ? `${width}px` : SIDEBAR_WIDTH;

    return (
      <div
        ref={ref}
        className="file-sidebar"
        style={{
          width: resolvedWidth,
          minWidth: resolvedWidth,
          maxWidth: resolvedWidth,
        }}
        data-sidebar="file-sidebar"
        data-tour="quick-access-bar"
        {...dropHandlers}
      >
        <div className="file-sidebar-inner">
          <SidebarHeader />

          <input
            ref={nativeFileInputRef}
            type="file"
            multiple
            
            style={{ display: "none" }}
            onChange={handleNativeFilePick}
            data-testid="file-input"
          />

          <NavSurface
            className="file-sidebar-controls"
            hidden={sidebarActions.length === 0}
          >
            {sidebarActions.map((action) => (
              <SidebarActionRow key={action.label} action={action} />
            ))}
          </NavSurface>

          <NavSurface className="file-sidebar-files-box">
            <div
              className="file-sidebar-scroll"
              aria-busy={ingestsInFlight > 0}
            >
              {currentWorkbench === "myFiles" ? (
                <FolderTreeSection />
              ) : (
                <FileLibrarySection
                  loaded={stubsLoaded}
                  stubs={allFileStubs}
                  groups={fileGroups}
                  groupOpen={groupOpen}
                  onGroupOpenChange={setGroupOpenState}
                  renderFileRow={renderFileRow}
                  onOpenFilesPage={() => navActions.setWorkbench("myFiles")}
                  onClearRecents={
                    clearableStubs.length > 0
                      ? () => setClearTargets(clearableStubs)
                      : undefined
                  }
                />
              )}
            </div>
          </NavSurface>
        </div>

        <VersionHistoryModal
          opened={Boolean(versionHistoryTarget)}
          onClose={() => setVersionHistoryTarget(null)}
          file={versionHistoryTarget}
          onChanged={refreshStubs}
        />

        <RenameFileDialog
          opened={Boolean(renameTarget)}
          fileName={renameTarget?.name ?? ""}
          onClose={() => setRenameTarget(null)}
          onSubmit={handleConfirmRename}
        />

        <DeleteFilesDialog
          opened={Boolean(deleteTarget)}
          files={deleteTarget ? [deleteTarget] : []}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmSidebarDelete}
        />

        <ClearRecentsDialog
          opened={clearTargets !== null}
          clearCount={clearTargets?.length ?? 0}
          openCount={openClearTargetIds.size}
          onClose={() => setClearTargets(null)}
          onConfirm={handleConfirmClearRecents}
        />

        {/* Getting-started checklist, floating above the footer (SaaS only). */}

        <NavFooter
          className="file-sidebar-footer-box"
          displayName={displayName}
          profilePictureUrl={profilePictureUrl}
          onOpenSettings={onOpenSettings}
          showAccount={!accountHoisted}
          credits={null}
        />
      </div>
    );
  },
);

export default FileSidebar;
