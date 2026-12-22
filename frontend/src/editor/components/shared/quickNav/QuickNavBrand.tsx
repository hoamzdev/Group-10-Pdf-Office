import { useTranslation } from "react-i18next";
import { BrandMark } from "@editor/components/shared/BrandMark";

export interface QuickNavBrandProps {
  
  onReturnHome: () => void;
}

export function QuickNavBrand({ onReturnHome }: QuickNavBrandProps) {
  const { t } = useTranslation();
  const label = t("quickNav.home", "HVH PDF");

  return (
    <div className="quick-nav-brand">
      <button
        type="button"
        className="quick-nav-brand-button"
        aria-label={label}
        onClick={onReturnHome}
      >
        <BrandMark height="1.6rem" />
      </button>
    </div>
  );
}
