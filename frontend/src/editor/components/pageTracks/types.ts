import { FileId } from "@editor/types/file";

export interface PageSize {
  width: number;
  height: number;
}

interface TrackPageBase extends PageSize {
  
  id: string;
  
  rotation: number;
}

export interface SourceTrackPage extends TrackPageBase {
  kind: "source";
  sourceFileId: FileId;
  sourcePageNumber: number;
  
  sourceContentKey: string;
}

export interface BlankTrackPage extends TrackPageBase {
  kind: "blank";
}

export type TrackPage = SourceTrackPage | BlankTrackPage;

export const isSourcePage = (page: TrackPage): page is SourceTrackPage =>
  page.kind === "source";

export interface Track {
  fileId: FileId;
  
  name: string;
  
  isNew: boolean;
  
  splitFromFileId?: FileId;
  pages: TrackPage[];
}

export interface TrackWorkspace {
  order: FileId[];
  tracks: Record<FileId, Track>;
}

export interface TrackSource {
  fileId: FileId;
  name: string;
  pageCount: number;
  rotations: number[];
  
  sizes: PageSize[];
  
  contentKey: string;
}

export const sourcePageKey = (page: SourceTrackPage): string =>
  `${page.sourceFileId}@${page.sourceContentKey}#${page.sourcePageNumber}`;

export const trackSignature = (pages: TrackPage[]): string =>
  pages
    .map((p) =>
      isSourcePage(p)
        ? `${p.sourceFileId}:${p.sourcePageNumber}:${p.rotation}`
        : `blank:${p.id}:${p.rotation}`,
    )
    .join("|");

export const emptyWorkspace: TrackWorkspace = { order: [], tracks: {} };

export const allPages = (workspace: TrackWorkspace): TrackPage[] =>
  workspace.order.flatMap((fileId) => workspace.tracks[fileId]?.pages ?? []);

export const totalPageCount = (workspace: TrackWorkspace): number =>
  workspace.order.reduce(
    (sum, fileId) => sum + (workspace.tracks[fileId]?.pages.length ?? 0),
    0,
  );
