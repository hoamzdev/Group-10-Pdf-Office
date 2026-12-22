
let tail: Promise<unknown> = Promise.resolve();

export function runPdfiumScan<T>(task: () => Promise<T>): Promise<T> {
  const run = tail.then(task, task);
  tail = run.catch(() => undefined);
  return run;
}
