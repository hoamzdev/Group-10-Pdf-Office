import { type ReactNode } from "react";
import { ServerSetupGate } from "@editor/components/startup/ServerSetupGate";

export function StartupSetup({ children }: { children: ReactNode }) {
  return <ServerSetupGate>{children}</ServerSetupGate>;
}
