import { afterEach, describe, expect, it, vi } from "vitest";
import { ConversationPager } from "./conversationPager";

const id = "pi:11111111-1111-4111-8111-111111111111";
function page(
  keys: string[],
  older_complete: boolean,
  next_before?: string,
  boundary_found = true,
) {
  return new Response(
    JSON.stringify({
      schema_version: 1,
      agent_id: id,
      native_revision: "hash",
      older_complete,
      boundary_found,
      entries: keys.map((entry_key) => ({
        entry_key,
        kind: "user",
        content: { media_type: "text/plain", text: entry_key, complete: true },
      })),
      ...(next_before ? { next_before } : {}),
    }),
    { headers: { "Content-Type": "application/json" } },
  );
}
afterEach(() => vi.unstubAllGlobals());
describe("conversation pager", () => {
  it("asks whether the held newest page is still the newest and keeps it on 304", async () => {
    const revision = "AbCdEfGhIjKlMnOpQrStUvWx";
    const held = {
      ...(await page(["c", "d"], false, "c").json()),
      native_revision: revision,
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 304 }))
      .mockResolvedValueOnce(new Response(null, { status: 304 }));
    vi.stubGlobal("fetch", fetch);
    const pager = new ConversationPager();
    // A reconnect stops at the held page: it holds the held keys.
    const result = await pager.reconnect(
      id,
      new Set(["c"]),
      2,
      undefined,
      held,
    );
    expect(result).toEqual({ pages: [held], met: true });
    expect(await pager.tail(id, undefined, held)).toBe(held);
    for (const [url] of fetch.mock.calls) {
      const query = new URL(url, "https://host").searchParams;
      expect(query.get("if_revision")).toBe(revision);
      expect(query.has("before")).toBe(false);
    }
  });
  it("reads a page with unsettled taskfleet runs in full, and refuses a 304 it did not ask for", async () => {
    const withRuns = {
      ...(await page(["c"], true).json()),
      native_revision: "AbCdEfGhIjKlMnOpQrStUvWx",
    };
    withRuns.entries[0].blocks = [
      {
        type: "process_event",
        process_event: { run_ids: ["01m8jvsf96gr7qh3mdr9a4yds7"] },
      },
    ];
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 304 }));
    vi.stubGlobal("fetch", fetch);
    const pager = new ConversationPager();
    await expect(pager.tail(id, undefined, withRuns)).rejects.toThrow(
      "invalid page",
    );
    await expect(pager.tail(id)).rejects.toThrow("invalid page");
    for (const [url] of fetch.mock.calls)
      expect(new URL(url, "https://host").searchParams.has("if_revision")).toBe(
        false,
      );
  });
  it("revalidates a page whose taskfleet runs all merged, and no other", async () => {
    const runId = "01m8jvsf96gr7qh3mdr9a4yds7";
    const settled = {
      run_id: runId,
      title: "Synthetic work",
      status: "done",
      landed: true,
      commit: null,
      state: "merged",
      preserved: false,
    };
    const base = {
      ...(await page(["c"], true).json()),
      native_revision: "AbCdEfGhIjKlMnOpQrStUvWx",
    };
    const withEvent = (event: object) => ({
      ...base,
      entries: [
        {
          ...base.entries[0],
          blocks: [{ type: "process_event", process_event: event }],
        },
      ],
    });
    const cases: [object, boolean][] = [
      [{ run_ids: [runId], spinoff: [settled] }, true],
      [
        {
          run_ids: [runId],
          spinoff: [
            { ...settled, status: "failed", landed: false, state: "failed" },
          ],
        },
        false,
      ],
      [
        {
          run_ids: [runId],
          spinoff: [{ ...settled, landed: false, state: "unmerged" }],
        },
        false,
      ],
      [{ run_ids: [], spinoff: [] }, true],
      [
        {
          run_ids: [runId],
          spinoff: [{ ...settled, status: "running", state: "working" }],
        },
        false,
      ],
      [{ run_ids: [runId], spinoff: [{ ...settled, preserved: true }] }, false],
      [
        { run_ids: [runId], spinoff: [{ ...settled, preserved: undefined }] },
        false,
      ],
      [{ run_ids: [runId], spinoff: [] }, false],
      [{ run_ids: [runId] }, false],
      [
        { run_ids: [runId, "01m8jvsf96gr7qh3mdr9a4yds8"], spinoff: [settled] },
        false,
      ],
    ];
    for (const [event, revalidated] of cases) {
      const held = withEvent(event);
      const fetch = vi
        .fn()
        .mockResolvedValue(
          revalidated ? new Response(null, { status: 304 }) : page(["c"], true),
        );
      vi.stubGlobal("fetch", fetch);
      const result = await new ConversationPager().tail(id, undefined, held);
      const query = new URL(fetch.mock.calls[0][0], "https://host")
        .searchParams;
      expect(query.has("if_revision"), JSON.stringify(event)).toBe(revalidated);
      if (revalidated) expect(result).toBe(held);
    }
  });
  it("reads backwards only until the first held key", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(page(["c", "d"], false, "c"))
      .mockResolvedValueOnce(page(["a", "b", "c"], true));
    vi.stubGlobal("fetch", fetch);
    const result = await new ConversationPager().reconnect(
      id,
      new Set(["a"]),
      3,
    );
    expect(result.met).toBe(true);
    expect(result.pages.map((p) => p.entries.map((e) => e.entry_key))).toEqual([
      ["c", "d"],
      ["a", "b", "c"],
    ]);
    expect(fetch.mock.calls[1][0]).toContain("before=c");
    // Pages count messages, not tool entries (Jari 2.11.2026).
    for (const [url] of fetch.mock.calls)
      expect(new URL(url, "https://host").searchParams.get("messages")).toBe(
        "100",
      );
  });
  it("bounds recovery and reloads tail when the boundary disappears", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(page(["c"], false, "c"))
      .mockResolvedValueOnce(page([], false, undefined, false))
      .mockResolvedValueOnce(page(["new"], true));
    vi.stubGlobal("fetch", fetch);
    const result = await new ConversationPager().reconnect(
      id,
      new Set(["a"]),
      3,
    );
    expect(result).toMatchObject({
      met: false,
      pages: [{ entries: [{ entry_key: "new" }] }],
    });
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it("cancels outstanding requests", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init.signal.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError")),
            );
          }),
      ),
    );
    const pager = new ConversationPager();
    const request = pager.tail(id);
    pager.cancelAll();
    await expect(request).rejects.toMatchObject({ name: "AbortError" });
  });
  it("spares the reads of conversations it is told to keep", async () => {
    const other = "pi:22222222-2222-4222-8222-222222222222";
    const signals = new Map<string, AbortSignal>();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init: RequestInit) => {
        signals.set(
          url.includes(other) ? other : id,
          init.signal as AbortSignal,
        );
        return new Promise(() => {});
      }),
    );
    const pager = new ConversationPager();
    void pager.tail(id).catch(() => {});
    void pager.tail(other).catch(() => {});
    pager.cancelAll(new Set([id]));
    expect(signals.get(id)?.aborted).toBe(false);
    expect(signals.get(other)?.aborted).toBe(true);
    // A kept read is still cancelled by the next cancellation that does not keep it.
    pager.cancelAll();
    expect(signals.get(id)?.aborted).toBe(true);
  });
});
