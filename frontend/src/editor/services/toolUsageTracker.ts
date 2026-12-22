import { recordToolUsage } from "@editor/api/toolRecommendations";
import type { ToolId } from "@editor/types/toolId";
import type { FileId, ToolOperation } from "@editor/types/file";

let completionCount = 0;
const listeners = new Set<() => void>();

const chainsByFileId = new Map<FileId, ToolId[]>();

const MAX_TRACKED_FILES = 500;

const MAX_CHAIN_LENGTH = 10;

export interface ToolCompletionInput {
  id: FileId;
  toolHistory?: ToolOperation[];
}

export interface ToolCompletion {
  toolId: ToolId;
  
  inputs: ToolCompletionInput[];
  
  outputFileIds: FileId[];
}

export function getCompletionCount(): number {
  return completionCount;
}

export function getDocumentToolChain(input: ToolCompletionInput): ToolId[] {
  const tracked = chainsByFileId.get(input.id);
  if (tracked) return tracked;
  return (input.toolHistory ?? []).map((operation) => operation.toolId);
}

export function subscribeToToolCompletions(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyToolCompleted({
  toolId,
  inputs,
  outputFileIds,
}: ToolCompletion): void {
  const priorChains = distinctChains(inputs.map(getDocumentToolChain));
  const carried = trim([...dominantChain(priorChains), toolId]);

  for (const input of inputs) chainsByFileId.delete(input.id);
  for (const fileId of outputFileIds) rememberChain(fileId, carried);

  void recordToolUsage(toolId, priorChains);
  completionCount += 1;
  listeners.forEach((listener) => listener());
}

function rememberChain(fileId: FileId, chain: ToolId[]): void {
  chainsByFileId.delete(fileId);
  chainsByFileId.set(fileId, chain);
  while (chainsByFileId.size > MAX_TRACKED_FILES) {
    const oldest = chainsByFileId.keys().next();
    if (oldest.done) break;
    chainsByFileId.delete(oldest.value);
  }
}

function trim(chain: ToolId[]): ToolId[] {
  return chain.length > MAX_CHAIN_LENGTH
    ? chain.slice(chain.length - MAX_CHAIN_LENGTH)
    : chain;
}

function distinctChains(chains: ToolId[][]): ToolId[][] {
  const byKey = new Map<string, ToolId[]>();
  for (const chain of chains) {
    const trimmed = trim(chain);
    byKey.set(trimmed.join(">"), trimmed);
  }
  return [...byKey.values()];
}

function dominantChain(chains: ToolId[][]): ToolId[] {
  let best: ToolId[] = [];
  for (const chain of chains) {
    if (
      chain.length > best.length ||
      (chain.length === best.length && chain.join(">") < best.join(">"))
    ) {
      best = chain;
    }
  }
  return best;
}

export function resetToolUsageTrackerForTests(): void {
  completionCount = 0;
  chainsByFileId.clear();
  listeners.clear();
}
