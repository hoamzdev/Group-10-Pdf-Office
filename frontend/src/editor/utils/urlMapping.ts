import { ToolId } from "@editor/types/toolId";

export const URL_TO_TOOL_MAP: Record<string, ToolId> = {
  
  "/split": "split",
  "/split-pdfs": "split",
  "/merge": "merge",
  "/merge-pdfs": "merge",
  "/compress": "compress",
  "/compress-pdf": "compress",
  "/rotate": "rotate",
  "/rotate-pdf": "rotate",
  "/crop": "crop",

  "/convert": "convert",
  "/convert-pdf": "convert",
  "/file-to-pdf": "convert",
  "/eml-to-pdf": "convert",
  "/html-to-pdf": "convert",
  "/markdown-to-pdf": "convert",
  "/pdf-to-csv": "convert",
  "/pdf-to-xlsx": "convert",
  "/pdf-to-img": "convert",
  "/pdf-to-markdown": "convert",
  "/pdf-to-pdfa": "convert",
  "/pdf-to-word": "convert",
  "/pdf-to-xml": "convert",
  "/cbr-to-pdf": "convert",
  "/pdf-to-cbr": "convert",
  "/cbz-to-pdf": "convert",
  "/pdf-to-cbz": "convert",

  "/add-password": "addPassword",
  "/remove-password": "removePassword",

  "/watermark": "watermark",
  "/add-watermark": "watermark",
  "/add-image": "addImage",
  "/add-page-numbers": "addPageNumbers",

  "/remove-pages": "removePages",
  "/remove-blanks": "removeBlanks",
  "/extract-pages": "extractPages",
  "/reorganize-pages": "reorganizePages",
  "/single-large-page": "pdfToSinglePage",
  "/page-layout": "pageLayout",
  "/scale-pages": "scalePages",

  "/auto-split-pdf": "split",
  "/auto-size-split-pdf": "split",

  "/annotations": "annotate",
  "/annotate": "annotate",
  "/remove-annotations": "removeAnnotations",
  "/remove-image": "removeImage",

  "/extract-images": "extractImages",

  "/add-attachments": "addAttachments",

  "/read": "read",
  "/sign": "sign",
  "/add-text": "addText",

  "/pdf-organizer": "reorganizePages",
  "/multi-page-layout": "pageLayout",
  "/extract-page": "extractPages",
  "/pdf-to-single-page": "pdfToSinglePage",
  "/img-to-pdf": "convert",
  "/pdf-to-presentation": "convert",
  "/pdf-to-text": "convert",
  "/pdf-to-html": "convert",
  "/view-pdf": "read",
  "/remove-image-pdf": "removeImage",
  "/split-by-size-or-count": "split",
  "/split-pdf-by-sections": "split",
  "/split-pdf-by-chapters": "split",
};
