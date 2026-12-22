import type { ReactNode } from "react";

export function useServerSetupPending(): boolean {
  return false;
}

export interface ServerSetupGateProps {
  children: ReactNode;
  
  passwordChange?: { usingDefaultCredentials: boolean };
  
  onPasswordChanged?: () => void;
}

export function ServerSetupLoading() {
  return null;
}

export function ServerSetupGate({ children }: ServerSetupGateProps) {
  return <>{children}</>;
}
