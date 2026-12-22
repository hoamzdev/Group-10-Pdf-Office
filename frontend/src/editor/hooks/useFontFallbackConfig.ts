import { useEffect, useMemo, useState } from "react";
import { getLocalFontFallbackConfig } from "@editor/services/pdfiumFontFallback";
import { subscribeToFontBaseUrl } from "@editor/services/fontBaseUrl";

export function useFontFallbackConfig() {
  const [revision, setRevision] = useState(0);

  useEffect(
    () => subscribeToFontBaseUrl(() => setRevision((current) => current + 1)),
    [],
  );

  return useMemo(() => getLocalFontFallbackConfig(), [revision]);
}
