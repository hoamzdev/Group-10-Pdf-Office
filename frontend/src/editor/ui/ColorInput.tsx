import {
  type FocusEventHandler,
  type CSSProperties,
  useEffect,
  useState,
} from "react";
import {
  ColorInput as MantineColorInput,
  type ColorInputProps as MantineColorInputProps,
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
} as CSSProperties;

export type ColorInputSize = "sm" | "md";

export interface ColorInputProps {
  
  value?: string;
  onChange?: (value: string) => void;
  
  onChangeEnd?: (value: string) => void;
  defaultValue?: string;

  format?: "hex" | "hexa" | "rgb" | "rgba" | "hsl" | "hsla";
  swatches?: string[];
  swatchesPerRow?: number;
  withPicker?: boolean;
  
  clampValue?: (value: string, previous: string) => string;

  popoverProps?: MantineColorInputProps["popoverProps"];

  placeholder?: string;
  id?: string;
  name?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  onFocus?: FocusEventHandler<HTMLInputElement>;
  onBlur?: FocusEventHandler<HTMLInputElement>;

  inputSize?: ColorInputSize;
  invalid?: boolean;
}

type PassthroughProps = Pick<
  MantineColorInputProps,
  | "value"
  | "onChange"
  | "onChangeEnd"
  | "defaultValue"
  | "format"
  | "swatches"
  | "swatchesPerRow"
  | "withPicker"
  | "popoverProps"
  | "placeholder"
  | "id"
  | "name"
  | "aria-label"
  | "aria-describedby"
  | "required"
  | "disabled"
  | "readOnly"
  | "onFocus"
  | "onBlur"
>;

export function ColorInput({
  inputSize = "md",
  invalid,
  format = "hex",
  value,
  onChange,
  onChangeEnd,
  clampValue,
  defaultValue,
  swatches,
  swatchesPerRow,
  withPicker,
  popoverProps,
  placeholder,
  id,
  name,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  required,
  disabled,
  readOnly,
  onFocus,
  onBlur,
}: ColorInputProps) {
  const inputRef = useInputAria({ describedBy: ariaDescribedBy });

  const [clamped, setClamped] = useState(value ?? defaultValue ?? "");
  useEffect(() => {
    if (value !== undefined) setClamped(value);
  }, [value]);

  const constrainedProps = clampValue
    ? {
        value: clamped,
        onChange: (next: string) => {
          const c = clampValue(next, clamped);
          setClamped(c);
          onChange?.(c);
        },
        onChangeEnd: (next: string) => onChangeEnd?.(clampValue(next, clamped)),
      }
    : { value, onChange, onChangeEnd };

  const passthroughProps: PassthroughProps = {
    ...constrainedProps,
    defaultValue,
    format,
    swatches,
    swatchesPerRow,
    withPicker,
    popoverProps,
    placeholder,
    id,
    name,
    "aria-label": ariaLabel,
    "aria-describedby": ariaDescribedBy,
    required,
    disabled,
    readOnly,
    onFocus,
    onBlur,
  };

  return (
    <MantineColorInput
      size={inputSize}

      error={invalid || ariaInvalid || undefined}
      
      withAsterisk={false}
      ref={inputRef}
      classNames={{ wrapper: "sui-mantine-wrapper" }}
      styles={{ wrapper: SUI_INPUT_VARS }}
      {...passthroughProps}
    />
  );
}
