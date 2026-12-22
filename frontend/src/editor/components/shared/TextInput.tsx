import React, { forwardRef } from "react";
import { useTranslation } from "react-i18next";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Icon } from "@editor/ui/Icon";
import styles from "@editor/components/shared/textInput/TextInput.module.css";

export interface TextInputProps {
  
  id: string;
  
  name: string;
  
  value: string;
  
  onChange: (value: string) => void;
  
  placeholder?: string;
  
  icon?: React.ReactNode;
  
  showClearButton?: boolean;
  
  onClear?: () => void;
  
  className?: string;
  
  style?: React.CSSProperties;
  
  autoComplete?: string;
  
  disabled?: boolean;
  
  readOnly?: boolean;
  
  "aria-label"?: string;
  
  role?: React.AriaRole;
  
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
  "aria-activedescendant"?: string;
  "aria-autocomplete"?: React.AriaAttributes["aria-autocomplete"];
  
  onFocus?: () => void;
  
  iconClickable?: boolean;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  (
    {
      id,
      name,
      value,
      onChange,
      placeholder,
      icon,
      showClearButton = true,
      onClear,
      className = "",
      style,
      autoComplete = "off",
      disabled = false,
      readOnly = false,
      "aria-label": ariaLabel,
      onFocus,
      iconClickable = false,
      ...props
    },
    ref,
  ) => {
    const { t } = useTranslation();
    const handleClear = () => {
      if (onClear) {
        onClear();
      } else {
        onChange("");
      }
    };

    const shouldShowClearButton =
      showClearButton && value.trim().length > 0 && !disabled && !readOnly;

    return (
      <div className={`${styles.container} ${className}`} style={style}>
        {icon && (
          <span
            className={styles.icon}
            style={{
              pointerEvents: iconClickable ? "auto" : "none",
              left: "12px",
            }}
          >
            {icon}
          </span>
        )}
        <input
          ref={ref}
          type="text"
          id={id}
          name={name}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.currentTarget.value)}
          autoComplete={autoComplete}
          className={styles.input}
          disabled={disabled}
          readOnly={readOnly}
          aria-label={ariaLabel}
          onFocus={onFocus}
          style={{
            paddingRight: shouldShowClearButton ? "40px" : "12px",
            paddingLeft: icon ? "40px" : "12px",
          }}
          {...props}
        />
        {shouldShowClearButton && (
          <ActionIcon
            variant="quiet"
            accent="neutral"
            shape="circle"
            className={styles.clearButton}
            style={
              {
                "--ai-size": "1.25rem",
                width: "1.25rem",
                height: "1.25rem",
              } as React.CSSProperties
            }
            onClick={handleClear}
            aria-label={t("textInput.clear", "Clear input")}
          >
            <Icon name="x" size="0.875rem" />
          </ActionIcon>
        )}
      </div>
    );
  },
);

TextInput.displayName = "TextInput";
