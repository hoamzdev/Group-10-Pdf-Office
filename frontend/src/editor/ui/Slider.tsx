import {
  Slider as MantineSlider,
  type SliderProps as MantineSliderProps,
} from "@mantine/core";
import { useThumbAria } from "@editor/ui/ariaForwarding";
import "@editor/ui/MantineForms.css";

export interface SliderMark {
  value: number;
  label?: React.ReactNode;
}

export interface SliderProps {
  value: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;

  marks?: SliderMark[];

  formatValue?: (value: number) => string;

  showValue?: boolean;

  id?: string;
  
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  disabled?: boolean;

  inputSize?: "sm" | "md";
}

type PassthroughProps = Omit<
  Pick<
    MantineSliderProps,
    | "value"
    | "onChange"
    | "min"
    | "max"
    | "step"
    | "marks"
    | "label"
    | "thumbLabel"
    | "id"
    | "disabled"
    | "size"
  >,
  never
>;

export function Slider({
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.01,
  marks,
  formatValue,
  showValue = true,
  id,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  disabled,
  inputSize = "md",
}: SliderProps) {
  const label = showValue
    ? (v: number) => (formatValue ? formatValue(v) : String(v))
    : null;

  const rootRef = useThumbAria(ariaDescribedBy, ariaInvalid);

  const passthroughProps: PassthroughProps = {
    value,
    onChange,
    min,
    max,
    step,
    marks,
    label,
    thumbLabel: ariaLabel,
    id,
    disabled,
    size: inputSize,
  };

  return (
    <MantineSlider
      ref={rootRef}
      classNames={{ root: "sui-mantine-slider" }}
      {...passthroughProps}
    />
  );
}
