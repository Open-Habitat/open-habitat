import {
  applyModelListAction,
  loadModelList,
  type ModelList,
  type ModelListAction,
  type ModelListEntryWrite,
  writeModelList,
} from "./modelList";

// Edits describe what the person did, rather than a replacement snapshot.
// A stale response can then never restore a row merely because it used to be
// visible in this tab. An edit that can no longer be replayed stops the save.
export type ModelListEdit = {
  apply: (list: ModelList) => ModelList | undefined;
  action?: ModelListAction;
  confirmed?: (receipt?: { before: ModelList; saved: ModelList }) => void;
};

type EditorState = {
  list?: ModelList;
  loading: boolean;
  loadFailed?: boolean;
  failure?: "save" | "conflict";
  retrying?: boolean;
};

type Attempt = {
  count: number;
  before: ModelList;
  after: ModelList;
  action?: ModelListAction;
};

export const modelPair = ({
  provider,
  model,
}: ModelListEntryWrite | ModelListAction) => `${provider}/${model}`;

export function sameArrangement(a: ModelList, b: ModelList): boolean {
  return (
    a.entries.length === b.entries.length &&
    a.entries.every((entry, i) => {
      const other = b.entries[i];
      return (
        modelPair(entry) === modelPair(other) &&
        entry.thinking === other.thinking
      );
    })
  );
}

const writeEntries = ({ entries }: ModelList): ModelListEntryWrite[] =>
  entries.map(({ provider, model, thinking }) => ({
    provider,
    model,
    thinking,
  }));

function replay(
  base: ModelList,
  edits: readonly ModelListEdit[],
  observe?: (edit: ModelListEdit, before: ModelList, after: ModelList) => void,
) {
  let list = base;
  for (const edit of edits) {
    const next = edit.apply(list);
    if (!next) return undefined;
    observe?.(edit, list, next);
    list = next;
  }
  return list;
}

function confirms({ after, action }: Attempt, read: ModelList) {
  return action
    ? read.kept_old.includes(modelPair(action)) ===
        (action.action === "keep_old")
    : read.chosen && sameArrangement(after, read);
}

// One disposable editor per authenticated tab, mounted above the routes.
// Pi remains the only storage, including across reloads. Don't let an idle
// read, a slow receipt, or a route change replace newer pending work.
export class ModelListEditor {
  private state: EditorState = { loading: true };
  private base?: ModelList;
  private pending: ModelListEdit[] = [];
  private uncertain?: Attempt;
  private reading?: AbortController;
  private saving?: AbortController;
  private active = false;
  private listeners = new Set<() => void>();

  constructor(private readonly onSaved: (list: ModelList) => void) {}

  getSnapshot = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  private publish(state: Partial<EditorState>) {
    this.state = { ...this.state, ...state };
    for (const fn of this.listeners) fn();
  }

  private warnBeforeLeaving = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = true;
  };

  start() {
    this.active = true;
    this.refresh();
  }

  stop() {
    this.active = false;
    this.reading?.abort();
    this.saving?.abort();
    this.reading = this.saving = undefined;
    this.base = undefined;
    this.clearPending();
    this.publish({
      list: undefined,
      failure: undefined,
      retrying: false,
      loadFailed: undefined,
      loading: true,
    });
  }

  private clearPending() {
    this.pending = [];
    this.uncertain = undefined;
    window.removeEventListener("beforeunload", this.warnBeforeLeaving);
  }

  refresh = () => {
    if (!this.active || this.pending.length || this.reading || this.saving)
      return;
    const controller = new AbortController();
    this.reading = controller;
    if (!this.base) this.publish({ loading: true, loadFailed: false });
    void loadModelList(controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        this.base = list;
        this.publish({ list, loading: false, loadFailed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted && !this.base)
          this.publish({ loading: false, loadFailed: true });
      })
      .finally(() => {
        if (this.reading === controller) this.reading = undefined;
      });
  };

  enqueue(edit: ModelListEdit, csrf: string | undefined) {
    const shown = this.state.list;
    if (!this.active || !csrf || !shown) return false;
    const next = edit.apply(shown);
    if (!next) return false;
    if (next === shown) return true;
    this.reading?.abort();
    this.reading = undefined;
    if (!this.pending.length)
      window.addEventListener("beforeunload", this.warnBeforeLeaving);
    this.pending.push(edit);
    this.publish({ list: next });
    void this.drain(csrf);
    return true;
  }

  retry(csrf: string | undefined) {
    if (!this.state.failure || !csrf || this.saving) return;
    void this.drain(csrf, true);
  }

  discard() {
    if (!this.state.failure || this.saving) return;
    this.clearPending();
    this.publish({ list: this.base, failure: undefined });
    this.refresh();
  }

  private adopt(base: ModelList, count = 0) {
    this.base = base;
    this.pending.splice(0, count);
    if (!this.pending.length) this.clearPending();
    const list = replay(base, this.pending);
    if (list) this.publish({ list });
    else this.publish({ failure: "conflict" });
    return !!list;
  }

  private async drain(csrf: string, retry = false) {
    if (
      !this.active ||
      this.saving ||
      (this.state.failure && !retry) ||
      !this.base
    )
      return;
    const controller = new AbortController();
    const { signal } = controller;
    this.saving = controller;
    let saved: ModelList | undefined;
    const reconcile = (fresh: ModelList) => {
      const attempt = this.uncertain;
      if (!attempt) return this.adopt(fresh);
      if (confirms(attempt, fresh)) {
        saved = fresh;
        this.uncertain = undefined;
        // The chosen state is present, but not necessarily our doing.
        // Do not create an Undo without our own write's receipt.
        for (const edit of this.pending.slice(0, attempt.count))
          edit.confirmed?.();
        return this.adopt(fresh, attempt.count);
      }
      if (!attempt.action && fresh.revision === attempt.before.revision)
        // A retry can use this revision, but keep the earlier attempt until
        // confirmed: a late write can still make that retry stale.
        return this.adopt(fresh);
      // We cannot tell whether our write failed or was overwritten. In
      // particular, replaying an add could resurrect a later removal.
      this.base = fresh;
      this.publish({ failure: "conflict" });
      return false;
    };
    try {
      if (retry) {
        this.publish({ retrying: true });
        const fresh = await loadModelList(signal);
        if (signal.aborted || !reconcile(fresh)) return;
      }
      let staleReads = 0;
      while (this.pending.length && !signal.aborted) {
        const before = this.base;
        const action = this.pending[0].action;
        const nextAction = this.pending.findIndex((edit) => !!edit.action);
        const count = action
          ? 1
          : nextAction < 0
            ? this.pending.length
            : nextAction;
        const confirmed: ((saved: ModelList) => void)[] = [];
        const after = replay(
          before,
          this.pending.slice(0, count),
          (edit, from, to) => {
            if (edit.confirmed)
              confirmed.push((saved) =>
                edit.confirmed?.(
                  from === to ? undefined : { before: from, saved },
                ),
              );
          },
        );
        if (!after) {
          this.publish({ failure: "conflict" });
          return;
        }
        if (after === before) {
          for (const report of confirmed) report(before);
          if (!this.adopt(before, count)) return;
          continue;
        }
        const attempt = { count, before, after, action };
        const outcome = await (action
          ? applyModelListAction(action, csrf, signal)
          : writeModelList(writeEntries(after), before.revision, csrf, signal));
        if (signal.aborted) return;
        if (outcome.kind === "ok" && confirms(attempt, outcome.list)) {
          if (!action) saved = outcome.list;
          this.uncertain = undefined;
          for (const report of confirmed) report(outcome.list);
          if (!this.adopt(outcome.list, count)) return;
          staleReads = 0;
        } else if (
          outcome.kind === "refused" &&
          outcome.code === "model_list_stale" &&
          staleReads++ < 2
        ) {
          const fresh = await loadModelList(signal);
          if (signal.aborted || !reconcile(fresh)) return;
        } else {
          if (outcome.kind === "uncertain" || outcome.kind === "ok")
            this.uncertain = attempt;
          this.publish({ failure: "save" });
          return;
        }
      }
      if (!signal.aborted && retry) this.publish({ failure: undefined });
    } catch {
      if (!signal.aborted) this.publish({ failure: "save" });
    } finally {
      if (this.saving === controller) {
        this.saving = undefined;
        if (retry) this.publish({ retrying: false });
        if (saved) this.onSaved(this.base ?? saved);
      }
    }
  }
}
