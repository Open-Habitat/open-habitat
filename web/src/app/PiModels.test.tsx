import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { PiModelsProvider, usePiModels } from "./PiModels";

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
  const fetcher = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(response("initial"))
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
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
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId("catalog-model").textContent).toBe("initial");
  fireEvent.click(screen.getByTestId("catalog-save"));
  await act(async () => resolve(response("stale")));
  expect(screen.getByTestId("catalog-model").textContent).toBe("saved");
});
it("discards the previous identity's catalog and ignores its delayed reply", async () => {
  let resolve!: (r: Response) => void;
  const fetcher = vi
    .spyOn(globalThis, "fetch")
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    )
    .mockResolvedValueOnce(response("Bob"));
  const { rerender } = render(
    <PiModelsProvider key="Alice" enabled>
      <Probe />
    </PiModelsProvider>,
  );
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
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
  expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
});
function Chooser() {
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
            void chooseDefault(
              { provider: "openai-codex", model },
              "csrf",
            ).then((o) => setOutcome((v) => `${v}${model}:${o} `))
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
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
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

it("recovers a failed first catalog read quietly without a reload", async () => {
  vi.useFakeTimers();
  try {
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockResolvedValueOnce(response("initial"));
    render(
      <PiModelsProvider enabled>
        <Probe />
      </PiModelsProvider>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("catalog-model").textContent).toBe("unloaded");
    expect(screen.getByTestId("catalog-error").textContent).toBe("true");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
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
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("unavailable", { status: 503 }));
    const page = render(
      <PiModelsProvider enabled>
        <Probe />
      </PiModelsProvider>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    page.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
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
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(response("initial"));
    render(
      <PiModelsProvider enabled>
        <Probe />
      </PiModelsProvider>,
    );
    await act(async () => {});
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(180000);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    await act(async () => {
      fireEvent.click(screen.getByTestId("catalog-refresh"));
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});
