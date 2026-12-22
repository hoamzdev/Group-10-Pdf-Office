import {
  TOOL_ENDPOINTS,
  type ToolApiParams,
  type ToolApiRequest,
  type ToolEndpoint,
} from "@editor/types/toolApiTypes";

export type { ToolApiParams, ToolApiRequest, ToolEndpoint };

const TOOL_ENDPOINT_SET: ReadonlySet<string> = new Set(TOOL_ENDPOINTS);

export function isToolEndpoint(value: string): value is ToolEndpoint {
  return TOOL_ENDPOINT_SET.has(value);
}

export function fileOnlyMapping(): {
  toApiParams: () => Record<string, never>;
  fromApiParams: () => Record<string, never>;
} {
  return { toApiParams: () => ({}), fromApiParams: () => ({}) };
}

export interface FormDataFiles {
  
  fileInput?: File | File[];
  
  [field: string]: File | File[] | undefined;
}

function appendPrimitive(
  formData: FormData,
  key: string,
  value: unknown,
): void {
  if (value === undefined || value === null) return;
  if (typeof value === "string") {
    formData.append(key, value);
  } else if (typeof value === "number" || typeof value === "boolean") {
    formData.append(key, `${value}`);
  } else if (typeof Blob !== "undefined" && value instanceof Blob) {
    
    formData.append(key, value);
  } else {

    throw new Error(
      `objectToFormData: field "${key}" has an unsupported value of type ` +
        `"${typeof value}"; expected a string, number, boolean, or File.`,
    );
  }
}

export function objectToFormData(
  params: ToolApiRequest,
  files?: FormDataFiles,
): FormData {
  const formData = new FormData();

  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        appendPrimitive(formData, key, item);
      }
    } else {
      appendPrimitive(formData, key, value);
    }
  }

  if (files) {
    for (const [field, value] of Object.entries(files)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        value.forEach((file) => formData.append(field, file));
      } else {
        formData.append(field, value);
      }
    }
  }

  return formData;
}
