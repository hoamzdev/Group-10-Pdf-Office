let pending = false;

export function requestProcessingFolderCreation(): void {
  pending = true;
}

export function consumeProcessingFolderCreationRequest(): boolean {
  const requested = pending;
  pending = false;
  return requested;
}
