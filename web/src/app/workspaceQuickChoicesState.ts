import type { WorkspaceQuickChoices } from "./workspaceQuickChoices";

/** A workspace in the place panel: id, display label and directory name. */
export type PlaceWorkspace = {
  id: string;
  name: string;
  directoryName?: string;
  hidden?: boolean;
  gone?: "trash" | "missing";
};

export type PlaceWhy = "here" | "home" | "usual";

export const FIVE = 5;

export const fold = (value: string) =>
  value.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export function visiblePlaceWorkspaces(
  workspaces: readonly {
    workspace_id: string;
    name: string;
    display_name?: string;
    visibility?: string;
  }[],
): PlaceWorkspace[] {
  return workspaces
    .filter((w) => w.visibility === "visible")
    .map((w) => ({
      id: w.workspace_id,
      name: w.display_name ?? w.name,
      directoryName: w.name,
    }));
}

export function allPlaceWorkspaces(
  workspaces: readonly {
    workspace_id: string;
    name: string;
    display_name?: string;
    visibility?: string;
  }[],
): PlaceWorkspace[] {
  return workspaces.map((w) => ({
    id: w.workspace_id,
    name: w.display_name ?? w.name,
    directoryName: w.name,
    hidden: w.visibility !== "visible",
  }));
}

export type QuickGuessConversation = {
  workspace_id: string;
  worktree_id?: string;
  changed_at?: string;
  started_at?: string;
};

/** The browser's own guess while the daemon has not answered: the most
 * recently changed conversations' visible workspaces, then by name, five at
 * most. It is not a saved list and never carries offers or exact use. */
export function guessQuickChoices(
  workspaces: readonly PlaceWorkspace[],
  conversations: readonly QuickGuessConversation[],
): WorkspaceQuickChoices | undefined {
  const visible = workspaces.filter((w) => !w.hidden && !w.gone);
  if (!visible.length) return undefined;
  const changed = new Map<string, number>();
  for (const conversation of conversations) {
    // Nested worktree places run under their workspace; the daemon attributes
    // their activity to that workspace too.
    const id = conversation.workspace_id;
    const at = Date.parse(
      conversation.changed_at ?? conversation.started_at ?? "",
    );
    if (!Number.isFinite(at)) continue;
    const old = changed.get(id);
    if (old === undefined || at > old) changed.set(id, at);
  }
  const sorted = [...visible].sort((a, b) => {
    const ta = changed.get(a.id);
    const tb = changed.get(b.id);
    if (ta !== undefined && tb !== undefined && ta !== tb) return tb - ta;
    if (ta !== undefined && tb === undefined) return -1;
    if (ta === undefined && tb !== undefined) return 1;
    const na = a.name.toLowerCase();
    const nb = b.name.toLowerCase();
    if (na !== nb) return na < nb ? -1 : 1;
    if (a.name !== b.name) return a.name < b.name ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  const quick = sorted.slice(0, FIVE).map((w) => w.id);
  return {
    schema_version: 1,
    list: null,
    answered: [],
    quick,
    default: quick[0] ?? null,
    offer: null,
    usage: {},
  };
}

/** Applies the order an open page keeps; a saved list keeps its own order. */
export function withLockedOrder(
  base: WorkspaceQuickChoices | undefined,
  order: readonly string[] | undefined,
): WorkspaceQuickChoices | undefined {
  if (!base || order === undefined || base.list !== null) return base;
  return {
    ...base,
    quick: [...order],
    default: order.length ? order[0] : base.default,
  };
}

/** The visible quick buttons, in order. */
export function quickIds(
  choices: WorkspaceQuickChoices | undefined,
  visible: readonly PlaceWorkspace[],
): string[] {
  if (!choices) return [];
  const ids = new Set(visible.map((w) => w.id));
  return choices.quick.filter((id) => ids.has(id));
}

/** The workspace a new conversation suggests: the open one wins, else the
 * person's default, else the first visible workspace. */
export function resolvePlace({
  choices,
  visible,
  contextWs,
  savedWs,
}: {
  choices?: WorkspaceQuickChoices;
  visible: readonly PlaceWorkspace[];
  contextWs?: string;
  savedWs?: string;
}): { ws: string; why: PlaceWhy } | undefined {
  const ids = new Set(visible.map((w) => w.id));
  const quick = quickIds(choices, visible);
  if (contextWs && ids.has(contextWs)) return { ws: contextWs, why: "here" };
  if (savedWs && ids.has(savedWs)) {
    const why: PlaceWhy = choices?.list
      ? quick[0] === savedWs
        ? "home"
        : "usual"
      : "usual";
    return { ws: savedWs, why };
  }
  const preferred =
    choices?.default && ids.has(choices.default)
      ? choices.default
      : quick[0] && ids.has(quick[0])
        ? quick[0]
        : visible[0]?.id;
  if (!preferred) return undefined;
  return {
    ws: preferred,
    why: choices?.list && quick[0] === preferred ? "home" : "usual",
  };
}

export function moveQuickItem(
  list: readonly string[],
  from: number,
  to: number,
): string[] {
  if (from === to || from < 0 || from >= list.length) return [...list];
  const next = [...list];
  const target = Math.max(0, Math.min(list.length - 1, to));
  next.splice(target, 0, ...next.splice(from, 1));
  return next;
}

export function makeDefaultQuickItem(
  list: readonly string[],
  id: string,
): string[] {
  const at = list.indexOf(id);
  if (at <= 0) return [...list];
  const next = [...list];
  [next[0], next[at]] = [next[at], next[0]];
  return next;
}

/** Adding takes the last button; the list keeps its 1–5 contract limit. */
export function addQuickItem(
  list: readonly string[],
  id: string,
  max = FIVE,
): string[] {
  if (list.includes(id) || list.length >= max) return [...list];
  return [...list, id];
}

export function removeQuickItem(list: readonly string[], id: string): string[] {
  if (list.length <= 1) return [...list];
  return list.filter((x) => x !== id);
}

/** The order the editor opens with: the saved list, else the quick buttons. */
export function editList(
  choices: WorkspaceQuickChoices | undefined,
  visible: readonly PlaceWorkspace[],
): string[] {
  if (choices?.list?.length) return [...choices.list];
  return quickIds(choices, visible);
}

export function placeRows({
  choices,
  visible,
  current,
  skip = [],
  query = "",
}: {
  choices?: WorkspaceQuickChoices;
  visible: readonly PlaceWorkspace[];
  current?: string;
  skip?: readonly string[];
  query?: string;
}): {
  quick: PlaceWorkspace[];
  usual: PlaceWorkspace[];
  other: PlaceWorkspace[];
} {
  const term = fold(query.trim());
  const quickOrder = quickIds(choices, visible);
  const order = new Map(quickOrder.map((id, i) => [id, i]));
  const match = (w: PlaceWorkspace) =>
    !skip.includes(w.id) &&
    (!term || fold(w.name).includes(term) || fold(w.id).includes(term));
  const all = visible
    .filter(match)
    .sort(
      (a, b) =>
        (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99) ||
        a.name.localeCompare(b.name, "fi"),
    );
  if (term) return { quick: [], usual: [], other: all };
  const quick = all.filter((w) => order.has(w.id) && w.id !== current);
  const rest = all.filter((w) => !order.has(w.id));
  const used = rest
    .filter((w) => (choices?.usage[w.id]?.days_used ?? 0) >= 3)
    .sort(
      (a, b) =>
        (choices?.usage[b.id]?.days_used ?? 0) -
          (choices?.usage[a.id]?.days_used ?? 0) ||
        a.name.localeCompare(b.name, "fi"),
    )
    .slice(0, FIVE);
  const other = rest.filter((w) => !used.includes(w));
  return { quick, usual: used, other };
}

export type WorkspaceToken = {
  start: number;
  end: number;
  term: string;
};

/** `#` and letters as the very first thing in the message, the caret right
 * after them. Anywhere else # is text, and so are "# " and "#12". */
export function workspaceTokenAt(
  text: string,
  caret: number,
): WorkspaceToken | undefined {
  if (caret < 0 || caret > text.length) return undefined;
  const before = text.slice(0, caret);
  const m = /^(\s*)#(\p{L}[\p{L}\p{N}-]*)?$/u.exec(before);
  return m ? { start: m[1].length, end: caret, term: m[2] ?? "" } : undefined;
}

/** A whole workspace name and a space is a choice too. */
export function completedWorkspaceToken(
  text: string,
  caret: number,
  names: readonly { id: string; name: string }[],
): { token: WorkspaceToken; id: string } | undefined {
  const before = text.slice(0, caret);
  const m = /^(\s*)#([\p{L}][\p{L}\p{N}-]*)\s$/u.exec(before);
  if (!m) return undefined;
  const id = names.find((w) => fold(w.name) === fold(m[2]))?.id;
  return id
    ? {
        token: { start: m[1].length, end: caret, term: m[2] },
        id,
      }
    : undefined;
}

/** Text after choosing a workspace from a # token, and where the caret goes. */
export function withoutWorkspaceToken(
  text: string,
  token: WorkspaceToken,
): { text: string; caret: number } {
  const tail = text.slice(token.end).replace(/^ /, "");
  return {
    text: text.slice(0, token.start) + tail,
    caret: token.start,
  };
}

export function matchingWorkspaces(
  visible: readonly PlaceWorkspace[],
  choices: WorkspaceQuickChoices | undefined,
  term: string,
): PlaceWorkspace[] {
  const folded = fold(term.trim());
  if (!folded) {
    const order = new Map(quickIds(choices, visible).map((id, i) => [id, i]));
    return [...visible].sort(
      (a, b) =>
        (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size) ||
        a.name.localeCompare(b.name, "fi"),
    );
  }
  return visible
    .flatMap((workspace) => {
      const names = [fold(workspace.name), fold(workspace.directoryName ?? "")];
      const offsets = names.map((name) => name.indexOf(folded));
      const rank = offsets.includes(0)
        ? 0
        : offsets.some((x) => x > 0)
          ? 1
          : -1;
      return rank < 0 ? [] : [{ workspace, rank }];
    })
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        (choices?.usage[b.workspace.id]?.days_used ?? 0) -
          (choices?.usage[a.workspace.id]?.days_used ?? 0) ||
        a.workspace.name.localeCompare(b.workspace.name, "fi"),
    )
    .map(({ workspace }) => workspace);
}
