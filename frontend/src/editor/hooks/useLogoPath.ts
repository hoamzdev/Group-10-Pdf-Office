import { useMemo } from "react";
import { useLogoAssets } from "@editor/hooks/useLogoAssets";

export function useLogoPath(): { dark: string; light: string } {
  const { folderPath } = useLogoAssets();

  return useMemo(
    () => ({
      dark: `${folderPath}/logo.svg`,
      light: `${folderPath}/logo.svg`,
    }),
    [folderPath],
  );
}
