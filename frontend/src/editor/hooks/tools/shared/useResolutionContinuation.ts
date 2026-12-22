

export interface ToolRunOutput {
  file: File;
  
  fileId: string | null;
  
  sourceFileId: string | null;
}

export interface SucceededToolRun {
  operation: string;
  inputFileIds: string[];
  outputs: ToolRunOutput[];
}

export function useResolutionContinuation(): (run: SucceededToolRun) => void {
  return () => {};
}
