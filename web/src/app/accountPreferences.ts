import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import schema from "../../../contracts/v1/account-preferences.schema.json";
import common from "../../../contracts/v1/common.schema.json";
import experimentalCatalog from "../../../internal/experimental/catalog.json";
import {
  type LanguageChoice,
  languageReady,
  setPersonalLanguage,
} from "../i18n";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import type { SoundId, SoundLength } from "./soundSynth";

export type EditorEngine = "codemirror6" | "vscode";
/** The order of the rail's Hiljaiset section. */
export type QuietSort = "newest" | "workspace" | "name";

/** The attention sound's personal choices (attention-sound),
 * the same on every device. Mute and volume are each device's own
 * (app/attentionSound.ts). */
export type SoundPreferences = {
  enabled: boolean;
  default: SoundId;
  length: SoundLength;
  in_view: "quiet" | "play";
  night: boolean;
  night_start: number;
  night_end: number;
  /** A workspace's own sound; a workspace without one plays the default. */
  workspaces: Readonly<Record<string, SoundId>>;
};
/** One of the sound's choices, written alone. */
export type SoundChoice =
  | { enabled: boolean }
  | { default: SoundId }
  | { length: SoundLength }
  | { in_view: "quiet" | "play" }
  | { night: boolean }
  | { night_start: number }
  | { night_end: number };
/** Off until the person turns it on (Jari 23.11.2026). */
export const defaultSoundPreferences: SoundPreferences = {
  enabled: false,
  default: "kalimba",
  length: "short",
  in_view: "quiet",
  night: true,
  night_start: 22,
  night_end: 7,
  workspaces: {},
};

/** The experimental features the settings offer, in the section's order.
 * A feature reads its switch with `useExperimentalFeature(id)`. An id the
 * daemon returns that is not listed here is ignored. */
export type ExperimentalFeatureId =
  keyof typeof experimentalCatalog.fi.features;
export const experimentalFeatureIds = experimentalCatalog.features.map(
  ({ id }) => id as ExperimentalFeatureId,
);
export const landedExperimentalFeatures: ReadonlySet<string> = new Set(
  experimentalCatalog.features
    .filter(({ landed }) => landed)
    .map(({ id }) => id),
);

/** The members of Settings › Vaaralliset toiminnot, in the section's order
 * (the contract's risky_feature_id). Each is off until the person allows it
 * in this browser; the agent has no command that allows one. */
export const riskyFeatureIds = ["conversation-links"] as const;
export type RiskyFeatureId = (typeof riskyFeatureIds)[number];
/** An allowed risky feature: when the person allowed it (ISO time, UTC). */
export type RiskyAllowance = { readonly allowed_at: string };

export type WorkspaceModel = Required<import("./PiModelSelector").Choice>;

type Reply = {
  schema_version: 1;
  web_identity_id: string;
  engine: EditorEngine;
  language: LanguageChoice;
  quiet_sort: QuietSort;
  quiet_workspace: string | null;
  yours_workspace: string | null;
  running_workspace: string | null;
  github_workflow: boolean;
  sound: SoundPreferences;
  workspace_models?: Record<string, WorkspaceModel>;
  experimental: Record<string, true>;
  experimental_paused?: Record<string, boolean>;
  risky: Partial<Record<RiskyFeatureId, RiskyAllowance>>;
};
const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(common);
const validate = ajv.compile<Reply>({
  ...schema,
  $ref: `${schema.$id}#/$defs/result`,
});
const url = "/api/v1/account/preferences";

/** What the daemon last confirmed, and the one write in flight. `loaded`
 * says the first read has finished, either way. `busy` and `error` name what
 * they concern: "engine", "language", "quiet_sort", "quiet_workspace",
 * "yours_workspace", "running_workspace", "github_workflow", "sound.<choice>",
 * "workspace_sound:<workspace>", a feature id, "risky:<id>", or "read". */
export type Preferences = {
  engine: EditorEngine;
  language: LanguageChoice;
  quiet_sort: QuietSort;
  /** The one workspace Hiljaiset is narrowed to; null for every one. */
  quiet_workspace: string | null;
  /** The workspaces Sinun vuorosi and Käynnissä are narrowed to, each its
   * own; null for every one. */
  yours_workspace: string | null;
  running_workspace: string | null;
  /** The person allowed agents to change GitHub Actions workflows: the
   * opt-in behind the sign-in's workflow scope, not what the token holds. */
  github_workflow: boolean;
  sound: SoundPreferences;
  workspaceModels: Readonly<Partial<Record<string, WorkspaceModel>>>;
  /** The experiments in effect: turned on, and not left out by a site rule. */
  experimental: Readonly<Record<string, true>>;
  /** Those a site rule leaves out, each with what the person had chosen. */
  experimentalPaused: Readonly<Record<string, boolean>>;
  /** The risky features the person allowed; one that is off is absent. */
  risky: Readonly<Partial<Record<RiskyFeatureId, RiskyAllowance>>>;
  loaded: boolean;
  busy?: string;
  error?: string;
};
const initial: Preferences = {
  engine: "codemirror6",
  language: "system",
  quiet_sort: "newest",
  quiet_workspace: null,
  yours_workspace: null,
  running_workspace: null,
  github_workflow: false,
  sound: defaultSoundPreferences,
  workspaceModels: {},
  experimental: {},
  experimentalPaused: {},
  risky: {},
  loaded: false,
};
// Ephemeral observations, scoped to the validated identity AND session binding.
// A reply must also name that identity: an intervening login cannot seed another
// person's preferences. Nothing here is persisted in browser storage.
const states = new Map<string, Preferences>();
const generations = new Map<string, number>();
const reading = new Map<string, number>();
const readingNow = new Map<string, Promise<void>>();
const events = new EventTarget();
const key = (identity: string, csrf: string) => `${identity}:${csrf}`;
function publish(k: string, value: Preferences) {
  states.set(k, value);
  events.dispatchEvent(new Event("change"));
}
function subscribe(callback: () => void) {
  events.addEventListener("change", callback);
  return () => events.removeEventListener("change", callback);
}
async function readReply(response: Response, identity: string) {
  if (
    !response.ok ||
    response.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    throw new Error("preferences unavailable");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("preferences unavailable");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      // Allow the daemon's bounded document plus the reply envelope.
      if (size > 32768) {
        await reader.cancel();
        throw new Error("preferences unavailable");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  const result = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  );
  if (!validate(result) || result.web_identity_id !== identity)
    throw new Error("preferences unavailable");
  return {
    engine: result.engine,
    language: result.language,
    quiet_sort: result.quiet_sort,
    quiet_workspace: result.quiet_workspace,
    yours_workspace: result.yours_workspace,
    running_workspace: result.running_workspace,
    github_workflow: result.github_workflow,
    sound: { ...defaultSoundPreferences, ...result.sound },
    workspaceModels: result.workspace_models ?? {},
    experimental: result.experimental,
    experimentalPaused: result.experimental_paused ?? {},
    risky: result.risky,
  };
}

export function loadAccountPreferences(
  identity: string,
  csrf: string,
): Promise<void> {
  const k = key(identity, csrf);
  // Never let a background observation race an outstanding write, and let
  // the many readers of one focus event share one request.
  const current = generations.get(k) ?? 0;
  if (states.get(k)?.busy) return Promise.resolve();
  if (reading.get(k) === current) return readingNow.get(k) ?? Promise.resolve();
  const generation = current + 1;
  generations.set(k, generation);
  reading.set(k, generation);
  const read = readPreferences(identity, k, generation);
  readingNow.set(k, read);
  return read;
}

async function readPreferences(
  identity: string,
  k: string,
  generation: number,
) {
  try {
    const confirmed = await readReply(
      await fetch(url, { credentials: "same-origin", cache: "no-store" }),
      identity,
    );
    if (generations.get(k) === generation)
      publish(k, { ...confirmed, loaded: true });
  } catch {
    if (generations.get(k) === generation)
      publish(k, {
        ...(states.get(k) ?? initial),
        loaded: true,
        error: "read",
      });
  } finally {
    if (reading.get(k) === generation) {
      reading.delete(k);
      readingNow.delete(k);
    }
  }
}

/** Reads the preferences and shows the interface in the person's language:
 * the page asks for it beside its first account data, so that a choice made
 * on another device is in force when that data first shows. `current` says
 * whether the page is still this person's when the answer comes. A read
 * that fails leaves the language of the last load. */
export async function adoptLanguage(
  identity: string,
  csrf: string,
  current: () => boolean,
): Promise<void> {
  await loadAccountPreferences(identity, csrf);
  const state = states.get(key(identity, csrf));
  if (!current() || !state?.loaded || state.error === "read") return;
  setPersonalLanguage(state.language);
  await languageReady();
}

/** The attention sound's choices as the daemon has them now: read again
 * before a sound plays, since a tab in the background does not poll and a
 * change made on another device must already count. While a write is in
 * flight, or when the read fails, the last confirmed choices answer. */
export async function currentSoundPreferences(
  identity: string,
  csrf: string,
): Promise<SoundPreferences> {
  await loadAccountPreferences(identity, csrf);
  return (states.get(key(identity, csrf)) ?? initial).sound;
}

/** Write one change; the state follows only the daemon's confirmation. */
async function write(
  identity: string,
  csrf: string,
  what: string,
  body: object,
) {
  const k = key(identity, csrf);
  const previous = states.get(k) ?? initial;
  if (previous.busy) return;
  generations.set(k, (generations.get(k) ?? 0) + 1);
  publish(k, { ...previous, busy: what, error: undefined });
  try {
    const confirmed = await readReply(
      await jsonWrite("account.preferences", url, body, csrf, {
        method: "PUT",
      }),
      identity,
    );
    publish(k, { ...confirmed, loaded: true });
  } catch {
    // Lost replies are not retried. A fresh read on focus/reopen can reconcile.
    publish(k, { ...previous, busy: undefined, error: what });
  }
}

export function chooseWorkspaceModel(
  identity: string,
  workspace: string,
  choice: WorkspaceModel | null,
  csrf: string,
) {
  return write(identity, csrf, `workspace_model:${workspace}`, {
    workspace_model: { [workspace]: choice },
  });
}

export function chooseEditor(
  identity: string,
  engine: EditorEngine,
  csrf: string,
) {
  return write(identity, csrf, "engine", { engine });
}

export function chooseQuietSort(
  identity: string,
  sort: QuietSort,
  csrf: string,
) {
  return write(identity, csrf, "quiet_sort", { quiet_sort: sort });
}

/** Narrows Hiljaiset to one workspace, or with null shows every one. */
export function chooseQuietWorkspace(
  identity: string,
  workspaceId: string | null,
  csrf: string,
) {
  return write(identity, csrf, "quiet_workspace", {
    quiet_workspace: workspaceId,
  });
}

/** The rail sections other than Hiljaiset that keep a workspace of their own. */
export type RailSection = "yours" | "running";

/** Narrows Sinun vuorosi or Käynnissä to one workspace, or with null shows
 * every one. */
export function chooseSectionWorkspace(
  identity: string,
  section: RailSection,
  workspaceId: string | null,
  csrf: string,
) {
  const what = `${section}_workspace` as const;
  return write(identity, csrf, what, { [what]: workspaceId });
}

export function chooseLanguage(
  identity: string,
  language: LanguageChoice,
  csrf: string,
) {
  return write(identity, csrf, "language", { language });
}

/** Records the GitHub workflow opt-in: Remove permission and Don't allow
 * write false. Allowing goes through the GitHub sign-in, whose installed
 * token sets it. Resolves to whether the daemon confirmed the value. */
export function setGitHubWorkflow(identity: string, on: boolean, csrf: string) {
  return write(identity, csrf, "github_workflow", {
    github_workflow: on,
  }).then(() => states.get(key(identity, csrf))?.github_workflow === on);
}

/** Writes one of the attention sound's choices. */
export function chooseSound(
  identity: string,
  choice: SoundChoice,
  csrf: string,
) {
  return write(identity, csrf, `sound.${Object.keys(choice)[0]}`, {
    sound: choice,
  });
}

/** Resolves on the next change of any session's preferences. */
const nextChange = () =>
  new Promise<void>((resolve) =>
    events.addEventListener("change", () => resolve(), { once: true }),
  );

/** Gives a workspace its own sound, or with null the default again. A
 * choice made while another write is in flight waits for it rather than
 * being dropped (the strip's picker stays usable meanwhile). Resolves to
 * whether the daemon confirmed it. */
export async function chooseWorkspaceSound(
  identity: string,
  workspaceId: string,
  sound: SoundId | null,
  csrf: string,
) {
  // Checked and written in one step, so two waiting choices go in turn.
  while (states.get(key(identity, csrf))?.busy) await nextChange();
  return write(identity, csrf, `workspace_sound:${workspaceId}`, {
    workspace_sound: { [workspaceId]: sound },
  }).then(
    () =>
      (states.get(key(identity, csrf))?.sound.workspaces[workspaceId] ??
        null) === sound,
  );
}

/** Moves a workspace's own sound to its new id (its first rename gives it a
 * durable one). The old entry goes first, so a full map never needs a
 * place for both. */
export async function moveWorkspaceSound(
  identity: string,
  from: string,
  to: string,
  csrf: string,
) {
  const sound = states.get(key(identity, csrf))?.sound.workspaces[from];
  if (!sound || from === to) return;
  if (await chooseWorkspaceSound(identity, from, null, csrf))
    await chooseWorkspaceSound(identity, to, sound, csrf);
}

export function setExperimentalFeature(
  identity: string,
  id: ExperimentalFeatureId,
  enabled: boolean,
  csrf: string,
) {
  return write(identity, csrf, id, { experimental: { [id]: enabled } });
}

/** Allows a risky feature (after the person confirmed its warning) or turns
 * it off. Resolves to whether the daemon confirmed the value. */
export function setRiskyFeature(
  identity: string,
  id: RiskyFeatureId,
  allowed: boolean,
  csrf: string,
) {
  return write(identity, csrf, `risky:${id}`, {
    risky: { [id]: allowed },
  }).then(() => !!states.get(key(identity, csrf))?.risky[id] === allowed);
}

/** The confirmed preferences, read now and again whenever the window
 * regains focus, so a change made on another device shows up here. */
export function useAccountPreferences(
  identity?: string,
  csrf?: string,
): Preferences {
  const k = identity && csrf ? key(identity, csrf) : undefined;
  const state = useSyncExternalStore(subscribe, () =>
    k ? (states.get(k) ?? initial) : initial,
  );
  useEffect(() => {
    if (!identity || !csrf) return;
    const read = () => {
      void loadAccountPreferences(identity, csrf);
    };
    read();
    window.addEventListener("focus", read);
    return () => window.removeEventListener("focus", read);
  }, [identity, csrf]);
  return state;
}

/** The confirmed preferences as AccountPreferencesProvider keeps them, read
 * again only when it does (on focus), not when this component mounts. */
export function useConfirmedPreferences(
  identity?: string,
  csrf?: string,
): Preferences {
  const k = identity && csrf ? key(identity, csrf) : undefined;
  return useSyncExternalStore(subscribe, () =>
    k ? (states.get(k) ?? initial) : initial,
  );
}

export function useEditorChoice(identity?: string, csrf?: string) {
  const state = useAccountPreferences(identity, csrf);
  return {
    engine: state.engine,
    busy: !state.loaded || !!state.busy,
    error: state.error === "read" || state.error === "engine",
  };
}

const Session = createContext<{ identity?: string; csrf?: string }>({});

/** The signed-in session that `AccountPreferencesProvider` names, for a
 * line deep in a conversation that writes on the person's behalf. */
export function useSession(): { identity?: string; csrf?: string } {
  return useContext(Session);
}

/** Names the session whose preferences `useExperimentalFeature` reads, and
 * keeps them read while the app is open. */
export function AccountPreferencesProvider({
  identity,
  csrf,
  children,
}: {
  identity?: string;
  csrf?: string;
  children?: ReactNode;
}) {
  const state = useAccountPreferences(identity, csrf);
  // Native agents and other devices write the same file. One poll per provider,
  // only while visible; the reader coalesces requests and never races a write.
  useEffect(() => {
    if (!identity || !csrf) return;
    const read = () => {
      const error = states.get(key(identity, csrf))?.error;
      // Do not dismiss failed-write feedback behind the person's back.
      if (
        document.visibilityState === "visible" &&
        (!error || error === "read")
      )
        void loadAccountPreferences(identity, csrf);
    };
    const timer = window.setInterval(read, 5000);
    document.addEventListener("visibilitychange", read);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", read);
    };
  }, [identity, csrf]);
  // The interface follows the person's confirmed choice. Until it is read,
  // the language of the last load stays. Without a session the app says
  // so itself (signed out: the server default and the browser decide).
  const confirmed = state.loaded && state.error !== "read";
  const language = confirmed ? state.language : "pending";
  useEffect(() => {
    if (identity) setPersonalLanguage(language);
  }, [identity, language]);
  const value = useMemo(() => ({ identity, csrf }), [identity, csrf]);
  return createElement(Session.Provider, { value }, children);
}

/** The confirmed preferences of the session `AccountPreferencesProvider`
 * names, or of the one given. */
export function useSessionPreferences(session?: {
  identity?: string;
  csrf?: string;
}): Preferences & { identity?: string; csrf?: string } {
  const named = useContext(Session);
  const { identity, csrf } = session ?? named;
  const state = useConfirmedPreferences(identity, csrf);
  return useMemo(() => ({ ...state, identity, csrf }), [state, identity, csrf]);
}

/** Whether the person turned the experimental feature on. Off until the
 * daemon has confirmed otherwise, and off without a signed-in session. A
 * caller above `AccountPreferencesProvider` names the session itself. */
export function useExperimentalFeature(
  id: ExperimentalFeatureId,
  session?: { identity?: string; csrf?: string },
): boolean {
  const named = useContext(Session);
  const { identity, csrf } = session ?? named;
  const k = identity && csrf ? key(identity, csrf) : undefined;
  return useSyncExternalStore(
    subscribe,
    () =>
      !!(
        landedExperimentalFeatures.has(id) &&
        k &&
        states.get(k)?.experimental[id]
      ),
  );
}

/** Whether a site rule pauses an experiment the person has on. What it left is
 * then still shown, says why, and can be cleared up. */
export function useExperimentPaused(id: ExperimentalFeatureId): boolean {
  const { identity, csrf } = useContext(Session);
  const k = identity && csrf ? key(identity, csrf) : undefined;
  return useSyncExternalStore(
    subscribe,
    () =>
      !!(
        landedExperimentalFeatures.has(id) &&
        k &&
        states.get(k)?.experimentalPaused[id]
      ),
  );
}

/** Whether the person allowed the risky feature. Off until the daemon has
 * confirmed otherwise, and off without a signed-in session, so a route the
 * feature opens stays closed while the choice is unknown. */
export function useRiskyFeature(
  id: RiskyFeatureId,
  session?: { identity?: string; csrf?: string },
): boolean {
  const named = useContext(Session);
  const { identity, csrf } = session ?? named;
  const k = identity && csrf ? key(identity, csrf) : undefined;
  return useSyncExternalStore(
    subscribe,
    () => !!(k && states.get(k)?.risky[id]),
  );
}

/** Whether the person chose Habitat's language themselves rather than
 * following the system, for the session `AccountPreferencesProvider` names
 * (the note's answer-language guess, app/answerLanguage.ts). */
export function useLanguageChosen(): boolean {
  const { identity, csrf } = useContext(Session);
  const k = identity && csrf ? key(identity, csrf) : undefined;
  return useSyncExternalStore(subscribe, () => {
    const state = k ? states.get(k) : undefined;
    return !!state?.loaded && state.language !== "system";
  });
}
