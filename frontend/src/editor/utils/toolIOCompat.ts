

import {
  TOOL_IO,
  toolIOFor,
  type ToolArity,
  type ToolFormat,
  type ToolIOSpec,
  type ToolIOTable,
} from "@editor/types/toolIO";
import { detectFileExtension, getFileFormats } from "@editor/utils/fileUtils";
import type { HVHFileStub } from "@editor/types/fileContext";
import { getPdfAccess } from "@editor/services/pdfAccessService";
import {
  signedPdfEditRefused,
  supportsSessionUnlock,
} from "@editor/services/pdfSessionUnlock";

export type ToolDiagnosticSeverity = "ERROR" | "WARN" | "INFO";

export const ToolDiagnosticCode = {
  
  Undeclared: "undeclared-operation",
  
  FormatMismatch: "format-mismatch",
  
  OutputUncertain: "output-uncertain",
  
  SourceMismatch: "source-mismatch",
  
  FanOut: "fan-out",
  
  FanIn: "fan-in",
} as const;

export type ToolDiagnosticCode =
  (typeof ToolDiagnosticCode)[keyof typeof ToolDiagnosticCode];

export interface ToolDiagnostic {
  stepIndex: number;
  severity: ToolDiagnosticSeverity;
  code: ToolDiagnosticCode;
  
  detail: {
    operation: string;
    accepts?: ToolFormat[];
    produced?: ToolFormat;
  };
}

export interface ToolChainStep {
  
  operation: string;
  
  parameters?: Record<string, unknown>;
}

export interface ToolChainOptions {
  
  sourceFormat?: ToolFormat;
  toolIO?: ToolIOTable;
}

interface ResolvedOutput {
  format: ToolFormat;
  arity: ToolArity;
  
  certain: boolean;
}

function isMultiInput(arity: ToolArity): boolean {
  return arity === "MISO" || arity === "MIMO";
}

function isMultiOutput(arity: ToolArity): boolean {
  return arity === "SIMO" || arity === "MIMO";
}

function normalise(value: unknown): string {
  return value === null || value === undefined
    ? ""
    : String(value).trim().toLowerCase();
}

function acceptsFormat(spec: ToolIOSpec, format: ToolFormat): boolean {
  return (
    format === "ANY" ||
    spec.accepts.includes("ANY") ||
    spec.accepts.includes(format)
  );
}

export function resolveOutput(
  spec: ToolIOSpec,
  parameters?: Record<string, unknown>,
): ResolvedOutput {
  let sawUnknownParam = false;
  for (const rule of spec.cases ?? []) {
    let allHold = true;
    for (const condition of rule.when) {
      let raw: unknown;
      if (parameters && condition.param in parameters) {
        raw = parameters[condition.param];
      } else if (condition.default !== undefined) {
        
        raw = condition.default;
      } else {
        sawUnknownParam = true;
        allHold = false;
        continue;
      }
      const value = normalise(raw);
      allHold &&= condition.matches.some((match) => normalise(match) === value);
    }
    if (allHold) {
      return { format: rule.produces, arity: rule.arity, certain: true };
    }
  }
  return {
    format: spec.produces,
    arity: spec.arity,
    certain: !sawUnknownParam,
  };
}

export function validateToolChain(
  steps: ToolChainStep[],
  options: ToolChainOptions = {},
): ToolDiagnostic[] {
  const table = options.toolIO ?? TOOL_IO;
  const diagnostics: ToolDiagnostic[] = [];
  let carried: ResolvedOutput | null = null;

  steps.forEach((step, index) => {
    const spec = toolIOFor(step.operation, table);
    if (!spec) {
      diagnostics.push({
        stepIndex: index,
        severity: "WARN",
        code: ToolDiagnosticCode.Undeclared,
        detail: { operation: step.operation },
      });
      
      carried = null;
      return;
    }

    if (index === 0) {
      if (options.sourceFormat && !acceptsFormat(spec, options.sourceFormat)) {
        diagnostics.push({
          stepIndex: index,
          severity: "ERROR",
          code: ToolDiagnosticCode.SourceMismatch,
          detail: {
            operation: step.operation,
            accepts: spec.accepts,
            produced: options.sourceFormat,
          },
        });
      }
    } else if (carried !== null) {
      diagnostics.push(...checkTransition(index, step, spec, carried));
    }
    carried = resolveOutput(spec, step.parameters);
  });

  return diagnostics;
}

function checkTransition(
  index: number,
  step: ToolChainStep,
  spec: ToolIOSpec,
  previous: ResolvedOutput,
): ToolDiagnostic[] {
  const detail = {
    operation: step.operation,
    accepts: spec.accepts,
    produced: previous.format,
  };

  if (previous.format === "NONE") {
    return [
      {
        stepIndex: index,
        severity: "ERROR",
        code: ToolDiagnosticCode.FormatMismatch,
        detail,
      },
    ];
  }

  if (!acceptsFormat(spec, previous.format)) {
    return [
      {
        stepIndex: index,
        
        severity: previous.certain ? "ERROR" : "WARN",
        code: previous.certain
          ? ToolDiagnosticCode.FormatMismatch
          : ToolDiagnosticCode.OutputUncertain,
        detail,
      },
    ];
  }

  if (!previous.certain) {
    return [
      {
        stepIndex: index,
        severity: "WARN",
        code: ToolDiagnosticCode.OutputUncertain,
        detail,
      },
    ];
  }

  if (isMultiOutput(previous.arity)) {
    return [
      {
        stepIndex: index,
        severity: "INFO",
        code: isMultiInput(spec.arity)
          ? ToolDiagnosticCode.FanIn
          : ToolDiagnosticCode.FanOut,
        detail,
      },
    ];
  }

  return [];
}

export function chainOutputFormat(
  steps: ToolChainStep[],
  toolIO: ToolIOTable = TOOL_IO,
): ToolFormat | undefined {
  const last = steps.at(-1);
  if (!last) return undefined;
  const spec = toolIOFor(last.operation, toolIO);
  return spec ? resolveOutput(spec, last.parameters).format : undefined;
}

export function toolAcceptsFormat(
  operation: string,
  format: ToolFormat,
  toolIO: ToolIOTable = TOOL_IO,
): boolean {
  const spec = toolIOFor(operation, toolIO);
  return spec ? acceptsFormat(spec, format) : true;
}

export function toolAcceptsFile(
  operation: string | undefined,
  file: Pick<HVHFileStub, "name" | "type" | "processedFile"> & {
    id?: string;
  },
): boolean {
  if (signedPdfEditRefused(getPdfAccess(file.id), operation)) return false;
  const spec = operation ? toolIOFor(operation) : undefined;
  const formats =
    getPdfAccess(file.id) && supportsSessionUnlock(operation)
      ? getFileFormats({
          ...file,
          processedFile: {
            ...file.processedFile,
            pages: file.processedFile?.pages ?? [],
            isEncrypted: false,
          },
        })
      : getFileFormats(file);
  if (
    formats.includes("PDF_ENCRYPTED") &&
    (!spec || !acceptsFormat(spec, "PDF_ENCRYPTED"))
  )
    return false;
  if (!spec || spec.accepts.includes("ANY")) return true;
  if (spec.inputExtensions)
    return spec.inputExtensions.includes(detectFileExtension(file.name));
  return formats.some((format) => acceptsFormat(spec, format));
}

export function hasBlockingDiagnostics(diagnostics: ToolDiagnostic[]): boolean {
  return diagnostics.some((d) => d.severity === "ERROR");
}

export function diagnosticsForStep(
  diagnostics: ToolDiagnostic[],
  stepIndex: number,
): ToolDiagnostic[] {
  return diagnostics.filter((d) => d.stepIndex === stepIndex);
}
