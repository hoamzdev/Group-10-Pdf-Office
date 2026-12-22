import React, { useCallback, useEffect, useState } from "react";
import { Group, NumberInput, Select, Stack, Text, Grid } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Button } from "@editor/ui/Button";
import type { MeasureScale } from "@editor/utils/measurementTypes";
import {
  generateScaleLabel,
  parsePresetRatio,
  calculateScaleFactor,
  getUnitOptions,
} from "@editor/utils/measurementUtils";

const PRESET_SCALES = ["1:5", "1:10", "1:20", "1:50", "1:100", "1:150"];

interface ScaleSettingsPanelProps {
  onApplyScale: (scale: MeasureScale) => void;
  onResetScale?: () => void;
  onStartCalibration?: () => void;
  onCancelCalibration?: () => void;
  isCalibrationActive?: boolean;
  currentScale?: MeasureScale | null;
  onClose?: () => void;
}

export function ScaleSettingsPanel({
  onApplyScale,
  onResetScale,
  onStartCalibration,
  onCancelCalibration,
  isCalibrationActive = false,
  currentScale,
  onClose,
}: ScaleSettingsPanelProps) {
  const { t } = useTranslation();
  const [ratio, setRatio] = useState<string | number>(
    currentScale?.ratio ?? "",
  );
  const [unit, setUnit] = useState<string>(currentScale?.unit || "m");
  const [presetSelected, setPresetSelected] = useState<string | null>(null);
  const [ratioError, setRatioError] = useState<string | null>(null);
  const [unitError, setUnitError] = useState<string | null>(null);

  const clearErrors = useCallback(() => {
    setRatioError(null);
    setUnitError(null);
  }, []);

  const clearRatioError = useCallback(() => {
    setRatioError(null);
  }, []);

  const clearUnitError = useCallback(() => {
    setUnitError(null);
  }, []);

  useEffect(() => {
    if (currentScale) {
      
      setRatio(currentScale.ratio ?? "");
      setUnit(currentScale.unit);
      clearErrors();

      const matchedPreset =
        currentScale.ratio !== null
          ? PRESET_SCALES.find(
              (preset) => parsePresetRatio(preset) === currentScale.ratio,
            )
          : null;
      setPresetSelected(matchedPreset ?? null);
    } else {
      
      setRatio("");
      setUnit("m");
      setPresetSelected(null);
      clearErrors();
    }
  }, [currentScale, clearErrors]);

  const handlePresetClick = (preset: string) => {
    const presetRatio = parsePresetRatio(preset);
    if (presetRatio === null) return;

    setPresetSelected(preset);
    setRatio(presetRatio);
    clearRatioError();
    
    applyScale(presetRatio, unit);
    
    onClose?.();
  };

  const handleRatioChange = (value: string | number) => {
    clearRatioError();

    if (value === "") {
      setRatio("");
      setPresetSelected(null);
      return;
    }

    setRatio(value);
    
    setPresetSelected(null);
  };

  const parseRatioValue = (value: string | number): number | null => {
    if (typeof value === "number") return Number.isNaN(value) ? null : value;

    const trimmedValue = value.trim();
    if (!trimmedValue) return null;

    const numValue = Number(trimmedValue);
    return Number.isNaN(numValue) ? null : numValue;
  };

  const handleUnitChange = (val: string | null) => {
    if (!val) return;
    setUnit(val);
    clearUnitError();
    
    const numValue = parseRatioValue(ratio);
    if (numValue && numValue > 0) {
      
      applyScale(numValue, val, true);
    }
  };

  const validateRatio = (): number | null => {
    const numValue = parseRatioValue(ratio);
    if (numValue === null || numValue === undefined || isNaN(numValue)) {
      setRatioError(t("scaleSettings.ratioRequired", "Ratio is required"));
      return null;
    }
    if (numValue <= 0) {
      setRatioError(
        t("scaleSettings.ratioPositive", "Ratio must be greater than zero"),
      );
      return null;
    }
    return numValue;
  };

  const applyScale = (
    scaleRatio: number,
    scaleUnit: string,
    shouldClose = false,
  ) => {
    if (!scaleRatio || scaleRatio <= 0) return;

    try {
      
      const factor = calculateScaleFactor(scaleRatio, scaleUnit);

      const scale: MeasureScale = {
        factor,
        ratio: scaleRatio,
        unit: scaleUnit,
      };

      onApplyScale(scale);
      clearUnitError();
      
      if (shouldClose) {
        onClose?.();
      }
    } catch (err) {
      console.error("Invalid unit:", scaleUnit, err);
      setUnitError(
        t("scaleSettings.unitInvalid", "Invalid unit: {{scaleUnit}}", {
          scaleUnit,
        }),
      );
    }
  };

  const handleApply = () => {
    const numValue = validateRatio();
    if (numValue === null) return;
    
    applyScale(numValue, unit, true);
  };

  const handleCalibrationToggle = () => {
    clearErrors();
    if (isCalibrationActive) {
      onCancelCalibration?.();
    } else {
      onStartCalibration?.();
    }
    onClose?.();
  };

  return (
    <Stack gap="md" style={{ padding: "0.75rem", minWidth: "300px" }}>
      {/* Preset Scales Section */}
      <div>
        <Text size="sm" fw={600} mb="xs">
          {t("scaleSettings.presets", "Preset Scales")}
        </Text>
        <Grid gutter="xs">
          {PRESET_SCALES.map((preset) => (
            <Grid.Col span={4} key={preset}>
              <Button
                variant={presetSelected === preset ? "primary" : "tertiary"}
                size="sm"
                fontSize="xs"
                fullWidth
                onClick={() => handlePresetClick(preset)}
              >
                {preset}
              </Button>
            </Grid.Col>
          ))}
        </Grid>
      </div>

      {/* Custom Scale Section */}
      <div>
        <Text size="sm" fw={600} mb="xs">
          {t("scaleSettings.customScale", "Custom Scale")}
        </Text>
        <Group grow>
          <div>
            <NumberInput
              key={`ratio-${currentScale?.ratio ?? "empty"}`}
              label={t("scaleSettings.ratio", "Scale Ratio")}
              placeholder={t(
                "scaleSettings.ratioPlaceholder",
                "e.g., 100 (1 page unit = 100 real units)",
              )}
              value={ratio}
              onChange={handleRatioChange}
              min={0.1}
              step={1}
              size="xs"
              error={ratioError}
            />
          </div>
          <div onMouseDown={(e) => e.stopPropagation()}>
            <Select
              label={t("scaleSettings.unit", "Unit")}
              data={getUnitOptions(t)}
              value={unit}
              onChange={handleUnitChange}
              size="xs"
              searchable
              error={unitError}
            />
          </div>
        </Group>
        <Text size="xs" c="dimmed" mt="xs">
          {t(
            "scaleSettings.ratioHelp",
            "Ratio: 1 page unit = X real-world units",
          )}
        </Text>
      </div>

      <Button onClick={handleApply} fullWidth size="sm">
        {t("scaleSettings.apply", "Apply Scale")}
      </Button>

      {/* Active Scale Display */}
      <div
        style={{
          padding: "0.5rem",
          backgroundColor: currentScale
            ? "rgba(30, 136, 229, 0.1)"
            : "rgba(158, 158, 158, 0.1)",
          borderRadius: "4px",
        }}
      >
        <Text size="xs" c={currentScale ? "blue" : "dimmed"}>
          <strong>{t("scaleSettings.activeScale", "Active Scale")}:</strong>{" "}
          {currentScale && currentScale.ratio
            ? generateScaleLabel(currentScale.ratio, currentScale.unit)
            : currentScale && !currentScale.ratio
              ? t("scaleSettings.customUnit", "{{unit}} (custom)", {
                  unit: currentScale.unit,
                })
              : t("scaleSettings.noneSet", "No custom scale set")}
        </Text>
      </div>

      {/* Calibration Mode */}
      <Button
        onClick={handleCalibrationToggle}
        fullWidth
        variant={isCalibrationActive ? "primary" : "secondary"}
        size="sm"
        disabled={
          isCalibrationActive ? !onCancelCalibration : !onStartCalibration
        }
        title={t(
          "scaleSettings.calibrationTooltip",
          "Measure a known distance to calculate the scale automatically",
        )}
      >
        {isCalibrationActive
          ? t("scaleSettings.calibrating", "Calibrating")
          : t("scaleSettings.calibrate", "Calibrate")}
      </Button>

      {/* Reset Button */}
      {currentScale && (
        <Button
          onClick={() => onResetScale?.()}
          fullWidth
          variant="secondary"
          size="sm"
        >
          {t("scaleSettings.reset", "Reset to Defaults")}
        </Button>
      )}
    </Stack>
  );
}
