import { useEffect, useState, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import { Icon } from "@editor/ui/Icon";
import { getDesktopOs, DesktopOs } from "@editor/services/platformService";
import styles from "@editor/components/layout/TitleBarStrip.module.css";

const seedOs: DesktopOs = /Windows/i.test(navigator.userAgent)
  ? DesktopOs.Windows
  : /Mac/i.test(navigator.userAgent)
    ? DesktopOs.Mac
    : DesktopOs.Unknown;

interface TitleBarStripProps {
  
  children?: ReactNode;
}

export function TitleBarStrip({ children }: TitleBarStripProps) {
  const { t } = useTranslation();
  const [os, setOs] = useState<DesktopOs>(seedOs);
  const [maximized, setMaximized] = useState(false);
  const isWindows = os === DesktopOs.Windows;

  useEffect(() => {
    let mounted = true;
    void getDesktopOs().then((v) => {
      if (mounted) setOs(v);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isWindows || !isTauri()) return;
    const appWindow = getCurrentWindow();
    let unlisten: (() => void) | undefined;
    void appWindow.isMaximized().then(setMaximized);
    void appWindow
      .onResized(() => {
        void appWindow.isMaximized().then(setMaximized);
      })
      .then((u) => {
        unlisten = u;
      });
    return () => unlisten?.();
  }, [isWindows]);

  useEffect(() => {
    if (!isTauri()) return;
    const DOUBLE_CLICK_MS = 500;
    const DRAG_THRESHOLD_PX = 4;
    const INTERACTIVE =
      "button, a[href], input, textarea, select, label, summary," +
      '[role="button"], [role="tab"], [role="menuitem"], [role="switch"],' +
      '[role="slider"], [contenteditable="true"], [data-no-window-drag]';
    const draggableAt = (e: MouseEvent) => {
      if (e.button !== 0) return false;
      const el = e.target as Element | null;
      if (!el || !el.closest("[data-title-bar-strip]")) return false;
      return !el.closest(INTERACTIVE);
    };
    let pending: { x: number; y: number } | null = null;
    let lastDownAt = 0;
    const onMouseDown = (e: MouseEvent) => {
      if (!draggableAt(e)) {
        pending = null;
        return;
      }
      const now = Date.now();
      if (now - lastDownAt < DOUBLE_CLICK_MS) {
        pending = null;
        lastDownAt = 0;
        void getCurrentWindow().toggleMaximize();
        return;
      }
      lastDownAt = now;
      pending = { x: e.clientX, y: e.clientY };
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!pending) return;
      if (
        Math.abs(e.clientX - pending.x) > DRAG_THRESHOLD_PX ||
        Math.abs(e.clientY - pending.y) > DRAG_THRESHOLD_PX
      ) {
        pending = null;
        lastDownAt = 0;
        void getCurrentWindow().startDragging();
      }
    };
    const onMouseUp = () => {
      pending = null;
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  return (
    <div className={styles.strip} data-title-bar-strip data-os={os}>
      {children}
      {isWindows && (
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.button}
            onClick={() => void getCurrentWindow().minimize()}
            aria-label={t("desktop.titleBar.minimize", "Minimize")}
            tabIndex={-1}
          >
            <Icon name="minus" size="1em" />
          </button>
          <button
            type="button"
            className={styles.button}
            onClick={() => void getCurrentWindow().toggleMaximize()}
            aria-label={
              maximized
                ? t("desktop.titleBar.restore", "Restore")
                : t("desktop.titleBar.maximize", "Maximize")
            }
            tabIndex={-1}
          >
            {maximized ? (
              <Icon name="copy" size="1em" className={styles.restoreIcon} />
            ) : (
              <Icon name="square" size="1em" />
            )}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.close}`}
            onClick={() => void getCurrentWindow().close()}
            aria-label={t("common.close", "Close")}
            tabIndex={-1}
          >
            <Icon name="x" size="1em" />
          </button>
        </div>
      )}
    </div>
  );
}
