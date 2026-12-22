import { HVHFile } from "@editor/types/fileContext";
import type { ResponseHandler } from "@editor/utils/toolResponseProcessor";
import { ToolId } from "@editor/types/toolId";
import type { ProcessingProgress } from "@editor/hooks/tools/shared/useToolState";
import {
  TOOL_FILE_FIELDS,
  type ToolApiParams,
  type ToolEndpoint,
} from "@editor/types/toolApiTypes";

export type { ProcessingProgress, ResponseHandler };

export type ToolOperationEndpoint = ToolEndpoint | null;

export enum ToolType {
  singleFile,
  multiFile,
  custom,
}

export type ExecuteDisabledReason =
  | "endpointUnavailable"
  | "filesLoading"
  | "noFiles"
  | "invalidParams"
  | "viewerMode"
  | null;

export interface CustomProcessorResult {
  
  files: File[];
  
  consumedAllInputs?: boolean;
}

export type FileParamKey<TParams> = {
  [K in keyof TParams]-?: NonNullable<TParams[K]> extends File | File[]
    ? K
    : never;
}[keyof TParams] &
  string;

export type BackendFileField<TEndpoint> =
  TEndpoint extends keyof typeof TOOL_FILE_FIELDS
    ? (typeof TOOL_FILE_FIELDS)[TEndpoint][number]
    : never;

export interface FileParamOverride<TParams, TEndpoint> {
  field: BackendFileField<TEndpoint>;
  param: FileParamKey<TParams>;
}

interface BaseToolOperationConfig<TParams, TEndpoint extends ToolEndpoint> {
  
  operationType: ToolId;

  filePrefix?: string;

  preserveBackendFilename?: boolean;

  responseHandler?: ResponseHandler;

  getErrorMessage?: (
    error: unknown,
  ) => string | null | Promise<string | null>;

  defaultParameters?: TParams;

  fileParamOverrides?: readonly FileParamOverride<TParams, TEndpoint>[];

  validateParams?: (params: TParams) => boolean;

  toApiParams?(params: TParams): ToolApiParams[TEndpoint];

  fromApiParams?(apiParams: ToolApiParams[TEndpoint]): Partial<TParams>;

  claimsStoredStep?(apiParams: Record<string, unknown>): boolean;

  consumesAllInputs?: boolean;
}

interface SingleFileToolBody<
  TParams,
  TEndpoint extends ToolEndpoint,
> extends BaseToolOperationConfig<TParams, TEndpoint> {
  
  toolType: ToolType.singleFile;

  buildFormData: (params: TParams, file: File) => FormData;

  customProcessor?: undefined;
}

export type SingleFileToolOperationConfig<
  TParams,
  TEndpoint extends ToolEndpoint = ToolEndpoint,
> = SingleFileToolBody<TParams, TEndpoint> &
  EndpointBinding<TParams, TEndpoint>;

interface MultiFileToolBody<
  TParams,
  TEndpoint extends ToolEndpoint,
> extends BaseToolOperationConfig<TParams, TEndpoint> {
  
  toolType: ToolType.multiFile;

  filePrefix: string;

  buildFormData: (params: TParams, files: File[]) => FormData;

  customProcessor?: undefined;
}

export type MultiFileToolOperationConfig<
  TParams,
  TEndpoint extends ToolEndpoint = ToolEndpoint,
> = MultiFileToolBody<TParams, TEndpoint> & EndpointBinding<TParams, TEndpoint>;

export interface CustomToolOperationConfig<
  TParams,
> extends BaseToolOperationConfig<TParams, ToolEndpoint> {
  
  toolType: ToolType.custom;

  buildFormData?: undefined;

  endpoint?: string | ((params: TParams) => string | undefined);

  endpoints?: readonly ToolEndpoint[];

  customProcessor: (
    params: TParams,
    files: File[],
  ) => Promise<CustomProcessorResult>;
}

export type ToolOperationConfig<
  TParams = void,
  TEndpoint extends ToolEndpoint = ToolEndpoint,
> =
  | SingleFileToolOperationConfig<TParams, TEndpoint>
  | MultiFileToolOperationConfig<TParams, TEndpoint>
  | CustomToolOperationConfig<TParams>;

type EndpointBinding<TParams, TEndpoint extends ToolEndpoint> =
  | { endpoint: TEndpoint | null; endpoints?: never }
  | {
      endpoint: (params: TParams) => TEndpoint | null;
      endpoints: readonly TEndpoint[];
    };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

export function defineSingleFileTool<
  TParams,
  const TEndpoint extends ToolEndpoint,
>(
  config: DistributiveOmit<
    SingleFileToolOperationConfig<TParams, TEndpoint>,
    "toolType"
  >,
): SingleFileToolOperationConfig<TParams, TEndpoint> {
  return {
    ...config,
    toolType: ToolType.singleFile,
  };
}

export function defineMultiFileTool<
  TParams,
  const TEndpoint extends ToolEndpoint,
>(
  config: DistributiveOmit<
    MultiFileToolOperationConfig<TParams, TEndpoint>,
    "toolType"
  >,
): MultiFileToolOperationConfig<TParams, TEndpoint> {
  return {
    ...config,
    toolType: ToolType.multiFile,
  };
}

export function defineCustomTool<TParams>(
  config: Omit<CustomToolOperationConfig<TParams>, "toolType">,
): CustomToolOperationConfig<TParams> {
  return { ...config, toolType: ToolType.custom };
}

export interface ToolOperationHook<TParams = void> {
  
  files: File[];
  thumbnails: string[];
  isGeneratingThumbnails: boolean;
  downloadUrl: string | null;
  downloadFilename: string;
  downloadLocalPath?: string | null;
  outputFileIds?: string[] | null;
  isLoading: boolean;
  status: string;
  errorMessage: string | null;
  progress: ProcessingProgress | null;
  willUseCloud?: boolean;

  getEligibleFiles?: (params: TParams, selectedFiles: HVHFile[]) => HVHFile[];
  executeOperation: (
    params: TParams,
    selectedFiles: HVHFile[],
  ) => Promise<void>;
  resetResults: () => void;
  clearError: () => void;
  cancelOperation: () => void;
  undoOperation: () => Promise<void>;
}
