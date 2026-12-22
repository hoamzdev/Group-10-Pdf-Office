import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useImageEligibility } from "./useImageEligibility";
import { documentHasImages } from "@editor/services/documentImageProbe";
import type { HVHFile } from "@editor/types/fileContext";

vi.mock("@editor/services/documentImageProbe", () => ({ documentHasImages: vi.fn() }));
vi.mock("@editor/services/pdfAccessService", () => ({ getPdfAccess: () => undefined }));
const file = (id: string) => ({ fileId: id, quickKey: id }) as HVHFile;
beforeEach(() => vi.resetAllMocks());

it("disables execution while checking and when no images exist", async () => {
  vi.mocked(documentHasImages).mockResolvedValue(false);
  const { result } = renderHook(() => useImageEligibility([file("text")]));
  expect(result.current.checking).toBe(true);
  expect(result.current.eligibleFiles).toEqual([]);
  await waitFor(() => expect(result.current.checking).toBe(false));
  expect(result.current.eligibleFiles).toEqual([]);
});

it("only submits files that actually contain images in a mixed selection", async () => {
  const image = file("image");
  vi.mocked(documentHasImages).mockImplementation(async (f) => f === image);
  const { result } = renderHook(() => useImageEligibility([file("text"), image]));
  await waitFor(() => expect(result.current.checking).toBe(false));
  expect(result.current.eligibleFiles).toEqual([image]);
});

it("ignores a completed inspection of the previous file", async () => {
  let complete!: (value: boolean) => void;
  vi.mocked(documentHasImages)
    .mockImplementationOnce(() => new Promise((resolve) => { complete = resolve; }))
    .mockResolvedValueOnce(false);
  const { result, rerender } = renderHook(({ files }) => useImageEligibility(files), {
    initialProps: { files: [file("old")] },
  });
  rerender({ files: [file("new")] });
  await waitFor(() => expect(result.current.checking).toBe(false));
  await act(async () => complete(true));
  expect(result.current.eligibleFiles).toEqual([]);
});
