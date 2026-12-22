import { useId } from "react";
import "@editor/ui/ToggleSwitch.css";

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  
  label?: string;
  
  "aria-labelledby"?: string;
  
  description?: string;
  
  "aria-label"?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  
  "data-testid"?: string;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  "aria-labelledby": ariaLabelledBy,
  description,
  "aria-label": ariaLabel,
  disabled,
  size = "md",
  id,
  "data-testid": testId,
}: ToggleSwitchProps) {
  const autoId = useId();
  const controlId = id ?? autoId;
  return (
    <label
      className={`sui-toggle sui-toggle--${size}${disabled ? " is-disabled" : ""}`}
      htmlFor={controlId}
      data-testid={testId}
    >
      <input
        id={controlId}
        type="checkbox"
        role="switch"
        aria-labelledby={ariaLabelledBy}
        checked={checked}
        disabled={disabled}
        aria-label={label ? undefined : ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="sui-toggle__track" aria-hidden>
        <span className="sui-toggle__thumb" />
      </span>
      {(label || description) && (
        <span className="sui-toggle__text">
          {label && <span className="sui-toggle__label">{label}</span>}
          {description && (
            <span className="sui-toggle__desc">{description}</span>
          )}
        </span>
      )}
    </label>
  );
}
