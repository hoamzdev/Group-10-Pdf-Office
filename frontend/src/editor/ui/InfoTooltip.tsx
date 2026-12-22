import type { ReactNode } from "react";
import { Icon } from "@editor/ui/Icon";
import { Tooltip, type FloatingPosition } from "@mantine/core";
import { useTranslation } from "react-i18next";
import "@editor/ui/InfoTooltip.css";

export interface InfoTooltipProps {
  
  label: ReactNode;
  
  ariaLabel?: string;
  
  position?: FloatingPosition;
  
  zIndex?: number;
}

export function InfoTooltip({
  label,
  ariaLabel,
  position = "top",
  zIndex,
}: InfoTooltipProps) {
  const { t } = useTranslation();
  return (
    <Tooltip
      label={label}
      multiline
      w={260}
      withArrow
      position={position}
      zIndex={zIndex}
      events={{ hover: true, focus: true, touch: true }}
    >
      <button
        type="button"
        className="sui-info"
        aria-label={
          ariaLabel ??
          (typeof label === "string"
            ? label
            : t("common.moreInformation", "More information"))
        }
      >
        <Icon name="info" size={14} strokeWidth={2} />
      </button>
    </Tooltip>
  );
}
