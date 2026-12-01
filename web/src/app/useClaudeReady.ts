import { useEffect, useState } from "react";
import { read as readClaudeLogin } from "./ClaudeSignIn";
import type { Models } from "./PiModels";

/** Whether the Claude subscription's sign-in is confirmed. The catalog lists
 * the bridge's models whether or not anyone signed in, so a picker reads the
 * sign-in too; each catalog read reads it again, because a sign-in finished
 * on the settings page refreshes the catalog, not the picker. Undefined
 * until the first answer, so a picker need not call a sign-in unconfirmed
 * before it has read it; a failed read counts as unconfirmed. */
export function useClaudeReady(data?: Models): boolean | undefined {
  const [ready, setReady] = useState<boolean>();
  const hasClaudeModels = !!data?.models.some(
    (model) => model.provider === "claude-bridge",
  );
  useEffect(() => {
    void data;
    if (!hasClaudeModels) return;
    const controller = new AbortController();
    void fetch("/api/v1/pi/claude-login", {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(readClaudeLogin)
      .then((login) => {
        if (!controller.signal.aborted) setReady(login.state === "completed");
      })
      .catch(() => {
        if (!controller.signal.aborted) setReady(false);
      });
    return () => controller.abort();
  }, [hasClaudeModels, data]);
  return hasClaudeModels ? ready : false;
}
