import { useTranslation } from "react-i18next";
import type { TooltipContent, TooltipTip } from "@editor/types/tips";

import { SPLIT_METHODS, type SplitMethod } from "@editor/constants/splitConstants";

export const usePageLayoutAdvancedTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t(
        "pageLayout.advanced.tooltip.header.title",
        "Advanced Layout Options",
      ),
    },
    tips: [
      {
        title: t(
          "pageLayout.advanced.tooltip.orientation.title",
          "Orientation",
        ),
        description: t(
          "pageLayout.advanced.tooltip.orientation.text",
          "Choose the final sheet direction. Portrait works better for tall content, while landscape fits wider layouts.",
        ),
      },
      {
        title: t(
          "pageLayout.advanced.tooltip.arrangement.title",
          "Page Arrangement",
        ),
        description: t(
          "pageLayout.advanced.tooltip.arrangement.text",
          "Controls whether pages fill the grid row-by-row or column-by-column.",
        ),
        bullets: [
          t(
            "pageLayout.advanced.tooltip.arrangement.bullet1",
            "By Rows: Fill each row first.",
          ),
          t(
            "pageLayout.advanced.tooltip.arrangement.bullet2",
            "By Columns: Fill each column first.",
          ),
        ],
      },
      {
        title: t(
          "pageLayout.advanced.tooltip.readingDirection.title",
          "Reading Direction",
        ),
        description: t(
          "pageLayout.advanced.tooltip.readingDirection.text",
          "Sets horizontal ordering in the grid, useful for left-to-right and right-to-left document conventions.",
        ),
        bullets: [
          t(
            "pageLayout.advanced.tooltip.readingDirection.bullet1",
            "LTR: Left to right order.",
          ),
          t(
            "pageLayout.advanced.tooltip.readingDirection.bullet2",
            "RTL: Right to left order.",
          ),
        ],
      },
    ],
  };
};

export const usePageLayoutMarginsBordersTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t(
        "pageLayout.marginsBorders.tooltip.header.title",
        "Margins and Borders",
      ),
    },
    tips: [
      {
        title: t("pageLayout.marginsBorders.tooltip.margins.title", "Margins"),
        description: t(
          "pageLayout.marginsBorders.tooltip.margins.text",
          "Use top, bottom, left, and right margins to control spacing around the full sheet output.",
        ),
      },
      {
        title: t(
          "pageLayout.marginsBorders.tooltip.innerMargin.title",
          "Inner Margin",
        ),
        description: t(
          "pageLayout.marginsBorders.tooltip.innerMargin.text",
          "Inner margin adds spacing between cells in the page grid to improve separation and readability.",
        ),
      },
      {
        title: t(
          "pageLayout.marginsBorders.tooltip.borders.title",
          "Add Borders",
        ),
        description: t(
          "pageLayout.marginsBorders.tooltip.borders.text",
          "Enable borders to draw lines around each placed page. This can help visual separation or trimming.",
        ),
      },
      {
        title: t(
          "pageLayout.marginsBorders.tooltip.borderWidth.title",
          "Border Thickness",
        ),
        description: t(
          "pageLayout.marginsBorders.tooltip.borderWidth.text",
          "Border thickness is only applied when borders are enabled. Higher values produce thicker lines.",
        ),
      },
    ],
  };
};

export const usePageLayoutTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("pageLayout.tooltip.header.title", "Page Layout Guide"),
    },
    tips: [
      {
        title: t("pageLayout.tooltip.overview.title", "What is Page Layout?"),
        description: t(
          "pageLayout.tooltip.overview.text",
          "Fit multiple pages onto a single sheet for handouts or to save paper.",
        ),
      },
      {
        title: t("pageLayout.tooltip.mode.title", "Mode"),
        description: t(
          "pageLayout.tooltip.mode.text",
          "Choose how the grid is configured:",
        ),
        bullets: [
          t(
            "pageLayout.tooltip.mode.bullet1",
            "Default: Pick a preset and the grid is calculated automatically.",
          ),
          t(
            "pageLayout.tooltip.mode.bullet2",
            "Custom: Set rows and columns manually.",
          ),
        ],
      },
      {
        title: t(
          "pageLayout.tooltip.pagesPerSheet.title",
          "Pages per Sheet (Default Mode)",
        ),
        description: t(
          "pageLayout.tooltip.pagesPerSheet.text",
          "Choose how many pages per sheet (e.g. 4 → 2×2, 9 → 3×3).",
        ),
      },
      {
        title: t(
          "pageLayout.tooltip.rowsCols.title",
          "Rows & Columns (Custom Mode)",
        ),
        description: t(
          "pageLayout.tooltip.rowsCols.text",
          "Set exact grid dimensions. Total pages per sheet = rows × columns.",
        ),
      },
    ],
  };
};

export const useAddAttachmentsTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t(
        "AddAttachmentsRequest.tooltip.header.title",
        "About Manage Attachments",
      ),
    },
    tips: [
      {
        title: t(
          "AddAttachmentsRequest.tooltip.description.title",
          "What it does",
        ),
        description: t(
          "AddAttachmentsRequest.info",
          "View, add, extract, rename, or delete embedded PDF attachments. Changes are staged cleanly and saved to your document in one pass.",
        ),
      },
    ],
  };
};

export const useAddPasswordPermissionsTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("addPassword.tooltip.permissions.title", "Change Permissions"),
    },
    tips: [
      {
        description: t(
          "addPassword.tooltip.permissions.text",
          "Choose which actions to restrict. A separate permissions password is required to change these restrictions.",
        ),
      },
    ],
  };
};

export const useAddPasswordTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t(
        "addPassword.tooltip.header.title",
        "Password Protection Overview",
      ),
    },
    tips: [
      {
        title: t("addPassword.tooltip.passwords.title", "Password Types"),
        description: t(
          "addPassword.tooltip.passwords.text",
          "Set either password or both. Opening the PDF does not verify the permissions password.",
        ),
        bullets: [
          t(
            "addPassword.tooltip.passwords.bullet1",
            "Password to open: Required to view the PDF",
          ),
          t(
            "addPassword.tooltip.passwords.bullet2",
            "Permissions password: Protects restrictions on printing, copying and editing. Some apps or viewers may ignore these restrictions.",
          ),
        ],
      },
      {
        title: t("addPassword.tooltip.encryption.title", "Encryption Levels"),
        description: t(
          "addPassword.tooltip.encryption.text",
          "Higher encryption levels provide better security but may not be supported by older PDF viewers.",
        ),
        bullets: [
          t(
            "addPassword.tooltip.encryption.bullet1",
            "40-bit: Basic security, compatible with older viewers",
          ),
          t(
            "addPassword.tooltip.encryption.bullet2",
            "128-bit: Standard security, widely supported",
          ),
          t(
            "addPassword.tooltip.encryption.bullet3",
            "256-bit: Maximum security, requires modern viewers",
          ),
        ],
      },
    ],
  };
};

export const useAdjustPageScaleTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t(
        "adjustPageScale.tooltip.header.title",
        "Page Scale Settings Overview",
      ),
    },
    tips: [
      {
        title: t("adjustPageScale.tooltip.description.title", "Description"),
        description: t(
          "adjustPageScale.tooltip.description.text",
          "Adjust the size of PDF content and change the page dimensions.",
        ),
      },
      {
        title: t("adjustPageScale.tooltip.scaleFactor.title", "Scale Factor"),
        description: t(
          "adjustPageScale.tooltip.scaleFactor.text",
          "Controls how large or small the content appears on the page. Content is scaled and centered - if scaled content is larger than the page size, it may be cropped.",
        ),
        bullets: [
          t(
            "adjustPageScale.tooltip.scaleFactor.bullet1",
            "1.0 = Original size",
          ),
          t(
            "adjustPageScale.tooltip.scaleFactor.bullet2",
            "0.5 = Half size (50% smaller)",
          ),
          t(
            "adjustPageScale.tooltip.scaleFactor.bullet3",
            "2.0 = Double size (200% larger, may crop)",
          ),
        ],
      },
      {
        title: t("adjustPageScale.tooltip.pageSize.title", "Target Page Size"),
        description: t(
          "adjustPageScale.tooltip.pageSize.text",
          "Sets the dimensions of the output PDF pages. 'Keep Original Size' maintains current dimensions, 'Custom' uses the width and height you enter, and the other options resize to standard paper sizes.",
        ),
      },
    ],
  };
};

export const useAutoRotateTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("autoRotate.tooltip.header.title", "Auto Rotate"),
    },
    tips: [
      {
        description: t(
          "autoRotate.tooltip.description.text",
          "Works out which way up each page should be and turns it the right way round. Pages that are already upright are left alone.",
        ),
      },
      {
        title: t("autoRotate.tooltip.detectionMode.title", "Detection method"),
        description: t(
          "autoRotate.tooltip.detectionMode.text",
          "Auto reads the text on the page first, then looks at the page as an image if that is not enough. Text only skips the image check, which is quickest for documents that were never scanned. OCR only treats every page as an image.",
        ),
      },
      {
        title: t(
          "autoRotate.tooltip.confidenceThreshold.title",
          "Confidence threshold",
        ),
        description: t(
          "autoRotate.tooltip.confidenceThreshold.text",
          "How certain the check has to be before a page is turned. Lower it to rotate more pages, raise it to leave more pages untouched.",
        ),
      },
      {
        title: t(
          "autoRotate.tooltip.inferUndetected.title",
          "Rotate low confidence pages to match",
        ),
        description: t(
          "autoRotate.tooltip.inferUndetected.text",
          "Blank or nearly blank pages cannot be checked on their own. When every page that could be read needs the same turn, these pages are turned to match them.",
        ),
      },
    ],
  };
};

export const useCompressTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("compress.tooltip.header.title", "Compress Settings Overview"),
    },
    tips: [
      {
        title: t("compress.tooltip.description.title", "Description"),
        description: t(
          "compress.tooltip.description.text",
          "Compression is an easy way to reduce your file size. Pick File Size to enter a target size and have us adjust quality for you. Pick Quality to set compression strength manually.",
        ),
      },
      {
        title: t(
          "compress.tooltip.qualityAdjustment.title",
          "Quality Adjustment",
        ),
        description: t(
          "compress.tooltip.qualityAdjustment.text",
          "Drag the slider to adjust the compression strength. Lower values (1-3) preserve quality but result in larger files. Higher values (7-9) shrink the file more but reduce image clarity.",
        ),
        bullets: [
          t(
            "compress.tooltip.qualityAdjustment.bullet1",
            "Lower values preserve quality",
          ),
          t(
            "compress.tooltip.qualityAdjustment.bullet2",
            "Higher values reduce file size",
          ),
        ],
      },
      {
        title: t("compress.tooltip.grayscale.title", "Grayscale"),
        description: t(
          "compress.tooltip.grayscale.text",
          "Select this option to convert all images to black and white, which can significantly reduce file size especially for scanned PDFs or image-heavy documents.",
        ),
      },
      {
        title: t("compress.tooltip.lineArt.title", "Line Art"),
        description: t(
          "compress.tooltip.lineArt.text",
          "Convert pages to high-contrast black and white using ImageMagick. Use line thickness to control the threshold percentage and detection strength to choose how aggressively edges are outlined.",
        ),
      },
    ],
  };
};

export function useCropTooltips() {
  const { t } = useTranslation();

  return {
    header: {
      title: t("crop.tooltip.title", "How to Crop PDFs"),
    },
    tips: [
      {
        description: t(
          "crop.tooltip.description",
          "Select the area to crop from your PDF by dragging and resizing the blue overlay on the thumbnail.",
        ),
        bullets: [
          t("crop.tooltip.drag", "Drag the overlay to move the crop area"),
          t(
            "crop.tooltip.resize",
            "Drag the corner and edge handles to resize",
          ),
          t(
            "crop.tooltip.precision",
            "Use coordinate inputs for precise positioning",
          ),
        ],
      },
    ],
  };
}

export const useExtractPagesTips = (): TooltipContent => {
  const { t } = useTranslation();
  const base = usePageSelectionTips();

  return {
    header: base.header,
    tips: [
      {
        description: t(
          "extractPages.tooltip.description",
          "Extracts the selected pages into a new PDF, preserving order.",
        ),
      },
      ...(base.tips || []),
    ],
  };
};

export default useExtractPagesTips;

export const useMergeTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("merge.tooltip.header.title", "Merge Settings Overview"),
    },
    tips: [
      {
        title: t(
          "merge.removeDigitalSignature.tooltip.title",
          "Remove Digital Signature",
        ),
        description: t(
          "merge.removeDigitalSignature.tooltip.description",
          "Digital signatures will be invalidated when merging files. Check this to remove them from the final merged PDF.",
        ),
      },
      {
        title: t(
          "merge.generateTableOfContents.tooltip.title",
          "Generate Table of Contents",
        ),
        description: t(
          "merge.generateTableOfContents.tooltip.description",
          "Automatically creates a clickable table of contents in the merged PDF based on the original file names and page numbers.",
        ),
      },
    ],
  };
};

export const usePageSelectionTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("bulkSelection.header.title", "Page Selection Guide"),
    },
    tips: [
      {
        title: t("bulkSelection.syntax.title", "Syntax Basics"),
        description: t(
          "bulkSelection.syntax.text",
          "Use numbers, ranges, keywords, and progressions (n starts at 0). Parentheses are supported.",
        ),
        bullets: [
          t("bulkSelection.syntax.bullets.numbers", "Numbers/ranges: 5, 10-20"),
          t("bulkSelection.syntax.bullets.keywords", "Keywords: odd, even"),
          t(
            "bulkSelection.syntax.bullets.progressions",
            "Progressions: 3n, 4n+1",
          ),
        ],
      },
      {
        title: t("bulkSelection.operators.title", "Operators"),
        description: t(
          "bulkSelection.operators.text",
          "AND has higher precedence than comma. NOT applies within the document range.",
        ),
        bullets: [
          t(
            "bulkSelection.operators.descriptions.and",
            'AND: & or "and" - require both conditions (e.g., 1-50 & even)',
          ),
          t(
            "bulkSelection.operators.descriptions.comma",
            "Comma: , or | - combine selections (e.g., 1-10, 20)",
          ),
          t(
            "bulkSelection.operators.descriptions.not",
            'NOT: ! or "not" - exclude pages (e.g., 3n & not 30)',
          ),
        ],
      },
      {
        title: t("bulkSelection.examples.title", "Examples"),
        bullets: [
          `${t("bulkSelection.examples.first50", "First 50")}: 1-50`,
          `${t("bulkSelection.examples.last50", "Last 50")}: 451-500`,
          `${t("bulkSelection.examples.every3rd", "Every 3rd")}: 3n`,
          `${t("bulkSelection.examples.oddWithinExcluding", "Odd within 1-20 excluding 5-7")}: 1-20 & odd & !5-7`,
          `${t("bulkSelection.examples.combineSets", "Combine sets")}: 1-50, 451-500`,
        ],
      },
    ],
  };
};

export const useRemoveAnnotationsTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t(
        "removeAnnotations.tooltip.header.title",
        "About Remove Annotations",
      ),
    },
    tips: [
      {
        title: t("removeAnnotations.tooltip.description.title", "What it does"),
        description: t(
          "removeAnnotations.info.description",
          "This tool will remove all annotations (comments, highlights, notes, etc.) from your PDF documents.",
        ),
      },
    ],
  };
};

export const useRemoveBlanksTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t(
        "removeBlanks.tooltip.header.title",
        "Remove Blank Pages Settings",
      ),
    },
    tips: [
      {
        title: t(
          "removeBlanks.tooltip.threshold.title",
          "Pixel Whiteness Threshold",
        ),
        description: t(
          "removeBlanks.tooltip.threshold.text",
          "Controls how white a pixel must be to be considered 'white'. This helps determine what counts as a blank area on the page.",
        ),
        bullets: [
          t(
            "removeBlanks.tooltip.threshold.bullet1",
            "0 = Pure black (most restrictive)",
          ),
          t("removeBlanks.tooltip.threshold.bullet2", "128 = Medium gray"),
          t(
            "removeBlanks.tooltip.threshold.bullet3",
            "255 = Pure white (least restrictive)",
          ),
        ],
      },
      {
        title: t(
          "removeBlanks.tooltip.whitePercent.title",
          "White Percentage Threshold",
        ),
        description: t(
          "removeBlanks.tooltip.whitePercent.text",
          "Sets the minimum percentage of white pixels required for a page to be considered blank and removed.",
        ),
        bullets: [
          t(
            "removeBlanks.tooltip.whitePercent.bullet1",
            "Lower values (e.g., 80%) = More pages removed",
          ),
          t(
            "removeBlanks.tooltip.whitePercent.bullet2",
            "Higher values (e.g., 95%) = Only very blank pages removed",
          ),
          t(
            "removeBlanks.tooltip.whitePercent.bullet3",
            "Use higher values for documents with light backgrounds",
          ),
        ],
      },
      {
        title: t(
          "removeBlanks.tooltip.includeBlankPages.title",
          "Include Detected Blank Pages",
        ),
        description: t(
          "removeBlanks.tooltip.includeBlankPages.text",
          "When enabled, creates a separate PDF containing all the blank pages that were detected and removed from the original document.",
        ),
        bullets: [
          t(
            "removeBlanks.tooltip.includeBlankPages.bullet1",
            "Useful for reviewing what was removed",
          ),
          t(
            "removeBlanks.tooltip.includeBlankPages.bullet2",
            "Helps verify the detection accuracy",
          ),
          t(
            "removeBlanks.tooltip.includeBlankPages.bullet3",
            "Can be disabled to reduce output file size",
          ),
        ],
      },
    ],
  };
};

export const useRemovePagesTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("removePages.tooltip.header.title", "Remove Pages Settings"),
    },
    tips: [
      {
        title: t("removePages.tooltip.pageNumbers.title", "Page Selection"),
        description: t(
          "removePages.tooltip.pageNumbers.text",
          "Specify which pages to remove from your PDF. You can select individual pages, ranges, or use mathematical expressions.",
        ),
        bullets: [
          t(
            "removePages.tooltip.pageNumbers.bullet1",
            "Individual pages: 1,3,5 (removes pages 1, 3, and 5)",
          ),
          t(
            "removePages.tooltip.pageNumbers.bullet2",
            "Page ranges: 1-5,10-15 (removes pages 1-5 and 10-15)",
          ),
          t(
            "removePages.tooltip.pageNumbers.bullet3",
            "Mathematical: 2n+1 (removes odd pages)",
          ),
          t(
            "removePages.tooltip.pageNumbers.bullet4",
            "Open ranges: 5- (removes from page 5 to end)",
          ),
        ],
      },
      {
        title: t("removePages.tooltip.examples.title", "Common Examples"),
        description: t(
          "removePages.tooltip.examples.text",
          "Here are some common page selection patterns:",
        ),
        bullets: [
          t("removePages.tooltip.examples.bullet1", "Remove first page: 1"),
          t("removePages.tooltip.examples.bullet2", "Remove last 3 pages: -3"),
          t(
            "removePages.tooltip.examples.bullet3",
            "Remove every other page: 2n",
          ),
          t(
            "removePages.tooltip.examples.bullet4",
            "Remove specific scattered pages: 1,5,10,15",
          ),
        ],
      },
    ],
  };
};

export const useRemovePasswordTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("removePassword.title", "Remove Password"),
    },
    tips: [
      {
        description: t(
          "removePassword.selectiveHelp",
          "Enter the current password for each protection you want to remove. A blank field keeps that password. Removing the permissions password also removes action restrictions.",
        ),
      },
    ],
  };
};

export const useRotateTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("rotate.tooltip.header.title", "Rotate Settings Overview"),
    },
    tips: [
      {
        description: t(
          "rotate.tooltip.description.text",
          "Rotate your PDF pages clockwise or anticlockwise in 90-degree increments. All pages in the PDF will be rotated. The preview shows how your document will look after rotation.",
        ),
      },
      {
        title: t("rotate.tooltip.controls.title", "Controls"),
        description: t(
          "rotate.tooltip.controls.text",
          "Use the rotation buttons to adjust orientation. Left button rotates anticlockwise, right button rotates clockwise. Each click rotates by 90 degrees.",
        ),
      },
    ],
  };
};

export const useSplitMethodTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t(
        "split.methodSelection.tooltip.title",
        "Choose Your Split Method",
      ),
    },
    tips: [
      {
        title: t(
          "split.methodSelection.tooltip.header.title",
          "Split Method Selection",
        ),
        description: t(
          "split.methodSelection.tooltip.header.text",
          "Choose how you want to split your PDF document. Each method is optimized for different use cases and document types.",
        ),
        bullets: [
          t(
            "split.methodSelection.tooltip.bullet1",
            "Click on a method card to select it",
          ),
          t(
            "split.methodSelection.tooltip.bullet2",
            "Hover over each card to see a quick description",
          ),
          t(
            "split.methodSelection.tooltip.bullet3",
            "The settings step will appear after you select a method",
          ),
          t(
            "split.methodSelection.tooltip.bullet4",
            "You can change methods at any time before processing",
          ),
        ],
      },
    ],
  };
};

export const useSplitSettingsTips = (
  method: SplitMethod | null,
): TooltipContent | null => {
  const { t } = useTranslation();

  if (!method) return null;

  const tooltipMap: Record<SplitMethod, TooltipContent> = {
    [SPLIT_METHODS.BY_PAGES]: {
      header: {
        title: t("split.tooltip.byPages.title", "Split at Page Numbers"),
      },
      tips: [
        {
          title: t("split.tooltip.byPages.title", "Split at Page Numbers"),
          description: t(
            "split.tooltip.byPages.text",
            "Extract specific pages or ranges from your PDF. Use commas to separate individual pages and hyphens for ranges.",
          ),
          bullets: [
            t("split.tooltip.byPages.bullet1", "Single pages: 1,3,5"),
            t("split.tooltip.byPages.bullet2", "Page ranges: 1-5,10-15"),
            t("split.tooltip.byPages.bullet3", "Mixed: 1,3-7,12,15-20"),
          ],
        },
      ],
    },

    [SPLIT_METHODS.BY_SECTIONS]: {
      header: {
        title: t("split.tooltip.bySections.title", "Split by Grid Sections"),
      },
      tips: [
        {
          title: t("split.tooltip.bySections.title", "Split by Grid Sections"),
          description: t(
            "split.tooltip.bySections.text",
            "Divide each page into a grid of sections. Useful for splitting documents with multiple columns or extracting specific areas.",
          ),
          bullets: [
            t(
              "split.tooltip.bySections.bullet1",
              "Horizontal: Number of rows to create",
            ),
            t(
              "split.tooltip.bySections.bullet2",
              "Vertical: Number of columns to create",
            ),
            t(
              "split.tooltip.bySections.bullet3",
              "Merge: Combine all sections into one PDF",
            ),
          ],
        },
      ],
    },

    [SPLIT_METHODS.BY_SIZE]: {
      header: {
        title: t("split.tooltip.bySize.title", "Split by File Size"),
      },
      tips: [
        {
          title: t("split.tooltip.bySize.title", "Split by File Size"),
          description: t(
            "split.tooltip.bySize.text",
            "Create multiple PDFs that don't exceed a specified file size. Ideal for file size limitations or email attachments.",
          ),
          bullets: [
            t(
              "split.tooltip.bySize.bullet1",
              "Use MB for larger files (e.g., 10MB)",
            ),
            t(
              "split.tooltip.bySize.bullet2",
              "Use KB for smaller files (e.g., 500KB)",
            ),
            t(
              "split.tooltip.bySize.bullet3",
              "System will split at page boundaries",
            ),
          ],
        },
      ],
    },

    [SPLIT_METHODS.BY_PAGE_COUNT]: {
      header: {
        title: t("split.tooltip.byPageCount.title", "Split by Page Count"),
      },
      tips: [
        {
          title: t("split.tooltip.byPageCount.title", "Split by Page Count"),
          description: t(
            "split.tooltip.byPageCount.text",
            "Create multiple PDFs with a specific number of pages each. Perfect for creating uniform document chunks.",
          ),
          bullets: [
            t(
              "split.tooltip.byPageCount.bullet1",
              "Enter the number of pages per output file",
            ),
            t(
              "split.tooltip.byPageCount.bullet2",
              "Last file may have fewer pages if not evenly divisible",
            ),
            t(
              "split.tooltip.byPageCount.bullet3",
              "Useful for batch processing workflows",
            ),
          ],
        },
      ],
    },

    [SPLIT_METHODS.BY_DOC_COUNT]: {
      header: {
        title: t("split.tooltip.byDocCount.title", "Split by Document Count"),
      },
      tips: [
        {
          title: t("split.tooltip.byDocCount.title", "Split by Document Count"),
          description: t(
            "split.tooltip.byDocCount.text",
            "Create a specific number of output files by evenly distributing pages across them.",
          ),
          bullets: [
            t(
              "split.tooltip.byDocCount.bullet1",
              "Enter the number of output files you want",
            ),
            t(
              "split.tooltip.byDocCount.bullet2",
              "Pages are distributed as evenly as possible",
            ),
            t(
              "split.tooltip.byDocCount.bullet3",
              "Useful when you need a specific number of files",
            ),
          ],
        },
      ],
    },

    [SPLIT_METHODS.BY_CHAPTERS]: {
      header: {
        title: t("split.tooltip.byChapters.title", "Split by Chapters"),
      },
      tips: [
        {
          title: t("split.tooltip.byChapters.title", "Split by Chapters"),
          description: t(
            "split.tooltip.byChapters.text",
            "Use PDF bookmarks to automatically split at chapter boundaries. Requires PDFs with bookmark structure.",
          ),
          bullets: [
            t(
              "split.tooltip.byChapters.bullet1",
              "Bookmark Level: Which level to split on (1=top level)",
            ),
            t(
              "split.tooltip.byChapters.bullet2",
              "Include Metadata: Preserve document properties",
            ),
            t(
              "split.tooltip.byChapters.bullet3",
              "Allow Duplicates: Handle repeated bookmark names",
            ),
          ],
        },
      ],
    },

    [SPLIT_METHODS.BY_POSTER]: {
      header: {
        title: t("split.tooltip.byPoster.title", "Split for Poster Print"),
      },
      tips: [
        {
          title: t("split.tooltip.byPoster.title", "Split for Poster Print"),
          description: t(
            "split.tooltip.byPoster.text",
            "Split large PDF pages into smaller printable chunks suitable for standard paper sizes. Perfect for creating poster prints from oversized pages.",
          ),
          bullets: [
            t(
              "split.tooltip.byPoster.bullet1",
              "Target Page Size: Choose output paper size (A4, Letter, etc.)",
            ),
            t(
              "split.tooltip.byPoster.bullet2",
              "Horizontal/Vertical Divisions: Grid size for splitting",
            ),
            t(
              "split.tooltip.byPoster.bullet3",
              "Right-to-Left: Reverse column order for RTL layouts",
            ),
            t(
              "split.tooltip.byPoster.bullet4",
              "Print and assemble the pieces to create your poster",
            ),
          ],
        },
      ],
    },
  };

  return tooltipMap[method];
};

const useSharedWatermarkContent = () => {
  const { t } = useTranslation();

  const languageSupportTip: TooltipTip = {
    title: t("watermark.tooltip.language.title", "Language Support"),
    description: t(
      "watermark.tooltip.language.text",
      "Choose the appropriate language setting to ensure proper font rendering for your text.",
    ),
  };

  const appearanceTip: TooltipTip = {
    title: t("watermark.tooltip.appearance.title", "Appearance Settings"),
    description: t(
      "watermark.tooltip.appearance.text",
      "Control how your watermark looks and blends with the document.",
    ),
    bullets: [
      t(
        "watermark.tooltip.appearance.bullet1",
        "Rotation: -360° to 360° for angled watermarks",
      ),
      t(
        "watermark.tooltip.appearance.bullet2",
        "Opacity: 0-100% for transparency control",
      ),
      t(
        "watermark.tooltip.appearance.bullet3",
        "Lower opacity creates subtle watermarks",
      ),
    ],
  };

  const spacingTip: TooltipTip = {
    title: t("watermark.tooltip.spacing.title", "Spacing Control"),
    description: t(
      "watermark.tooltip.spacing.text",
      "Adjust the spacing between repeated watermarks across the page.",
    ),
    bullets: [
      t(
        "watermark.tooltip.spacing.bullet1",
        "Width spacing: Horizontal distance between watermarks",
      ),
      t(
        "watermark.tooltip.spacing.bullet2",
        "Height spacing: Vertical distance between watermarks",
      ),
      t(
        "watermark.tooltip.spacing.bullet3",
        "Higher values create more spread out patterns",
      ),
    ],
  };

  return { languageSupportTip, appearanceTip, spacingTip };
};

export const useWatermarkTypeTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t(
        "watermark.tooltip.type.header.title",
        "Watermark Type Selection",
      ),
    },
    tips: [
      {
        title: t(
          "watermark.tooltip.type.description.title",
          "Choose Your Watermark",
        ),
        description: t(
          "watermark.tooltip.type.description.text",
          "Select between text or image watermarks based on your needs.",
        ),
      },
      {
        title: t("watermark.tooltip.type.text.title", "Text Watermarks"),
        description: t(
          "watermark.tooltip.type.text.text",
          "Perfect for adding copyright notices, company names, or confidentiality labels. Supports multiple languages and custom colors.",
        ),
        bullets: [
          t(
            "watermark.tooltip.type.text.bullet1",
            "Customizable fonts and languages",
          ),
          t(
            "watermark.tooltip.type.text.bullet2",
            "Adjustable colors and transparency",
          ),
          t(
            "watermark.tooltip.type.text.bullet3",
            "Ideal for legal or branding text",
          ),
        ],
      },
      {
        title: t("watermark.tooltip.type.image.title", "Image Watermarks"),
        description: t(
          "watermark.tooltip.type.image.text",
          "Use logos, stamps, or any image as a watermark. Great for branding and visual identification.",
        ),
        bullets: [
          t("watermark.tooltip.type.image.bullet1", "Upload any image format"),
          t("watermark.tooltip.type.image.bullet2", "Maintains image quality"),
          t(
            "watermark.tooltip.type.image.bullet3",
            "Perfect for logos and stamps",
          ),
        ],
      },
    ],
  };
};

export const useWatermarkWordingTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("watermark.tooltip.wording.header.title", "Text Content"),
    },
    tips: [
      {
        title: t("watermark.tooltip.wording.text.title", "Watermark Text"),
        description: t(
          "watermark.tooltip.wording.text.text",
          "Enter the text that will appear as your watermark across the document.",
        ),
        bullets: [
          t(
            "watermark.tooltip.wording.text.bullet1",
            "Keep it concise for better readability",
          ),
          t(
            "watermark.tooltip.wording.text.bullet2",
            "Common examples: 'CONFIDENTIAL', 'DRAFT', company name",
          ),
          t(
            "watermark.tooltip.wording.text.bullet3",
            "Emoji characters are not supported and will be filtered out",
          ),
        ],
      },
    ],
  };
};

export const useWatermarkTextStyleTips = (): TooltipContent => {
  const { t } = useTranslation();
  const { languageSupportTip } = useSharedWatermarkContent();

  return {
    header: {
      title: t("watermark.tooltip.textStyle.header.title", "Text Style"),
    },
    tips: [
      {
        title: t("watermark.tooltip.textStyle.color.title", "Color Selection"),
        description: t(
          "watermark.tooltip.textStyle.color.text",
          "Choose a color that provides good contrast with your document content.",
        ),
        bullets: [
          t(
            "watermark.tooltip.textStyle.color.bullet1",
            "Light gray (#d3d3d3) for subtle watermarks",
          ),
          t(
            "watermark.tooltip.textStyle.color.bullet2",
            "Black or dark colors for high contrast",
          ),
          t(
            "watermark.tooltip.textStyle.color.bullet3",
            "Custom colors for branding purposes",
          ),
        ],
      },
      languageSupportTip,
    ],
  };
};

export const useWatermarkFileTips = (): TooltipContent => {
  const { t } = useTranslation();

  return {
    header: {
      title: t("watermark.tooltip.file.header.title", "Image Upload"),
    },
    tips: [
      {
        title: t("watermark.tooltip.file.upload.title", "Image Selection"),
        description: t(
          "watermark.tooltip.file.upload.text",
          "Upload an image file to use as your watermark.",
        ),
        bullets: [
          t(
            "watermark.tooltip.file.upload.bullet1",
            "Supports common formats: PNG, JPG, GIF, BMP",
          ),
          t(
            "watermark.tooltip.file.upload.bullet2",
            "PNG with transparency works best",
          ),
          t(
            "watermark.tooltip.file.upload.bullet3",
            "Higher resolution images maintain quality better",
          ),
        ],
      },
      {
        title: t(
          "watermark.tooltip.file.recommendations.title",
          "Best Practices",
        ),
        description: t(
          "watermark.tooltip.file.recommendations.text",
          "Tips for optimal image watermark results.",
        ),
        bullets: [
          t(
            "watermark.tooltip.file.recommendations.bullet1",
            "Use logos or stamps with transparent backgrounds",
          ),
          t(
            "watermark.tooltip.file.recommendations.bullet2",
            "Simple designs work better than complex images",
          ),
          t(
            "watermark.tooltip.file.recommendations.bullet3",
            "Consider the final document size when choosing resolution",
          ),
        ],
      },
    ],
  };
};

export const useWatermarkFormattingTips = (): TooltipContent => {
  const { t } = useTranslation();
  const { appearanceTip, spacingTip } = useSharedWatermarkContent();

  return {
    header: {
      title: t(
        "watermark.tooltip.formatting.header.title",
        "Formatting & Layout",
      ),
    },
    tips: [
      {
        title: t("watermark.tooltip.formatting.size.title", "Size Control"),
        description: t(
          "watermark.tooltip.formatting.size.text",
          "Adjust the size of your watermark (text or image).",
        ),
        bullets: [
          t(
            "watermark.tooltip.formatting.size.bullet1",
            "Larger sizes create more prominent watermarks",
          ),
        ],
      },
      appearanceTip,
      spacingTip,
      {
        title: t(
          "watermark.tooltip.formatting.security.title",
          "Security Option",
        ),
        description: t(
          "watermark.tooltip.formatting.security.text",
          "Convert the final PDF to an image-based format for enhanced security.",
        ),
        bullets: [
          t(
            "watermark.tooltip.formatting.security.bullet1",
            "Prevents text selection and copying",
          ),
          t(
            "watermark.tooltip.formatting.security.bullet2",
            "Makes watermarks harder to remove",
          ),
          t(
            "watermark.tooltip.formatting.security.bullet3",
            "Results in larger file sizes",
          ),
          t(
            "watermark.tooltip.formatting.security.bullet4",
            "Best for sensitive or copyrighted content",
          ),
        ],
      },
    ],
  };
};
