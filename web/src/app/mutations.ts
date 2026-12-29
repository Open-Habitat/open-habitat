import { useSyncExternalStore } from "react";
import { liveText } from "../i18n";
import { sentences } from "../i18n/facts";
import { largeContentText } from "../text/largeContent";
import { refusalsText } from "../text/refusals";
import {
  awaitConfirmation,
  confirmRefusal,
  markSignInDeclined,
  signInDeclined,
} from "./adminConfirmation";

const txt = liveText(refusalsText);
const largeText = liveText(largeContentText);
// The browser's one mutation layer (ADR 0023). Every write names its command
// here and goes through `mutationFetch`, so its class, its client command id
// and the reading of its outcome are decided in one place. `MutationLayer`
// holds the in-memory overlay of commands the host has not yet confirmed; it
// is never a store of truth, and is dropped per command on confirmation or
// failure and as a whole on an identity change.

/** Who owns the fact a click changes decides what the person sees at once. */
export type MutationClass = "optimistic" | "pending" | "confirmed";

export const mutationClasses = {
  "client.load_failure": "confirmed",
  "attachment.upload": "confirmed",
  // Optimistic: the result shows at once; the host confirms in the background.
  "workspace.visibility": "optimistic",
  "workspace.rename": "optimistic",
  "conversation.archive": "optimistic",
  "conversation.turn": "optimistic",
  "pi.default_model": "optimistic",
  "pi.model_list": "optimistic",
  "recap.settings": "optimistic",
  // Pending: the result shows dimmed and marked until the host confirms.
  "conversation.name": "pending",
  "conversation.send": "pending",
  "conversation.queue": "pending",
  "conversation.cancel_held": "pending",
  "conversation.undelivered": "pending",
  "conversation.clear_queue": "pending",
  "conversation.question": "pending",
  "conversation.create": "pending",
  "conversation.handoff": "pending",
  "conversation.continue": "pending",
  "conversation.close_empty": "pending",
  "conversation.abort": "pending",
  "conversation.bash": "pending",
  "conversation.abort_bash": "pending",
  // Palaa tähän: the sheet stays until the host says what it did.
  "conversation.rewind": "pending",
  // Tiivistä nyt: the page says it compacts until Pi has answered.
  "conversation.compact": "pending",
  "conversation.schedule_memory": "pending",
  "conversation.reload": "pending",
  "workspace.create": "pending",
  "workspace.git_init": "pending",
  // The page shows the chosen icon at once, until the snapshot carries it.
  "workspace.icon": "pending",
  // Confirmed: only that the command is on its way.
  "conversation.stop": "confirmed",
  "conversation.wake": "confirmed",
  // The person's Aja nyt, Keskeytä, Jatka, Poista and having seen a
  // schedule: the Ajastukset page reads the daemon's list again after it.
  "schedule.action": "confirmed",
  "conversation.recap": "confirmed",
  // One side answer beside the running work spends model allowance; nothing is written.
  "conversation.side_answer": "confirmed",
  "conversation.presence": "confirmed",
  "conversation.show_presence": "confirmed",
  "conversation.show_history": "confirmed",
  // Other people in a conversation (ADR 0038): the owner's record changes
  // and releases, and a participant's writes through their share. Each view
  // rereads the daemon's facts after the reply rather than guessing them.
  "conversation.members": "confirmed",
  "conversation.release": "confirmed",
  "shared.join": "confirmed",
  "shared.send": "pending",
  "shared.cancel": "pending",
  "shared.resend": "pending",
  "shared.abort": "confirmed",
  "shared.presence": "confirmed",
  "workspace.delete": "confirmed",
  "workspace.worktree": "confirmed",
  "workspace.github_publish": "confirmed",
  // Spends the person's own model credentials; nothing is written.
  "workspace.icon_suggestions": "confirmed",
  "workspace.git_fetch": "confirmed",
  "terminal.close": "confirmed",
  "github.clone": "confirmed",
  "github.clone_action": "confirmed",
  "github.disconnect": "confirmed",
  "process.control": "confirmed",
  "account.resource_stop": "confirmed",
  "pi.default_update": "confirmed",
  "pi.credentials": "confirmed",
  "pi.claude_login": "confirmed",
  "pi.google_login": "confirmed",
  "antigravity.login": "confirmed",
  "integrations.account": "confirmed",
  "integrations.messaging": "confirmed",
  "integrations.microsoft_protected": "confirmed",
  "integrations.slack": "confirmed",
  "integrations.login": "confirmed",
  "integrations.github_disconnect": "confirmed",
  "integrations.gitea": "confirmed",
  "integrations.gitlab": "confirmed",
  "pi.onboarding": "confirmed",
  "git.identity": "confirmed",
  "account.profile": "confirmed",
  "account.logout": "confirmed",
  "account.passkeys": "confirmed",
  "server.administration": "confirmed",
  "server.storage": "confirmed",
  "server.live_limits": "confirmed",
  "server.access": "confirmed",
  "server.integrations": "confirmed",
  "server.ai-settings": "confirmed",
  "server.onboarding": "confirmed",
  "server.onboarding.ai-key": "confirmed",
  "server.site_text": "confirmed",
  "server.site_rule": "confirmed",
  "account.site_text_ack": "confirmed",
  "editor.handoff": "confirmed",
  "editor.open": "confirmed",
  "editor.save": "confirmed",
  "editor.create": "confirmed",
  // Read-only validation uses a POST body, with the same CSRF transport.
  "editor.checkStartPage": "confirmed",
  "account.preferences": "confirmed",
  "account.workspace_quick_choices": "confirmed",
  "account.workspace_subscriptions": "confirmed",
  "account.workspace_subscription_login": "confirmed",
  "account.first_route": "confirmed",
  // Which of the person's tabs they are using; only the sound reads it.
  "account.active_device": "confirmed",
  // What the person has read; the daemon stores the position it is told.
  "account.read_position": "confirmed",
  // The person's own instructions file: a compare-and-swap the daemon answers.
  "account.agent_instructions": "confirmed",
  "account.keys": "confirmed",
  "account.own_machines": "confirmed",
  // Asks the daemon to measure the home again; nothing is written.
  "account.storage_breakdown": "confirmed",
  "editor.stop": "confirmed",
  // The person's server browser: the chip says it starts or stops until
  // the host answers; control changes show once the host has them.
  "browser.start": "confirmed",
  "browser.stop": "confirmed",
  "browser.control": "confirmed",
  "browser.closeWindow": "confirmed",
  "view.handoff": "confirmed",
  "view.address": "confirmed",
  "view.share": "confirmed",
  "server.view_address": "confirmed",
  "speech.key": "confirmed",
  "speech.session": "confirmed",
  "server.speech_key": "confirmed",
  "web_search.key": "confirmed",
  "server.search_key": "confirmed",
  "server.site-api-keys": "confirmed",
  "server.site-api-limits": "confirmed",
} as const satisfies Record<string, MutationClass>;
export type MutationCommand = keyof typeof mutationClasses;

/** After this long without an answer the item says confirmation is slow. */
export const slowConfirmationMs = 2000;

type WriteInit = RequestInit & { method: "POST" | "PUT" | "DELETE" };
/** The only place the browser sends a write. The command name is the
 * contract with the table above; `mutations.test.ts` fails on a direct one.
 * A write the gateway refuses until the person signs in again waits for the
 * shared sign-in sheet and is sent once more after it (adminConfirmation). */
export async function mutationFetch(
  command: MutationCommand,
  url: string,
  init: WriteInit,
): Promise<Response> {
  if (!(command in mutationClasses)) throw new Error("unknown command");
  const response = await fetch(url, init);
  // The Antigravity code and the own-work Stop capability belong only to
  // this attempt. Do not retain or replay either after signing in again.
  if (
    command === "antigravity.login" ||
    command === "account.workspace_subscription_login" ||
    command === "account.resource_stop"
  )
    return response;
  const refusal = await confirmRefusal(response);
  if (!refusal) return response;
  const confirmation = await awaitConfirmation({
    ...refusal,
    command,
    url,
    init,
  });
  if (confirmation === "confirmed") return fetch(url, init);
  if (confirmation === "declined") markSignInDeclined(response);
  return response;
}

/** File bodies need XHR for upload progress; keep writes in this layer. */
export function mutationUpload(
  command: MutationCommand,
  url: string,
  file: File,
  csrf: string,
  signal: AbortSignal,
  progress?: (loaded: number) => void,
): Promise<Response> {
  if (!(command in mutationClasses)) throw new Error("unknown command");
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const cleanup = () => signal.removeEventListener("abort", abort);
    const fail = () => {
      cleanup();
      reject(new Error("upload failed"));
    };
    const abort = () => {
      xhr.abort();
      fail();
    };
    if (signal.aborted) {
      fail();
      return;
    }
    xhr.open("POST", url);
    xhr.responseType = "arraybuffer";
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("X-Agent-Host-CSRF", csrf);
    xhr.upload.onprogress = (event) =>
      progress?.(Math.min(file.size, event.loaded));
    xhr.upload.onload = () => progress?.(file.size);
    // Bound the reply before buffering it, including replies without a length.
    xhr.onprogress = (event) => {
      if (event.loaded > 4096) abort();
    };
    xhr.onerror = fail;
    xhr.onabort = fail;
    xhr.ontimeout = fail;
    xhr.onload = () => {
      cleanup();
      try {
        if (xhr.status === 0 || xhr.response.byteLength > 4096) {
          fail();
          return;
        }
        resolve(
          new Response(xhr.status === 204 ? null : xhr.response, {
            status: xhr.status,
            headers: {
              "Content-Type": xhr.getResponseHeader("Content-Type") ?? "",
            },
          }),
        );
      } catch {
        fail();
      }
    };
    signal.addEventListener("abort", abort, { once: true });
    xhr.send(file);
  });
}

/** For a helper that reads and writes one resource with the same code: a GET
 * is an ordinary read, anything else is this command's write. */
export function hostRequest(
  command: MutationCommand,
  url: string,
  init: RequestInit & { method: "GET" | WriteInit["method"] },
): Promise<Response> {
  const { method, ...rest } = init;
  return method === "GET"
    ? fetch(url, rest)
    : mutationFetch(command, url, { ...rest, method });
}

/** The usual JSON write: same-origin, uncached, with the session's CSRF. */
export function jsonWrite(
  command: MutationCommand,
  url: string,
  body: unknown,
  csrf: string,
  init: Partial<WriteInit> = {},
): Promise<Response> {
  return mutationFetch(command, url, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Agent-Host-CSRF": csrf,
      Origin: window.location.origin,
      ...(init.headers as Record<string, string> | undefined),
    },
    body: JSON.stringify(body),
  });
}

/** How the host answered a write.
 * - `ok`: the host did it.
 * - `refused`: a definite no; nothing was written (typed 4xx such as 409, 429).
 * - `uncertain`: it may or may not have happened (transport loss, 5xx, an
 *   unreadable reply, or a code that itself says the outcome is unknown).
 * - `login`: the session ended; the caller opens login. */
/** Why a site rule refused a model (409 capability_off), and a model the
 * person can use now, when there is one. */
export type AIRuleRefusal = {
  model?: string;
  reason: "provider" | "own_key" | "unavailable";
  alternative?: string;
  /** The site's own model for shared conversations: nothing stands in. */
  shared?: boolean;
};
export type WriteOutcome =
  | { kind: "ok"; response: Response }
  | {
      kind: "refused";
      status: number;
      code: string;
      rule?: AIRuleRefusal;
      details?: unknown;
    }
  | { kind: "uncertain" }
  | { kind: "login" };

// Typed codes whose meaning is "the write may have partly happened".
const uncertainCodes = new Set(["workspace_partial"]);

const modelPair = (value: unknown) =>
  typeof value === "string" &&
  /^[A-Za-z0-9@~][A-Za-z0-9._~@:-]{0,99}\/[A-Za-z0-9@~][A-Za-z0-9._~:@/-]{0,159}$/.test(
    value,
  )
    ? value
    : undefined;

export function aiRule(details: unknown): AIRuleRefusal | undefined {
  if (!details || typeof details !== "object") return undefined;
  const { provider, model, reason, alternative, shared } = details as Record<
    string,
    unknown
  >;
  if (reason !== "provider" && reason !== "own_key" && reason !== "unavailable")
    return undefined;
  return {
    reason,
    model:
      typeof provider === "string" &&
      typeof model === "string" &&
      model.length > 0
        ? modelPair(`${provider}/${model}`)
        : undefined,
    alternative: modelPair(alternative),
    ...(shared === true ? { shared } : {}),
  };
}

export async function readRefusal(
  response: Response,
): Promise<{ code: string; rule?: AIRuleRefusal; details?: unknown }> {
  let rule: AIRuleRefusal | undefined;
  let details: unknown;
  const code = await errorCode(response, (value) => {
    details = value;
    rule = aiRule(value);
  });
  return {
    code,
    ...(code === "capability_off" && rule ? { rule } : {}),
    ...(details !== undefined ? { details } : {}),
  };
}

async function errorCode(
  response: Response,
  onDetails?: (details: unknown) => void,
): Promise<string> {
  try {
    if (
      response.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return "";
    const text = await response.text();
    // A refusal may list up to 200 process instances with command previews.
    if (text.length > 512 * 1024) return "";
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object") return "";
    const error = (value as { error?: unknown }).error;
    if (error && typeof error === "object")
      onDetails?.((error as { details?: unknown }).details);
    const code =
      typeof error === "string"
        ? error
        : error && typeof error === "object"
          ? (error as { code?: unknown }).code
          : undefined;
    return typeof code === "string" && /^[a-z_]{1,64}$/.test(code) ? code : "";
  } catch {
    return "";
  }
}

/** Reads a write's response, or its absence, as one of the four outcomes. */
export async function writeOutcome(
  response: Response | undefined,
): Promise<WriteOutcome> {
  if (!response) return { kind: "uncertain" };
  if (response.ok) return { kind: "ok", response };
  if (response.status === 401) return { kind: "login" };
  if (
    response.status >= 400 &&
    response.status < 500 &&
    response.status !== 408
  ) {
    const { code, rule, details } = await readRefusal(response);
    // A refusal without a readable code says nothing about what was written,
    // except a rate limit, which never reaches the writer.
    return uncertainCodes.has(code) || (!code && response.status !== 429)
      ? { kind: "uncertain" }
      : {
          kind: "refused",
          status: response.status,
          code,
          ...(rule ? { rule } : {}),
          ...(details !== undefined ? { details } : {}),
        };
  }
  return { kind: "uncertain" };
}

export type DeclinedWrite = { kind: "declined" };

/** An administrator page also needs to distinguish Back from failure. */
export function adminWriteOutcome(
  response: Response | undefined,
): Promise<WriteOutcome | DeclinedWrite> {
  return response && signInDeclined(response)
    ? Promise.resolve({ kind: "declined" })
    : writeOutcome(response);
}

/** The per-person limit counts only conversations that are doing something;
 * idle ones give their place up (host pi_activity_linux.go). */
export const capacityReason = () => txt.capacity;

/** Why Pi did not start, from the host's fixed start problem, in words the
 * person can act on; an unknown code still says something true. */
export function startProblemReason(code: string | undefined): string {
  switch (code) {
    case "capacity_exceeded":
      return capacityReason();
    case "history_damaged":
      return txt.historyDamaged;
    case "quota_full":
      return txt.quotaFull;
    case "storage_full":
      return txt.storageFull;
    case "writer_present":
      return txt.writerPresent;
    case "read_only_history":
      return txt.readOnlyStart;
    case "source_unavailable":
      return txt.sourceUnavailable;
    case "pi_start_failed":
      return txt.startFailed;
    case "workspace_unavailable":
      return txt.startWorkspaceGone;
    case "workspace_moved":
      return txt.startWorkspaceChanged;
    case "no_native_history":
      return txt.startNoHistory;
    default:
      return txt.startUnknown;
  }
}

/** The host's refusals of a message's content (its attachments or its
 * length together with the queue): nothing was written, and the person can
 * change the draft and send it again. */
const messageContentRefusals = new Set([
  "attachments_too_many",
  "attachments_too_large",
  "invalid_attachments",
  "message_too_long",
  "reply_target_gone",
]);
export const messageContentRefused = (code: string | undefined) =>
  !!code && messageContentRefusals.has(code);

/** The daemon's workspace-writer holders. After its bounded wait the daemon
 * refuses a short write with the code of the operation still holding the
 * writer, so every write path should word these as refusals naming it. */
export const writerHolderCodes = [
  "workspace_clone_running",
  "workspace_checkout_check_running",
  "workspace_worktree_create_running",
  "workspace_worktree_cleanup_running",
  "workspace_deletion_running",
  "workspace_archive_running",
  "workspace_settings_running",
  "workspace_identity_running",
  "workspace_publish_running",
  "workspace_disconnect_running",
] as const;
const writerHolders = new Set<string>(writerHolderCodes);
export const writerHolder = (code: string | undefined) =>
  !!code && writerHolders.has(code);

/** The rule that paused a model, and what the person can use instead. */
function ruleReason(rule?: AIRuleRefusal) {
  if (!rule) return txt.rule.off;
  if (rule.reason === "unavailable") return txt.rule.unread;
  if (rule.shared) return txt.rule.shared;
  const why =
    rule.reason === "own_key" ? txt.rule.ownKey : txt.rule.model(rule.model);
  return sentences(
    why,
    rule.alternative ? txt.rule.use(rule.alternative) : txt.rule.none,
  );
}

/** Why the host said no, in words the person can act on. */
export function refusalReason(
  code: string,
  status = 409,
  rule?: AIRuleRefusal,
): string {
  switch (code) {
    case "capability_off":
      return ruleReason(rule);
    case "workspace_model_unavailable":
      return txt.workspaceModelUnavailable;
    case "attachments_too_many":
      return largeText.hostTooMany;
    case "attachments_too_large":
      return largeText.hostTooLarge;
    case "invalid_attachments":
      return largeText.hostMissing;
    case "message_too_long":
      return largeText.hostTooLong;
    case "capacity_exceeded":
      return capacityReason();
    case "workspace_clone_running":
      return txt.cloneRunning;
    case "workspace_checkout_check_running":
      return txt.checkoutCheck;
    case "workspace_worktree_create_running":
      return txt.worktreeCreate;
    case "workspace_worktree_cleanup_running":
      return txt.worktreeCleanup;
    case "workspace_deletion_running":
      return txt.deletionRunning;
    case "workspace_archive_running":
      return txt.archiveRunning;
    case "workspace_settings_running":
      return txt.settingsRunning;
    case "workspace_identity_running":
      return txt.identityRunning;
    case "workspace_publish_running":
      return txt.publishRunning;
    case "workspace_disconnect_running":
      return txt.disconnectRunning;
    case "workspace_busy":
      return txt.busy;
    case "writer_conflict":
      return txt.writerConflict;
    case "workspace_changed":
    case "control_uncertain":
      return txt.changed;
    case "workspace_missing":
      return txt.workspaceMissing;
    case "workspace_exists":
      return txt.workspaceExists;
    case "workspace_uncertain":
    case "native_source_unavailable":
      return txt.workspaceUncertain;
    case "read_only_history":
      return txt.readOnly;
    case "reply_target_gone":
      return txt.replyTargetGone;
    case "history_damaged":
    case "quota_full":
    case "storage_full":
      return startProblemReason(code);
    case "undelivered_messages":
      return txt.undeliveredMessages;
    case "not_empty":
      return txt.notEmpty;
    case "conversation_busy":
      return txt.conversationBusy;
    case "no_native_history":
      return txt.noNativeHistory;
    case "workspace_unavailable":
    case "workspace_moved":
      return startProblemReason(code);
    case "worktree_base_unavailable":
      return txt.worktreeBase;
    case "worktree_unavailable":
      return txt.worktreeUnavailable;
    default:
      return status === 403
        ? txt.session
        : status === 429
          ? txt.wait
          : txt.refused;
  }
}

/** Thrown by a write helper whose outcome was a definite refusal. */
export class WriteRefused extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly rule?: AIRuleRefusal,
    readonly details?: unknown,
  ) {
    super(code || "refused");
  }
}

// ---------------------------------------------------------------------------
// The overlay of unconfirmed commands.

export type PendingPhase = "pending" | "slow" | "uncertain";
export type PendingEntry<V = unknown> = {
  readonly commandId: string;
  readonly command: MutationCommand;
  readonly key: string;
  readonly value: V;
  readonly phase: PendingPhase;
};
export type Settled<R> =
  | { outcome: "confirmed"; reply: R }
  | { outcome: "refused"; text: string; code: string; details?: unknown }
  | { outcome: "uncertain" }
  | { outcome: "superseded" }
  | { outcome: "login" }
  | { outcome: "abandoned" };

export type MutationSpec<V, R> = {
  command: MutationCommand;
  /** The target, e.g. `workspace:<id>:visibility`. One command per key is in
   * flight; a newer one queues behind it and replaces any older queued one. */
  key: string;
  /** `all` keeps every queued command in order (an archive and restore
   * alternate on the host); the default replaces an older queued one. */
  queue?: "latest" | "all";
  /** What the person sees while the command is unconfirmed. */
  value: V;
  /** Sends the write with this command's id. A thrown error is a lost reply. */
  send: (commandId: string, signal: AbortSignal) => Promise<Response>;
  /** Validates a 2xx reply. WriteRefused is a definite refusal; other throws are uncertain. */
  read: (response: Response, commandId: string) => Promise<R>;
  /** Applies the reply's changed resource to the host model. */
  confirmed?: (reply: R) => void;
  /** The problem text for a definite refusal. */
  refused: (reason: string, code: string, details?: unknown) => string;
  /** Reads the host's current state as this command's receipt after an
   * uncertain outcome. Without one the entry waits for `reconcile`. */
  receipt?: (
    signal: AbortSignal,
  ) => Promise<"confirmed" | "reverted" | "unknown">;
  /** Text when the receipt shows the command did not happen. */
  reverted?: string;
};

type Live<V, R> = {
  spec: MutationSpec<V, R>;
  commandId: string;
  phase: PendingPhase;
  /** Layer sequence when it became uncertain; a read marked later is its receipt. */
  uncertainAt?: number;
  timer?: ReturnType<typeof setTimeout>;
  resolve: (settled: Settled<R>) => void;
};

/** One per identity and tab, in memory only. */
export class MutationLayer {
  private readonly inflight = new Map<string, Live<unknown, unknown>>();
  private readonly queued = new Map<string, Live<unknown, unknown>[]>();
  private readonly uncertain = new Map<string, Live<unknown, unknown>>();
  private readonly problems = new Map<
    string,
    { text: string; value: unknown }
  >();
  private readonly listeners = new Set<() => void>();
  private readonly controllers = new Set<AbortController>();
  private seq = 0;
  private version = 0;
  private disposed = false;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getVersion = () => this.version;
  private changed() {
    this.version++;
    for (const listener of this.listeners) listener();
  }

  /** The newest unconfirmed command on this key, if any. */
  get<V>(key: string): PendingEntry<V> | undefined {
    const queue = this.queued.get(key);
    const live = queue?.[queue.length - 1] ?? this.inflight.get(key);
    const current = live ?? this.uncertain.get(key);
    if (!current) return;
    return {
      commandId: current.commandId,
      command: current.spec.command,
      key,
      value: current.spec.value as V,
      phase: current.phase,
    };
  }
  /** Every unconfirmed command whose key starts with this prefix. */
  entries<V>(prefix: string): PendingEntry<V>[] {
    const keys = new Set(
      [
        ...this.inflight.keys(),
        ...this.queued.keys(),
        ...this.uncertain.keys(),
      ].filter((k) => k.startsWith(prefix)),
    );
    return [...keys]
      .map((k) => this.get<V>(k))
      .filter((e): e is PendingEntry<V> => !!e);
  }
  problem(key: string): string | undefined {
    return this.problems.get(key)?.text;
  }
  rejected<V>(key: string): { text: string; value: V } | undefined {
    return this.problems.get(key) as { text: string; value: V } | undefined;
  }
  problemsWith(prefix: string): [string, string][] {
    return [...this.problems]
      .filter(([k]) => k.startsWith(prefix))
      .map(([k, problem]) => [k, problem.text]);
  }
  dismiss(key: string) {
    if (this.problems.delete(key)) this.changed();
  }

  run<V, R>(spec: MutationSpec<V, R>): Promise<Settled<R>> {
    if (this.disposed) return Promise.resolve({ outcome: "abandoned" });
    return new Promise((resolve) => {
      const live: Live<V, R> = {
        spec,
        commandId: crypto.randomUUID(),
        phase: "pending",
        resolve,
      };
      const any = live as unknown as Live<unknown, unknown>;
      this.problems.delete(spec.key);
      // A newer command on this key replaces an uncertain one's presentation.
      const doubt = this.uncertain.get(spec.key);
      if (doubt) {
        this.uncertain.delete(spec.key);
        doubt.resolve({ outcome: "superseded" });
      }
      live.timer = setTimeout(() => {
        if (live.phase === "pending") {
          live.phase = "slow";
          this.changed();
        }
      }, slowConfirmationMs);
      if (this.inflight.has(spec.key)) {
        const older = this.queued.get(spec.key) ?? [];
        if (older.length && spec.queue !== "all") {
          for (const entry of older) {
            clearTimeout(entry.timer);
            entry.resolve({ outcome: "superseded" });
          }
          older.length = 0;
        }
        this.queued.set(spec.key, [...older, any]);
        this.changed();
        return;
      }
      this.inflight.set(spec.key, any);
      this.changed();
      void this.drive(any);
    });
  }

  private async drive(live: Live<unknown, unknown>) {
    const { spec } = live;
    let settled: Settled<unknown> | undefined;
    for (let attempt = 0; !settled; attempt++) {
      const controller = new AbortController();
      this.controllers.add(controller);
      let response: Response | undefined;
      try {
        response = await spec.send(live.commandId, controller.signal);
      } catch {
        response = undefined;
      }
      this.controllers.delete(controller);
      if (this.disposed) return;
      const outcome = await writeOutcome(response);
      if (this.disposed) return;
      if (outcome.kind === "ok") {
        try {
          settled = {
            outcome: "confirmed",
            reply: await spec.read(outcome.response, live.commandId),
          };
        } catch (error) {
          settled =
            error instanceof WriteRefused
              ? {
                  outcome: "refused",
                  code: error.code,
                  ...(error.details !== undefined
                    ? { details: error.details }
                    : {}),
                  text: spec.refused(
                    refusalReason(error.code, error.status, error.rule),
                    error.code,
                    error.details,
                  ),
                }
              : { outcome: "uncertain" };
        }
      } else if (outcome.kind === "refused") {
        // A busy writer refused before writing anything; the same command
        // may be sent again, briefly, rather than shown as a failure.
        if (outcome.code === "workspace_busy" && attempt < 2) {
          await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
          if (this.disposed) return;
          continue;
        }
        settled = {
          outcome: "refused",
          code: outcome.code,
          ...(outcome.details !== undefined
            ? { details: outcome.details }
            : {}),
          text: spec.refused(
            refusalReason(outcome.code, outcome.status, outcome.rule),
            outcome.code,
            outcome.details,
          ),
        };
      } else settled = { outcome: outcome.kind };
    }
    if (this.disposed) return;
    this.inflight.delete(spec.key);
    clearTimeout(live.timer);
    const queue = this.queued.get(spec.key);
    const next = queue?.shift();
    if (queue && !queue.length) this.queued.delete(spec.key);
    if (settled.outcome === "confirmed") spec.confirmed?.(settled.reply);
    if (next) {
      // Only the newest command's outcome is shown; this one's reply has
      // still been applied when it carried a host fact.
      this.inflight.set(spec.key, next);
      live.resolve(
        settled.outcome === "login" ? settled : { outcome: "superseded" },
      );
      this.changed();
      void this.drive(next);
      return;
    }
    if (settled.outcome === "refused")
      this.problems.set(spec.key, { text: settled.text, value: spec.value });
    if (settled.outcome === "uncertain") {
      live.phase = "uncertain";
      live.uncertainAt = ++this.seq;
      this.uncertain.set(spec.key, live);
      this.changed();
      live.resolve(settled);
      if (spec.receipt) void this.checkReceipt(live);
      return;
    }
    this.changed();
    live.resolve(settled);
  }

  private async checkReceipt(live: Live<unknown, unknown>) {
    const controller = new AbortController();
    this.controllers.add(controller);
    let verdict: "confirmed" | "reverted" | "unknown" = "unknown";
    try {
      verdict = (await live.spec.receipt?.(controller.signal)) ?? "unknown";
    } catch {
      verdict = "unknown";
    }
    this.controllers.delete(controller);
    if (this.disposed || this.uncertain.get(live.spec.key) !== live) return;
    this.settleUncertain(live, verdict);
  }
  private settleUncertain(
    live: Live<unknown, unknown>,
    verdict: "confirmed" | "reverted" | "unknown",
  ) {
    if (verdict === "unknown") return false;
    this.uncertain.delete(live.spec.key);
    if (verdict === "reverted")
      this.problems.set(live.spec.key, {
        text: live.spec.reverted ?? txt.reverted,
        value: live.spec.value,
      });
    return true;
  }

  /** Call before starting a host read; pass the value to `reconcile`. */
  mark(): number {
    return this.seq;
  }
  /** A host read that started after an uncertain outcome is its receipt. The
   * judge says whether the read shows the command as done. */
  reconcile(
    mark: number,
    judge: (entry: PendingEntry) => "confirmed" | "reverted" | "unknown",
  ) {
    let any = false;
    for (const live of [...this.uncertain.values()]) {
      if ((live.uncertainAt ?? Number.POSITIVE_INFINITY) > mark) continue;
      const entry = this.get(live.spec.key);
      if (entry && this.settleUncertain(live, judge(entry))) any = true;
    }
    if (any) this.changed();
  }

  /** Identity change: nothing of the previous person's commands survives. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const c of this.controllers) c.abort();
    for (const live of [
      ...this.inflight.values(),
      ...[...this.queued.values()].flat(),
      ...this.uncertain.values(),
    ]) {
      clearTimeout(live.timer);
      live.resolve({ outcome: "abandoned" });
    }
    this.inflight.clear();
    this.queued.clear();
    this.uncertain.clear();
    this.problems.clear();
    this.changed();
    this.listeners.clear();
  }
}

const noSubscription = () => () => {};
const noVersion = () => 0;
/** Re-renders when the layer's overlay or problems change. */
export function useMutationLayer(layer?: MutationLayer): number {
  return useSyncExternalStore(
    layer ? layer.subscribe : noSubscription,
    layer ? layer.getVersion : noVersion,
  );
}
