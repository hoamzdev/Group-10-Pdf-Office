import React, { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Tooltip } from "@editor/components/shared/Tooltip";
import { ViewerContext } from "@editor/contexts/ViewerContext";
import { useSignature } from "@editor/contexts/SignatureContext";
import { useNavigationState } from "@editor/contexts/NavigationContext";

import { Icon } from "@editor/ui/Icon";
interface ViewerAnnotationControlsProps {
  currentView: string;
  disabled?: boolean;
}

export default function ViewerAnnotationControls({
  currentView,
  disabled = false,
}: ViewerAnnotationControlsProps) {
  const { t } = useTranslation();

  const viewerContext = React.useContext(ViewerContext);

  const { isPlacementMode } = useSignature();

  const { selectedTool } = useNavigationState();
  const isSignMode = selectedTool === "sign";

  const isInAnnotationTool =
    selectedTool === "annotate" ||
    selectedTool === "sign" ||
    selectedTool === "addImage" ||
    selectedTool === "addText";

  const isAnnotateActive = selectedTool === "annotate";
  const annotationsHidden = viewerContext
    ? !viewerContext.isAnnotationsVisible
    : false;

  const handleToggleAnnotationsVisibility = useCallback(() => {
    viewerContext?.toggleAnnotationsVisibility();
  }, [viewerContext]);

  if (isSignMode) {
    return null;
  }

  return (
    <>
      <Tooltip
        content={t(
          "workbenchBar.toggleAnnotations",
          "Toggle Annotations Visibility",
        )}
        position="bottom"
        offset={16}
        arrow
        portalTarget={document.body}
      >
        <ActionIcon
          variant={annotationsHidden ? "primary" : "tertiary"}
          className="workbench-bar-action-icon"
          onClick={handleToggleAnnotationsVisibility}
          disabled={
            disabled ||
            currentView !== "viewer" ||
            (isInAnnotationTool && !isAnnotateActive) ||
            isPlacementMode
          }
          data-active={annotationsHidden ? "true" : undefined}
          aria-pressed={annotationsHidden}
          aria-label={t(
            "workbenchBar.toggleAnnotations",
            "Toggle Annotations Visibility",
          )}
        >
          <Icon
            name={viewerContext?.isAnnotationsVisible ? "eye" : "eye-off"}
            size="1.25rem"
          />
        </ActionIcon>
      </Tooltip>
    </>
  );
}
