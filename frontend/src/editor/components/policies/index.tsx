import type { FolderRecord } from "@editor/types/folder";

import type { ReactNode } from "react";

import { Icon, type IconName } from "@editor/ui/Icon";

export function CreateProcessingFolderButton() {
  return null;
}

export function EditorPipelinesPanel() {
  return null;
}

export interface FolderProcessingSetupProps {
  
  folder: FolderRecord | null;
  onClose: () => void;
}

export function FolderProcessingSetup(_props: FolderProcessingSetupProps) {
  return null;
}

export function PolicyAutoRunController() {
  return null;
}

export interface FolderSweepWallProps {
  
  policyId?: string;
}

export function FolderSweepWall(_props: FolderSweepWallProps) {
  return null;
}

const POLICY_CATEGORY_ICONS: Record<string, IconName> = {
  ingestion: "layers",
  security: "shield",
  classification: "tag",
  compliance: "circle-check",
  routing: "git-fork",
  retention: "clock",
};

const FALLBACK_ICON: IconName = "tag";

export function policyCategoryIcon(
  policyKey: string,
  size: number | string = "1em",
  className?: string,
): ReactNode {
  return (
    <Icon
      name={POLICY_CATEGORY_ICONS[policyKey] ?? FALLBACK_ICON}
      size={size}
      className={className}
    />
  );
}

export interface PolicyRunRecord {
  runId: string;
  policyKey: string;
  fileId: string;
  fileName: string;
  status: string;
  currentStep?: number;
  stepCount?: number;
  error: string | null;
  retrying?: boolean;
  startedAt: number;
}

export const POLICY_IN_FLIGHT_STATUSES = [
  "PENDING",
  "RUNNING",
  "WAITING_FOR_INPUT",
] as const;

export function usePolicyRuns(): PolicyRunRecord[] {
  return [];
}

export function usePoliciesEnabled(): boolean {
  return false;
}
