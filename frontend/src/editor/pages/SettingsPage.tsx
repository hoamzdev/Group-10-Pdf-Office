import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  Suspense,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "@editor/ui/Icon";
import { useTranslation } from "react-i18next";
import { LoadingFallback } from "@editor/components/shared/LoadingFallback";
import { useSectionHeadings } from "@editor/components/settings/useSectionHeadings";
import { useActiveHeading } from "@editor/components/settings/useActiveHeading";
import { InfoTooltip } from "@editor/ui/InfoTooltip";
import { Badge, Tooltip } from "@mantine/core";
import { SettingsMobileBackButton } from "@editor/components/shared/config/SettingsMobileBackButton";
import { SettingsNavChevron } from "@editor/components/shared/config/SettingsNavChevron";
import { useSettingsNav } from "@editor/components/settings/useSettingsNav";
import SuperSearch from "@editor/components/shared/superSearch/SuperSearch";
import { useEditorSearchScopes } from "@editor/hooks/useSuperSearch";
import { useTitleBarStrip } from "@editor/contexts/TitleBarStripContext";
import type { NavKey } from "@editor/components/shared/config/types";
import { useIsMobile } from "@editor/hooks/useIsMobile";
import { useLicenseAlert } from "@editor/hooks/useLicenseAlert";
import {
  UnsavedChangesProvider,
  useUnsavedChanges,
} from "@editor/contexts/UnsavedChangesContext";
import { QuickNavHostBridge } from "@editor/components/shared/quickNav/QuickNavHostBridge";
import { EDITOR_BASENAME } from "@editor/routes/editorBasename";
import { READER_PATH } from "@editor/routes/readerRoute";
import { usePreferences } from "@editor/contexts/PreferencesContext";
import { stripBasePath } from "@editor/constants/app";
import { Z_INDEX_OVER_CONFIG_MODAL } from "@editor/styles/zIndex";
import "@editor/components/shared/config/settingsSections.css";
import "@editor/pages/SettingsPage.css";

const ANCHOR_POLL_MS = 150;
const ANCHOR_WAIT_MS = 5000;

function sectionFromPath(pathname: string): string | null {
  const match = stripBasePath(pathname).match(/\/settings\/([^/?#]+)/);
  return match?.[1] ?? null;
}

const SettingsPageInner: React.FC = () => {
  const { t } = useTranslation();
  const [contentRef, setContentRef] = useState<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const licenseAlert = useLicenseAlert();
  const { confirmIfDirty } = useUnsavedChanges();
  const { preferences } = usePreferences();
  const goToStartupView = () => {
    const view = preferences.defaultStartupView;
    navigate(view === "read" ? READER_PATH : EDITOR_BASENAME);
  };

  const searchScopes = useEditorSearchScopes();
  
  const strip = useTitleBarStrip();
  const [mobilePane, setMobilePane] = useState<"nav" | "content">(() =>
    sectionFromPath(window.location.pathname) ? "content" : "nav",
  );

  const leave = useCallback(() => {
    navigate(EDITOR_BASENAME, { replace: true });
  }, [navigate]);

  const { sections, overlay, aliases, pending } = useSettingsNav(leave);
  const items = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const showSectionNav = items.length > 1;

  const urlSection = sectionFromPath(location.pathname);
  const activeItem = useMemo(
    () => items.find((i) => i.key === urlSection) ?? null,
    [items, urlSection],
  );
  const activeGroup = useMemo(
    () =>
      sections.find((s) => s.items.some((i) => i.key === activeItem?.key))
        ?.title,
    [sections, activeItem],
  );

  useEffect(() => {

    if (items.length === 0 || activeItem || pending) return;
    const alias = urlSection ? aliases?.[urlSection] : undefined;
    const target = alias ?? items.find((i) => !i.disabled)?.key ?? items[0].key;

    const hash = location.hash || (alias ? `#${urlSection}` : "");
    navigate(`/settings/${target}${location.search}${hash}`, {
      replace: true,
    });
  }, [
    items,
    activeItem,
    pending,
    urlSection,
    aliases,
    location.search,
    location.hash,
    navigate,
  ]);

  const switchSection = useCallback(
    (key: NavKey) => {
      navigate(`/settings/${key}`, { replace: true });
    },
    [navigate],
  );

  const handleNavigation = useCallback(
    async (key: NavKey) => {
      if (!(await confirmIfDirty())) return;
      switchSection(key);
      setMobilePane("content");
    },
    [confirmIfDirty, switchSection],
  );

  const handleMobileBack = useCallback(async () => {
    if (!(await confirmIfDirty())) return;
    setMobilePane("nav");
  }, [confirmIfDirty]);

  const requestNavigation = useCallback(
    (go: () => void) => {
      void confirmIfDirty().then((ok) => {
        if (ok) go();
      });
    },
    [confirmIfDirty],
  );

  useEffect(() => {
    const handler = (ev: Event) => {
      const key = (ev as CustomEvent<{ key?: NavKey }>).detail?.key;
      if (key) switchSection(key);
    };
    window.addEventListener("appConfig:navigate", handler);
    return () => window.removeEventListener("appConfig:navigate", handler);
  }, [switchSection]);

  const headings = useSectionHeadings(activeItem?.key, contentRef);
  const { focus: focusHeading } = useActiveHeading(
    contentRef,
    headings,
  );

  const anchor = decodeURIComponent(location.hash.replace(/^#/, ""));
  const activeKey = activeItem?.key;

  useEffect(() => {
    if (!anchor || !activeKey) return;
    let raf = 0;
    let timer = 0;
    const giveUpAt = Date.now() + ANCHOR_WAIT_MS;
    const attempt = () => {
      if (document.getElementById(anchor)) {
        raf = window.requestAnimationFrame(() => focusHeading(anchor));
      } else if (Date.now() < giveUpAt) {
        timer = window.setTimeout(attempt, ANCHOR_POLL_MS);
      }
    };
    timer = window.setTimeout(attempt, ANCHOR_POLL_MS);
    return () => {
      window.clearTimeout(timer);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [activeKey, anchor, focusHeading]);

  const fullBleed = activeItem?.fullBleed ?? false;

  return (
    <div className="settings-page">
      <QuickNavHostBridge
        requestNavigation={requestNavigation}
        onGoToStartupView={goToStartupView}
      />

      {showSectionNav && <aside
        className={`settings-page__nav modal-nav ${isMobile ? "mobile" : ""}`}
        style={
          isMobile && mobilePane !== "nav" ? { display: "none" } : undefined
        }
        aria-label={t("settings.title", "Settings")}
      >
        <div className="settings-page__nav-head">
          <span className="settings-page__nav-title">
            {t("settings.title", "Settings")}
          </span>
        </div>

        <div className="modal-nav-scroll">
          {sections.map((section) => {
            const groupId = section.id ?? section.title;

            const solo = section.items.length === 1;
            return (
              <div
                key={groupId}
                className="modal-nav-section"
                data-group={!solo || undefined}
              >
                {!solo && (

                  <h2 className="settings-page__group">{section.title}</h2>
                )}
                <div
                  id={`settings-group-${groupId}`}
                  className="modal-nav-section-items"
                >
                  {section.items.map((item) => {
                    const isActive = activeItem?.key === item.key;
                    const isDisabled = item.disabled ?? false;
                    const showPlanWarning =
                      item.key === "adminPlan" &&
                      licenseAlert.active &&
                      licenseAlert.audience === "admin";
                    const row = (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isDisabled) void handleNavigation(item.key);
                        }}
                        className={`modal-nav-item ${isActive ? "active" : ""} ${isMobile ? "mobile" : ""}`}
                        data-tour={`admin-${item.key}-nav`}
                        aria-current={isActive ? "page" : undefined}

                        aria-disabled={isDisabled || undefined}
                      >
                        <Icon
                          name={item.icon}
                          size={18}
                          className="settings-page__nav-icon"
                        />
                        <span className="settings-page__nav-label">
                          {item.label}
                        </span>
                        {item.badge && (
                          <Badge
                            size="xs"
                            variant="light"
                            color={item.badgeColor ?? "orange"}
                            className="modal-nav-item-badge"
                          >
                            {item.badge}
                          </Badge>
                        )}
                        {showPlanWarning && (
                          <Icon
                            name="triangle-alert"
                            size={14}
                            className="settings-page__nav-warning"
                          />
                        )}
                        <SettingsNavChevron show={isMobile} />
                      </button>
                    );
                    return isDisabled && item.disabledTooltip ? (
                      <Tooltip
                        key={item.key}
                        label={item.disabledTooltip}
                        position="right"
                        withArrow
                        zIndex={Z_INDEX_OVER_CONFIG_MODAL}
                      >
                        {row}
                      </Tooltip>
                    ) : (
                      <React.Fragment key={item.key}>
                        {row}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </aside>}

      <div
        className="settings-page__main modal-content"
        style={
          showSectionNav && isMobile && mobilePane !== "content" ? { display: "none" } : undefined
        }
      >
        {!strip.enabled && (
          <div className="settings-page__search-bar">
            <SuperSearch
              inputId="settings-search-input"
              scopes={searchScopes}
              dropdownClassName="settings-search-dropdown"
            />
          </div>
        )}
        <div className="modal-content-scroll" ref={setContentRef}>
          {showSectionNav && isMobile && (
            <div className="settings-page__mobile-bar modal-header">
              <SettingsMobileBackButton
                show
                onClick={() => void handleMobileBack()}
              />
              <span className="settings-page__mobile-bar-title">
                {activeGroup}
              </span>
            </div>
          )}
          <div className={`modal-body${fullBleed ? " is-full-bleed" : ""}`}>
            {activeItem && !fullBleed && (
              <header className="settings-page__header">
                {activeGroup && (
                  <span className="settings-page__eyebrow">{activeGroup}</span>
                )}
                <div className="settings-page__title-row">
                  <h1 className="settings-page__title">{activeItem.label}</h1>
                  {activeItem.description && (
                    <InfoTooltip
                      label={activeItem.description}
                      position="right"
                    />
                  )}
                </div>
              </header>
            )}
            {/* Its own boundary: a section that suspends must not take the
                nav and the header down with it. */}
            <Suspense fallback={<LoadingFallback />}>
              {activeItem?.component}
            </Suspense>
          </div>
        </div>
      </div>

      {overlay}
    </div>
  );
};

export default function SettingsPage() {
  return (
    <UnsavedChangesProvider>
      <SettingsPageInner />
    </UnsavedChangesProvider>
  );
}
