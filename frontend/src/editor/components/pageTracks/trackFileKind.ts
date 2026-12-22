import type { HVHFileStub } from "@editor/types/fileContext";
import type { ToolFormatExtension } from "@editor/types/toolIO";
import { convertImageToPdf } from "@editor/utils/imageToPdfUtils";
import {
  detectFileExtension,
  isPdfFile,
  splitFileName,
} from "@editor/utils/fileUtils";

type FileLike = Pick<HVHFileStub, "name" | "type">;

const BROWSER_DECODABLE_EXTENSIONS: ReadonlySet<string> = new Set<
  ToolFormatExtension<"IMAGE">
>(["png", "jpg", "gif", "bmp", "webp"]);

export const isPageImage = (file: FileLike): boolean =>
  BROWSER_DECODABLE_EXTENSIONS.has(detectFileExtension(file.name));

export const opensAsTrack = (file: FileLike): boolean =>
  isPdfFile(file) || isPageImage(file);

export const toPdfName = (name: string): string =>
  `${splitFileName(name)[0]}.pdf`;

export async function asPdfSource(file: File): Promise<File> {
  return isPageImage(file)
    ? convertImageToPdf(file, { pageFormat: "keep" })
    : file;
}
