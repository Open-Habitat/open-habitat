// Registers the app shell's worker (web/worker/shell-worker.js, served as
// /sw.js), which lets the page be opened and reloaded without a connection.
// Only a production build has one: the development server serves no /sw.js,
// and a synthetic demo must not cache itself. Registering is best effort. A
// browser driven by automation (the browser specs) does not register unless
// its page opted in with the local storage key below, so that the worker's
// caches never make an unrelated spec depend on an earlier one; the specs of
// the shell itself opt in. A browser that refuses (a private window, an untrusted certificate) simply
// has no offline shell, and nothing else in the app depends on it.
/** Local storage key with which automated browsers ask for the worker. */
export const automationOptIn = "nah:shell-worker";

// Storage may be denied (a privacy setting); that is no opt-in, and it must
// not stop the app from starting.
function optedIn() {
  try {
    return window.localStorage.getItem(automationOptIn) === "on";
  } catch {
    return false;
  }
}

export function registerShellWorker() {
  if (
    !import.meta.env.PROD ||
    import.meta.env.VITE_SYNTHETIC_DEMO === "true" ||
    typeof navigator === "undefined" ||
    !("serviceWorker" in navigator) ||
    (navigator.webdriver && !optedIn())
  )
    return;
  const register = () =>
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => undefined);
  // After the page has loaded, so that installing the worker (it fetches the
  // shell's files again) never competes with the first paint.
  if (document.readyState === "complete") void register();
  else window.addEventListener("load", () => void register(), { once: true });
}
