import { afterEach, expect, it, vi } from "vitest";
import type {
  ModelList,
  ModelListEntry,
  ModelListEntryWrite,
  ModelListOutcome,
} from "./modelList";
import { loadModelList, writeModelList } from "./modelList";
import { ModelListEditor } from "./modelListEditor";

vi.mock("./modelList", () => ({
  loadModelList: vi.fn(),
  writeModelList: vi.fn(),
}));

const editor = new ModelListEditor(() => {});
const get = vi.mocked(loadModelList);
const put = vi.mocked(writeModelList);
const row = (model: string): ModelListEntry => ({
  provider: "openai-codex",
  model,
  thinking: "medium",
  used_by: { schedules: [], workspaces: [] },
});
const list = (revision: string, models: string[]): ModelList => ({
  schema_version: 1,
  revision,
  chosen: true,
  entries: models.map(row),
  kept_old: [],
  has_unrepresented_patterns: false,
});
const names = (editing = editor) =>
  editing.getSnapshot().list?.entries.map((entry) => entry.model);
const add = (model: string) => ({
  apply: (list: ModelList) =>
    list.entries.some((entry) => entry.model === model)
      ? list
      : { ...list, entries: [...list.entries, row(model)] },
});
const remove = (model: string) => ({
  apply: (list: ModelList) =>
    list.entries.some((entry) => entry.model === model)
      ? {
          ...list,
          entries: list.entries.filter((entry) => entry.model !== model),
        }
      : list,
});

async function open(base = list("first", ["a", "b", "c"])) {
  get.mockResolvedValue(base);
  editor.start();
  await vi.waitFor(() => expect(editor.getSnapshot().list).toBe(base));
  return base;
}

function holdWrite() {
  let finish: (reply: ModelListOutcome) => void = () => {};
  put.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  return (reply: ModelListOutcome) => finish(reply);
}

function heldReceipt(
  revision: string,
  entries: readonly ModelListEntryWrite[],
) {
  return {
    kind: "ok" as const,
    list: {
      ...list(revision, []),
      entries: entries.map((e) => ({ ...row(e.model), ...e })),
    },
  };
}

afterEach(() => {
  editor.stop();
  vi.resetAllMocks();
});

it("does not let a background read or an earlier receipt replace the newest shown arrangement", async () => {
  const base = await open();
  let finishRead: (list: ModelList) => void = () => {};
  get.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishRead = resolve;
      }),
  );
  editor.refresh();
  const first = holdWrite();
  const second = holdWrite();
  expect(editor.enqueue(remove("a"), "csrf")).toBe(true);
  expect(editor.enqueue(add("d"), "csrf")).toBe(true);
  expect(editor.enqueue(remove("b"), "csrf")).toBe(true);
  expect(names()).toEqual(["c", "d"]);
  expect(put).toHaveBeenCalledTimes(1);
  finishRead(base); // Even a transport that ignores abort cannot repaint it.
  first({ kind: "ok", list: list("second", ["b", "c"]) });
  await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(names()).toEqual(["c", "d"]);
  expect(put.mock.calls[1][1]).toBe("second");
  expect(put.mock.calls[1][0].map((e) => e.model)).toEqual(["c", "d"]);
  second({ kind: "ok", list: list("third", ["c", "d"]) });
  await vi.waitFor(() =>
    expect(editor.getSnapshot().list?.revision).toBe("third"),
  );
});

it("keeps later edits through a failed middle save and retries them together", async () => {
  await open();
  const first = holdWrite();
  const second = holdWrite();
  editor.enqueue(remove("a"), "csrf");
  editor.enqueue(remove("b"), "csrf");
  first({ kind: "ok", list: list("second", ["b", "c"]) });
  await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  editor.enqueue(add("d"), "csrf");
  second({ kind: "uncertain" });
  await vi.waitFor(() => expect(editor.getSnapshot().failure).toBe("save"));
  expect(names()).toEqual(["c", "d"]);
  expect(put).toHaveBeenCalledTimes(2);
  const warning = new Event("beforeunload", { cancelable: true });
  expect(window.dispatchEvent(warning)).toBe(false);
  get.mockResolvedValue(list("second", ["b", "c"]));
  put.mockImplementationOnce(async (entries, revision) => {
    expect(revision).toBe("second");
    expect(entries.map((e) => e.model)).toEqual(["c", "d"]);
    return heldReceipt("third", entries);
  });
  editor.retry("csrf");
  await vi.waitFor(() =>
    expect(editor.getSnapshot().list?.revision).toBe("third"),
  );
  expect(editor.getSnapshot().failure).toBeUndefined();
  expect(
    window.dispatchEvent(new Event("beforeunload", { cancelable: true })),
  ).toBe(true);
});

it("recognizes a committed write with a lost reply and does not send it again", async () => {
  await open();
  const first = holdWrite();
  editor.enqueue(remove("a"), "csrf");
  first({ kind: "uncertain" });
  await vi.waitFor(() => expect(editor.getSnapshot().failure).toBe("save"));
  get.mockResolvedValue(list("second", ["b", "c"]));
  editor.retry("csrf");
  await vi.waitFor(() =>
    expect(editor.getSnapshot().list?.revision).toBe("second"),
  );
  expect(editor.getSnapshot().failure).toBeUndefined();
  expect(put).toHaveBeenCalledTimes(1);
});

it("does not replay a late uncertain write when the retry itself comes back stale", async () => {
  const base = await open();
  const first = holdWrite();
  const second = holdWrite();
  editor.enqueue(remove("c"), "csrf");
  first({ kind: "uncertain" });
  await vi.waitFor(() => expect(editor.getSnapshot().failure).toBe("save"));
  editor.retry("csrf");
  await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(editor.getSnapshot().retrying).toBe(true);
  // The initial request committed after Retry's read, and a different
  // writer put the same arrangement back before the retry's write.
  get.mockResolvedValue({ ...base, revision: "third" });
  second({ kind: "refused", status: 409, code: "model_list_stale" });
  await vi.waitFor(() => expect(editor.getSnapshot().failure).toBe("conflict"));
  expect(put).toHaveBeenCalledTimes(2);
  expect(names()).toEqual(["a", "b"]);
  editor.discard();
  expect(names()).toEqual(["a", "b", "c"]);
});

it("does not retry an uncertain add over a different revision that may have removed it", async () => {
  await open();
  const first = holdWrite();
  editor.enqueue(add("d"), "csrf");
  first({ kind: "uncertain" });
  await vi.waitFor(() => expect(editor.getSnapshot().failure).toBe("save"));
  // The host received the write; another tab then removed d and a.
  get.mockResolvedValue(list("third", ["b", "c"]));
  editor.retry("csrf");
  await vi.waitFor(() => expect(editor.getSnapshot().failure).toBe("conflict"));
  expect(put).toHaveBeenCalledTimes(1);
  expect(names()).toEqual(["a", "b", "c", "d"]);
  editor.discard();
  expect(names()).toEqual(["b", "c"]);
});
