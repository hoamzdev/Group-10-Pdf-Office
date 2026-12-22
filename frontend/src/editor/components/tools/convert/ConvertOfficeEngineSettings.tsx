import { Switch } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useOfficeConversionDefault } from "@editor/hooks/useOfficeConversionDefault";
import { ConvertParameters } from "@editor/hooks/tools/convert/useConvertParameters";

interface ConvertOfficeEngineSettingsProps {
  parameters: Pick<ConvertParameters, "useCloudOfficeConvert">;
  onParameterChange: (key: "useCloudOfficeConvert", value: boolean) => void;
  disabled?: boolean;
  endpointName?: string;
}

const ConvertOfficeEngineSettings = ({
  parameters,
  onParameterChange,
  disabled = false,
  endpointName,
}: ConvertOfficeEngineSettingsProps) => {
  const { t } = useTranslation();
  const serverDefault = useOfficeConversionDefault(endpointName);
  const checked = parameters.useCloudOfficeConvert ?? serverDefault;

  return (
    <Switch
      data-testid="hvh-office-convert-switch"
      label={t(
        "convert.hvhOfficeConvert",
        "Use HVH PDF Office Convert (beta)",
      )}
      description={t(
        "convert.hvhOfficeConvertDescription",
        "Better, faster conversions with less memory. Turn off to use the standard converter.",
      )}
      checked={checked}
      onChange={(event) =>
        onParameterChange(
          "useCloudOfficeConvert",
          event.currentTarget.checked,
        )
      }
      disabled={disabled}
    />
  );
};

export default ConvertOfficeEngineSettings;
