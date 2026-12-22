

const YIELD_MS = 200;

function makeDeadline(): IdleDeadline {
  return { didTimeout: false, timeRemaining: () => 1 };
}

export function patchRequestIdleCallback(): void {
  if (typeof globalThis === "undefined") return;
  const target = globalThis as typeof globalThis & {
    requestIdleCallback?: typeof requestIdleCallback;
    cancelIdleCallback?: typeof cancelIdleCallback;
  };
  if (typeof target.requestIdleCallback === "function") return;

  target.requestIdleCallback = (
    callback: IdleRequestCallback,
    options?: IdleRequestOptions,
  ): number =>
    setTimeout(
      () => callback(makeDeadline()),

      options?.timeout ?? YIELD_MS,
    ) as unknown as number;

  target.cancelIdleCallback = (handle: number): void => {
    clearTimeout(handle);
  };
}

patchRequestIdleCallback();
