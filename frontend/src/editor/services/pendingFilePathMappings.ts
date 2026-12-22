
export const pendingFilePathMappings = new WeakMap<
  File,
  string | Promise<string | undefined>
>();
