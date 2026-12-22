

const LABEL =
  typeof __DEV_WORKTREE_LABEL__ === "string" ? __DEV_WORKTREE_LABEL__ : "";

export function applyDevWorktreeLabel(): void {
  if (!LABEL || typeof document === "undefined") {
    return;
  }

  const prefix = `[${LABEL}] `;

  const ensurePrefixed = () => {
    if (!document.title.startsWith(prefix)) {

      document.title = prefix + document.title;
    }
  };

  ensurePrefixed();

  const titleEl = document.querySelector("title");
  if (titleEl) {
    new MutationObserver(ensurePrefixed).observe(titleEl, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }
}
