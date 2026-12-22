
const STORAGE_KEY_LAST_CALIBRATION_UNIT = "hvh_calibration_last_unit";

export function getLastCalibrationUnit(defaultUnit: string): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_LAST_CALIBRATION_UNIT);
    return stored && stored.trim() ? stored : defaultUnit;
  } catch {
    
    return defaultUnit;
  }
}

export function setLastCalibrationUnit(unit: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_LAST_CALIBRATION_UNIT, unit);
  } catch (error) {
    
    console.debug(
      "[MeasurementPreferences] Unable to persist unit preference:",
      error,
    );
  }
}
