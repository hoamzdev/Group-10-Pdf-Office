import { useState, type ReactNode } from "react";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Dropdown } from "@editor/ui/Dropdown";
import "@editor/ui/IconPicker.css";

export interface IconPickerOption {
  
  key: string;
  
  node: ReactNode;
  
  label?: string;
}

export interface IconPickerProps {
  
  value: string;
  onChange: (key: string) => void;
  
  options: IconPickerOption[];
  
  ariaLabel: string;
  size?: "sm" | "md" | "lg";
  
  disabled?: boolean;
}

export function IconPicker({
  value,
  onChange,
  options,
  ariaLabel,
  size = "sm",
  disabled = false,
}: IconPickerProps) {
  
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.key === value) ?? options[0];

  function pick(key: string) {
    onChange(key);
    setOpen(false);
  }

  return (
    <Dropdown.Root
      open={open}
      onOpenChange={disabled ? () => {} : setOpen}
      align="start"
    >
      <Dropdown.Trigger>
        <ActionIcon
          variant="secondary"
          size={size}
          aria-label={ariaLabel}
          disabled={disabled}
        >
          {selected?.node}
        </ActionIcon>
      </Dropdown.Trigger>
      <Dropdown.Menu>
        <div className="sui-icon-picker__grid">
          {options.map((option) => {
            const isSelected = option.key === value;
            return (
              <button
                key={option.key}
                type="button"
                className={
                  "sui-icon-picker__option" +
                  (isSelected ? " sui-icon-picker__option--selected" : "")
                }
                aria-label={option.label ?? option.key}
                aria-pressed={isSelected}
                onClick={() => pick(option.key)}
              >
                {option.node}
              </button>
            );
          })}
        </div>
      </Dropdown.Menu>
    </Dropdown.Root>
  );
}
