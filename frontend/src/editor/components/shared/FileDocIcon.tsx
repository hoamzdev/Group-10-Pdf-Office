import { Icon, type IconName } from "@editor/ui/Icon";
import { accentColor } from "@editor/utils/accentColors";

export type FileDocVariant =
  | "pdf"
  | "spreadsheet"
  | "doc"
  | "image"
  | "archive"
  | "code"
  | "generic";

export const VARIANT_COLORS: Record<FileDocVariant, string> = {
  pdf: accentColor("red"),
  spreadsheet: accentColor("green"),
  doc: accentColor("blue"),
  image: accentColor("violet"),
  archive: accentColor("orange"),
  code: accentColor("cyan"),
  generic: accentColor("gray"),
};

const DRAWINGS: Record<FileDocVariant, IconName> = {
  pdf: "file-doc-text",
  spreadsheet: "file-doc-sheet",
  doc: "file-doc-text",
  image: "file-doc-image",
  archive: "file-doc-archive",
  code: "file-doc-code",
  generic: "file-doc-text",
};

export function FileDocIcon({
  color,
  variant,
  size,
  className,
  style,
}: {
  color?: string;
  variant: FileDocVariant;
  size?: number | string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <Icon
      name={DRAWINGS[variant]}
      size={size}
      className={className}

      style={{ color: color ?? VARIANT_COLORS[variant], ...style }}
    />
  );
}
