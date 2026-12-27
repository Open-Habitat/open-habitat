import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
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
import type {
  ModelList,
  ModelListEntry,
  ModelListUpdate,
  ThinkingLevel,
} from "./modelList";
import {
  type ModelListEdit,
  ModelListEditor,
  modelPair,
  sameArrangement,
} from "./modelListEditor";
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
  undo?: () => boolean;
};

type QuickModelValue = {
  list?: ModelList;
  loading: boolean;
  error?: string;
  failure?: "save" | "conflict";
  retrying?: boolean;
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
  retry: () => void;
  discard: () => void;
  setLevel: (provider: string, model: string, level: string) => boolean;
  add: (provider: string, model: string, level?: string) => boolean;
  remove: (provider: string, model: string) => boolean;
  move: (moving: string, anchor: string, before: boolean) => boolean;
  swap: (
    oldProvider: string,
    oldModel: string,
    update: ModelListUpdate,
  ) => boolean;
  keepOld: (provider: string, model: string) => boolean;
};

const emptyValue: QuickModelValue = {
  loading: false,
  routes: [],
  models: [],
  ready: () => true,
  unavailable: () => undefined,
  metered: () => false,
  chatOnly: () => false,
  levelsOf: () => [],
  entry: () => undefined,
  refresh: () => {},
  retry: () => {},
  discard: () => {},
  setLevel: () => false,
  add: () => false,
  remove: () => false,
  move: () => false,
  swap: () => false,
  keepOld: () => false,
};

const Context = createContext<QuickModelValue>(emptyValue);

export function useQuickModelList() {
  return useContext(Context);
}

const replaceEntries = (
  list: ModelList,
  entries: ModelListEntry[],
): ModelList => ({ ...list, chosen: true, entries });

const newEntry = (
  provider: string,
  model: string,
  thinking: ThinkingLevel,
): ModelListEntry => ({
  provider,
  model,
  thinking,
  used_by: { schedules: [], workspaces: [] },
});

const usersOf = (entry: ModelListEntry) => [
  ...entry.used_by.schedules.map((s) => txt.schedule(s.name)),
  ...entry.used_by.workspaces.map((w) => txt.workspace(w.name)),
];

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
  const onSaved = useRef(onListChanged);
  onSaved.current = onListChanged;
  const [editor] = useState(
    () => new ModelListEditor((list) => onSaved.current?.(list)),
  );
  const { list, loading, loadFailed, failure, retrying } = useSyncExternalStore(
    editor.subscribe,
    editor.getSnapshot,
  );
  const [notice, setNotice] = useState<QuickNotice>();
  const { server } = useModelPickerServer(enabled);
  const claudeReady = useClaudeReady(enabled ? data : undefined);
  const routes = useMemo(() => (server ? pickerRoutes(server) : []), [server]);
  const models = useMemo(() => data?.models ?? [], [data]);
  const catalogReady = !!data && data.catalog_status !== "unavailable";

  useEffect(() => {
    if (!enabled) {
      setNotice(undefined);
      return;
    }
    editor.start();
    const onVisible = () => {
      if (document.visibilityState === "visible") editor.refresh();
    };
    window.addEventListener("focus", editor.refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      editor.stop();
      window.removeEventListener("focus", editor.refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [editor, enabled]);

  const value = useMemo<QuickModelValue>(() => {
    if (!enabled) return emptyValue;
    const ready = (provider: string) =>
      provider !== "claude-bridge" || claudeReady === true;
    const levelsOf = (
      provider: string,
      model: string,
      entry?: ModelListEntry,
    ) => {
      const fromCatalog = models.find(
        (m) => routeOf(m.provider) === provider && m.id === model,
      )?.thinking_levels;
      return fromCatalog?.length
        ? fromCatalog
        : (entry?.update?.thinking_levels ?? []);
    };
    const enqueue = (edit: ModelListEdit, made?: QuickNotice) => {
      const accepted = editor.enqueue(edit, csrf);
      if (accepted) setNotice(made);
      return accepted;
    };
    const arrange = (
      apply: ModelListEdit["apply"],
      describe?: (list: ModelList) => string,
    ) => {
      const previous = editor.getSnapshot().list;
      if (!previous) return false;
      const next = apply(previous);
      if (!next) {
        setNotice({ text: txt.outside });
        return false;
      }
      if (!describe || next === previous) return enqueue({ apply });
      const shown = { text: describe(previous) };
      return enqueue(
        {
          apply,
          confirmed: (receipt) => {
            // The edit may have rebased over someone else's change. Undo must
            // restore what this request actually changed, or nothing at all.
            setNotice((current) => {
              if (current !== shown) return current;
              if (!receipt) return undefined;
              const { before, saved } = receipt;
              return {
                text: describe(before),
                undo: () => {
                  const accepted = enqueue({
                    apply: (list) =>
                      list.revision === saved.revision &&
                      sameArrangement(list, saved)
                        ? replaceEntries(list, before.entries)
                        : undefined,
                  });
                  if (!accepted) setNotice({ text: txt.saveConflict });
                  return accepted;
                },
              };
            });
          },
        },
        shown,
      );
    };
    const remember = (
      provider: string,
      model: string,
      keep: boolean,
    ): ModelListEdit => {
      const pair = `${provider}/${model}`;
      return {
        action: { action: keep ? "keep_old" : "forget_old", provider, model },
        apply: (list) => {
          if (list.kept_old.includes(pair) === keep) return list;
          return {
            ...list,
            kept_old: keep
              ? [...list.kept_old, pair]
              : list.kept_old.filter((id) => id !== pair),
            entries: keep
              ? list.entries.map((entry) =>
                  modelPair(entry) === pair
                    ? { ...entry, update: undefined }
                    : entry,
                )
              : list.entries,
          };
        },
      };
    };
    return {
      list,
      loading,
      error: loadFailed ? txt.loadError : undefined,
      failure,
      retrying,
      notice,
      routes,
      models,
      ready,
      unavailable: (provider, model) => {
        const route = routes.find((r) => r.provider === provider);
        if (!route || route.unavailable || !ready(provider))
          return txt.unavailable;
        const info = models.find(
          (m) => routeOf(m.provider) === provider && m.id === model,
        );
        if (!info) return catalogReady ? txt.unavailable : undefined;
        if (refused(info)) return txt.refused;
      },
      metered: (provider) =>
        routes.find((r) => r.provider === provider)?.group === "key",
      chatOnly: (provider) =>
        !!routes.find((r) => r.provider === provider)?.registered
          ?.interactive_only,
      levelsOf,
      entry: (provider, model) =>
        list?.entries.find((e) => e.provider === provider && e.model === model),
      refresh: editor.refresh,
      retry: () => editor.retry(csrf),
      discard: () => {
        editor.discard();
        setNotice(undefined);
      },
      setLevel: (provider, model, level) =>
        arrange((fresh) => {
          const changing = fresh.entries.find(
            (e) => e.provider === provider && e.model === model,
          );
          if (!changing) return undefined;
          if (changing.thinking === level) return fresh;
          return replaceEntries(
            fresh,
            fresh.entries.map((e) =>
              e === changing ? { ...e, thinking: level as ThinkingLevel } : e,
            ),
          );
        }),
      add: (provider, model, level) => {
        const add = newEntry(
          provider,
          model,
          (level ??
            quickModelNearest(levelsOf(provider, model))) as ThinkingLevel,
        );
        return arrange((fresh) => {
          if (fresh.entries.some((e) => modelPair(e) === modelPair(add)))
            return fresh;
          if (fresh.entries.length >= 200) return undefined;
          return replaceEntries(fresh, [...fresh.entries, add]);
        });
      },
      remove: (provider, model) => {
        const selected = (e: ModelListEntry) =>
          e.provider === provider && e.model === model;
        const shown = editor.getSnapshot().list;
        if (shown?.entries.length === 1 && shown.entries.some(selected)) {
          setNotice({ text: txt.last });
          return false;
        }
        return arrange(
          (fresh) => {
            const entries = fresh.entries.filter((e) => !selected(e));
            if (entries.length === fresh.entries.length) return fresh;
            if (!entries.length) return undefined;
            return replaceEntries(fresh, entries);
          },
          (before) => {
            const removed = before.entries.find(selected);
            return txt.dropped(
              quickEntryName(provider, model, models),
              removed ? usersOf(removed) : [],
            );
          },
        );
      },
      move: (moving, anchor, before) =>
        arrange((fresh) => {
          const row = fresh.entries.find((e) => modelPair(e) === moving);
          if (!row) return undefined;
          const rest = fresh.entries.filter((e) => e !== row);
          const at = rest.findIndex((e) => modelPair(e) === anchor);
          if (at < 0) return undefined;
          rest.splice(at + (before ? 0 : 1), 0, row);
          return rest.every((e, i) => e === fresh.entries[i])
            ? fresh
            : replaceEntries(fresh, rest);
        }),
      swap: (provider, model, update) => {
        const selected = (e: ModelListEntry) =>
          e.provider === provider && e.model === model;
        return arrange(
          (fresh) => {
            const old = fresh.entries.find(selected);
            const hasNew = fresh.entries.some(
              (e) => e.provider === update.provider && e.model === update.model,
            );
            if (!old) return hasNew ? fresh : undefined;
            if (hasNew) return undefined;
            const replacement = newEntry(
              update.provider,
              update.model,
              old.thinking,
            );
            return replaceEntries(
              fresh,
              fresh.entries.map((e) => (e === old ? replacement : e)),
            );
          },
          (before) => {
            const old = before.entries.find(selected);
            return txt.swapped(
              quickEntryName(
                update.provider,
                update.model,
                models,
                update,
                true,
              ),
              quickEntryName(provider, model, models),
              old ? usersOf(old) : [],
            );
          },
        );
      },
      keepOld: (provider, model) =>
        enqueue(remember(provider, model, true), {
          text: txt.kept(quickEntryName(provider, model, models)),
          undo: () => enqueue(remember(provider, model, false)),
        }),
    };
  }, [
    enabled,
    editor,
    csrf,
    list,
    loading,
    loadFailed,
    failure,
    retrying,
    notice,
    claudeReady,
    routes,
    models,
    catalogReady,
  ]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
