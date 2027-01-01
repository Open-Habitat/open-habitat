import { act, fireEvent, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useConversationEnds } from "./useConversationEnds";

it.each([false, true])(
  "waits for the oldest page to render (cancelled: %s)",
  async (cancelled) => {
    const viewport = document.createElement("section");
    document.body.append(viewport);
    Object.defineProperty(viewport, "getClientRects", {
      value: () => ({ length: 1 }),
    });
    const feed = { current: viewport };
    const atBeginning = vi.fn();
    const loadOlder = vi.fn().mockResolvedValue(undefined);
    const reader = renderHook(
      ({ before }: { before?: string }) =>
        useConversationEnds({
          scope: "synthetic",
          feed,
          before,
          enabled: true,
          loadOlder,
          atBeginning,
          atEnd: vi.fn(),
        }),
      { initialProps: { before: "older" as string | undefined } },
    );
    try {
      await act(async () => {
        fireEvent.keyDown(viewport, {
          code: "Home",
          key: "Home",
          ctrlKey: true,
        });
      });
      expect(loadOlder).toHaveBeenCalledWith("older");
      expect(reader.result.current.status).toBe("paging");
      expect(atBeginning).not.toHaveBeenCalled();
      if (cancelled) act(() => reader.result.current.cancel());
      reader.rerender({ before: undefined });
      expect(atBeginning).toHaveBeenCalledTimes(cancelled ? 0 : 1);
      expect(reader.result.current.status).toBeUndefined();
    } finally {
      reader.unmount();
      viewport.remove();
    }
  },
);
