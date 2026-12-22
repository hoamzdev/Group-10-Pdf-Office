import { useState } from "react";
import { Popover } from "@mantine/core";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Icon } from "@editor/ui/Icon";
import { Tooltip } from "@editor/components/shared/Tooltip";
import BulkSelectionPanel from "@editor/components/shared/pageSelection/BulkSelectionPanel";
import { parseSelection } from "@editor/utils/bulkselection/parseSelection";

export interface SelectByNumberPopoverProps {
  label: string;
  
  pages: { id: string; pageNumber: number }[];
  
  maxPages: number;
  selectedPageIds: string[];
  
  onSelect: (pageNumbers: number[]) => void;
  disabled?: boolean;
  iconSize: string;
  className?: string;
  actionSize?: "sm" | "md";
}

export function SelectByNumberPopover({
  label,
  pages,
  maxPages,
  selectedPageIds,
  onSelect,
  disabled = false,
  iconSize,
  className,
  actionSize,
}: SelectByNumberPopoverProps) {
  const [csvInput, setCsvInput] = useState("");

  const applyInput = (override?: string) => {
    if (maxPages === 0) return;
    onSelect(parseSelection(override ?? csvInput, maxPages));
  };

  return (
    <Popover position="bottom" withArrow shadow="md" offset={8}>
      <Popover.Target>
        <div style={{ display: "inline-flex" }}>
          <Tooltip content={label} position="bottom">
            <ActionIcon
              variant="quiet"
              size={actionSize}
              className={className}
              disabled={disabled || maxPages === 0}
              aria-label={label}
            >
              <Icon name="file-digit" size={iconSize} />
            </ActionIcon>
          </Tooltip>
        </div>
      </Popover.Target>
      <Popover.Dropdown>
        {/* Portalled, but still a React child of a draggable track header:
            its pointer events must not reach the header's drag handle. */}
        <div
          style={{ minWidth: "24rem", maxWidth: "32rem" }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <BulkSelectionPanel
            csvInput={csvInput}
            setCsvInput={setCsvInput}
            selectedPageIds={selectedPageIds}
            displayDocument={{ pages }}
            onUpdatePagesFromCSV={applyInput}
          />
        </div>
      </Popover.Dropdown>
    </Popover>
  );
}
