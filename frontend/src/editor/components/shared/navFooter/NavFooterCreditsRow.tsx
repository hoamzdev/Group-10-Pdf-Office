import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Tooltip } from "@mantine/core";
import { ProgressBar } from "@editor/ui";
import "@editor/components/shared/navFooter/NavFooterCreditsRow.css";

export interface NavFooterCredits {
  
  remaining: number;
  
  total: number;
}

function creditsTone(remaining: number, total: number): string {
  if (remaining <= 0) return "danger";
  return total > 0 && remaining / total <= 0.2 ? "warning" : "success";
}

interface NavFooterCreditsRowProps {
  credits: NavFooterCredits;
  
  collapsed: boolean;
  
  label: string;
  
  onOpen?: () => void;
}

export function NavFooterCreditsRow({
  credits,
  collapsed,
  label,
  onOpen,
}: NavFooterCreditsRowProps) {
  const { t } = useTranslation();

  const total = Math.max(0, credits.total);
  const remaining = Math.min(Math.max(0, credits.remaining), total);
  const tone = creditsTone(remaining, total);
  const count = t("navFooter.credits.count", "{{remaining}} of {{total}}", {
    remaining: remaining.toLocaleString(),
    total: total.toLocaleString(),
  });

  return (
    <Tooltip
      label={`${label}: ${count}`}
      position="right"
      withinPortal
      disabled={!collapsed}
    >
      <Row onOpen={onOpen} label={`${label}: ${count}`}>
        {collapsed ? (

          <CreditsRing
            fraction={total > 0 ? remaining / total : 0}
            tone={tone}
            label={`${label}: ${count}`}
          />
        ) : (
          <>
            <div className="nav-footer__credits-head">
              <span className="nav-footer__dot" data-tone={tone} aria-hidden />
              <span className="nav-footer__credits-label">{label}</span>
              <span className="nav-footer__credits-count">{count}</span>
            </div>
            <ProgressBar
              value={total > 0 ? remaining / total : 0}
              height={6}
              color={`var(--c-${tone})`}
              label={`${label}: ${count}`}
            />
          </>
        )}
      </Row>
    </Tooltip>
  );
}

function CreditsRing({
  fraction,
  tone,
  label,
}: {
  fraction: number;
  tone: string;
  label: string;
}) {
  const RADIUS = 8;
  const circumference = 2 * Math.PI * RADIUS;
  const filled = Math.min(1, Math.max(0, fraction)) * circumference;

  return (
    
    <svg
      className="nav-footer__credits-ring"
      viewBox="0 0 20 20"
      role="img"
      aria-label={label}
    >
      <circle
        className="nav-footer__credits-ring-track"
        cx="10"
        cy="10"
        r={RADIUS}
      />
      <circle
        className="nav-footer__credits-ring-fill"
        cx="10"
        cy="10"
        r={RADIUS}
        stroke={`var(--c-${tone})`}
        strokeDasharray={`${filled} ${circumference - filled}`}
      />
    </svg>
  );
}

function Row({
  onOpen,
  label,
  children,
}: {
  onOpen?: () => void;
  label: string;
  children: ReactNode;
}) {
  const className = `nav-footer__row nav-footer__credits${
    onOpen ? " nav-footer__credits--actionable" : ""
  }`;
  if (!onOpen) return <div className={className}>{children}</div>;
  return (
    <button
      type="button"
      className={className}
      onClick={() => onOpen()}
      aria-label={label}
    >
      {children}
    </button>
  );
}
