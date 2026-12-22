import { beforeEach, describe, expect, it, vi } from "vitest";
import { documentHasImages } from "./documentImageProbe";

const api = vi.hoisted(() => ({
  FPDF_GetPageCount: vi.fn(), FPDF_LoadPage: vi.fn(), FPDF_ClosePage: vi.fn(),
  FPDFPage_CountObjects: vi.fn(), FPDFPage_GetObject: vi.fn(),
  FPDFPageObj_GetType: vi.fn(), FPDFFormObj_CountObjects: vi.fn(),
  FPDFFormObj_GetObject: vi.fn(),
}));
const close = vi.hoisted(() => vi.fn());
vi.mock("./pdfiumService", () => ({
  getPdfiumModule: async () => api,
  openRawDocument: async () => 1,
  closeDocAndFreeBuffer: close,
}));
vi.mock("./pdfAccessService", () => ({ getPdfAccess: () => undefined }));
const file = { arrayBuffer: async () => new ArrayBuffer(2) } as File;

describe("document image inspection", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.FPDF_GetPageCount.mockReturnValue(1);
    api.FPDF_LoadPage.mockReturnValue(10);
    api.FPDFPage_CountObjects.mockReturnValue(1);
    api.FPDFPage_GetObject.mockReturnValue(20);
    api.FPDFPageObj_GetType.mockReturnValue(1);
  });

  it("does not treat text or vector objects as images", async () => {
    expect(await documentHasImages(file)).toBe(false);
    expect(api.FPDF_ClosePage).toHaveBeenCalledWith(10);
    expect(close).toHaveBeenCalledWith(api, 1);
  });

  it("finds inline or embedded image objects", async () => {
    api.FPDFPageObj_GetType.mockReturnValue(3);
    expect(await documentHasImages(file)).toBe(true);
    expect(api.FPDF_ClosePage).toHaveBeenCalledWith(10);
    expect(close).toHaveBeenCalledWith(api, 1);
  });

  it("finds images nested inside form objects", async () => {
    api.FPDFPageObj_GetType.mockImplementation((object) => object === 20 ? 5 : 3);
    api.FPDFFormObj_CountObjects.mockReturnValue(1);
    api.FPDFFormObj_GetObject.mockReturnValue(30);
    expect(await documentHasImages(file)).toBe(true);
  });

  it("inspects later pages even when PDFium reuses object addresses", async () => {
    api.FPDF_GetPageCount.mockReturnValue(2);
    api.FPDFPageObj_GetType.mockReturnValueOnce(1).mockReturnValueOnce(3);
    expect(await documentHasImages(file)).toBe(true);
    expect(api.FPDF_ClosePage).toHaveBeenCalledTimes(2);
  });

  it("does not report an unreadable page as having no images", async () => {
    api.FPDF_LoadPage.mockReturnValue(0);
    await expect(documentHasImages(file)).rejects.toThrow("Unable to inspect");
    expect(close).toHaveBeenCalledWith(api, 1);
  });
});
