import { Tooltip } from "@mantine/core";
import { Icon } from "@editor/ui/Icon";
import { policyCategoryIcon } from "@editor/components/policies";
import { useTranslation } from "react-i18next";
import "@editor/components/shared/PolicyBadges.css";

export interface FileItemPolicyRef {
  id: string;
  name: string;
  
  accentColor: string;
  
  enforcing?: boolean;
  
  background?: boolean;
}

const MAX_VISIBLE = 3;

export function PolicyBadges({
  policies,
  className,
}: {
  policies: FileItemPolicyRef[];
  
  className?: string;
}) {
  const { t } = useTranslation();
  if (policies.length === 0) return null;
  return (
    <span
      className={`policy-badges${className ? ` ${className}` : ""}`}
      data-no-select
    >
      {policies.slice(0, MAX_VISIBLE).map((policy) => {
        const running = policy.enforcing || policy.background;
        return (
          <Tooltip
            key={policy.id}
            label={
              policy.enforcing
                ? t("policy.badgeEnforcing", "{{name}} enforcing...", {
                    name: policy.name,
                  })
                : policy.background
                  ? t("policy.badgeRunning", "{{name}} running...", {
                      name: policy.name,
                    })
                  : t("policy.badgeRan", "{{name}} policy ran on this file", {
                      name: policy.name,
                    })
            }
            withArrow
            position="top"
          >
            <span
              className={`policy-badge${running ? " policy-badge--enforcing" : ""}`}
              style={{ color: policy.accentColor }}
            >
              {running ? (
                <Icon name="refresh-cw" size={"0.7rem"} />
              ) : (
                policyCategoryIcon(policy.id, "0.7rem")
              )}
            </span>
          </Tooltip>
        );
      })}
    </span>
  );
}
