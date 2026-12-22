import { useEffect, useMemo } from "react";
import EmbedPdfViewer from "@editor/components/viewer/EmbedPdfViewer";
import type { EmbedPdfViewerProps } from "@editor/components/viewer/EmbedPdfViewer";
import {
  NonPdfViewerWrapper,
  type ViewerProps,
} from "@editor/components/viewer/NonPdfViewer";
import { AttachmentSidebar } from "@editor/components/viewer/AttachmentSidebar";
import { usePortfolioSession } from "@editor/components/viewer/hooks/usePortfolioSession";
import { useAllFiles } from "@editor/contexts/FileContext";
import { useViewer } from "@editor/contexts/ViewerContext";
import { isHVHFile } from "@editor/types/fileContext";
import { isPdfFile } from "@editor/utils/fileUtils";

export type { ViewerProps };

type SignatureOverlayPassThrough = Pick<
  EmbedPdfViewerProps,
  | "signaturePreviews"
  | "readOnlySignaturePreviews"
  | "signaturePreviewsReadOnly"
  | "signaturePlacementMode"
  | "signaturePlacementData"
  | "signaturePlacementType"
  | "onSignaturePreviewsChange"
  | "signatureOverlayApiRef"
>;

const Viewer = (props: ViewerProps & SignatureOverlayPassThrough) => {
  const { files: activeFiles } = useAllFiles();
  const {
    activeFileId,
    isAttachmentSidebarVisible,
    toggleAttachmentSidebar,
    isThumbnailSidebarVisible,
    isBookmarkSidebarVisible,
  } = useViewer();

  const activeFile = useMemo(() => {
    if (props.previewFile) return props.previewFile;
    const byId = activeFileId
      ? activeFiles.find((f) => isHVHFile(f) && f.fileId === activeFileId)
      : null;
    return byId ?? activeFiles[0] ?? null;
  }, [props.previewFile, activeFiles, activeFileId]);

  const { session, activeMemberName } = usePortfolioSession(
    activeFile instanceof File ? activeFile : null,
  );

  useEffect(() => {
    if (session && !isAttachmentSidebarVisible && !activeMemberName) {
      toggleAttachmentSidebar();
    }
    // Keyed on the portfolio alone: opening a member must not reopen a panel the
    // reader has closed, and switching portfolios should offer it again.
  }, [session?.file]);

  const portfolio = useMemo(
    () => (session ? { ...session, activeMemberName } : null),
    [session, activeMemberName],
  );

  const viewer =
    activeFile && !isPdfFile(activeFile) ? (
      <NonPdfViewerWrapper {...props} />
    ) : (
      <EmbedPdfViewer {...props} portfolioPinned={portfolio !== null} />
    );

  if (!portfolio) return viewer;

  return (
    <div
      style={{
        position: "relative",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        contain: "content",
      }}
    >
      {viewer}
      <AttachmentSidebar
        visible={isAttachmentSidebarVisible}
        thumbnailVisible={isThumbnailSidebarVisible}
        bookmarkVisible={isBookmarkSidebarVisible}
        portfolio={portfolio}
      />
    </div>
  );
};

export default Viewer;
