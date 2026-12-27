import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useWorkspaceQuickChoices } from "./useWorkspaceQuickChoices";
import type { WorkspaceQuickChoices } from "./workspaceQuickChoices";

const reply = (
  patch: Partial<WorkspaceQuickChoices> = {},
): WorkspaceQuickChoices => ({
  schema_version: 1,
  list: null,
  answered: [],
  quick: ["ws_aaaa1111", "ws_bbbb2222"],
  default: "ws_aaaa1111",
  offer: null,
  usage: {},
  ...patch,
});

const json = (body: WorkspaceQuickChoices, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("workspace quick choices hook", () => {
  it("keeps an open page's order and adopts a better answer on the next opening", async () => {
    const second = deferred<Response>();
    let reads = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => {
        reads++;
        if (reads === 1) return Promise.resolve(json(reply()));
        if (reads === 2) return second.promise;
        return Promise.resolve(
          json(reply({ quick: ["ws_bbbb2222", "ws_aaaa1111"] })),
        );
      }),
    );
    const { result } = renderHook(() =>
      useWorkspaceQuickChoices("person", "csrf", true, "visible"),
    );
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.choices?.quick).toEqual([
      "ws_aaaa1111",
      "ws_bbbb2222",
    ]);

    act(() => result.current.reload());
    await waitFor(() => expect(reads).toBe(2));
    await act(async () => {
      second.resolve(
        json(
          reply({
            quick: ["ws_bbbb2222", "ws_aaaa1111"],
            default: "ws_bbbb2222",
            usage: { ws_bbbb2222: { days_used: 4 } },
          }),
        ),
      );
      await second.promise;
    });
    await waitFor(() =>
      expect(result.current.choices?.usage.ws_bbbb2222?.days_used).toBe(4),
    );
    expect(result.current.choices?.quick).toEqual([
      "ws_aaaa1111",
      "ws_bbbb2222",
    ]);

    act(() => result.current.reload());
    expect(result.current.choices?.quick).toEqual([
      "ws_bbbb2222",
      "ws_aaaa1111",
    ]);
  });

  it("ignores a retried read that arrives while a save is in flight", async () => {
    const secondGet = deferred<Response>();
    const put = deferred<Response>();
    let gets = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        if (init?.method === "PUT") return put.promise;
        gets++;
        if (gets === 1)
          return Promise.resolve(
            new Response(JSON.stringify({ error: { code: "unavailable" } }), {
              status: 503,
              headers: { "Content-Type": "application/json" },
            }),
          );
        return secondGet.promise;
      }),
    );
    const { result } = renderHook(() =>
      useWorkspaceQuickChoices("person", "csrf", true, "visible"),
    );
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await waitFor(() => expect(gets).toBe(2), { timeout: 2500 });
    let saved!: Promise<boolean>;
    act(() => {
      saved = result.current.saveList(["ws_bbbb2222"]);
    });
    expect(result.current.saving).toBe(true);
    await act(async () => {
      secondGet.resolve(json(reply({ list: ["ws_aaaa1111"] })));
      await secondGet.promise;
    });
    expect(result.current.saving).toBe(true);
    await act(async () => {
      put.resolve(
        json(
          reply({
            list: ["ws_bbbb2222"],
            quick: ["ws_bbbb2222"],
            default: "ws_bbbb2222",
          }),
        ),
      );
      await saved;
    });
    expect(result.current.choices?.list).toEqual(["ws_bbbb2222"]);
    expect(result.current.saving).toBe(false);
  });

  it("does not let an older retried read overwrite a finished save", async () => {
    const secondGet = deferred<Response>();
    const put = deferred<Response>();
    let gets = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        if (init?.method === "PUT") return put.promise;
        gets++;
        if (gets === 1)
          return Promise.resolve(
            new Response(JSON.stringify({ error: { code: "unavailable" } }), {
              status: 503,
              headers: { "Content-Type": "application/json" },
            }),
          );
        return secondGet.promise;
      }),
    );
    const { result } = renderHook(() =>
      useWorkspaceQuickChoices("person", "csrf", true, "visible"),
    );
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await waitFor(() => expect(gets).toBe(2), { timeout: 2500 });
    let saved!: Promise<boolean>;
    act(() => {
      saved = result.current.saveList(["ws_bbbb2222"]);
    });
    await act(async () => {
      put.resolve(
        json(
          reply({
            list: ["ws_bbbb2222"],
            quick: ["ws_bbbb2222"],
            default: "ws_bbbb2222",
          }),
        ),
      );
      await saved;
    });
    expect(result.current.choices?.list).toEqual(["ws_bbbb2222"]);
    await act(async () => {
      secondGet.resolve(json(reply({ list: ["ws_aaaa1111"] })));
      await secondGet.promise;
    });
    expect(result.current.choices?.list).toEqual(["ws_bbbb2222"]);
  });
});
