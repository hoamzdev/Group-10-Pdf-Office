import i18n from "i18next";
import { alert } from "@editor/components/toast";
import type { ToastAlertType } from "@editor/components/toast/types";
import { titleForStatus } from "@editor/services/httpErrorUtils";

interface ErrorToastMapping {
  regex: RegExp;
  i18nKey: string;
  defaultMessage: string;
  alertType?: ToastAlertType;
  titleKey?: string;
  defaultTitle?: string;
  expandable?: boolean;
}

const MAPPINGS: ErrorToastMapping[] = [
  {
    regex: /pdf contains an encryption dictionary/i,
    i18nKey: "errors.encryptedPdfMustRemovePassword",
    defaultMessage:
      "This PDF is encrypted. Please unlock it using the Unlock PDF Forms tool.",
  },
  {
    regex:
      /the pdf document is passworded and either the password was not provided or was incorrect/i,
    i18nKey: "errors.incorrectPasswordProvided",
    defaultMessage: "The PDF password is incorrect or not provided.",
  },
  {
    regex:
      /"code"\s*:\s*"no_images_found"|no embedded images were found in this pdf/i,
    i18nKey: "extractImages.error.noImagesFound",
    defaultMessage: "No images were found in this PDF.",
    alertType: "warning",
    titleKey: "extractImages.title",
    defaultTitle: "Extract Images",
    expandable: false,
  },
];

export function showSpecialErrorToast(
  rawError: string | undefined,
  options?: { status?: number },
): boolean {
  const message = (rawError || "").toString();
  if (!message) return false;

  for (const mapping of MAPPINGS) {
    if (mapping.regex.test(message)) {
      let body = mapping.defaultMessage;
      let title = mapping.defaultTitle ?? titleForStatus(options?.status);

      if (i18n.isInitialized) {
        body = i18n.t(mapping.i18nKey, {
          defaultValue: mapping.defaultMessage,
        });
        if (mapping.titleKey) {
          title = i18n.t(mapping.titleKey, {
            defaultValue: mapping.defaultTitle ?? title,
          });
        }
      }
      alert({
        alertType: mapping.alertType ?? "error",
        title,
        body,
        expandable: mapping.expandable ?? true,
        isPersistentPopup: false,
      });
      return true;
    }
  }
  return false;
}
