import type React from "react";
import {
  NumberInput as MantineNumberInput,
  type NumberInputProps as MantineNumberInputProps,
} from "@mantine/core";
import { useInputAria } from "@editor/ui/ariaForwarding";
import "@editor/ui/MantineForms.css";

const SUI_INPUT_VARS = {
  "--input-bg": "var(--c-input-bg)",
  "--input-bd": "var(--c-border)",
  "--input-bd-focus": "var(--c-primary)",
  "--input-radius": "var(--radius-md)",
  "--input-color": "var(--c-text)",
  "--input-placeholder-color": "var(--color-text-placeholder)",
  "--input-height-sm": "1.75rem",
  "--input-height-md": "2.25rem",
} as React.CSSProperties;

export type NumberInputSize = "sm" | "md";

export interface NumberInputProps {
  
  value?: number | string;
  onChange?: (value: number | string) => void;
  defaultValue?: number | string;

  min?: number;
  max?: number;
  step?: number;
  decimalScale?: number;
  fixedDecimalScale?: boolean;
  allowNegative?: boolean;
  allowDecimal?: boolean;
  clampBehavior?: "strict" | "blur" | "none";

  placeholder?: string;
  suffix?: string;
  prefix?: string;
  hideControls?: boolean;

  rightSection?: React.ReactNode;
  rightSectionWidth?: React.CSSProperties["width"];

  id?: string;
  name?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  onFocus?: React.FocusEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;

  inputSize?: NumberInputSize;
  invalid?: boolean;
}

type PassthroughProps = Omit<
  Pick<
    MantineNumberInputProps,
    | "value"
    | "onChange"
    | "defaultValue"
    | "min"
    | "max"
    | "step"
    | "decimalScale"
    | "fixedDecimalScale"
    | "allowNegative"
    | "allowDecimal"
    | "clampBehavior"
    | "placeholder"
    | "suffix"
    | "prefix"
    | "hideControls"
    | "rightSection"
    | "rightSectionWidth"
    | "id"
    | "name"
    | "aria-label"
    | "aria-describedby"
    | "required"
    | "disabled"
    | "readOnly"
    | "autoFocus"
    | "onFocus"
    | "onBlur"
    | "onKeyDown"
  >,
  never
>;

export function NumberInput({
  inputSize = "md",
  invalid,
  value,
  onChange,
  defaultValue,
  min,
  max,
  step,
  decimalScale,
  fixedDecimalScale,
  allowNegative,
  allowDecimal,
  clampBehavior,
  placeholder,
  suffix,
  prefix,
  hideControls,
  rightSection,
  rightSectionWidth,
  id,
  name,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  required,
  disabled,
  readOnly,
  autoFocus,
  onFocus,
  onBlur,
  onKeyDown,
}: NumberInputProps) {
  const inputRef = useInputAria({ describedBy: ariaDescribedBy });
  const passthroughProps: PassthroughProps = {
    value,
    onChange,
    defaultValue,
    min,
    max,
    step,
    decimalScale,
    fixedDecimalScale,
    allowNegative,
    allowDecimal,
    clampBehavior,
    placeholder,
    suffix,
    prefix,
    hideControls,
    rightSection,
    rightSectionWidth,
    id,
    name,
    "aria-label": ariaLabel,
    "aria-describedby": ariaDescribedBy,
    required,
    disabled,
    readOnly,
    autoFocus,
    onFocus,
    onBlur,
    onKeyDown,
  };

  return (
    <MantineNumberInput
      size={inputSize}

      error={invalid || ariaInvalid || undefined}
      
      withAsterisk={false}
      ref={inputRef}
      classNames={{
        wrapper: "sui-mantine-wrapper",
        control: "sui-mantine-control",
      }}
      styles={{ wrapper: SUI_INPUT_VARS }}
      {...passthroughProps}
    />
  );
}
