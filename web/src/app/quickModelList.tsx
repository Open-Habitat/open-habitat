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
import { type ModelChoice, refused } from "../components/ModelPicker";
import {
  chosenModelName,
  type ModelFamily,
  modelFamily,
  thinkingDisplayName,
} from "../components/modelPresentation";
import { type ModelRoute, routeOf } from "../components/modelRoutes";
import { liveText } from "../i18n";
import { quickModelChoiceText } from "../text/quickModelChoice";
import { useSession } from "./accountPreferences";
import {
  forgetModelUpdate,
  keepModelUpdate,
  loadModelList,
  type ModelList,
  type ModelListEntry,
  type ModelListEntryWrite,
  type ModelListUpdate,
  type ThinkingLevel,
  writeModelList,
} from "./modelList";
import { pickerRoutes, useModelPickerServer } from "./modelPickerRoutes";
import type { Models } from "./PiModels";
import { useClaudeReady } from "./useClaudeReady";

const txt = liveText(quickModelChoiceText);

/** Relative speed and usage within one provider's own range (the same
 * values the product's model descriptions carry). */
export const modelFact: Record<ModelFamily, [number, number]> = {
  fable: [1, 4],
  opus: [2, 3],
  sonnet: [3, 2],
  haiku: [4, 1],
  astra: [1, 4],
  sol: [2, 3],
  terra: [3, 2],
  luna: [4, 1],
};

export type QuickFact = { kind: string; n?: number; word: string };

export function quickFacts(
  id: string,
  metered: boolean,
  models: readonly ModelChoice[],
): QuickFact[] {
  const family = modelFamily(id);
  const facts = family ? modelFact[family] : undefined;
  const speed = facts?.[0];
  const cost = facts?.[1];
  void models;
  return [
    {
      kind: txt.speed,
      n: speed,
      word: speed ? txt.speeds[speed] : txt.unknown,
    },
    {
      kind: metered ? txt.price : txt.use,
      n: cost,
      word: cost ? (metered ? txt.prices : txt.uses)[cost] : txt.unknown,
    },
  ];
}

export function quickGoodFor(id: string): string | undefined {
  const family = modelFamily(id);
  return family ? txt.for[family] : undefined;
}

export function quickEntryName(
  provider: string,
  model: string,
  models: readonly ModelChoice[],
  update?: Pick<ModelListUpdate, "name">,
  fresh = false,
) {
  if (fresh && update?.name) return update.name;
  return chosenModelName(`${provider}/${model}`, models as ModelChoice[]);
}

export function quickThinkingName(level?: string) {
  return thinkingDisplayName(level);
}

export function quickModelNearest(
  levels: readonly string[],
  wanted = "medium",
) {
  const order = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];
  const supports = levels.filter((l) => order.includes(l));
  if (!supports.length) return wanted as ThinkingLevel;
  return [...supports].sort(
    (a, b) =>
      Math.abs(order.indexOf(a) - order.indexOf(wanted)) -
      Math.abs(order.indexOf(b) - order.indexOf(wanted)),
  )[0] as ThinkingLevel;
}

export type QuickNotice = {
  text: string;
  undo?: () => Promise<unknown>;
};

type QuickModelValue = {
  list?: ModelList;
  loading: boolean;
  busy: boolean;
  error?: string;
  notice?: QuickNotice;
  routes: readonly ModelRoute[];
  models: readonly ModelChoice[];
  ready: (provider: string) => boolean;
  unavailable: (provider: string, model: string) => string | undefined;
  metered: (provider: string) => boolean;
  chatOnly: (provider: string) => boolean;
  levelsOf: (
    provider: string,
    model: string,
    entry?: ModelListEntry,
  ) => string[];
  entry: (provider: string, model: string) => ModelListEntry | undefined;
  refresh: () => void;
  dismissNotice: () => void;
  setLevel: (
    provider: string,
    model: string,
    level: string,
  ) => Promise<boolean>;
  add: (provider: string, model: string, level?: string) => Promise<boolean>;
  remove: (provider: string, model: string) => Promise<boolean>;
  move: (from: number, to: number) => Promise<boolean>;
  swap: (
    oldProvider: string,
    oldModel: string,
    update: ModelListUpdate,
  ) => Promise<boolean>;
  keepOld: (provider: string, model: string) => Promise<boolean>;
};

const emptyValue: QuickModelValue = {
  loading: false,
  busy: false,
  routes: [],
  models: [],
  ready: () => true,
  unavailable: () => undefined,
  metered: () => false,
  chatOnly: () => false,
  levelsOf: () => [],
  entry: () => undefined,
  refresh: () => {},
  dismissNotice: () => {},
  setLevel: async () => false,
  add: async () => false,
  remove: async () => false,
  move: async () => false,
  swap: async () => false,
  keepOld: async () => false,
};

const Context = createContext<QuickModelValue>(emptyValue);

export function useQuickModelList() {
  return useContext(Context);
}

const writeEntries = (list: ModelList): ModelListEntryWrite[] =>
  list.entries.map((entry) => ({
    provider: entry.provider,
    model: entry.model,
    thinking: entry.thinking,
  }));

export function QuickModelListProvider({
  children,
  models: data,
  enabled,
  csrf: givenCsrf,
  onListChanged,
}: {
  children: ReactNode;
  models?: Models;
  enabled: boolean;
  csrf?: string;
  onListChanged?: (list: ModelList) => void;
}) {
  const session = useSession();
  const csrf = givenCsrf ?? session.csrf;
  const { server } = useModelPickerServer(enabled);
  const claudeReady = useClaudeReady(enabled ? data : undefined);
  const routes = useMemo(() => (server ? pickerRoutes(server) : []), [server]);
  const models = useMemo(() => data?.models ?? [], [data]);
  const catalogReady = !!data && data.catalog_status !== "unavailable";
  const [list, setList] = useState<ModelList>();
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<QuickNotice>();
  const active = useRef(true);
  const hasList = useRef(false);
  const busyRef = useRef(false);
  const reading = useRef<AbortController | undefined>(undefined);
  const generation = useRef(0);
  const csrfRef = useRef(csrf);
  csrfRef.current = csrf;

  const refresh = useCallback(() => {
    if (!enabled) return;
    reading.current?.abort();
    const controller = new AbortController();
    reading.current = controller;
    const gen = ++generation.current;
    if (!hasList.current) setLoading(true);
    void loadModelList(controller.signal)
      .then((value) => {
        if (!active.current || controller.signal.aborted) return;
        if (gen !== generation.current) return;
        hasList.current = true;
        setList(value);
        setError(undefined);
        setLoading(false);
      })
      .catch(() => {
        if (!active.current || controller.signal.aborted) return;
        if (gen !== generation.current) return;
        setError(txt.loadError);
        setLoading(false);
      });
  }, [enabled]);

  useEffect(() => {
    active.current = true;
    if (!enabled) {
      reading.current?.abort();
      hasList.current = false;
      setList(undefined);
      setError(undefined);
      setNotice(undefined);
      return;
    }
    refresh();
    const onFocus = () => refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      reading.current?.abort();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, refresh]);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const ready = useCallback(
    (provider: string) => provider !== "claude-bridge" || claudeReady === true,
    [claudeReady],
  );

  const metered = useCallback(
    (provider: string) =>
      routes.find((r) => r.provider === provider)?.group === "key",
    [routes],
  );

  const chatOnly = useCallback(
    (provider: string) =>
      !!routes.find((r) => r.provider === provider)?.registered
        ?.interactive_only,
    [routes],
  );

  const levelsOf = useCallback(
    (provider: string, model: string, entry?: ModelListEntry) => {
      const listed = models.find(
        (m) => routeOf(m.provider) === provider && m.id === model,
      );
      const fromCatalog = listed?.thinking_levels;
      const fromUpdate = entry?.update?.thinking_levels;
      return fromCatalog?.length
        ? fromCatalog
        : fromUpdate?.length
          ? fromUpdate
          : [];
    },
    [models],
  );

  const unavailable = useCallback(
    (provider: string, model: string) => {
      const route = routes.find((r) => r.provider === provider);
      if (!route) return txt.unavailable;
      if (route.unavailable) return txt.unavailable;
      if (!ready(provider)) return txt.unavailable;
      const modelInfo = models.find(
        (m) => routeOf(m.provider) === provider && m.id === model,
      );
      if (!modelInfo) return catalogReady ? txt.unavailable : undefined;
      if (refused(modelInfo)) return txt.refused;
      return undefined;
    },
    [routes, models, ready, catalogReady],
  );

  const entry = useCallback(
    (provider: string, model: string) =>
      list?.entries.find((e) => e.provider === provider && e.model === model),
    [list],
  );

  const withWrite = useCallback(async (work: () => Promise<boolean>) => {
    if (!csrfRef.current || busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError(undefined);
    try {
      return await work();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const restore = useCallback(
    (entries: ModelListEntryWrite[], revision: string) =>
      withWrite(async () => {
        const csrf = csrfRef.current;
        if (!csrf) return false;
        let fresh: ModelList;
        try {
          fresh = await loadModelList();
        } catch {
          setError(txt.loadError);
          return false;
        }
        if (fresh.revision !== revision) {
          setList(fresh);
          setNotice({ text: txt.saveError });
          return false;
        }
        let outcome: Awaited<ReturnType<typeof writeModelList>>;
        try {
          outcome = await writeModelList(entries, fresh.revision, csrf);
        } catch {
          setError(txt.saveError);
          return false;
        }
        if (outcome.kind === "refused" && outcome.code === "model_list_stale") {
          try {
            setList(await loadModelList());
          } catch {
            // Keep the list this tab already has when rereading fails.
          }
          setNotice({ text: txt.saveError });
          return false;
        }
        if (outcome.kind !== "ok") {
          setError(txt.saveError);
          return false;
        }
        setList(outcome.list);
        onListChanged?.(outcome.list);
        setNotice(undefined);
        return true;
      }),
    [withWrite, onListChanged],
  );

  /** Read the list anew, apply one change to that fresh copy, and write it
   * whole. A snapshot of the previous entries is kept for Undo. A stale
   * write reads again and reapplies the one change to the fresh list. */
  const change = useCallback(
    (
      build: (
        fresh: ModelList,
      ) =>
        | { entries: ModelListEntryWrite[]; text?: string }
        | { reject: string },
      after?: (
        previous: ModelListEntryWrite[],
        fresh: ModelList,
        outcome: ModelList,
      ) => QuickNotice | undefined,
    ) =>
      withWrite(async () => {
        const csrf = csrfRef.current;
        if (!csrf) return false;
        let fresh: ModelList;
        try {
          fresh = await loadModelList();
        } catch {
          setError(txt.loadError);
          return false;
        }
        let built:
          | { entries: ModelListEntryWrite[]; text?: string }
          | { reject: string };
        let staleReads = 0;
        for (;;) {
          built = build(fresh);
          if ("reject" in built) {
            setList(fresh);
            setNotice({ text: built.reject });
            return false;
          }
          const previous = writeEntries(fresh);
          let outcome: Awaited<ReturnType<typeof writeModelList>>;
          try {
            outcome = await writeModelList(built.entries, fresh.revision, csrf);
          } catch {
            setError(txt.saveError);
            return false;
          }
          if (outcome.kind === "ok") {
            setList(outcome.list);
            onListChanged?.(outcome.list);
            const made = after?.(previous, fresh, outcome.list);
            if (built.text || made)
              setNotice({
                text: built.text ?? made?.text ?? "",
                undo:
                  made?.undo ??
                  (built.text
                    ? () => restore(previous, outcome.list.revision)
                    : undefined),
              });
            else setNotice(undefined);
            return true;
          }
          if (
            outcome.kind === "refused" &&
            outcome.code === "model_list_stale" &&
            staleReads < 2
          ) {
            staleReads++;
            try {
              fresh = await loadModelList();
            } catch {
              setError(txt.loadError);
              return false;
            }
            continue;
          }
          if (
            outcome.kind === "refused" &&
            outcome.code === "model_list_stale"
          ) {
            try {
              setList(await loadModelList());
            } catch {
              // Keep the last list when rereading fails.
            }
          }
          setError(txt.saveError);
          return false;
        }
      }),
    [withWrite, restore, onListChanged],
  );

  const setLevel = useCallback(
    (provider: string, model: string, level: string) =>
      change((fresh) => {
        const changing = fresh.entries.find(
          (e) => e.provider === provider && e.model === model,
        );
        if (!changing) return { reject: txt.outside };
        return {
          entries: writeEntries(fresh).map((e) =>
            e.provider === provider && e.model === model
              ? { ...e, thinking: level as ThinkingLevel }
              : e,
          ),
        };
      }),
    [change],
  );

  const add = useCallback(
    (provider: string, model: string, level?: string) =>
      change((fresh) => {
        if (
          fresh.entries.some(
            (e) => e.provider === provider && e.model === model,
          )
        )
          return { entries: writeEntries(fresh) };
        const levels = levelsOf(provider, model);
        return {
          entries: [
            ...writeEntries(fresh),
            {
              provider,
              model,
              thinking: (level ?? quickModelNearest(levels)) as ThinkingLevel,
            },
          ],
        };
      }),
    [change, levelsOf],
  );

  const remove = useCallback(
    (provider: string, model: string) =>
      change((fresh) => {
        const found = fresh.entries.find(
          (e) => e.provider === provider && e.model === model,
        );
        if (!found) return { entries: writeEntries(fresh) };
        if (fresh.entries.length < 2) return { reject: txt.last };
        const name = quickEntryName(provider, model, models);
        const users = [
          ...found.used_by.schedules.map((s) => txt.schedule(s.name)),
          ...found.used_by.workspaces.map((w) => txt.workspace(w.name)),
        ];
        return {
          entries: writeEntries(fresh).filter(
            (e) => e.provider !== provider || e.model !== model,
          ),
          text: txt.dropped(name, users),
        };
      }),
    [change, models],
  );

  const move = useCallback(
    (from: number, to: number) => {
      const moving = list?.entries[from];
      return change((fresh) => {
        const entries = writeEntries(fresh);
        const index = moving
          ? entries.findIndex(
              (e) => e.provider === moving.provider && e.model === moving.model,
            )
          : from;
        if (index < 0 || to < 0 || to >= entries.length)
          return { reject: txt.outside };
        if (from === to || index === to) return { entries };
        const [moved] = entries.splice(index, 1);
        entries.splice(to, 0, moved);
        return { entries };
      });
    },
    [change, list],
  );

  const swap = useCallback(
    (oldProvider: string, oldModel: string, update: ModelListUpdate) =>
      change(
        (fresh) => {
          const index = fresh.entries.findIndex(
            (e) => e.provider === oldProvider && e.model === oldModel,
          );
          if (index < 0) return { reject: txt.outside };
          const old = fresh.entries[index];
          const entries = writeEntries(fresh);
          entries[index] = {
            provider: update.provider,
            model: update.model,
            thinking: entries[index].thinking,
          };
          const users = [
            ...old.used_by.schedules.map((s) => txt.schedule(s.name)),
            ...old.used_by.workspaces.map((w) => txt.workspace(w.name)),
          ];
          return {
            entries,
            text: txt.swapped(
              quickEntryName(
                update.provider,
                update.model,
                models,
                update,
                true,
              ),
              quickEntryName(oldProvider, oldModel, models),
              users,
            ),
          };
        },
        (previous, _fresh, written) => ({
          text: "",
          undo: () => restore(previous, written.revision),
        }),
      ),
    [change, models, restore],
  );

  const keepOld = useCallback(
    (provider: string, model: string) =>
      withWrite(async () => {
        const csrf = csrfRef.current;
        if (!csrf) return false;
        let fresh: ModelList;
        try {
          fresh = await loadModelList();
        } catch {
          setError(txt.loadError);
          return false;
        }
        const name = quickEntryName(provider, model, models);
        void fresh;
        let outcome: Awaited<ReturnType<typeof keepModelUpdate>>;
        try {
          outcome = await keepModelUpdate(provider, model, csrf);
        } catch {
          setError(txt.saveError);
          return false;
        }
        if (outcome.kind !== "ok") {
          setError(txt.saveError);
          return false;
        }
        setList(outcome.list);
        setNotice({
          text: txt.kept(name),
          undo: async () => {
            await withWrite(async () => {
              try {
                const remembered = await loadModelList();
                void remembered;
                const undone = await forgetModelUpdate(provider, model, csrf);
                if (undone.kind !== "ok") {
                  setError(txt.saveError);
                  return false;
                }
                setList(undone.list);
                setNotice(undefined);
                return true;
              } catch {
                setError(txt.saveError);
                return false;
              }
            });
          },
        });
        return true;
      }),
    [models, withWrite],
  );

  const value = useMemo<QuickModelValue>(
    () => ({
      list,
      loading,
      busy,
      error,
      notice,
      routes,
      models,
      ready,
      unavailable,
      metered,
      chatOnly,
      levelsOf,
      entry,
      refresh,
      dismissNotice: () => setNotice(undefined),
      setLevel,
      add,
      remove,
      move,
      swap,
      keepOld,
    }),
    [
      list,
      loading,
      busy,
      error,
      notice,
      routes,
      models,
      ready,
      unavailable,
      metered,
      chatOnly,
      levelsOf,
      entry,
      refresh,
      setLevel,
      add,
      remove,
      move,
      swap,
      keepOld,
    ],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
