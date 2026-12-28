import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import schema from "../../../contracts/v1/pi-models.schema.json";
import type { ModelChoice, PiProvider } from "../components/ModelPicker";
import type { RegisteredModelRoute } from "../components/modelRoutes";
import { liveText } from "../i18n";
import { modelsText } from "../text/models";
import { LazyAjv } from "./lazyAjv";
import type { ModelList } from "./modelList";
import {
  type AIRuleRefusal,
  refusalReason as hostRefusal,
  mutationFetch,
  slowConfirmationMs,
  writeOutcome,
} from "./mutations";
import { QuickModelListProvider } from "./quickModelList";
import { firstReadRetryMs, maxReadRetryMs } from "./readRetry";

const txt = liveText(modelsText);

const validator = new LazyAjv({ strict: false, addFormats: true });
const valid = validator.compile(schema);
export type Models = {
  schema_version: 1;
  default_provider: PiProvider | null;
  default_model: string | null;
  default_thinking?: string;
  default_managed?: boolean;
  catalog_status?: "native_cached" | "unavailable";
  auto_compaction?: boolean;
  /** The recap's automatic model for a conversation of each provider. */
  background_models?: Partial<Record<PiProvider, string>>;
  models: ModelChoice[];
  routes?: RegisteredModelRoute[];
  /** The saved default while a site rule pauses it (provider/model). */
  paused_default?: string;
  default_check_pending?: boolean;
  default_update?: {
    id: string;
    kind: "offer" | "moved";
    from: string;
    to: string;
    can_undo?: boolean;
  };
};
export async function readModels(response: Response): Promise<Models> {
  if (
    !response.ok ||
    response.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    throw Error("unavailable");
  const reader = response.body?.getReader();
  if (!reader) throw Error("unavailable");
  let text = "";
  let size = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      // The daemon's 64 KiB native catalog budget does not include routes.
      if (size > 80 * 1024) {
        await reader.cancel();
        throw Error("oversize");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  const value: unknown = JSON.parse(text);
  if (!valid(value)) throw Error("invalid model response");
  const catalog = value as Models;
  if (catalog.routes) {
    const ids = new Set(catalog.routes.map((route) => route.provider));
    if (
      ids.size !== catalog.routes.length ||
      catalog.models.some(
        (model) => !ids.has(model.provider ?? "openai-codex"),
      ) ||
      Object.keys(catalog.background_models ?? {}).some((id) => !ids.has(id))
    )
      throw Error("invalid model routes");
  }
  return catalog;
}

/** Fresh authoritative read for workspace direct-start admission; not a cache. */
export async function loadPiModels(signal: AbortSignal): Promise<Models> {
  return readModels(
    await fetch("/api/v1/pi/models", {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    }),
  );
}

export type DefaultChoice = {
  provider: NonNullable<Models["default_provider"]>;
  model: string;
  thinking?: string;
};
/** How one default-model command ended. A later choice supersedes an earlier one. */
export type DefaultOutcome = "confirmed" | "refused" | "superseded";
type DefaultCommand = {
  id: string;
  choice: DefaultChoice;
  csrf: string;
  settle: (outcome: DefaultOutcome) => void;
};
const confirms = (value: Models, choice: DefaultChoice) =>
  !value.paused_default &&
  !value.default_managed &&
  value.default_provider === choice.provider &&
  value.default_model === choice.model &&
  (!choice.thinking || value.default_thinking === choice.thinking);
// The layer's reading of a refusal (ADR 0023), with this command's wording.
const refusalReason = (status: number, code: string, rule?: AIRuleRefusal) =>
  code === "capability_off"
    ? hostRefusal(code, status, rule)
    : status === 401 || status === 403
      ? txt.session
      : status === 409 || status === 429
        ? txt.busy
        : hostRefusal(code, status);

const Context = createContext<{
  data?: Models;
  error: boolean;
  refresh: () => void;
  refreshAfterWrite: () => void;
  update: (value: Models) => void;
  chooseDefault: (
    choice: DefaultChoice,
    csrf: string,
  ) => Promise<DefaultOutcome>;
  defaultPending: boolean;
  defaultSlow: boolean;
  defaultRefusal: string;
}>({
  error: false,
  refresh: () => {},
  refreshAfterWrite: () => {},
  update: () => {},
  chooseDefault: async () => "refused",
  defaultPending: false,
  defaultSlow: false,
  defaultRefusal: "",
});
/** One disposable catalog per authenticated identity/tab. No browser or host storage.
 *
 * Pi's default model is in the optimistic class of `browser-mutation-layer`:
 * the choice shows at once as an in-memory overlay on the catalog, keyed by a
 * client command id. Pi's own settings stay the only record. The overlay is
 * dropped when Pi confirms or refuses, and with the provider on an identity
 * change. Only the latest choice is sent; an uncertain reply rereads Pi's
 * default as its receipt instead of guessing. */
export function PiModelsProvider({
  children,
  enabled,
}: {
  children: ReactNode;
  enabled: boolean;
}) {
  const [data, setData] = useState<Models>();
  const dataRef = useRef<Models | undefined>(undefined);
  dataRef.current = data;
  const [error, setError] = useState(false);
  const active = useRef(true);
  const pending = useRef<AbortController | undefined>(undefined);
  const version = useRef(0);
  const [overlay, setOverlay] = useState<{
    id: string;
    choice: DefaultChoice;
  }>();
  const [slow, setSlow] = useState(false);
  const [refusal, setRefusal] = useState("");
  const latest = useRef<DefaultCommand | undefined>(undefined);
  // An uncertain command whose receipt could not be read yet.
  const unsettled = useRef<DefaultCommand | undefined>(undefined);
  const sending = useRef(false);
  const writes = useRef<AbortController | undefined>(undefined);
  const reread = useRef<() => void>(() => {});
  const update = useCallback((value: Models) => {
    ++version.current;
    setData(value);
    setError(false);
  }, []);
  const settle = useCallback(
    (
      command: DefaultCommand,
      outcome: "confirmed" | "refused",
      reason = "",
    ) => {
      if (latest.current === command) latest.current = undefined;
      if (unsettled.current === command) unsettled.current = undefined;
      setOverlay((o) => (o?.id === command.id ? undefined : o));
      if (outcome === "refused") setRefusal(reason);
      command.settle(outcome);
    },
    [],
  );
  const drain = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      for (;;) {
        const command = latest.current;
        if (!command || !active.current) return;
        const controller = new AbortController();
        writes.current = controller;
        let value: Models | undefined;
        let refused = "";
        try {
          const response = await mutationFetch(
            "pi.default_model",
            "/api/v1/pi/models",
            {
              method: "POST",
              credentials: "same-origin",
              headers: {
                "Content-Type": "application/json",
                "X-Agent-Host-CSRF": command.csrf,
              },
              body: JSON.stringify(command.choice),
              signal: controller.signal,
            },
          );
          // A typed 4xx is a definite refusal; a 5xx or lost reply is not.
          const outcome = await writeOutcome(response);
          if (outcome.kind === "refused")
            refused = refusalReason(outcome.status, outcome.code, outcome.rule);
          else if (outcome.kind === "login") refused = refusalReason(401, "");
          else if (outcome.kind === "ok")
            value = await readModels(outcome.response);
        } catch {
          if (controller.signal.aborted) return;
        }
        if (!refused && !value)
          try {
            value = await loadPiModels(controller.signal);
          } catch {
            if (controller.signal.aborted) return;
          }
        if (!active.current) return;
        if (value) update(value);
        if (latest.current !== command) {
          // A newer choice arrived meanwhile; only its outcome is shown.
          command.settle("superseded");
          continue;
        }
        if (refused) settle(command, "refused", refused);
        else if (!value) {
          // Still uncertain: keep the choice pending. Only a catalog read
          // begun after this write can be its receipt, so drop one in flight.
          latest.current = undefined;
          unsettled.current = command;
          pending.current?.abort();
          pending.current = undefined;
          reread.current();
        } else if (confirms(value, command.choice))
          settle(command, "confirmed");
        else settle(command, "refused", txt.notSaved);
      }
    } finally {
      sending.current = false;
    }
  }, [settle, update]);
  const chooseDefault = useCallback(
    (choice: DefaultChoice, csrf: string) =>
      new Promise<DefaultOutcome>((resolve) => {
        const id = crypto.randomUUID();
        latest.current?.settle("superseded");
        unsettled.current?.settle("superseded");
        unsettled.current = undefined;
        latest.current = { id, choice, csrf, settle: resolve };
        setOverlay({ id, choice });
        setRefusal("");
        void drain();
      }),
    [drain],
  );
  useEffect(() => {
    setSlow(false);
    if (!overlay) return;
    const timer = window.setTimeout(() => setSlow(true), slowConfirmationMs);
    return () => window.clearTimeout(timer);
  }, [overlay]);
  const retryTimer = useRef<number | undefined>(undefined);
  const retryDelay = useRef(0);
  const retryHidden = useRef(false);
  const clearRetry = useCallback(() => {
    if (retryTimer.current !== undefined)
      window.clearTimeout(retryTimer.current);
    retryTimer.current = undefined;
    retryDelay.current = 0;
    retryHidden.current = false;
  }, []);
  const readCatalog = useCallback(
    (fresh: boolean) => {
      if (!enabled || pending.current) return;
      if (fresh) clearRetry();
      const controller = new AbortController();
      pending.current = controller;
      const epoch = version.current;
      void loadPiModels(controller.signal)
        .then((value) => {
          if (!active.current || controller.signal.aborted) return;
          retryDelay.current = 0;
          const command = unsettled.current;
          if (command) {
            update(value);
            if (confirms(value, command.choice)) settle(command, "confirmed");
            else settle(command, "refused", txt.notSaved);
          } else if (epoch === version.current) {
            setData(value);
            setError(false);
          }
        })
        .catch(() => {
          if (!active.current || controller.signal.aborted) return;
          setError(true);
          retryDelay.current = Math.min(
            retryDelay.current ? retryDelay.current * 2 : firstReadRetryMs,
            maxReadRetryMs,
          );
          retryTimer.current = window.setTimeout(() => {
            retryTimer.current = undefined;
            if (document.hidden) {
              retryHidden.current = true;
              return;
            }
            readCatalogRef.current(false);
          }, retryDelay.current);
        })
        .finally(() => {
          if (pending.current === controller) pending.current = undefined;
        });
    },
    [enabled, clearRetry, settle, update],
  );
  const readCatalogRef = useRef(readCatalog);
  readCatalogRef.current = readCatalog;
  const refresh = useCallback(() => readCatalogRef.current(true), []);
  // Only a catalog with an in-flight check asks for another read. Ordinary
  // catalogs and unanswered offers never keep an idle tab polling.
  useEffect(() => {
    if (!enabled || !data?.default_check_pending) return;
    const timer = window.setTimeout(() => {
      if (!document.hidden) refresh();
    }, 1000);
    // Focus also refreshes. Visibility handles pages shown without focus.
    const visible = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [data, enabled, refresh]);
  const refreshAfterWrite = useCallback(() => {
    ++version.current;
    pending.current?.abort();
    pending.current = undefined;
    refresh();
  }, [refresh]);
  reread.current = refresh;
  useEffect(() => {
    active.current = true;
    if (!enabled) return;
    refresh();
    // Opening a picker and returning to the tab already reread native state.
    // An idle tab must not keep spawning catalog helpers every minute.
    window.addEventListener("focus", refresh);
    return () => {
      active.current = false;
      pending.current?.abort();
      pending.current = undefined;
      clearRetry();
      writes.current?.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [refresh, enabled, clearRetry]);
  useEffect(() => {
    const visible = () => {
      if (document.hidden || !retryHidden.current) return;
      retryHidden.current = false;
      readCatalogRef.current(false);
    };
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, []);
  const shown = useMemo(
    () =>
      data && overlay
        ? {
            ...data,
            default_provider: overlay.choice.provider,
            default_model: overlay.choice.model,
            default_managed: undefined,
            paused_default: undefined,
            default_thinking: overlay.choice.thinking ?? data.default_thinking,
          }
        : data,
    [data, overlay],
  );
  const syncListDefault = useCallback(
    (list: ModelList) => {
      const current = dataRef.current;
      if (current) {
        const entry = list.entries.find(
          (e) =>
            e.provider === current.default_provider &&
            e.model === current.default_model,
        );
        if (entry && entry.thinking !== current.default_thinking)
          update({ ...current, default_thinking: entry.thinking });
      }
      refresh();
    },
    [update, refresh],
  );
  return (
    <Context.Provider
      value={{
        data: shown,
        error,
        refresh,
        refreshAfterWrite,
        update,
        chooseDefault,
        defaultPending: !!overlay,
        defaultSlow: slow,
        defaultRefusal: refusal,
      }}
    >
      <QuickModelListProvider
        enabled={enabled}
        models={shown}
        onListChanged={syncListDefault}
      >
        {children}
      </QuickModelListProvider>
    </Context.Provider>
  );
}
export const usePiModels = () => useContext(Context);
/** Strip the provider prefix without interpreting the native model id. */
export const shortModel = (model?: string) => model?.replace(/^[^/]+\//, "");

export {
  modelDisplayName,
  thinkingDisplayName,
} from "../components/modelPresentation";
