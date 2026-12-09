// Runs before styles and the application; no inline script or CSP exception needed.
// Resolves the theme the same way as src/theme.ts.
(() => {
  let choice;
  try {
    choice = localStorage.getItem("nah:theme");
  } catch {
    /* Storage may be disabled. */
  }
  const theme =
    choice === "light" || choice === "dark" || choice === "contrast"
      ? choice
      : matchMedia("(prefers-contrast: more)").matches
        ? "contrast"
        : matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme === "light" ? "light" : "dark";
  const path = location.pathname;
  if (path === "/view" || path === "/offer" || path.startsWith("/n/")) {
    // These routes can open in an empty tab. Paint even before the app CSS.
    root.style.backgroundColor = "var(--ah-bg, Canvas)";
  }
})();
