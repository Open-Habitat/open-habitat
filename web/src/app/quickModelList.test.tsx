import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { ModelList } from "./modelList";
import type { Models } from "./PiModels";
import { QuickModelListProvider, useQuickModelList } from "./quickModelList";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const server = {
  schema_version: 1,
  region: "global",
  world: "both",
  routes: [
    {
      provider: "openai-codex",
      service: "chatgpt",
      payment: "subscription",
      region: "world",
      us_service: true,
    },
  ],
};

const catalog: Models = {
  schema_version: 1,
  default_provider: "openai-codex",
  default_model: "gpt-6-sol",
  default_thinking: "medium",
  models: [
    {
      provider: "openai-codex",
      id: "gpt-6-sol",
      name: "GPT-6 Sol",
      thinking_levels: ["off", "medium", "high"],
    },
    {
      provider: "openai-codex",
      id: "gpt-6-luna",
      name: "GPT-6 Luna",
      thinking_levels: ["off", "medium"],
    },
    {
      provider: "openai-codex",
      id: "gpt-6-terra",
      name: "GPT-6 Terra",
      thinking_levels: ["off", "medium", "high"],
    },
  ],
};

const entry = (
  model: string,
  thinking: "off" | "medium" | "high" = "medium",
  update?: ModelList["entries"][number]["update"],
) => ({
  provider: "openai-codex",
  model,
  thinking,
  used_by: { schedules: [], workspaces: [] },
  ...(update ? { update } : {}),
});

const initial: ModelList = {
  schema_version: 1,
  chosen: true,
  revision: "0".repeat(64),
  entries: [entry("gpt-6-sol", "high")],
  kept_old: [],
  has_unrepresented_patterns: false,
};

function setup(start: ModelList = initial, modelsCatalog: Models = catalog) {
  let list: ModelList = structuredClone(start);
  let revisionNumber = 0;
  const nextRevision = () => (++revisionNumber).toString(16).padStart(64, "0");
  const puts: unknown[] = [];
  const posts: unknown[] = [];
  const getOrder: string[] = [];
  let beforePut: (() => void) | undefined;
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/api/v1/server/ai-settings")) return json(server);
    if (url.endsWith("/api/v1/pi/model-list")) {
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as {
          action: string;
          provider: string;
          model: string;
        };
        posts.push(body);
        getOrder.push("POST");
        if (body.action === "keep_old") {
          list = {
            ...list,
            kept_old: [`${body.provider}/${body.model}`],
            entries: list.entries.map((e) =>
              e.provider === body.provider && e.model === body.model
                ? { ...e, update: undefined }
                : e,
            ),
          };
        } else {
          list = { ...list, kept_old: [] };
        }
        return json(list);
      }
      if (init?.method === "PUT") {
        beforePut?.();
        beforePut = undefined;
        const body = JSON.parse(String(init.body)) as {
          revision: string;
          entries: {
            provider: string;
            model: string;
            thinking: ModelList["entries"][number]["thinking"];
          }[];
        };
        puts.push(body);
        getOrder.push("PUT");
        if (body.revision !== list.revision)
          return json(
            {
              schema_version: 1,
              error: {
                code: "model_list_stale",
                message: "stale",
                retryable: false,
                correlation_id: "req_00000000",
              },
            },
            409,
          );
        const previous = new Map(
          list.entries.map((e) => [`${e.provider}/${e.model}`, e]),
        );
        list = {
          ...list,
          revision: nextRevision(),
          chosen: true,
          entries: body.entries.map((e) => ({
            ...e,
            thinking: (
              e as { thinking: ModelList["entries"][number]["thinking"] }
            ).thinking,
            used_by: previous.get(`${e.provider}/${e.model}`)?.used_by ?? {
              schedules: [],
              workspaces: [],
            },
          })),
        };
        return json(list);
      }
      getOrder.push("GET");
      return json(list);
    }
    if (url.endsWith("/api/v1/pi/claude-login")) return json({});
    throw Error(`unexpected fetch ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QuickModelListProvider enabled csrf="csrf" models={modelsCatalog}>
      {children}
    </QuickModelListProvider>
  );
  return {
    render: () => renderHook(() => useQuickModelList(), { wrapper }),
    puts,
    posts,
    getOrder,
    current: () => list,
    setList: (next: ModelList) => {
      list = { ...structuredClone(next), revision: nextRevision() };
    },
    raceBeforePut: (fn: () => void) => {
      beforePut = fn;
    },
  };
}

it("edits the known list without a preflight read and preserves another tab's addition on stale", async () => {
  const h = setup();
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  expect(result.current.list?.entries).toHaveLength(1);

  // Another computer added Luna after this tab last read the list.
  h.setList({
    ...initial,
    entries: [entry("gpt-6-sol", "high"), entry("gpt-6-luna", "medium")],
  });
  await act(async () => {
    await result.current.add("openai-codex", "gpt-6-terra", "high");
  });
  await waitFor(() => expect(h.puts).toHaveLength(2));
  expect(h.getOrder).toEqual(["GET", "PUT", "GET", "PUT"]);
  expect(
    (h.puts[1] as { entries: { model: string; thinking: string }[] }).entries,
  ).toEqual([
    { provider: "openai-codex", model: "gpt-6-sol", thinking: "high" },
    { provider: "openai-codex", model: "gpt-6-luna", thinking: "medium" },
    { provider: "openai-codex", model: "gpt-6-terra", thinking: "high" },
  ]);
});

it("swaps a new version in place keeping its level and place, and undo restores it", async () => {
  const h = setup({
    ...initial,
    entries: [
      entry("gpt-6-sol", "high", {
        provider: "openai-codex",
        model: "gpt-6-terra",
        name: "GPT-6 Terra",
      }),
      entry("gpt-6-luna", "medium"),
    ],
  });
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  await act(async () => {
    await result.current.swap("openai-codex", "gpt-6-sol", {
      provider: "openai-codex",
      model: "gpt-6-terra",
      name: "GPT-6 Terra",
    });
  });
  expect(
    (h.puts[0] as { entries: { model: string; thinking: string }[] }).entries,
  ).toEqual([
    { provider: "openai-codex", model: "gpt-6-terra", thinking: "high" },
    { provider: "openai-codex", model: "gpt-6-luna", thinking: "medium" },
  ]);
  await act(async () => {
    await result.current.notice?.undo?.();
  });
  expect(
    (h.puts[1] as { entries: { model: string; thinking: string }[] }).entries,
  ).toEqual([
    { provider: "openai-codex", model: "gpt-6-sol", thinking: "high" },
    { provider: "openai-codex", model: "gpt-6-luna", thinking: "medium" },
  ]);
});

it("keeps an old version in the account preferences and undoes by forgetting it", async () => {
  const h = setup({
    ...initial,
    entries: [
      entry("gpt-6-sol", "high", {
        provider: "openai-codex",
        model: "gpt-6-terra",
        name: "GPT-6 Terra",
      }),
    ],
  });
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  await act(async () => {
    await result.current.keepOld("openai-codex", "gpt-6-sol");
  });
  expect(h.posts).toEqual([
    {
      action: "keep_old",
      provider: "openai-codex",
      model: "gpt-6-sol",
    },
  ]);
  expect(result.current.list?.entries[0].update).toBeUndefined();
  await act(async () => {
    await result.current.notice?.undo?.();
  });
  expect(h.posts[1]).toEqual({
    action: "forget_old",
    provider: "openai-codex",
    model: "gpt-6-sol",
  });
});

it("refuses to remove the last model without writing", async () => {
  const h = setup();
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  let removed = true;
  await act(async () => {
    removed = await result.current.remove("openai-codex", "gpt-6-sol");
  });
  expect(removed).toBe(false);
  expect(h.puts).toHaveLength(0);
  expect(result.current.notice?.text).toBeTruthy();
});

it("applies one change to the fresh list after another computer wrote first", async () => {
  const h = setup({
    ...initial,
    entries: [entry("gpt-6-sol", "medium"), entry("gpt-6-luna", "medium")],
  });
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  h.raceBeforePut(() =>
    h.setList({
      ...initial,
      entries: [entry("gpt-6-sol", "medium"), entry("gpt-6-luna", "high")],
    }),
  );
  let saved = false;
  await act(async () => {
    saved = await result.current.setLevel("openai-codex", "gpt-6-sol", "high");
  });
  expect(saved).toBe(true);
  expect(h.puts).toHaveLength(2);
  expect(
    (h.puts[1] as { entries: { model: string; thinking: string }[] }).entries,
  ).toEqual([
    { provider: "openai-codex", model: "gpt-6-sol", thinking: "high" },
    { provider: "openai-codex", model: "gpt-6-luna", thinking: "high" },
  ]);
  expect(result.current.list?.entries.map((e) => e.thinking)).toEqual([
    "high",
    "high",
  ]);
});

it("says so when a change no longer makes sense on the fresh list", async () => {
  const h = setup({
    ...initial,
    entries: [entry("gpt-6-sol", "medium"), entry("gpt-6-luna", "medium")],
  });
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  h.raceBeforePut(() =>
    h.setList({ ...initial, entries: [entry("gpt-6-luna", "medium")] }),
  );
  await act(async () => {
    expect(result.current.setLevel("openai-codex", "gpt-6-sol", "high")).toBe(
      true,
    );
  });
  await waitFor(() => expect(result.current.failure).toBe("conflict"));
  expect(h.puts).toHaveLength(1);
  expect(h.current().entries.map((e) => e.model)).toEqual(["gpt-6-luna"]);
  expect(result.current.list?.entries).toEqual([
    entry("gpt-6-sol", "high"),
    entry("gpt-6-luna"),
  ]);
  act(() => result.current.discard());
  expect(result.current.list?.entries).toEqual([entry("gpt-6-luna")]);
});

it("Undo restores the level in the list the removal actually changed", async () => {
  const h = setup({
    ...initial,
    entries: [entry("gpt-6-sol"), entry("gpt-6-luna")],
  });
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  h.raceBeforePut(() =>
    h.setList({
      ...initial,
      entries: [entry("gpt-6-sol"), entry("gpt-6-luna", "high")],
    }),
  );
  act(() => {
    result.current.remove("openai-codex", "gpt-6-luna");
  });
  await waitFor(() => expect(result.current.notice?.undo).toBeDefined());
  act(() => {
    result.current.notice?.undo?.();
  });
  await waitFor(() =>
    expect(h.current().entries).toEqual([
      entry("gpt-6-sol"),
      entry("gpt-6-luna", "high"),
    ]),
  );
});

it("does not offer Undo for a removal that another tab already made", async () => {
  const h = setup({
    ...initial,
    entries: [entry("gpt-6-sol"), entry("gpt-6-luna")],
  });
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  h.raceBeforePut(() =>
    h.setList({ ...initial, entries: [entry("gpt-6-sol")] }),
  );
  await act(async () => {
    result.current.remove("openai-codex", "gpt-6-luna");
  });
  expect(h.getOrder).toEqual(["GET", "PUT", "GET"]);
  expect(result.current.list?.entries).toEqual([entry("gpt-6-sol")]);
  expect(result.current.notice?.undo).toBeUndefined();
  expect(result.current.failure).toBeUndefined();
});

it("refuses Undo when native settings changed without changing the displayed list", async () => {
  const h = setup({
    ...initial,
    entries: [entry("gpt-6-sol", "medium"), entry("gpt-6-luna", "medium")],
  });
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  await act(async () => {
    await result.current.remove("openai-codex", "gpt-6-luna");
  });
  expect(h.puts).toHaveLength(1);
  await waitFor(() => expect(result.current.notice?.undo).toBeDefined());
  // E.g. Pi changed the removed model's retained level; rows are identical.
  h.setList({ ...initial, entries: [entry("gpt-6-sol")] });
  await act(async () => {
    await result.current.notice?.undo?.();
  });
  await waitFor(() => expect(result.current.failure).toBe("conflict"));
  expect(h.puts).toHaveLength(2);
  expect(h.current().entries).toEqual([entry("gpt-6-sol")]);
  act(() => result.current.discard());
  expect(result.current.list?.entries).toEqual([entry("gpt-6-sol")]);
});

it("reports a saved model missing from a successfully loaded catalog as unavailable", async () => {
  const h = setup(initial, {
    ...catalog,
    models: catalog.models.filter((m) => m.id !== "gpt-6-sol"),
  });
  const { result } = h.render();
  await waitFor(() => expect(result.current.list).toBeDefined());
  expect(result.current.unavailable("openai-codex", "gpt-6-sol")).toBeTruthy();
});
