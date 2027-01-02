import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserRowMark, BrowserWaitHeader } from "./BrowserWait";

describe("the browser wait's Siirto marks", () => {
  let calls: Array<{ id?: string; delay?: number; duration?: number }>;

  beforeEach(() => {
    calls = [];
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      value: (
        _frames: Keyframe[],
        options: { id?: string; delay?: number; duration?: number },
      ) => {
        calls.push(options);
        return { cancel: () => {}, onfinish: null, currentTime: 0 };
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    delete (Element.prototype as { animate?: unknown }).animate;
  });

  it("brings the header mark in with Siirto and sends it away at once", () => {
    const view = render(<BrowserWaitHeader open={() => {}} waiting={false} />);
    view.rerender(<BrowserWaitHeader open={() => {}} waiting />);
    expect(
      calls.some(
        (c) =>
          c.id === "wait-header-slide" && c.delay === 260 && c.duration === 310,
      ),
    ).toBe(true);
    calls.length = 0;
    view.rerender(<BrowserWaitHeader open={() => {}} waiting={false} />);
    expect(
      calls.some(
        (c) =>
          c.id === "wait-header-leave" && c.delay === 0 && c.duration === 190,
      ),
    ).toBe(true);
  });

  it("slides the row's mark in already finished", () => {
    render(<BrowserRowMark state="ask" />);
    expect(
      calls.some(
        (c) =>
          c.id === "wait-row-slide" && c.delay === 220 && c.duration === 310,
      ),
    ).toBe(true);
  });

  it("shows a restored row mark without movement", () => {
    const view = render(<BrowserRowMark state="working" />);
    calls.length = 0;
    view.rerender(<BrowserRowMark state="ask" restored />);
    expect(calls).toEqual([]);
  });
});
