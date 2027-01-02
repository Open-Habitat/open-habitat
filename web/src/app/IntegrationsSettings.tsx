import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppleGuide,
  type AppleMode,
  AppleRemoveDialog,
  type AppleStage,
  type AppleSubmit,
} from "../components/AppleIntegration";
import {
  GiteaDialog,
  GiteaDisconnectDialog,
  type GiteaField,
  type GiteaStage,
} from "../components/GiteaConnection";
import {
  type AppleIntent,
  ConnectDialog,
  type ConnectStage,
  type GiteaIntent,
  IntegrationsOverview,
  organisationLabel,
  RemoveDialog,
  severalOrganisations,
} from "../components/Integrations";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { liveText } from "../i18n";
import { askAdminText } from "../text/askAdmin";
import { integrationsSettingsText } from "../text/integrationsSettings";
import { zoomText } from "../text/zoom";
import {
  useExperimentalFeature,
  useExperimentPaused,
} from "./accountPreferences";
import {
  connectGitea,
  type GiteaCheck,
  type GiteaConnection,
  giteaAction,
  replaceGiteaToken,
  usable,
} from "./gitea";
import { useGitLabSettings } from "./gitlabSettings";
import {
  type Account,
  type AppleService,
  type ApprovalHandoverResult,
  accountKey,
  appleServiceOf,
  changePassword,
  changeSending,
  checkZoomConnection,
  connectApple,
  connectPasswordAccount,
  controlLogin,
  type IntegrationChange,
  type IntegrationList,
  type Level,
  type LoginView,
  listedProvider,
  type PasswordAccount,
  type Provider,
  type ProviderId,
  Refused,
  readIntegrations,
  readLogin,
  removeAccount,
  sameAccount,
} from "./integrations";
import { useWebSearchPerson } from "./WebSearchSettings";

const txt = liveText(integrationsSettingsText);
const ask = liveText(askAdminText);

const refusals = new Proxy({} as Record<string, string>, {
  get: (_target, code: string) => txt.refusals[code],
});
/** A refused Gitea write wrote nothing; the field says where to look. */
const giteaFields: Record<string, GiteaField> = {
  invalid_address: "server",
  forbidden_destination: "server",
  unreachable: "server",
  tls_untrusted: "server",
  redirect_refused: "server",
  not_gitea: "server",
  invalid_token: "token",
  token_rejected: "token",
  insufficient_scope: "token",
  account_mismatch: "token",
  connection_exists: "form",
  native_conflict: "form",
  connection_changed: "form",
  native_busy: "form",
  write_failed: "form",
  provider_unavailable: "form",
};
const giteaRefusals = new Proxy({} as Record<string, [GiteaField, string]>, {
  get: (_target, code: string) =>
    giteaFields[code] && [giteaFields[code], txt.gitea[code]],
});
const giteaRefusal = (code: string) => {
  const [field, text] = giteaRefusals[code] ?? ["form", txt.refused];
  return { field, text, code };
};
const giteaActionRefusals = new Proxy({} as Record<string, string>, {
  get: (_target, code: string) => txt.giteaAction[code],
});

const refusalText = (e: unknown) =>
  e instanceof Refused ? (refusals[e.code] ?? txt.refused) : undefined;

const appleRefusals = new Proxy({} as Record<string, string>, {
  get: (_target, code: string) => txt.apple[code],
});
/** Adding services with the stored password: what failed, and so ask. */
const reuseRefusals = new Proxy({} as Record<string, string>, {
  get: (_target, code: string) => txt.reuse[code],
});

/** The states in which the daemon is waiting on the tool or the person. */
const live = (v?: LoginView) =>
  v !== undefined &&
  ["starting", "device_code", "open_url", "completing"].includes(v.state);

/** level is the account level the person chose, kept for a restart;
 * tenant the Microsoft organisation the sign-in is in, where the server
 * serves several (a renewal's is its connection's). */
type Flow = {
  provider: Provider;
  stage: ConnectStage;
  level?: Level;
  tenant?: string;
};

/** A new connection in a chosen organisation offers the levels that
 * organisation has an application for, not every organisation's. */
function organisationProvider(provider: Provider, tenant?: string): Provider {
  const org = provider.organisations?.find((o) => o.tenant_id === tenant);
  return org ? { ...provider, levels: org.levels } : provider;
}

/** The person's outside accounts: reads the catalog and the accounts live
 * from the person's tools through their daemon, and relays sign-ins.
 * Asetukset › Tiedot agenteille shows every data source, Koodipalvelut only
 * Gitea, and an onboarding step only the providers of that step. */
export function IntegrationsSettings({
  csrf,
  only,
  except,
  initial,
  compact = false,
  onList,
  onNewWorkspace,
  onAgentApproval,
  webSearch = false,
}: {
  csrf?: string;
  /** Show the web search key among the services (Tiedot agenteille only). */
  webSearch?: boolean;
  /** Show only these providers and their accounts (an onboarding step). */
  only?: ProviderId[];
  /** Leave these providers out (they have a settings page of their own). */
  except?: ProviderId[];
  /** A catalog the caller has just read; it is shown instead of reading
   * again, and the next change reads afresh as usual. */
  initial?: IntegrationList;
  compact?: boolean;
  /** Each catalog the view shows, so the caller can tell what is connected. */
  onList?: (list: IntegrationList) => void;
  /** Opens Uusi työtila, offered once a code host is connected. */
  onNewWorkspace?: () => void;
  /** Opens a conversation that asks Microsoft's administrator to approve
   * the connection, and sends the task at the chosen level. Absent when no
   * agent can be used. */
  onAgentApproval?: (
    level: Level,
    levelName: string,
    stillCurrent?: () => boolean,
  ) => Promise<ApprovalHandoverResult>;
}) {
  const pinPaused = useExperimentPaused("microsoft-folder-pin");
  const pinEnabled =
    useExperimentalFeature("microsoft-folder-pin") || pinPaused;
  const [list, setList] = useState<IntegrationList | undefined>(initial);
  const search = useWebSearchPerson(csrf, webSearch);
  const [failed, setFailed] = useState(false);
  const [checking, setChecking] = useState<Set<string> | "all">(
    initial ? new Set() : "all",
  );
  const reported = useRef(onList);
  reported.current = onList;
  useEffect(() => {
    if (list) reported.current?.(list);
  }, [list]);
  const [flow, setFlow] = useState<Flow>();
  // A handoff belongs to one sign-in flow; closing or replacing the flow
  // invalidates its late cancellation or conversation result.
  const flowGeneration = useRef(0);
  const flowRef = useRef(flow);
  flowRef.current = flow;
  const [handover, setHandover] = useState<{
    busy?: boolean;
    error?: string;
    conversation?: { workspace: string; agent: string };
  }>();
  const [removing, setRemoving] = useState<{
    account: Account;
    busy?: boolean;
    error?: string;
  }>();
  const [notice, updateNotice] = useState<{
    message: string;
    status?: "uncertain" | "info";
  }>({ message: "" });
  const setNotice = (message: string, status?: "uncertain" | "info") =>
    updateNotice({ message, status });
  const [apple, setApple] = useState<{ mode: AppleMode; stage: AppleStage }>();
  const [appleRemoving, setAppleRemoving] = useState<{
    appleId: string;
    services: AppleService[];
    busy?: boolean;
    error?: string;
  }>();
  const [gitea, setGitea] = useState<{
    replace?: GiteaConnection;
    stage: GiteaStage;
  }>();
  const [giteaChecks, setGiteaChecks] = useState<Record<string, GiteaCheck>>(
    {},
  );
  // Connections this view has checked or is checking without being asked.
  const giteaSeen = useRef(new Set<string>());
  const [giteaBusy, setGiteaBusy] = useState(false);
  const [giteaRemoving, setGiteaRemoving] = useState<{
    connection: GiteaConnection;
    busy?: boolean;
    error?: string;
  }>();
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // A reply that arrives after the session changed belongs to the previous
  // person's write and is never shown to the next one.
  const session = useRef(csrf);
  session.current = csrf;
  const current = (sent: string) => alive.current && session.current === sent;
  // Another login replaced the session: the previous person's Gitea form,
  // with the token typed into it, and a dialog waiting on their write are not
  // the next person's to see.
  const shownFor = useRef(csrf);
  useEffect(() => {
    if (shownFor.current && shownFor.current !== csrf) {
      setGitea(undefined);
      setGiteaRemoving(undefined);
      setGiteaChecks({});
      giteaSeen.current = new Set();
      setGiteaBusy(false);
    }
    shownFor.current = csrf;
  }, [csrf]);

  // Bumped around a removal: a list read that the removal overtook may
  // predate it and would bring the removed card back, so it reads again.
  const writes = useRef(0);
  const load = useCallback(
    async (one?: Account): Promise<boolean> => {
      setChecking(one ? new Set([accountKey(one)]) : "all");
      try {
        if (one?.provider === "zoom" && csrf) {
          const at = writes.current;
          const { account } = await checkZoomConnection(csrf, one.address);
          if (
            !alive.current ||
            session.current !== csrf ||
            at !== writes.current ||
            !account
          )
            return false;
          setList(
            (l) =>
              l && {
                ...l,
                accounts: l.accounts.map((a) =>
                  sameAccount(a, account) ? account : a,
                ),
              },
          );
          setFailed(false);
          return true;
        }
        let next: IntegrationList;
        let at: number;
        do {
          at = writes.current;
          next = await readIntegrations();
        } while (at !== writes.current && alive.current);
        if (!alive.current) return false;
        setList(next);
        setFailed(false);
        return true;
      } catch {
        if (alive.current) setFailed(true);
        return false;
      } finally {
        if (alive.current) setChecking(new Set());
      }
    },
    [csrf],
  );
  // The sign-in whose completion a later list read has caught up with: the
  // connected dialog lists the account's services only from such a read,
  // never from the list as it was before this grant (a renewal's old one).
  const [freshAttempt, setFreshAttempt] = useState<string>();
  const loadAfter = useCallback(
    (attempt?: string) =>
      void load().then((ok) => ok && setFreshAttempt(attempt)),
    [load],
  );

  // A connection the page shows is checked once without being asked, so a
  // read-only token is named before a push meets Gitea's 403. One at a
  // time, as the daemon serializes them, and silently: Tarkista asks again
  // and says what went wrong. The daemon refuses a write that meets another
  // rather than queueing it, so the person's own action waits for the check
  // in flight and stops the rest; what was left unchecked, or met a busy
  // daemon, is checked when the list is read again.
  const giteaAuto = useRef({ holds: 0, done: Promise.resolve() });
  useEffect(() => {
    const sent = csrf;
    const shown =
      (!only || only.includes("gitea")) && !except?.includes("gitea");
    if (!sent || !shown || !list?.gitea) return;
    const due = list.gitea.connections.filter(
      (c) => usable(c) && !giteaSeen.current.has(c.id),
    );
    if (!due.length) return;
    for (const c of due) giteaSeen.current.add(c.id);
    const auto = giteaAuto.current;
    auto.done = auto.done
      .then(async () => {
        for (const [i, c] of due.entries()) {
          if (!alive.current || session.current !== sent) return;
          if (auto.holds > 0) {
            for (const left of due.slice(i)) giteaSeen.current.delete(left.id);
            return;
          }
          try {
            const change = await giteaAction(sent, "check", c.id);
            if (!alive.current || session.current !== sent) return;
            const api = change.api;
            if (api)
              setGiteaChecks((m) =>
                m[c.id] ? m : { ...m, [c.id]: { api, push: change.push } },
              );
          } catch (e) {
            if (e instanceof Refused && e.code === "native_busy")
              giteaSeen.current.delete(c.id);
          }
        }
      })
      .catch(() => {});
  }, [csrf, list, only, except]);
  /** Runs the person's own Gitea write after the automatic check in flight. */
  const giteaOwn = async <T,>(write: () => Promise<T>): Promise<T> => {
    const auto = giteaAuto.current;
    auto.holds++;
    try {
      await auto.done;
      return await write();
    } finally {
      auto.holds--;
    }
  };

  const gitlab = useGitLabSettings({
    csrf,
    list,
    current,
    alive,
    load: async () => {
      await load();
    },
    setNotice,
    onNewWorkspace,
  });

  const preread = useRef(initial !== undefined);
  useEffect(() => {
    if (preread.current) preread.current = false;
    else void load();
    // A sign-in this browser started survives a reload: show it again.
    void readLogin()
      .then((view) => {
        if (view.address && view.state === "completing") return;
        if (!alive.current || (!live(view) && view.state !== "choose_folders"))
          return;
        // A page resumes only the sign-in of a provider it shows.
        if (
          view.provider &&
          ((only && !only.includes(view.provider)) ||
            except?.includes(view.provider))
        )
          return;
        void readIntegrations().then((l) => {
          const provider = l.providers.find((p) => p.id === view.provider);
          if (alive.current && provider)
            setFlow({
              provider,
              tenant: view.tenant_id,
              stage: { stage: "login", view },
            });
        });
      })
      .catch(() => {});
  }, [load, only, except]);

  // While the tool waits, ask the daemon how far it got.
  // A failed read schedules the next one: a lost poll must not strand the
  // dialog while the daemon finishes the sign-in.
  const view = flow?.stage.stage === "login" ? flow.stage.view : undefined;
  const [retry, setRetry] = useState(0);
  // A folder choice is read again while its sizes are being counted.
  const counting =
    view?.state === "choose_folders" &&
    view.folders?.some((f) => f.measuring) === true;
  useEffect(() => {
    void retry;
    if (!live(view) && !counting) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void readLogin(controller.signal, view?.provider)
        .then((next) => {
          if (controller.signal.aborted) return;
          setFlow((f) =>
            f &&
            f.stage.stage === "login" &&
            f.stage.view.attempt_id === next.attempt_id
              ? {
                  ...f,
                  // A refusal describes the step it answered; once the
                  // daemon moves on it would mislabel the new state.
                  stage:
                    next.state === f.stage.view.state
                      ? { ...f.stage, view: next }
                      : { stage: "login", view: next },
                }
              : f,
          );
          if (next.state === "completed") loadAfter(next.attempt_id);
        })
        .catch(() => {
          if (!controller.signal.aborted) setRetry((n) => n + 1);
        });
    }, 1500);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [view, counting, loadAfter, retry]);

  // Catalog observations outlive the dialog and are visible to any session
  // of this Unix user. Single flight; a failed read retains the last state.
  // Synced files keep changing without a first sync too: ordinary passes run
  // every minute, so their progress and last success stay live while shown.
  const backgroundSync = list?.accounts.some((a) =>
    a.services.some((s) => s.state === "syncing" || !!s.directory),
  );
  useEffect(() => {
    if (!backgroundSync) return;
    const controller = new AbortController();
    let timer: number;
    const poll = async () => {
      try {
        if (document.hidden) return;
        const next = await readIntegrations(controller.signal);
        if (!controller.signal.aborted) {
          setList(next);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(poll, 15000);
      }
    };
    timer = window.setTimeout(poll, 15000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [backgroundSync]);

  const setStage = (stage: ConnectStage) =>
    setFlow((f) => (f ? { ...f, stage } : f));

  const startLogin = async (
    provider: Provider,
    address?: string,
    level?: Level,
    tenant?: string,
  ) => {
    if (!csrf) return;
    flowGeneration.current++;
    setHandover(undefined);
    setFlow({
      provider,
      level,
      tenant,
      stage: {
        stage: "login",
        view: {
          schema_version: 1,
          state: "starting",
          provider: provider.id,
          relogin: Boolean(address),
        },
      },
    });
    try {
      const next = await controlLogin(csrf, {
        action: "start",
        provider: provider.id,
        ...(address ? { address } : {}),
        ...(level ? { level } : {}),
        ...(tenant ? { tenant_id: tenant } : {}),
      });
      setFlow({
        provider,
        level,
        tenant,
        stage: { stage: "login", view: next },
      });
    } catch (e) {
      if (
        e instanceof Refused &&
        e.code === "capability_off" &&
        (provider.id === "google" ||
          provider.id === "dropbox" ||
          provider.id === "microsoft")
      ) {
        setFlow({
          provider,
          level,
          tenant,
          stage: {
            stage: "login",
            view: {
              schema_version: 1,
              state: "failed",
              provider: provider.id,
              failure:
                provider.id === "microsoft"
                  ? "microsoft_site_rule"
                  : "cloud_site_rule",
            },
          },
        });
        return;
      }
      // An organisation the server stopped serving since the page was read
      // is named by its label, as the other refusals in it are.
      const text =
        e instanceof Refused &&
        e.code === "organisation_unavailable" &&
        tenant &&
        severalOrganisations(provider)
          ? txt.orgUnavailable(organisationLabel(tenant, provider))
          : refusalText(e);
      setFlow({
        provider,
        level,
        tenant,
        stage: text
          ? {
              stage: "login",
              view: {
                schema_version: 1,
                state: "failed",
                provider: provider.id,
                failure: "tool_failed",
              },
              error: text,
            }
          : { stage: "uncertain" },
      });
    }
  };

  const onPassword = async (account: PasswordAccount) => {
    if (!csrf || flow?.stage.stage !== "password") return;
    const { relogin, sending } = flow.stage;
    setStage({ stage: "password", relogin, sending, busy: true });
    try {
      const change = sending
        ? await changeSending(csrf, account)
        : relogin
          ? await changePassword(
              csrf,
              relogin,
              account.password,
              flow.provider.id,
            )
          : await connectPasswordAccount(csrf, account, flow.provider.id);
      const connected = change.account;
      if (connected)
        setList((l) =>
          l
            ? {
                ...l,
                skill: change.skill,
                accounts: [
                  ...l.accounts.filter(
                    (a) =>
                      !(
                        a.provider === connected.provider &&
                        a.address === connected.address
                      ),
                  ),
                  connected,
                ],
              }
            : l,
        );
      setStage({
        stage: "connected",
        address: connected?.address ?? relogin ?? "",
        relogin: Boolean(relogin),
        sending: Boolean(sending),
      });
    } catch (e) {
      const code = e instanceof Refused ? e.code : "";
      const text =
        flow.provider.id === "imap" &&
        (code === "credentials_rejected" || code === "server_unreachable")
          ? refusals[`imap_${code}`]
          : refusalText(e);
      if (text)
        setStage({
          stage: "password",
          relogin,
          sending,
          error: text,
          unreachable:
            code === "server_unreachable" || code === "smtp_server_unreachable",
        });
      else setStage({ stage: "uncertain" });
    }
  };

  const merge = (change: IntegrationChange) =>
    setList((l) => {
      const changed = change.accounts ?? [];
      return l
        ? {
            ...l,
            skill: change.skill,
            accounts: [
              ...l.accounts.filter(
                (a) =>
                  !changed.some(
                    (c) => c.provider === a.provider && c.address === a.address,
                  ),
              ),
              ...changed,
            ],
          }
        : l;
    });

  const onApple = (intent: AppleIntent) => {
    setNotice("");
    if (intent.kind === "remove") {
      setAppleRemoving({ appleId: intent.appleId, services: intent.services });
      return;
    }
    const have = (list?.accounts ?? [])
      .filter((a) => a.apple_id === intent.appleId)
      .flatMap((a) => appleServiceOf(a) ?? []);
    setApple({
      mode:
        intent.kind === "add"
          ? {
              kind: "add",
              appleId: intent.appleId,
              missing: intent.missing,
              have,
            }
          : {
              kind: "renew",
              appleId: intent.appleId,
              services: intent.services,
            },
      stage: { stage: "steps" },
    });
  };

  const onAppleSubmit = async (submit: AppleSubmit) => {
    if (!csrf || !apple || apple.stage.stage !== "steps") return;
    const { mode } = apple;
    const askPassword = apple.stage.askPassword;
    setApple({ mode, stage: { stage: "steps", busy: true, askPassword } });
    try {
      const change =
        mode.kind === "renew"
          ? await changePassword(
              csrf,
              submit.appleId,
              submit.password ?? "",
              "apple",
            )
          : await connectApple(
              csrf,
              submit.appleId,
              submit.services,
              submit.password,
              submit.mailAddress,
            );
      merge(change);
      setApple({
        mode,
        stage: {
          stage: "done",
          connected: (change.accounts ?? []).flatMap(
            (a) => appleServiceOf(a) ?? [],
          ),
          failed: change.failed ?? [],
        },
      });
    } catch (e) {
      if (!(e instanceof Refused)) {
        setApple({ mode, stage: { stage: "uncertain" } });
        return;
      }
      // The stored password did not do: ask for one, as for a new Apple ID.
      const reuse =
        mode.kind === "add" && submit.password === undefined
          ? reuseRefusals[e.code]
          : undefined;
      setApple({
        mode,
        stage: {
          stage: "steps",
          askPassword: askPassword || reuse !== undefined,
          error: reuse ?? appleRefusals[e.code] ?? refusalText(e),
          unreachable: e.code === "server_unreachable",
        },
      });
    }
  };

  const confirmAppleRemove = async () => {
    if (!csrf || !appleRemoving) return;
    const { appleId, services } = appleRemoving;
    setAppleRemoving({ appleId, services, busy: true });
    try {
      const change = await removeAccount(csrf, "apple", appleId, false);
      setList((l) =>
        l
          ? {
              ...l,
              skill: change.skill,
              accounts: l.accounts.filter((a) => a.apple_id !== appleId),
            }
          : l,
      );
      setAppleRemoving(undefined);
      setNotice(txt.appleRemoved);
    } catch (e) {
      const text = refusalText(e);
      if (text) {
        setAppleRemoving({ appleId, services, error: text });
        if (e instanceof Refused && e.code === "account_missing") void load();
      } else {
        setAppleRemoving(undefined);
        setNotice(txt.removeUncertain, "uncertain");
        void load();
      }
    }
  };

  const handOver = async (level: Level, levelName: string) => {
    if (!csrf || !onAgentApproval || !flow || flow.stage.stage !== "login")
      return;
    const sent = csrf;
    const v = flow.stage.view;
    const generation = flowGeneration.current;
    const attemptId = v.attempt_id;
    const stillCurrent = () =>
      alive.current &&
      current(sent) &&
      flowGeneration.current === generation &&
      flowRef.current?.stage.stage === "login" &&
      flowRef.current.stage.view.attempt_id === attemptId;
    setHandover({ busy: true });
    let cancelledView: LoginView | undefined;
    if (v.attempt_id && v.state !== "none") {
      try {
        cancelledView = await controlLogin(csrf, {
          action: "cancel",
          attempt_id: v.attempt_id,
        });
      } catch (e) {
        if (!(e instanceof Refused && e.code === "attempt_not_found")) {
          if (stillCurrent()) setHandover({ error: ask.cancelFailed });
          return;
        }
      }
    }
    if (!stillCurrent()) return;
    const result = await onAgentApproval(level, levelName, stillCurrent);
    if (!stillCurrent()) return;
    if (result.ok) return;
    if (cancelledView)
      setFlow((f) =>
        f && f.stage.stage === "login" && f.stage.view.attempt_id === attemptId
          ? { ...f, stage: { ...f.stage, view: cancelledView } }
          : f,
      );
    const message =
      result.reason === "workspace"
        ? ask.workspaceError
        : result.reason === "send"
          ? ask.sendError
          : result.reason === "conversation"
            ? ask.conversationError
            : ask.unavailable;
    setHandover({ error: message, conversation: result.conversation });
  };

  const loginWrite = async (control: Parameters<typeof controlLogin>[1]) => {
    if (!csrf || flow?.stage.stage !== "login") return;
    const current = flow.stage.view;
    setStage({ stage: "login", view: current, busy: true });
    try {
      const next = await controlLogin(csrf, control);
      setStage({ stage: "login", view: next });
      if (next.state === "completed") loadAfter(next.attempt_id);
      else if (next.state === "completing" && next.address) void load();
    } catch (e) {
      const text = refusalText(e);
      if (
        flow.provider.id === "iprally" &&
        control.action === "redirect" &&
        e instanceof Refused &&
        (e.code === "attempt_not_found" || e.code === "redirect_invalid")
      )
        setStage({ stage: "login", view: current, iprallyPasteError: e.code });
      else if (text) setStage({ stage: "login", view: current, error: text });
      else setStage({ stage: "uncertain" });
    }
  };

  const close = () => {
    flowGeneration.current++;
    setHandover(undefined);
    const v = flow?.stage.stage === "login" ? flow.stage.view : undefined;
    const changed =
      flow?.stage.stage === "connected" ||
      flow?.stage.stage === "uncertain" ||
      v?.state === "completed" ||
      // A first sync that failed keeps the login it signed in.
      v?.state === "failed" ||
      (v?.state === "completing" && Boolean(v.address));
    setFlow(undefined);
    // Leaving the dialog ends a sign-in still in progress; nothing it had
    // not finished is kept. A cancellation whose answer is lost is said to
    // be uncertain and never sent again on its own.
    if (
      csrf &&
      v?.attempt_id &&
      !(v.state === "completing" && v.address) &&
      (live(v) || v.state === "choose_folders")
    ) {
      void controlLogin(csrf, { action: "cancel", attempt_id: v.attempt_id })
        .catch((e) => {
          if (!(e instanceof Refused) && alive.current)
            setNotice(txt.cancelUncertain, "uncertain");
        })
        .finally(() => void load());
      return;
    }
    if (changed) void load();
  };

  const stopSync = async (account: Account) => {
    if (!csrf) return;
    try {
      const current = await readLogin(undefined, account.provider);
      if (
        current.provider !== account.provider ||
        current.address !== account.address ||
        (current.tenant_id ?? "") !== (account.tenant_id ?? "") ||
        current.state !== "completing" ||
        !current.attempt_id
      ) {
        setNotice(txt.stopElsewhere);
        return;
      }
      await controlLogin(csrf, {
        action: "cancel",
        attempt_id: current.attempt_id,
      });
      setNotice(txt.stopping);
    } catch {
      setNotice(txt.stopUncertain, "uncertain");
    }
    void load();
  };

  const confirmRemove = async (deleteDirectories: boolean) => {
    if (!csrf || !removing) return;
    const { account } = removing;
    setRemoving({ account, busy: true });
    writes.current++;
    try {
      const change = await removeAccount(
        csrf,
        account.provider,
        account.address,
        deleteDirectories,
        account.tenant_id,
      );
      writes.current++;
      setList((l) =>
        l
          ? {
              ...l,
              skill: change.skill,
              accounts: l.accounts.filter((a) => !sameAccount(a, account)),
            }
          : l,
      );
      setRemoving(undefined);
      setNotice(
        change.revoke_failed
          ? liveText(zoomText).revokeFailed
          : change.kept_directories?.length
            ? txt.removedKept(change.kept_directories)
            : change.trashed_directories?.length
              ? txt.removedTrashed(change.trashed_directories)
              : txt.removed,
        change.revoke_failed ? "info" : undefined,
      );
    } catch (e) {
      const text = refusalText(e);
      if (text) {
        setRemoving({ account, error: text });
        if (e instanceof Refused && e.code === "account_missing") void load();
      } else {
        setRemoving(undefined);
        setNotice(txt.removeUncertain, "uncertain");
        void load();
      }
    }
  };

  const submitGitea = async (address: string, token: string) => {
    const sent = csrf;
    const replace = gitea?.replace;
    if (!sent) return;
    setGitea((g) => g && { ...g, stage: { stage: "form", busy: true } });
    try {
      const change = await giteaOwn(() =>
        replace
          ? replaceGiteaToken(sent, replace.id, token)
          : connectGitea(sent, address, token),
      );
      if (!current(sent)) return;
      const connection = change.connection;
      setGitea((g) =>
        g && connection
          ? {
              ...g,
              stage: {
                stage: "done",
                connection,
                replaced: !!replace,
                push: change.push,
              },
            }
          : g,
      );
      if (connection && change.api) {
        const check = { api: change.api, push: change.push };
        giteaSeen.current.add(connection.id);
        setGiteaChecks((c) => ({ ...c, [connection.id]: check }));
      }
      void load();
    } catch (e) {
      if (!current(sent)) return;
      if (e instanceof Refused) {
        setGitea(
          (g) =>
            g && {
              ...g,
              stage: { stage: "form", error: giteaRefusal(e.code) },
            },
        );
        if (e.code === "connection_changed") void load();
      } else {
        // Whether tea's file changed is unknown: read it, never resend.
        setGitea((g) => g && { ...g, stage: { stage: "uncertain" } });
        void load();
      }
    }
  };

  const onGitea = async (intent: GiteaIntent) => {
    setNotice("");
    if (intent.kind === "replace") {
      setGitea({ replace: intent.connection, stage: { stage: "form" } });
      return;
    }
    if (intent.kind === "disconnect") {
      setGiteaRemoving({ connection: intent.connection });
      return;
    }
    const sent = csrf;
    const kind = intent.kind;
    if (!sent || giteaBusy) return;
    setGiteaBusy(true);
    try {
      const change = await giteaOwn(() =>
        giteaAction(sent, kind, intent.connection.id),
      );
      if (!current(sent)) return;
      const api = change.api;
      if (api) {
        const check = { api, push: change.push };
        setGiteaChecks((c) => ({ ...c, [intent.connection.id]: check }));
      }
      if (gitea?.stage.stage === "done" && change.connection) {
        const connection = change.connection;
        setGitea((g) =>
          g && g.stage.stage === "done"
            ? { ...g, stage: { ...g.stage, connection } }
            : g,
        );
      }
    } catch (e) {
      if (!current(sent)) return;
      if (e instanceof Refused)
        setNotice(giteaActionRefusals[e.code] ?? txt.refused);
      else if (kind === "check") setNotice(txt.giteaCheckUnread, "info");
      else setNotice(txt.noReply, "uncertain");
    } finally {
      if (alive.current) setGiteaBusy(false);
      void load();
    }
  };

  const confirmGiteaRemove = async () => {
    const sent = csrf;
    const target = giteaRemoving?.connection;
    if (!sent || !target) return;
    setGiteaRemoving({ connection: target, busy: true });
    try {
      await giteaOwn(() => giteaAction(sent, "disconnect", target.id));
      if (!current(sent)) return;
      setGiteaRemoving(undefined);
      setNotice(txt.giteaDisconnected);
    } catch (e) {
      if (!current(sent)) return;
      if (e instanceof Refused)
        setGiteaRemoving({
          connection: target,
          error: giteaActionRefusals[e.code] ?? txt.refused,
        });
      else {
        setGiteaRemoving(undefined);
        setNotice(txt.disconnectUncertain, "uncertain");
      }
    } finally {
      void load();
    }
  };

  const shows = (id: ProviderId) =>
    (!only || only.includes(id)) && !except?.includes(id);
  if (!list)
    return failed ? (
      <ServiceFailureRow
        status="info"
        announce="alert"
        message={txt.listFailed}
      />
    ) : (
      <p data-testid="integrations-loading" className="ig-wait" role="status">
        <span className="ig-spin" aria-hidden="true" />
        {txt.reading}
      </p>
    );
  return (
    <>
      {notice.status ? (
        <ServiceFailureRow
          status={notice.status}
          announce="status"
          data-testid="integration-removal-result"
          message={notice.message}
        />
      ) : notice.message ? (
        <p data-testid="integration-removal-result" role="status">
          {notice.message}
        </p>
      ) : null}
      {failed ? (
        <ServiceFailureRow status="info" announce="alert" message={txt.stale} />
      ) : null}
      <IntegrationsOverview
        compact={compact}
        webSearch={search}
        pinCSRF={webSearch && pinEnabled ? csrf : undefined}
        pinPaused={pinPaused}
        list={
          only || except
            ? {
                ...list,
                providers: list.providers.filter((p) => shows(p.id)),
                accounts: list.accounts.filter((a) => shows(listedProvider(a))),
                gitea: shows("gitea") ? list.gitea : undefined,
                gitlab: shows("gitlab") ? list.gitlab : undefined,
              }
            : list
        }
        checking={checking}
        onCheck={(a) => void load(a)}
        onGitea={(intent) => void onGitea(intent)}
        giteaChecks={giteaChecks}
        giteaBusy={giteaBusy}
        {...gitlab.overview}
        onConnect={(provider, tenant) => {
          setNotice("");
          if (provider.id === "gitea") setGitea({ stage: { stage: "form" } });
          else if (provider.id === "gitlab") gitlab.connect();
          else if (provider.id === "apple")
            setApple({ mode: { kind: "new" }, stage: { stage: "steps" } });
          else if (severalOrganisations(provider))
            setFlow({
              provider,
              tenant,
              stage: tenant ? { stage: "intro" } : { stage: "organisation" },
            });
          else setFlow({ provider, stage: { stage: "intro" } });
        }}
        onApple={onApple}
        onSignInAgain={(account, sending) => {
          const provider = list.providers.find(
            (p) => p.id === account.provider,
          );
          if (!provider) return;
          if (provider.login === "app_password")
            setFlow({
              provider,
              stage: {
                stage: "password",
                relogin: account.address,
                sending: sending ? account : undefined,
              },
            });
          else
            void startLogin(
              provider,
              account.address,
              undefined,
              account.tenant_id,
            );
        }}
        onChangeLevel={(account) => {
          const provider = list.providers.find(
            (p) => p.id === account.provider,
          );
          if (!provider) return;
          setNotice("");
          setFlow({
            provider,
            tenant: account.tenant_id,
            stage: { stage: "intro", account },
          });
        }}
        onStopSync={(account) => void stopSync(account)}
        onRemove={(account) => {
          setNotice("");
          setRemoving({ account });
        }}
      />
      {flow ? (
        <ConnectDialog
          provider={organisationProvider(flow.provider, flow.tenant)}
          stage={flow.stage}
          organisation={
            severalOrganisations(flow.provider) && flow.tenant
              ? (flow.provider.organisations?.find(
                  (o) => o.tenant_id === flow.tenant,
                ) ?? {
                  tenant_id: flow.tenant,
                  own: false,
                  levels: [],
                })
              : undefined
          }
          level={flow.level}
          onOrganisation={(tenant) =>
            setFlow((f) => f && { ...f, tenant, stage: { stage: "intro" } })
          }
          accounts={
            flow.stage.stage === "login" &&
            flow.stage.view.attempt_id === freshAttempt
              ? list?.accounts
              : undefined
          }
          onContinue={(level) => {
            if (flow.provider.login === "app_password")
              setStage({ stage: "password" });
            else
              void startLogin(
                flow.provider,
                flow.stage.stage === "intro"
                  ? flow.stage.account?.address
                  : undefined,
                level,
                flow.tenant,
              );
          }}
          onPassword={(a) => void onPassword(a)}
          onPaste={(url) => {
            const id =
              flow.stage.stage === "login"
                ? flow.stage.view.attempt_id
                : undefined;
            if (id)
              void loginWrite({
                action: "redirect",
                attempt_id: id,
                redirect_url: url,
              });
          }}
          onFolders={(ids) => {
            const id =
              flow.stage.stage === "login"
                ? flow.stage.view.attempt_id
                : undefined;
            if (id)
              void loginWrite({
                action: "folders",
                attempt_id: id,
                folders: ids,
              });
          }}
          onSkipFolders={() => {
            const id =
              flow.stage.stage === "login"
                ? flow.stage.view.attempt_id
                : undefined;
            if (id) void loginWrite({ action: "skip_folders", attempt_id: id });
          }}
          onRestart={() => {
            const v =
              flow.stage.stage === "login" ? flow.stage.view : undefined;
            void startLogin(
              flow.provider,
              v?.relogin ? v.address : undefined,
              flow.level,
              flow.tenant ?? v?.tenant_id,
            );
          }}
          handoverBusy={!!handover?.busy}
          handoverError={handover?.error}
          handoverConversation={handover?.conversation}
          onAgentTake={
            onAgentApproval
              ? (level, levelName) => void handOver(level, levelName)
              : undefined
          }
          onClose={close}
        />
      ) : null}
      {gitea ? (
        <GiteaDialog
          replace={gitea.replace}
          stage={gitea.stage}
          onSubmit={(address, token) => void submitGitea(address, token)}
          onRepair={(connection) =>
            void onGitea({ kind: "repair", connection })
          }
          onClose={() => {
            if (gitea.stage.stage === "form" && gitea.stage.busy) return;
            setGitea(undefined);
          }}
        />
      ) : null}
      {gitlab.dialogs}
      {giteaRemoving ? (
        <GiteaDisconnectDialog
          connection={giteaRemoving.connection}
          busy={giteaRemoving.busy}
          error={giteaRemoving.error}
          onConfirm={() => void confirmGiteaRemove()}
          onClose={() => setGiteaRemoving(undefined)}
        />
      ) : null}
      {apple ? (
        <AppleGuide
          mode={apple.mode}
          stage={apple.stage}
          onSubmit={(s) => void onAppleSubmit(s)}
          onClose={() => {
            const changed = apple.stage.stage !== "steps";
            setApple(undefined);
            if (changed) void load();
          }}
        />
      ) : null}
      {appleRemoving ? (
        <AppleRemoveDialog
          appleId={appleRemoving.appleId}
          services={appleRemoving.services}
          busy={appleRemoving.busy}
          error={appleRemoving.error}
          onConfirm={() => void confirmAppleRemove()}
          onClose={() => setAppleRemoving(undefined)}
        />
      ) : null}
      {removing ? (
        <RemoveDialog
          account={removing.account}
          busy={removing.busy}
          error={removing.error}
          onConfirm={(d) => void confirmRemove(d)}
          onClose={() => setRemoving(undefined)}
        />
      ) : null}
    </>
  );
}
