import { useEffect, useState } from "react";
import { type GitHubCodeHost, readGitHubCodeHost } from "./passkeys";

export function githubReadSignal(signal: AbortSignal) {
  return AbortSignal.any([signal, AbortSignal.timeout(5000)]);
}

export function onGitHubReturn(read: () => void) {
  const onReturn = () => {
    if (document.visibilityState === "visible") read();
  };
  window.addEventListener("focus", onReturn);
  window.addEventListener("pageshow", onReturn);
  document.addEventListener("visibilitychange", onReturn);
  return () => {
    window.removeEventListener("focus", onReturn);
    window.removeEventListener("pageshow", onReturn);
    document.removeEventListener("visibilitychange", onReturn);
  };
}

// A local/passkey site's GitHub account is independent of the site's login.
// Read the same native account as the Code hosts card, not the snapshot's
// GitHub OAuth handoff. Don't put a network probe on the snapshot/turn path.
export function useLocalGitHubObservation(scope: string | undefined) {
  const [observed, setObserved] = useState<{
    scope: string;
    account: GitHubCodeHost | null;
  }>();
  useEffect(() => {
    if (!scope) return;
    let inFlight: AbortController | undefined;
    let readAgain = false;
    const read = () => {
      if (inFlight) {
        // A reply already on the way may describe the account before the
        // person used gh in the terminal. Don't lose the return observation.
        readAgain = true;
        return;
      }
      const controller = new AbortController();
      inFlight = controller;
      void readGitHubCodeHost(githubReadSignal(controller.signal))
        .catch(() => null)
        .then((account) => {
          if (!controller.signal.aborted) setObserved({ scope, account });
        })
        .finally(() => {
          inFlight = undefined;
          if (readAgain && !controller.signal.aborted) {
            readAgain = false;
            read();
          }
        });
    };
    read();
    const unsubscribe = onGitHubReturn(read);
    return () => {
      unsubscribe();
      inFlight?.abort();
    };
  }, [scope]);
  return observed?.scope === scope ? observed?.account : undefined;
}
