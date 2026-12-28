import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { AccountPreferencesProvider } from "./accountPreferences";
import { PiModelsProvider, usePiModels } from "./PiModels";
import { useQuickModelList } from "./quickModelList";

const catalog = (model: string) => ({
  schema_version: 1 as const,
  default_provider: "openai-codex" as const,
  default_model: model,
  models: [],
});
const response = (model: string) =>
  new Response(JSON.stringify(catalog(model)), {
    headers: { "Content-Type": "application/json" },
  });
const isCatalog = (input: RequestInfo | URL) =>
  String(input).endsWith("/api/v1/pi/models");
function Probe() {
  const { data, error, refresh, update } = usePiModels();
  return (
    <>
      <output data-testid="catalog-model">
        {data?.default_model ?? "unloaded"}
      </output>
      <output data-testid="catalog-error">{String(error)}</output>
      <button data-testid="catalog-refresh" type="button" onClick={refresh}>
        refresh
      </button>
      <button
        data-testid="catalog-save"
        type="button"
        onClick={() => update(catalog("saved"))}
      >
        save
      </button>
    </>
  );
}
afterEach(() => vi.restoreAllMocks());
it("preloads once, retains rows during refresh and does not undo a confirmed default with an older read", async () => {
  let resolve!: (r: Response) => void;
  let calls = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    if (!isCatalog(input)) return new Response("unavailable", { status: 503 });
    calls++;
    if (calls === 1) return response("initial");
    return new Promise<Response>((r) => {
      resolve = r;
    });
  });
  render(
    <PiModelsProvider enabled>
      <Probe />
    </PiModelsProvider>,
  );
  await waitFor(() =>
    expect(screen.getByTestId("catalog-model").textContent).toBe("initial"),
  );
  fireEvent.click(screen.getByTestId("catalog-refresh"));
  fireEvent.click(screen.getByTestId("catalog-refresh"));
  expect(calls).toBe(2);
  expect(screen.getByTestId("catalog-model").textContent).toBe("initial");
  fireEvent.click(screen.getByTestId("catalog-save"));
  await act(async () => resolve(response("stale")));
  expect(screen.getByTestId("catalog-model").textContent).toBe("saved");
});
it("discards the previous identity's catalog and ignores its delayed reply", async () => {
  let resolve!: (r: Response) => void;
  let calls = 0;
  const signals: (AbortSignal | null | undefined)[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (!isCatalog(input)) return new Response("unavailable", { status: 503 });
    signals.push(init?.signal);
    calls++;
    if (calls === 1)
      return new Promise<Response>((r) => {
        resolve = r;
      });
    return response("Bob");
  });
  const { rerender } = render(
    <PiModelsProvider key="Alice" enabled>
      <Probe />
    </PiModelsProvider>,
  );
  await waitFor(() => expect(calls).toBe(1));
  rerender(
    <PiModelsProvider key="Bob" enabled>
      <Probe />
    </PiModelsProvider>,
  );
  await waitFor(() =>
    expect(screen.getByTestId("catalog-model").textContent).toBe("Bob"),
  );
  await act(async () => resolve(response("Alice")));
  expect(screen.getByTestId("catalog-model").textContent).not.toBe("Alice");
  expect(screen.getByTestId("catalog-model").textContent).toBe("Bob");
  expect(signals[0]?.aborted).toBe(true);
});
function Chooser({
  provider = "openai-codex",
}: {
  provider?: "openai-codex" | "claude-bridge";
}) {
  const { data, chooseDefault, defaultPending, defaultRefusal } = usePiModels();
  const [outcome, setOutcome] = useState("");
  return (
    <>
      <output data-testid="default">{data?.default_model ?? "unloaded"}</output>
      <output data-testid="pending">{String(defaultPending)}</output>
      <output data-testid="outcome">{outcome}</output>
      <output data-testid="refusal">{defaultRefusal}</output>
      {["first", "second"].map((model) => (
        <button
          key={model}
          data-testid={`choose-${model}`}
          type="button"
          onClick={() =>
            void chooseDefault({ provider, model }, "csrf").then((o) =>
              setOutcome((v) => `${v}${model}:${o} `),
            )
          }
        >
          {model}
        </button>
      ))}
    </>
  );
}
const field = (name: string) => screen.getByTestId(name);
it("shows a default choice at once, sends only the latest, and reverts a typed refusal without a receipt read", async () => {
  const posts: unknown[] = [];
  let answer: (r: Response) => void = () => {};
  const fetcher = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (_url, init) => {
      if (init?.method !== "POST") return response("old");
      posts.push(JSON.parse(String(init.body)));
      return new Promise<Response>((resolve) => {
        answer = resolve;
      });
    });
  render(
    <PiModelsProvider enabled>
      <Chooser />
    </PiModelsProvider>,
  );
  await waitFor(() => expect(field("default").textContent).toBe("old"));
  fireEvent.click(screen.getByTestId("choose-first"));
  fireEvent.click(screen.getByTestId("choose-second"));
  expect(field("default").textContent).toBe("second");
  expect(field("pending").textContent).toBe("true");
  await waitFor(() => expect(posts).toHaveLength(1));
  await act(async () => answer(response("first")));
  await waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[1]).toEqual({ provider: "openai-codex", model: "second" });
  const reads = fetcher.mock.calls.length;
  await act(async () =>
    answer(
      new Response(
        JSON.stringify({ schema_version: 1, error: { code: "pi_busy" } }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      ),
    ),
  );
  await waitFor(() => expect(field("pending").textContent).toBe("false"));
  // Reverted to what Pi last confirmed, with the refusal's own reason.
  expect(field("default").textContent).toBe("first");
  expect(field("refusal").textContent).not.toBe("");
  expect(field("outcome").textContent).toBe("first:superseded second:refused ");
  expect(fetcher.mock.calls.length).toBe(reads);
});
it("never takes a catalog read begun before an uncertain write as its receipt", async () => {
  const reads: ((r: Response) => void)[] = [];
  let failReads = false;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (!isCatalog(input)) return new Response("unavailable", { status: 503 });
    if (init?.method === "POST")
      return new Response("unavailable", { status: 503 });
    if (failReads) throw new TypeError("offline");
    return new Promise<Response>((resolve) => reads.push(resolve));
  });
  render(
    <PiModelsProvider enabled>
      <Chooser />
    </PiModelsProvider>,
  );
  await waitFor(() => expect(reads).toHaveLength(1));
  await act(async () => reads[0](response("old")));
  // A focus refresh is in flight when the person chooses.
  await act(async () => window.dispatchEvent(new Event("focus")));
  expect(reads).toHaveLength(2);
  failReads = true;
  fireEvent.click(screen.getByTestId("choose-second"));
  await waitFor(() => expect(field("pending").textContent).toBe("true"));
  // The POST was a 503 and its receipt read failed: still uncertain.
  await act(async () => reads[1](response("old")));
  expect(field("pending").textContent).toBe("true");
  expect(field("default").textContent).toBe("second");
  expect(field("refusal").textContent).toBe("");
  // A read after the write settles it.
  failReads = false;
  await act(async () => window.dispatchEvent(new Event("focus")));
  await act(async () => reads[2](response("second")));
  await waitFor(() => expect(field("pending").textContent).toBe("false"));
  expect(field("outcome").textContent).toBe("second:confirmed ");
});

it("does not confirm a lost same-model write while the default is still Habitat's", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (!isCatalog(input) || init?.method === "POST")
      return new Response("unavailable", { status: 503 });
    return new Response(
      JSON.stringify({
        ...catalog("first"),
        default_provider: "claude-bridge",
        default_managed: true,
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  });
  render(
    <PiModelsProvider enabled>
      <Chooser provider="claude-bridge" />
    </PiModelsProvider>,
  );
  await waitFor(() => expect(field("default").textContent).toBe("first"));
  fireEvent.click(screen.getByTestId("choose-first"));
  await waitFor(() =>
    expect(field("outcome").textContent).toBe("first:refused "),
  );
  expect(field("default").textContent).toBe("first");
});

it("recovers a failed first catalog read quietly without a reload", async () => {
  vi.useFakeTimers();
  try {
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (!isCatalog(input))
        return new Response("unavailable", { status: 503 });
      calls++;
      return calls === 1
        ? new Response("unavailable", { status: 503 })
        : response("initial");
    });
    render(
      <PiModelsProvider enabled>
        <Probe />
      </PiModelsProvider>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(calls).toBe(1);
    expect(screen.getByTestId("catalog-model").textContent).toBe("unloaded");
    expect(screen.getByTestId("catalog-error").textContent).toBe("true");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(calls).toBe(2);
    await act(async () => {});
    expect(screen.getByTestId("catalog-model").textContent).toBe("initial");
    expect(screen.getByTestId("catalog-error").textContent).toBe("false");
  } finally {
    vi.useRealTimers();
  }
});

it("stops retrying a failed catalog read when the page goes", async () => {
  vi.useFakeTimers();
  try {
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (isCatalog(input)) calls++;
      return new Response("unavailable", { status: 503 });
    });
    const page = render(
      <PiModelsProvider enabled>
        <Probe />
      </PiModelsProvider>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(calls).toBe(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(calls).toBe(2);
    page.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(calls).toBe(2);
  } finally {
    vi.useRealTimers();
  }
});

it("does not expose unknown native ids as display names", async () => {
  const { modelDisplayName } = await import("./PiModels");
  expect(modelDisplayName("custom/experimental-2026")).toBe(
    "Malli ei tiedossa",
  );
});

it("does not poll the native catalog in an idle tab but rereads on focus and explicit refresh", async () => {
  vi.useFakeTimers();
  try {
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (!isCatalog(input))
        return new Response("unavailable", { status: 503 });
      calls++;
      return response("initial");
    });
    render(
      <PiModelsProvider enabled>
        <Probe />
      </PiModelsProvider>,
    );
    await act(async () => {});
    expect(calls).toBe(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(180000);
    });
    expect(calls).toBe(1);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(calls).toBe(2);
    await act(async () => {
      fireEvent.click(screen.getByTestId("catalog-refresh"));
    });
    expect(calls).toBe(3);
  } finally {
    vi.useRealTimers();
  }
});

it("updates the shared default thinking level as soon as a list level write is confirmed", async () => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  const preferences = {
    schema_version: 1 as const,
    web_identity_id: "wid_quick_sync",
    engine: "codemirror6" as const,
    language: "system" as const,
    quiet_sort: "newest" as const,
    quiet_workspace: null,
    yours_workspace: null,
    running_workspace: null,
    github_workflow: false,
    sound: {
      enabled: true,
      default: "kalimba",
      length: "short",
      in_view: "quiet",
      night: true,
      workspaces: {},
    },
    experimental: { "quick-model-choice": true },
    risky: {},
  };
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
  const model = {
    provider: "openai-codex",
    id: "gpt-6-sol",
    name: "GPT-6 Sol",
    thinking_levels: ["off", "medium", "high"],
  };
  const catalogReply = (thinking: string) => ({
    schema_version: 1 as const,
    default_provider: "openai-codex" as const,
    default_model: "gpt-6-sol",
    default_thinking: thinking,
    models: [model],
  });
  let list = {
    schema_version: 1 as const,
    chosen: true,
    revision: "0".repeat(64),
    entries: [
      {
        provider: "openai-codex",
        model: "gpt-6-sol",
        thinking: "medium",
        used_by: { schedules: [], workspaces: [] },
      },
    ],
    kept_old: [],
    has_unrepresented_patterns: false,
  };
  let catalogReads = 0;
  let releaseSecondCatalog: ((value: Response) => void) | undefined;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    if (url.endsWith("/api/v1/account/preferences")) return json(preferences);
    if (url.endsWith("/api/v1/server/ai-settings")) return json(server);
    if (url.endsWith("/api/v1/pi/claude-login")) return json({});
    if (url.endsWith("/api/v1/pi/model-list")) {
      if (init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as {
          revision: string;
          entries: typeof list.entries;
        };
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
        list = {
          ...list,
          revision: (1).toString(16).padStart(64, "0"),
          entries: body.entries.map((e) => ({
            ...e,
            thinking: e.thinking as "medium" | "high",
            used_by: { schedules: [], workspaces: [] },
          })),
        };
        return json(list);
      }
      return json(list);
    }
    if (url.endsWith("/api/v1/pi/models")) {
      catalogReads++;
      if (catalogReads === 1) return json(catalogReply("medium"));
      return new Promise<Response>((resolve) => {
        releaseSecondCatalog = resolve;
      });
    }
    throw Error(`unexpected fetch ${url}`);
  });
  function ListProbe() {
    const { data } = usePiModels();
    const quick = useQuickModelList();
    return (
      <>
        <output data-testid="shared-default-thinking">
          {data?.default_thinking ?? ""}
        </output>
        <output data-testid="quick-list-count">
          {quick.list?.entries.length ?? 0}
        </output>
        <button
          data-testid="change-list-level"
          type="button"
          onClick={() =>
            void quick.setLevel("openai-codex", "gpt-6-sol", "high")
          }
        >
          change
        </button>
      </>
    );
  }
  render(
    <AccountPreferencesProvider identity="wid_quick_sync" csrf="csrf">
      <PiModelsProvider enabled>
        <ListProbe />
      </PiModelsProvider>
    </AccountPreferencesProvider>,
  );
  await waitFor(() =>
    expect(screen.getByTestId("shared-default-thinking").textContent).toBe(
      "medium",
    ),
  );
  await waitFor(() =>
    expect(screen.getByTestId("quick-list-count").textContent).toBe("1"),
  );
  fireEvent.click(screen.getByTestId("change-list-level"));
  await waitFor(() =>
    expect(screen.getByTestId("shared-default-thinking").textContent).toBe(
      "high",
    ),
  );
  await waitFor(() => expect(catalogReads).toBe(2));
  expect(releaseSecondCatalog).toBeDefined();
  expect(screen.getByTestId("shared-default-thinking").textContent).toBe(
    "high",
  );
  await act(async () => releaseSecondCatalog?.(json(catalogReply("high"))));
});
