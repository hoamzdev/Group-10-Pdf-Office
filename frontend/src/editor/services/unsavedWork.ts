

type Checker = () => boolean;

let checker: Checker | null = null;

export function registerUnsavedWorkChecker(next: Checker): () => void {
  checker = next;
  return () => {
    if (checker === next) checker = null;
  };
}

export function hasUnsavedWork(): boolean {
  if (!checker) return false;
  try {
    return checker();
  } catch (error) {
    console.error("[unsavedWork] checker threw; assuming unsaved work:", error);
    return true;
  }
}

export function __resetUnsavedWork(): void {
  checker = null;
}
