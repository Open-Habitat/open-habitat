import { useCallback, useReducer, useRef } from "react";

// The open questions panel's inner state lives in the same per-tab store as
// the message draft, scoped to the identity and the conversation. It is not
// server state and not shared between tabs or people.

export type QuestionField = "ask" | "answer";

export type PendingQuestionSend = {
  command: string;
  entryKey: string;
  draftKey: string;
  text: string;
  kind: "answer" | "clarify";
};

export type QuestionPanelMemory = {
  selected?: string;
  drafts: readonly (readonly [string, string])[];
  fields: Readonly<Record<string, QuestionField>>;
  scrolls: Readonly<Record<string, number>>;
  pending: readonly PendingQuestionSend[];
  notes: Readonly<Record<string, string>>;
};

export const MAX_QUESTION_DRAFTS = 24;

export function questionPanelKey(identity: string, id?: string) {
  return `nah:${identity}:questions:${id ?? ""}`;
}

export function answerDraftKey(entryKey: string) {
  return entryKey;
}

export function clarificationDraftKey(entryKey: string) {
  return `clarify:${entryKey}`;
}

export function entryKeyOfDraftKey(key: string) {
  return key.startsWith("clarify:") ? key.slice("clarify:".length) : key;
}

function emptyMemory(): QuestionPanelMemory {
  return { drafts: [], fields: {}, scrolls: {}, pending: [], notes: {} };
}

function isField(value: unknown): value is QuestionField {
  return value === "ask" || value === "answer";
}

function pruneNotes(
  notes: Readonly<Record<string, string>>,
  drafts: readonly (readonly [string, string])[],
) {
  const keep = new Set(drafts.map(([key]) => entryKeyOfDraftKey(key)));
  const next: Record<string, string> = {};
  for (const [key, text] of Object.entries(notes))
    if (keep.has(key) && typeof text === "string") next[key] = text;
  return next;
}

export function readQuestionPanel(key: string): QuestionPanelMemory {
  try {
    const raw = JSON.parse(sessionStorage.getItem(key) ?? "null") as unknown;
    if (!raw || typeof raw !== "object") return emptyMemory();
    const record = raw as Record<string, unknown>;
    const drafts: [string, string][] = [];
    if (Array.isArray(record.drafts)) {
      for (const pair of record.drafts) {
        if (
          !Array.isArray(pair) ||
          typeof pair[0] !== "string" ||
          typeof pair[1] !== "string" ||
          !pair[1] ||
          drafts.some(([draftKey]) => draftKey === pair[0])
        )
          continue;
        drafts.push([pair[0], pair[1]]);
        if (drafts.length >= MAX_QUESTION_DRAFTS) break;
      }
    }
    const fields: Record<string, QuestionField> = {};
    if (record.fields && typeof record.fields === "object") {
      for (const [id, value] of Object.entries(record.fields))
        if (isField(value)) fields[id] = value;
    }
    const scrolls: Record<string, number> = {};
    if (record.scrolls && typeof record.scrolls === "object") {
      for (const [id, value] of Object.entries(record.scrolls))
        if (typeof value === "number" && Number.isFinite(value) && value > 0)
          scrolls[id] = value;
    }
    const pending: PendingQuestionSend[] = [];
    const draftKeys = new Set(drafts.map(([key]) => key));
    if (Array.isArray(record.pending)) {
      for (const item of record.pending) {
        if (
          !item ||
          typeof item !== "object" ||
          typeof item.command !== "string" ||
          typeof item.entryKey !== "string" ||
          typeof item.draftKey !== "string" ||
          typeof item.text !== "string" ||
          (item.kind !== "answer" && item.kind !== "clarify") ||
          !item.command ||
          !draftKeys.has(item.draftKey) ||
          pending.some(
            (entry) =>
              entry.command === item.command ||
              entry.draftKey === item.draftKey,
          )
        )
          continue;
        pending.push({
          command: item.command,
          entryKey: item.entryKey,
          draftKey: item.draftKey,
          text: item.text,
          kind: item.kind,
        });
        if (pending.length >= draftKeys.size) break;
      }
    }
    const notes: Record<string, string> = {};
    if (record.notes && typeof record.notes === "object") {
      for (const [entryKey, value] of Object.entries(record.notes))
        if (typeof value === "string" && value) notes[entryKey] = value;
    }
    return {
      ...(typeof record.selected === "string" && record.selected
        ? { selected: record.selected }
        : {}),
      drafts,
      fields,
      scrolls,
      pending,
      notes: pruneNotes(notes, drafts),
    };
  } catch {
    return emptyMemory();
  }
}

function isEmpty(memory: QuestionPanelMemory) {
  return (
    !memory.selected &&
    memory.drafts.length === 0 &&
    Object.keys(memory.fields).length === 0 &&
    Object.keys(memory.scrolls).length === 0 &&
    memory.pending.length === 0 &&
    Object.keys(memory.notes).length === 0
  );
}

export function writeQuestionPanel(key: string, memory: QuestionPanelMemory) {
  try {
    if (isEmpty(memory)) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(memory));
  } catch {
    // A denied or full store does not make the open panel unusable.
  }
}

export function withSelected(
  memory: QuestionPanelMemory,
  selected?: string,
): QuestionPanelMemory {
  if (memory.selected === selected) return memory;
  const { selected: _old, ...rest } = memory;
  return selected ? { ...rest, selected } : rest;
}

export function withDraft(
  memory: QuestionPanelMemory,
  draftKey: string,
  text: string,
  entryKey: string,
  questionText?: string,
): QuestionPanelMemory {
  const drafts = memory.drafts.filter(([key]) => key !== draftKey);
  if (text) {
    drafts.push([draftKey, text]);
    while (drafts.length > MAX_QUESTION_DRAFTS) drafts.shift();
  }
  const notes = { ...memory.notes };
  if (questionText !== undefined) notes[entryKey] = questionText;
  const draftKeys = new Set(drafts.map(([key]) => key));
  // A native change event on blur can report the same value again after
  // Send. Only an actual edit changes which words the pending command owns.
  const pending = memory.pending.filter(
    (send) =>
      draftKeys.has(send.draftKey) &&
      (send.draftKey !== draftKey || send.text === text.trim()),
  );
  return {
    ...memory,
    drafts,
    pending:
      pending.length === memory.pending.length ? memory.pending : pending,
    notes: pruneNotes(notes, drafts),
  };
}

export function withClearedDraft(
  memory: QuestionPanelMemory,
  draftKey: string,
): QuestionPanelMemory {
  if (!memory.drafts.some(([key]) => key === draftKey)) return memory;
  return withDraft(memory, draftKey, "", entryKeyOfDraftKey(draftKey));
}

export function withField(
  memory: QuestionPanelMemory,
  questionId: string,
  field?: QuestionField,
): QuestionPanelMemory {
  if (memory.fields[questionId] === field) return memory;
  const fields = { ...memory.fields };
  if (field) fields[questionId] = field;
  else delete fields[questionId];
  return { ...memory, fields };
}

export function withScroll(
  memory: QuestionPanelMemory,
  questionId: string,
  top: number,
): QuestionPanelMemory {
  const value = Number.isFinite(top) && top > 0 ? Math.round(top) : undefined;
  if (memory.scrolls[questionId] === value) return memory;
  const scrolls = { ...memory.scrolls };
  if (value !== undefined) scrolls[questionId] = value;
  else delete scrolls[questionId];
  return { ...memory, scrolls };
}

export function withPending(
  memory: QuestionPanelMemory,
  pending: PendingQuestionSend,
): QuestionPanelMemory {
  // One pending marker per safety copy. A separate cap must not evict
  // an in-flight command while that copy is still a draft.
  if (!memory.drafts.some(([key]) => key === pending.draftKey)) return memory;
  const list = memory.pending.filter(
    (entry) =>
      entry.command !== pending.command && entry.draftKey !== pending.draftKey,
  );
  list.push(pending);
  return { ...memory, pending: list };
}

export function withoutPending(
  memory: QuestionPanelMemory,
  command: string,
): QuestionPanelMemory {
  if (!memory.pending.some((entry) => entry.command === command)) return memory;
  return {
    ...memory,
    pending: memory.pending.filter((entry) => entry.command !== command),
  };
}

export function withOwnedQuestionAnswer(
  memory: QuestionPanelMemory,
  command: string,
): QuestionPanelMemory {
  const send = memory.pending.find(
    (entry) => entry.command === command && entry.kind === "answer",
  );
  if (!send) return memory;
  const words = memory.drafts.find(([key]) => key === send.draftKey)?.[1];
  return withoutPending(
    words?.trim() === send.text
      ? withClearedDraft(memory, send.draftKey)
      : memory,
    command,
  );
}

export function useQuestionPanelMemory(identity: string, id?: string) {
  const key = questionPanelKey(identity, id);
  const state = useRef({
    key,
    memory: readQuestionPanel(key),
  });
  if (state.current.key !== key)
    state.current = { key, memory: readQuestionPanel(key) };
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const update = useCallback(
    (
      change: (memory: QuestionPanelMemory) => QuestionPanelMemory,
      render = true,
    ) => {
      const base =
        state.current.key === key
          ? state.current.memory
          : readQuestionPanel(key);
      const next = change(base);
      if (next === base) return;
      const current = state.current.key === key;
      if (current) state.current = { key, memory: next };
      writeQuestionPanel(key, next);
      if (render && current) rerender();
    },
    [key],
  );
  const read = useCallback(
    () =>
      state.current.key === key ? state.current.memory : readQuestionPanel(key),
    [key],
  );
  return { key, memory: state.current.memory, update, read } as const;
}
