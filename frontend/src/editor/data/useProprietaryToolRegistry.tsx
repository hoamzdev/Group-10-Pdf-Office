import { useMemo } from "react";
import { type ProprietaryToolRegistry } from "@editor/data/toolsTaxonomy";

export function useProprietaryToolRegistry(): ProprietaryToolRegistry {
  // oxlint-disable-next-line typescript/no-unnecessary-type-assertion -- proprietary builds run this stub, where ProprietaryToolId is not empty
  return useMemo(() => ({}) as ProprietaryToolRegistry, []);
}
