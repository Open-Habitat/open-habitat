import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { CommandList } from "../../app/composerReads";
import {
  COMMAND_CATALOG_TTL,
  type RetainedCommandCatalog,
  useCommandCatalog,
} from "./useCommandCatalog";

const inventory = (name: string): CommandList => ({
  answered_by: "helper",
  commands: [
    {
      name,
      description: "",
      source: "skill",
      scope: "project",
      terminal_only: false,
    },
  ],
});

function deferred() {
  let resolve!: (list: CommandList) => void;
  const promise = new Promise<CommandList>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

type Source = (signal: AbortSignal) => Promise<CommandList>;

it("warms before opening, keeps the old list during refresh, and replaces it on success", async () => {
  vi.useFakeTimers();
  try {
    const old = inventory("skill:old");
    const fresh = inventory("skill:new");
    const reply = deferred();
    const source = vi
      .fn<Source>()
      .mockResolvedValueOnce(old)
      .mockReturnValueOnce(reply.promise);
    const { result, rerender, unmount } = renderHook(
      (open) => useCommandCatalog(source, open),
      { initialProps: false },
    );
    await act(async () => {});
    expect(result.current.catalog.list).toBe(old);
    await act(async () => vi.advanceTimersByTime(COMMAND_CATALOG_TTL));
    rerender(true);
    expect(result.current.catalog.list).toBe(old);
    expect(source).toHaveBeenCalledTimes(2);
    rerender(false);
    rerender(true);
    expect(source).toHaveBeenCalledTimes(2);
    expect(source.mock.calls[1][0].aborted).toBe(false);
    await act(async () => reply.resolve(fresh));
    expect(result.current.catalog.list).toBe(fresh);
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

it("reuses a retained catalog on remount and refreshes it only when needed", async () => {
  vi.useFakeTimers();
  try {
    const old = inventory("skill:old");
    const fresh = inventory("skill:new");
    const reply = deferred();
    let cached: ReturnType<RetainedCommandCatalog["load"]>;
    const retained: RetainedCommandCatalog = {
      load: () => cached,
      save: (list, freshUntil) => {
        cached = { list, freshUntil };
      },
    };
    const source = vi
      .fn<Source>()
      .mockResolvedValueOnce(old)
      .mockReturnValueOnce(reply.promise);
    const first = renderHook(() => useCommandCatalog(source, false, retained));
    await act(async () => {});
    first.unmount();
    const warm = renderHook(() => useCommandCatalog(source, true, retained));
    expect(warm.result.current.catalog.list).toBe(old);
    expect(source).toHaveBeenCalledTimes(1);
    warm.unmount();

    await act(async () => vi.advanceTimersByTime(COMMAND_CATALOG_TTL));
    const returned = renderHook(
      (open) => useCommandCatalog(source, open, retained),
      { initialProps: false },
    );
    expect(returned.result.current.catalog.list).toBe(old);
    expect(source).toHaveBeenCalledTimes(1);
    returned.rerender(true);
    expect(returned.result.current.catalog.list).toBe(old);
    expect(source).toHaveBeenCalledTimes(2);
    await act(async () => reply.resolve(fresh));
    expect(returned.result.current.catalog.list).toBe(fresh);
    returned.unmount();
  } finally {
    vi.useRealTimers();
  }
});

it("discards cached and late data when the command source changes", async () => {
  const late = deferred();
  const first = vi.fn<Source>().mockResolvedValue(inventory("skill:one"));
  const second = vi.fn<Source>().mockReturnValue(late.promise);
  const third = inventory("skill:three");
  const { result, rerender } = renderHook(
    (source: Source) => useCommandCatalog(source, true),
    { initialProps: first as Source },
  );
  await act(async () => {});
  expect(result.current.catalog.list).toBeDefined();
  rerender(second);
  expect(result.current.catalog.list).toBeUndefined();
  expect(first.mock.calls[0][0].aborted).toBe(true);
  rerender(async () => third);
  await act(async () => late.resolve(inventory("skill:two")));
  expect(second.mock.calls[0][0].aborted).toBe(true);
  expect(result.current.catalog.list).toBe(third);
});
