import i18n from "i18next";
import {
  isEditorPolicyBlocked,
  isFileBlocked,
} from "@editor/services/policyBlockRegistry";
export { policySourceIds } from "@editor/services/policyBlockRegistry";

export class PolicyBlockedError extends Error {
  constructor() {
    super(i18n.t("policy.recoveryBody"));
    this.name = "PolicyBlockedError";
  }
}

export function assertFilesNotBlocked(
  fileIds: Iterable<string | undefined> = [],
): void {
  if (isEditorPolicyBlocked()) throw new PolicyBlockedError();
  for (const fileId of fileIds) {
    if (fileId && isFileBlocked(fileId)) throw new PolicyBlockedError();
  }
}
