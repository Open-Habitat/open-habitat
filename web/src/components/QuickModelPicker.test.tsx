import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ModelList } from "../app/modelList";
import type { Models } from "../app/PiModels";
import {
  QuickModelListProvider,
  useQuickModelList,
} from "../app/quickModelList";
import {
  type QuickChoice,
  QuickModelPicker,
  QuickModelsPage,
} from "./QuickModelPicker";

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
  thinking: "off" | "low" | "medium" | "high" = "medium",
  update?: ModelList["entries"][number]["update"],
) => ({
  provider: "openai-codex",
  model,
  thinking,
  used_by: { schedules: [], workspaces: [] },
  ...(update ? { update } : {}),
});

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup(
  start: ModelList,
  modelsCatalog: Models = catalog,
  pendingRead?: Promise<void>,
) {
  let list: ModelList = structuredClone(start);
  let revisionNumber = 0;
  const nextRevision = () => (++revisionNumber).toString(16).padStart(64, "0");
  const puts: {
    revision: string;
    entries: { provider: string; model: string; thinking: string }[];
  }[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/api/v1/server/ai-settings")) return json(server);
    if (url.endsWith("/api/v1/pi/model-list")) {
      if (init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as (typeof puts)[number];
        puts.push(body);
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
            used_by: previous.get(`${e.provider}/${e.model}`)?.used_by ?? {
              schedules: [],
              workspaces: [],
            },
          })) as ModelList["entries"],
        };
        return json(list);
      }
      await pendingRead;
      return json(list);
    }
    throw Error(`unexpected fetch ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QuickModelListProvider enabled csrf="csrf" models={modelsCatalog}>
      {children}
    </QuickModelListProvider>
  );
  return { render: (ui: ReactNode) => render(ui, { wrapper }), puts };
}

function PickerHarness({
  onPick,
  initialThinking = "medium",
}: {
  onPick: (c: QuickChoice) => void;
  initialThinking?: string;
}) {
  const quick = useQuickModelList();
  const [value, setValue] = useState<QuickChoice>({
    provider: "openai-codex",
    model: "gpt-6-sol",
    thinking: initialThinking,
  });
  return (
    <QuickModelPicker
      quick={quick}
      value={value}
      onPick={(choice) => {
        setValue(choice);
        onPick(choice);
      }}
      onEdit={() => {}}
    />
  );
}

it("opens the picker with the known model and level before the list read finishes", async () => {
  let release = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const h = setup(
    {
      schema_version: 1,
      chosen: true,
      revision: "0".repeat(64),
      entries: [entry("gpt-6-sol"), entry("gpt-6-luna")],
      kept_old: [],
      has_unrepresented_patterns: false,
    },
    catalog,
    pending,
  );
  h.render(<PickerHarness onPick={() => {}} />);
  fireEvent.click(screen.getByTestId("composer-model-picker"));
  const panel = screen.getByTestId("quick-model-panel");
  expect(
    within(panel).getByTestId("segment-medium").getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    within(panel).queryByTestId("quick-pick-openai-codex-gpt-6-luna"),
  ).toBeNull();
  release();
  await within(panel).findByTestId("quick-pick-openai-codex-gpt-6-luna");
});

it("picks a listed model and its own level without scrolling", async () => {
  const h = setup({
    schema_version: 1,
    chosen: true,
    revision: "0".repeat(64),
    entries: [entry("gpt-6-sol", "high"), entry("gpt-6-luna", "medium")],
    kept_old: [],
    has_unrepresented_patterns: false,
  });
  const onPick = vi.fn();
  h.render(<PickerHarness onPick={onPick} />);
  fireEvent.click(await screen.findByTestId("composer-model-picker"));
  const panel = await screen.findByTestId("quick-model-panel");
  // The chosen model has its own level control right in the panel.
  fireEvent.click(within(panel).getByTestId("segment-high"));
  await waitFor(() =>
    expect(onPick).toHaveBeenCalledWith({
      provider: "openai-codex",
      model: "gpt-6-sol",
      thinking: "high",
    }),
  );
  // Levels can be adjusted repeatedly without reopening the panel, and
  // the conversation-specific choice doesn't write the person's model list.
  expect(
    within(panel).getByTestId("segment-high").getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(within(panel).getByTestId("segment-off"));
  expect(
    within(panel).getByTestId("segment-off").getAttribute("aria-pressed"),
  ).toBe("true");
  expect(h.puts).toHaveLength(0);
  fireEvent.click(
    within(panel).getByTestId("quick-pick-openai-codex-gpt-6-luna"),
  );
  expect(screen.queryByTestId("quick-model-panel")).toBeNull();
  await waitFor(() =>
    expect(onPick).toHaveBeenLastCalledWith({
      provider: "openai-codex",
      model: "gpt-6-luna",
      thinking: "medium",
    }),
  );
});

it("edits the own list on the Models page: level, add, reorder, remove and undo", async () => {
  const h = setup({
    schema_version: 1,
    chosen: true,
    revision: "0".repeat(64),
    entries: [entry("gpt-6-sol", "medium"), entry("gpt-6-luna", "medium")],
    kept_old: [],
    has_unrepresented_patterns: false,
  });
  function PageHarness() {
    const quick = useQuickModelList();
    return <QuickModelsPage quick={quick} onDone={() => {}} />;
  }
  h.render(<PageHarness />);
  await waitFor(() =>
    expect(
      screen.getByTestId("quick-open-openai-codex-gpt-6-sol"),
    ).toBeTruthy(),
  );
  // Open the row and choose another level for its default.
  fireEvent.click(screen.getByTestId("quick-open-openai-codex-gpt-6-sol"));
  const level = await screen.findByTestId("quick-level-openai-codex-gpt-6-sol");
  fireEvent.click(within(level).getByTestId("segment-high"));
  await waitFor(() => expect(h.puts.at(-1)?.entries[0].thinking).toBe("high"));

  // Add Terra from the all-models list.
  fireEvent.click(screen.getByTestId("quick-add-openai-codex-gpt-6-terra"));
  await waitFor(() =>
    expect(
      screen.getByTestId("quick-open-openai-codex-gpt-6-terra"),
    ).toBeTruthy(),
  );

  // Reorder with the handle and its arrows.
  fireEvent.click(screen.getByTestId("quick-handle-openai-codex-gpt-6-sol"));
  fireEvent.click(screen.getByTestId("quick-down-openai-codex-gpt-6-sol"));
  await waitFor(() =>
    expect(h.puts.at(-1)?.entries.map((e) => e.model)).toEqual([
      "gpt-6-luna",
      "gpt-6-sol",
      "gpt-6-terra",
    ]),
  );

  // Remove Luna and undo.
  fireEvent.click(screen.getByTestId("quick-drop-openai-codex-gpt-6-luna"));
  await waitFor(() =>
    expect(
      screen.queryByTestId("quick-open-openai-codex-gpt-6-luna"),
    ).toBeNull(),
  );
  const said = screen.getByTestId("quick-said");
  expect(said.textContent).toContain("GPT-6 Luna");
  fireEvent.click(screen.getByTestId("quick-undo"));
  await waitFor(() =>
    expect(
      screen.getByTestId("quick-open-openai-codex-gpt-6-luna"),
    ).toBeTruthy(),
  );
});

it("offers a new version in the picker in one row, and undoes the swap", async () => {
  const h = setup({
    schema_version: 1,
    chosen: true,
    revision: "0".repeat(64),
    entries: [
      entry("gpt-6-sol", "high", {
        provider: "openai-codex",
        model: "gpt-6-terra",
        name: "GPT-6 Terra",
      }),
    ],
    kept_old: [],
    has_unrepresented_patterns: false,
  });
  const onPick = vi.fn();
  h.render(<PickerHarness onPick={onPick} />);
  fireEvent.click(await screen.findByTestId("composer-model-picker"));
  const panel = await screen.findByTestId("quick-model-panel");
  fireEvent.click(
    await within(panel).findByTestId("quick-news-swap-openai-codex-gpt-6-sol"),
  );
  await waitFor(() =>
    expect(h.puts.at(-1)?.entries).toEqual([
      { provider: "openai-codex", model: "gpt-6-terra", thinking: "high" },
    ]),
  );
  expect(onPick).toHaveBeenLastCalledWith({
    provider: "openai-codex",
    model: "gpt-6-terra",
    thinking: "medium",
  });
  const undo = await within(panel).findByTestId("quick-undo");
  fireEvent.click(undo);
  await waitFor(() =>
    expect(h.puts.at(-1)?.entries).toEqual([
      { provider: "openai-codex", model: "gpt-6-sol", thinking: "high" },
    ]),
  );
});

it("picks the selected row's displayed level rather than its list default", async () => {
  const h = setup({
    schema_version: 1,
    chosen: true,
    revision: "0".repeat(64),
    entries: [entry("gpt-6-sol", "low")],
    kept_old: [],
    has_unrepresented_patterns: false,
  });
  const onPick = vi.fn();
  h.render(<PickerHarness onPick={onPick} initialThinking="high" />);
  fireEvent.click(await screen.findByTestId("composer-model-picker"));
  fireEvent.click(
    await screen.findByTestId("quick-pick-openai-codex-gpt-6-sol"),
  );
  await waitFor(() =>
    expect(onPick).toHaveBeenCalledWith({
      provider: "openai-codex",
      model: "gpt-6-sol",
      thinking: "high",
    }),
  );
});

it("keeps a saved row disabled when its model is absent from the catalog", async () => {
  const h = setup(
    {
      schema_version: 1,
      chosen: true,
      revision: "0".repeat(64),
      entries: [entry("gpt-6-sol", "high")],
      kept_old: [],
      has_unrepresented_patterns: false,
    },
    {
      ...catalog,
      models: catalog.models.filter((m) => m.id !== "gpt-6-sol"),
    },
  );
  const onPick = vi.fn();
  h.render(<PickerHarness onPick={onPick} />);
  fireEvent.click(await screen.findByTestId("composer-model-picker"));
  const row = await screen.findByTestId("quick-pick-openai-codex-gpt-6-sol");
  expect((row as HTMLButtonElement).disabled).toBe(true);
});

it("says when Pi's list has patterns not shown here instead of calling it empty", async () => {
  const start = {
    schema_version: 1,
    chosen: true,
    revision: "0".repeat(64),
    entries: [],
    kept_old: [],
    has_unrepresented_patterns: true,
  } as unknown as ModelList;
  const page = setup(start);
  function PageHarness() {
    const quick = useQuickModelList();
    return <QuickModelsPage quick={quick} onDone={() => {}} />;
  }
  const rendered = page.render(<PageHarness />);
  const line = await screen.findByTestId("quick-unrepresented");
  expect(line.textContent).toBe(
    "Pi:n listassa on myös kuvioita, joita ei näytetä tässä.",
  );
  expect(screen.queryByText("Listalla ei ole vielä yhtään mallia.")).toBeNull();
  rendered.unmount();
  const picker = setup(start);
  picker.render(<PickerHarness onPick={vi.fn()} />);
  fireEvent.click(await screen.findByTestId("composer-model-picker"));
  expect((await screen.findByTestId("quick-unrepresented")).textContent).toBe(
    "Pi:n listassa on myös kuvioita, joita ei näytetä tässä.",
  );
});
