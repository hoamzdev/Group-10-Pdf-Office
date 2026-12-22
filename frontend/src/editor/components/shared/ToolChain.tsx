

import React from "react";
import { Text, Tooltip, Badge, Group } from "@mantine/core";
import { ToolOperation } from "@editor/types/file";
import { toolOperationLabel } from "@editor/utils/toolOperationLabel";
import { useTranslation } from "react-i18next";

interface ToolChainProps {
  toolChain: ToolOperation[];
  maxWidth?: string;
  displayStyle?: "text" | "badges" | "compact";
  size?: "xs" | "sm" | "md";
  color?: string;
}

const ToolChain: React.FC<ToolChainProps> = ({
  toolChain,
  maxWidth = "100%",
  displayStyle = "text",
  size = "xs",

  color = "var(--c-accent-text)",
}) => {
  const { t } = useTranslation();
  if (!toolChain || toolChain.length === 0) return null;

  const getToolName = (tool: ToolOperation) => toolOperationLabel(tool, t);

  const fullChainDisplay =
    displayStyle === "badges" ? (
      <Group gap="xs" wrap="wrap">
        {toolChain.map((tool, index) => (
          <React.Fragment key={`${tool.toolId}-${index}`}>
            <Badge size="sm" variant="light" color="blue">
              {getToolName(tool)}
            </Badge>
            {index < toolChain.length - 1 && (
              <Text size="sm" c="dimmed">
                →
              </Text>
            )}
          </React.Fragment>
        ))}
      </Group>
    ) : (
      <Text size="sm">{toolChain.map(getToolName).join(" → ")}</Text>
    );

  const getTruncatedDisplay = () => {
    if (toolChain.length <= 2) {
      
      return {
        text: toolChain.map(getToolName).join(" → "),
        isTruncated: false,
      };
    } else {
      
      return {
        text: `${getToolName(toolChain[0])} → +${toolChain.length - 2} → ${getToolName(toolChain[toolChain.length - 1])}`,
        isTruncated: true,
      };
    }
  };

  const { text: truncatedText, isTruncated } = getTruncatedDisplay();

  if (displayStyle === "compact") {
    const compactText =
      toolChain.length === 1
        ? getToolName(toolChain[0])
        : `${toolChain.length} tools`;
    const isCompactTruncated = toolChain.length > 1;

    const compactElement = (
      <Text
        size={size}
        style={{
          color,
          fontWeight: 500,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          maxWidth: `${maxWidth}`,
          cursor: isCompactTruncated ? "help" : "default",
        }}
      >
        {compactText}
      </Text>
    );

    return isCompactTruncated ? (
      <Tooltip label={fullChainDisplay} multiline withinPortal>
        {compactElement}
      </Tooltip>
    ) : (
      compactElement
    );
  }

  if (displayStyle === "badges") {
    const isBadgesTruncated = toolChain.length > 3;

    const badgesElement = (
      <div style={{ maxWidth: `${maxWidth}`, overflow: "hidden" }}>
        <Group gap="2px" wrap="nowrap">
          {toolChain.slice(0, 3).map((tool, index) => (
            <React.Fragment key={`${tool.toolId}-${index}`}>
              <Badge size={size} variant="light" color="blue">
                {getToolName(tool)}
              </Badge>
              {index < Math.min(toolChain.length - 1, 2) && (
                <Text size="xs" c="dimmed">
                  →
                </Text>
              )}
            </React.Fragment>
          ))}
          {toolChain.length > 3 && (
            <>
              <Text size="xs" c="dimmed">
                ...
              </Text>
              <Badge size={size} variant="light" color="blue">
                {getToolName(toolChain[toolChain.length - 1])}
              </Badge>
            </>
          )}
        </Group>
      </div>
    );

    return isBadgesTruncated ? (
      <Tooltip label={`${toolChain.map(getToolName).join(" → ")}`} withinPortal>
        {badgesElement}
      </Tooltip>
    ) : (
      badgesElement
    );
  }

  const textElement = (
    <Text
      size={size}
      style={{
        color,
        fontWeight: 500,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        maxWidth: `${maxWidth}`,
        cursor: isTruncated ? "help" : "default",
      }}
    >
      {truncatedText}
    </Text>
  );

  return isTruncated ? (
    <Tooltip label={fullChainDisplay} withinPortal>
      {textElement}
    </Tooltip>
  ) : (
    textElement
  );
};

export default ToolChain;
