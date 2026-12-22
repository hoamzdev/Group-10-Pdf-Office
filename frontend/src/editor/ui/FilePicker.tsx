import { FileButton as MantineFileButton } from "@mantine/core";
import type { ForwardedRef, InputHTMLAttributes, ReactNode } from "react";
import { Button } from "@editor/ui/Button";
import type { ButtonProps } from "@editor/ui/Button";

type TriggerButtonProps = Omit<
  ButtonProps,
  "onClick" | "onChange" | "children"
>;

export interface FilePickerProps<
  Multiple extends boolean = false,
> extends TriggerButtonProps {
  
  onChange: (payload: Multiple extends true ? File[] : File | null) => void;
  accept?: string;
  multiple?: Multiple;
  
  resetRef?: ForwardedRef<() => void>;
  name?: string;
  capture?: boolean | "user" | "environment";
  
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  
  children?: ReactNode;
}

export function FilePicker<Multiple extends boolean = false>({
  onChange,
  accept,
  multiple,
  resetRef,
  name,
  capture,
  disabled,
  inputProps,
  children,
  ...buttonProps
}: FilePickerProps<Multiple>) {
  return (
    <MantineFileButton<Multiple>
      onChange={onChange}
      accept={accept}
      multiple={multiple}
      resetRef={resetRef}
      name={name}
      capture={capture}
      disabled={disabled}
      inputProps={inputProps}
    >
      {(props) => (
        <Button {...buttonProps} {...props} disabled={disabled}>
          {children}
        </Button>
      )}
    </MantineFileButton>
  );
}
