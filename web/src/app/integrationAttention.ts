import { useEffect, useState } from "react";
import { type GitLabTokenState, gitlabTokens, usableGitLab } from "./gitlab";
import { type IntegrationList, readIntegrations } from "./integrations";

const noticePeriod = 14 * 24 * 60 * 60 * 1000;

// Only facts the existing Settings reads know about; do not treat an
// automatically refreshed Pi access token or a failed sync as an expiry.
export function integrationAttentionAt(
  list: IntegrationList,
  tokens: GitLabTokenState[],
): number {
  let at = Infinity;
  const consider = (end: number) => {
    if (Number.isFinite(end)) at = Math.min(at, end - noticePeriod);
  };
  for (const account of list.accounts) {
    if (
      account.services.some(
        (s) =>
          s.state === "credentials_rejected" ||
          (s.state === "login_expired" &&
            s.failure !== "outside_tenant" &&
            s.failure !== "tenant_removed"),
      )
    )
      return -Infinity;
    if (account.sign_in && !account.sign_in.renews)
      consider(Date.parse(account.sign_in.expires_at));
  }
  for (const state of tokens) {
    if (state.api === "token_expired") return -Infinity;
    if (state.api === "ok" && state.token?.expires_at)
      consider(Date.parse(`${state.token.expires_at}T00:00:00Z`));
  }
  return at;
}

/** Reuse the Settings reads on arrival and when returning from Settings
 * after a possible renewal. Do not poll native tools or providers. */
export function useIntegrationAttention(session?: string, paused = false) {
  const [seen, setSeen] = useState<{
    session: string;
    list: IntegrationList;
    tokens: GitLabTokenState[];
  }>();
  const [, wake] = useState(0);
  useEffect(() => {
    if (!session || paused) return;
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const list = await readIntegrations(controller.signal);
        if (controller.signal.aborted) return;
        const usable = new Set(
          list.gitlab?.connections.filter(usableGitLab).map((c) => c.id),
        );
        setSeen((prev) => ({
          session,
          list,
          tokens:
            prev?.session === session
              ? prev.tokens.filter((t) => usable.has(t.connection_id))
              : [],
        }));
        if (usable.size) {
          const tokens = await gitlabTokens(controller.signal);
          if (!controller.signal.aborted)
            setSeen({
              session,
              list,
              tokens: tokens.filter((t) => usable.has(t.connection_id)),
            });
        }
      } catch {
        // A failed read is not proof of expiry or recovery.
      }
    };
    void refresh();
    return () => controller.abort();
  }, [session, paused]);

  const at =
    seen && seen.session === session
      ? integrationAttentionAt(seen.list, seen.tokens)
      : Infinity;
  useEffect(() => {
    if (!Number.isFinite(at) || at <= Date.now()) return;
    let timer: number;
    const schedule = () => {
      const wait = at - Date.now();
      if (wait <= 0) wake((n) => n + 1);
      else timer = window.setTimeout(schedule, Math.min(wait, 2 ** 31 - 1));
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [at]);
  return at <= Date.now();
}
