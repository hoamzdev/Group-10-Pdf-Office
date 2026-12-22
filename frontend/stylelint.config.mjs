// Deliberately minimal: oxfmt owns formatting and `task frontend:lint:colors`
// owns the theme tokens, so this only carries rules that catch real bugs.
export default {
  ignoreFiles: [
    "**/dist/**",
    "**/coverage/**",
    "**/src-tauri/**",
  ],
  rules: {
    "no-duplicate-selectors": true,
  },
};
