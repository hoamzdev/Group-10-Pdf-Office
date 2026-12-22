import type React from "react";
import {
  MultiSelect as MantineMultiSelect,
  type MultiSelectProps as MantineMultiSelectProps,
  type ComboboxData,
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

export type MultiSelectSize = "sm" | "md";

export interface MultiSelectProps {
  
  data: ComboboxData;
  value?: string[];
  onChange?: (value: string[]) => void;
  defaultValue?: string[];

  searchable?: boolean;
  clearable?: boolean;
  limit?: number;
  maxValues?: number;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  nothingFoundMessage?: React.ReactNode;
  maxDropdownHeight?: number | string;
  filter?: MantineMultiSelectProps["filter"];

  comboboxProps?: MantineMultiSelectProps["comboboxProps"];

  placeholder?: string;
  id?: string;
  name?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  onFocus?: React.FocusEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  onDropdownOpen?: () => void;
  onDropdownClose?: () => void;

  inputSize?: MultiSelectSize;
  invalid?: boolean;
}

type PassthroughProps = Omit<
  Pick<
    MantineMultiSelectProps,
    | "data"
    | "value"
    | "onChange"
    | "defaultValue"
    | "searchable"
    | "clearable"
    | "limit"
    | "maxValues"
    | "searchValue"
    | "onSearchChange"
    | "nothingFoundMessage"
    | "maxDropdownHeight"
    | "filter"
    | "comboboxProps"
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
    | "onDropdownOpen"
    | "onDropdownClose"
  >,
  never
>;

export function MultiSelect({
  inputSize = "md",
  invalid,
  data,
  value,
  onChange,
  defaultValue,
  searchable,
  clearable,
  limit,
  maxValues,
  searchValue,
  onSearchChange,
  nothingFoundMessage,
  maxDropdownHeight,
  filter,
  comboboxProps,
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
  onDropdownOpen,
  onDropdownClose,
}: MultiSelectProps) {
  const inputRef = useInputAria({ describedBy: ariaDescribedBy, required });
  const passthroughProps: PassthroughProps = {
    data,
    value,
    onChange,
    defaultValue,
    searchable,
    clearable,
    limit,
    maxValues,
    searchValue,
    onSearchChange,
    nothingFoundMessage,
    maxDropdownHeight,
    filter,
    comboboxProps,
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
    onDropdownOpen,
    onDropdownClose,
  };

  return (
    <MantineMultiSelect
      size={inputSize}

      error={invalid || ariaInvalid || undefined}

      withAsterisk={false}
      ref={inputRef}
      classNames={{
        wrapper: "sui-mantine-wrapper",
        dropdown: "sui-mantine-dropdown",
        pill: "sui-mantine-pill",
        pillsList: "sui-mantine-pills-list",
      }}
      styles={{ wrapper: SUI_INPUT_VARS }}
      {...passthroughProps}
    />
  );
}
