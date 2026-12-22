import { useAppConfig } from "@editor/contexts/AppConfigContext";

export function useOfficeConversionDefault(_endpointName?: string): boolean {
  const { config } = useAppConfig();
  return Boolean(config?.cloudOfficeConversion);
}
