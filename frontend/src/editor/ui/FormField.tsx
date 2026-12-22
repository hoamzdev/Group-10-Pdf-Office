import {
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode,
} from "react";
import { InfoTooltip } from "@editor/ui/InfoTooltip";
import "@editor/ui/FormField.css";

export interface FormFieldProps {
  label?: ReactNode;
  
  helperText?: ReactNode;
  
  info?: ReactNode;
  
  infoBeforeLabel?: boolean;
  
  infoZIndex?: number;
  
  error?: ReactNode;
  required?: boolean;
  
  children: ReactElement<{
    id?: string;
    "aria-invalid"?: boolean;
    "aria-describedby"?: string;
    required?: boolean;
  }>;
  className?: string;
}

export function FormField({
  label,
  helperText,
  info,
  infoBeforeLabel = false,
  infoZIndex,
  error,
  required,
  children,
  className,
}: FormFieldProps) {
  const autoId = useId();
  if (!isValidElement(children)) {
    throw new Error("FormField requires exactly one React element child");
  }
  const controlId = children.props.id ?? autoId;
  const describedById = error || helperText ? `${controlId}-help` : undefined;

  const child = cloneElement(children, {
    id: controlId,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedById,
    required: required ?? children.props.required,
  });

  return (
    <div
      className={["sui-field", error ? "sui-field--error" : "", className ?? ""]
        .filter(Boolean)
        .join(" ")}
    >
      {(label || info) && (
        <div className="sui-field__label-row">
          {info && infoBeforeLabel && (
            <InfoTooltip label={info} zIndex={infoZIndex} />
          )}
          {label && (
            <label htmlFor={controlId} className="sui-field__label">
              {label}
              {required && (
                <span className="sui-field__required" aria-hidden>
                  {" "}
                  *
                </span>
              )}
            </label>
          )}
          {info && !infoBeforeLabel && (
            <InfoTooltip label={info} zIndex={infoZIndex} />
          )}
        </div>
      )}
      <div className="sui-field__control">{child}</div>
      {(error || helperText) && (
        <div id={describedById} className="sui-field__help">
          {error ?? helperText}
        </div>
      )}
    </div>
  );
}
