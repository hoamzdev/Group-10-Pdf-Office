import type React from "react";
import {
  Select as MantineSelect,
  type OptionsFilter,
  type SelectProps as MantineSelectProps,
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

const MUTED_INPUT = { color: "var(--c-text-muted)" };

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectOptionGroup {
  group: string;
  options: SelectOption[];
}

export type SelectSize = "sm" | "md";

export interface SelectProps {
  
  options: SelectOption[] | SelectOptionGroup[];
  value?: string | null;
  onChange?: (value: string | null) => void;
  defaultValue?: string;

  searchable?: boolean;
  
  onSearchChange?: (search: string) => void;
  
  filter?: OptionsFilter;
  
  allowDeselect?: boolean;
  clearable?: boolean;
  placeholder?: string;
  nothingFoundMessage?: React.ReactNode;
  maxDropdownHeight?: number | string;

  comboboxProps?: MantineSelectProps["comboboxProps"];

  id?: string;
  name?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  onFocus?: React.FocusEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;

  inputSize?: SelectSize;
  invalid?: boolean;
  
  muted?: boolean;
}

type PassthroughProps = Omit<
  Pick<
    MantineSelectProps,
    | "value"
    | "onChange"
    | "defaultValue"
    | "searchable"
    | "onSearchChange"
    | "filter"
    | "allowDeselect"
    | "clearable"
    | "placeholder"
    | "nothingFoundMessage"
    | "maxDropdownHeight"
    | "comboboxProps"
    | "id"
    | "name"
    | "aria-label"
    | "aria-labelledby"
    | "aria-describedby"
    | "required"
    | "disabled"
    | "readOnly"
    | "onFocus"
    | "onBlur"
  >,
  never
>;

export function Select({
  inputSize = "md",
  invalid,
  muted,
  options,
  value,
  onChange,
  defaultValue,
  searchable,
  onSearchChange,
  filter,
  allowDeselect,
  clearable,
  placeholder,
  nothingFoundMessage,
  maxDropdownHeight,
  comboboxProps,
  id,
  name,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  required,
  disabled,
  readOnly,
  onFocus,
  onBlur,
}: SelectProps) {
  const inputRef = useInputAria({ describedBy: ariaDescribedBy });
  const passthroughProps: PassthroughProps = {
    value,
    onChange,
    defaultValue,
    searchable,
    onSearchChange,
    filter,
    allowDeselect,
    clearable,
    placeholder,
    nothingFoundMessage,
    maxDropdownHeight,
    comboboxProps,
    id,
    name,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
    required,
    disabled,
    readOnly,
    onFocus,
    onBlur,
  };

  return (
    <MantineSelect
      data={options.map((option) =>
        "group" in option
          ? { group: option.group, items: option.options }
          : option,
      )}
      size={inputSize}

      error={invalid || ariaInvalid || undefined}
      
      withAsterisk={false}
      ref={inputRef}
      classNames={{
        wrapper: "sui-mantine-wrapper",
        dropdown: "sui-mantine-dropdown",
      }}
      styles={{
        wrapper: SUI_INPUT_VARS,
        input: muted ? MUTED_INPUT : undefined,
      }}
      {...passthroughProps}
    />
  );
}
