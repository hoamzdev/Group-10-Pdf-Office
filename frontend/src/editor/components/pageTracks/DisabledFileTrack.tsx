import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useTranslation } from "react-i18next";
import { Icon } from "@editor/ui/Icon";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Tooltip } from "@editor/components/shared/Tooltip";
import { PrivateContent } from "@editor/components/shared/PrivateContent";
import { truncateCenter } from "@editor/utils/textUtils";
import { FileId } from "@editor/types/file";
import {
  trackHandleId,
  trackZoneId,
} from "@editor/components/pageTracks/TrackRow";
import styles from "@editor/components/pageTracks/PageTracks.module.css";

interface DisabledFileTrackProps {
  fileId: FileId;
  name: string;
  onClose: () => void;
}

export function DisabledFileTrack({
  fileId,
  name,
  onClose,
}: DisabledFileTrackProps) {
  const { t } = useTranslation();
  const closeLabel = t("pageTracks.track.close", "Close file");
  const { listeners, setNodeRef: setHandleRef } = useDraggable({
    id: trackHandleId(fileId),
    data: { type: "trackHandle", fileId },
  });
  const { setNodeRef: setZoneRef } = useDroppable({
    id: trackZoneId(fileId),
    data: { type: "zone", fileId },
  });
  return (
    <section
      ref={setZoneRef}
      className={`${styles.track} ${styles.trackDisabled}`}
      data-track-file-id={fileId}
      data-unsupported
    >
      <header ref={setHandleRef} className={styles.trackHeader} {...listeners}>
        <span className={styles.trackName}>
          <PrivateContent>{truncateCenter(name, 40)}</PrivateContent>
        </span>
        <div className={styles.trackActions}>
          <Tooltip position="bottom" content={closeLabel}>
            <ActionIcon
              variant="quiet"
              size="sm"
              accent="danger"
              aria-label={closeLabel}
              onClick={onClose}
            >
              <Icon name="x" size="1rem" />
            </ActionIcon>
          </Tooltip>
        </div>
      </header>
    </section>
  );
}

export default DisabledFileTrack;
