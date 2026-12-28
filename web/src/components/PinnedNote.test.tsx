import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PinnedNote } from "./PinnedNote";

const rect = (x: number, y: number, w: number, h: number) =>
  new DOMRect(x, y, w, h);

function mockRects(target: () => DOMRect) {
  vi.spyOn(
    HTMLElement.prototype as unknown as { offsetWidth: number },
    "offsetWidth",
    "get",
  ).mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains("ah-pin-box")) return 290;
    if (this.classList.contains("ah-pin")) return window.innerWidth;
    return 100;
  });
  vi.spyOn(
    HTMLElement.prototype as unknown as { offsetHeight: number },
    "offsetHeight",
    "get",
  ).mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains("ah-pin-box")) return 120;
    if (this.classList.contains("ah-pin")) return window.innerHeight;
    return 40;
  });
  return vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("ah-pin"))
        return rect(0, 0, window.innerWidth, window.innerHeight);
      if (this.classList.contains("ah-pin-box")) return rect(0, 0, 290, 120);
      if (this.classList.contains("ah-rail-convs")) return rect(0, 0, 280, 600);
      if (this.classList.contains("ah-rail-beyond"))
        return rect(0, 574, 280, 26);
      return target();
    });
}

let mounted: ReturnType<typeof render> | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("PinnedNote", () => {
  it("points the control at the note with aria-details and returns focus", () => {
    vi.stubGlobal("innerWidth", 800);
    vi.stubGlobal("innerHeight", 600);
    mockRects(() => rect(200, 200, 100, 36));
    const target = render(
      <button type="button" data-testid="context-ring">
        Context
      </button>,
    );
    const el = target.getByTestId("context-ring") as HTMLElement;
    const onClose = vi.fn();
    mounted = render(
      <PinnedNote el={el} name="Context" onClose={onClose}>
        <span>Lead</span>
      </PinnedNote>,
    );
    const box = screen.getByTestId("pin-box");
    expect(box.getAttribute("role")).toBe("note");
    expect(el.getAttribute("aria-details")).toBe(box.id);
    const close = screen.getAllByTestId("pin-close")[0];
    fireEvent.focusIn(close, { relatedTarget: el });
    close.focus();
    expect(document.activeElement).toBe(close);
    act(() => mounted?.unmount());
    expect(document.activeElement).toBe(el);
    expect(el.hasAttribute("aria-details")).toBe(false);
  });

  it("spreads the raised surface from the control in 220 ms", () => {
    vi.stubGlobal("innerWidth", 1440);
    vi.stubGlobal("innerHeight", 900);
    vi.stubGlobal(
      "matchMedia",
      () =>
        ({
          matches: false,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
    const animate = vi.fn(() => ({}) as Animation);
    (HTMLElement.prototype as unknown as { animate: typeof animate }).animate =
      animate;
    mockRects(() => rect(200, 200, 100, 36));
    const target = render(
      <button type="button" data-testid="context-ring">
        Context
      </button>,
    );
    const el = target.getByTestId("context-ring") as HTMLElement;
    mounted = render(
      <PinnedNote el={el} name="Context" onClose={() => {}}>
        <span>Lead</span>
      </PinnedNote>,
    );
    expect(animate).toHaveBeenCalled();
    const [frames, timing] = animate.mock.calls[0] as unknown as [
      { clipPath: string }[],
      { duration: number },
    ];
    expect(timing.duration).toBe(220);
    // The clip opens at the control's own box, not at the screen's edges.
    expect(frames[0].clipPath).toBe(
      "inset(192px 1132px 656px 192px round 8px)",
    );
  });

  it("plays the closing frame when motion is given and lets it go when leaving or unmounted", () => {
    vi.stubGlobal("innerWidth", 1440);
    vi.stubGlobal("innerHeight", 900);
    vi.stubGlobal(
      "matchMedia",
      () =>
        ({
          matches: false,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
    const animate = vi.fn(
      () =>
        ({
          cancel: () => {},
          finished: new Promise<void>(() => {}),
        }) as unknown as Animation,
    );
    (HTMLElement.prototype as unknown as { animate: typeof animate }).animate =
      animate;
    mockRects(() => rect(200, 200, 100, 36));
    const target = render(
      <button type="button" data-testid="context-ring">
        Context
      </button>,
    );
    const el = target.getByTestId("context-ring") as HTMLElement;
    const props = {
      el,
      name: "Context",
      onClose: () => {},
      children: <span>Lead</span>,
    };
    mounted = render(
      <PinnedNote {...props} motion={{ from: { x: 1200, y: 800 } }} />,
    );
    expect(document.querySelector(".ah-closing-frame")).toBeTruthy();
    mounted.rerender(
      <PinnedNote {...props} leaving motion={{ from: { x: 1200, y: 800 } }} />,
    );
    expect(document.querySelector(".ah-closing-frame")).toBeNull();

    mounted.unmount();
    mounted = render(
      <PinnedNote {...props} motion={{ from: { x: 1200, y: 800 } }} />,
    );
    expect(document.querySelector(".ah-closing-frame")).toBeTruthy();
    mounted.unmount();
    mounted = undefined;
    expect(document.querySelector(".ah-closing-frame")).toBeNull();
  });

  it("with reduced motion draws nothing moving", () => {
    vi.stubGlobal("innerWidth", 800);
    vi.stubGlobal("innerHeight", 600);
    vi.stubGlobal(
      "matchMedia",
      () =>
        ({
          matches: true,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
    const animate = vi.fn(() => ({}) as Animation);
    (HTMLElement.prototype as unknown as { animate: typeof animate }).animate =
      animate;
    mockRects(() => rect(200, 200, 100, 36));
    const target = render(
      <button type="button" data-testid="context-ring">
        Context
      </button>,
    );
    const el = target.getByTestId("context-ring") as HTMLElement;
    mounted = render(
      <PinnedNote el={el} name="Context" onClose={() => {}}>
        <span>Lead</span>
      </PinnedNote>,
    );
    expect(screen.getByTestId("pin")).toBeTruthy();
    expect(animate).not.toHaveBeenCalled();
  });

  it("lets go when less than half the control is in sight", () => {
    vi.stubGlobal("innerWidth", 800);
    vi.stubGlobal("innerHeight", 600);
    mockRects(() => rect(200, 590, 100, 36));
    const onLost = vi.fn();
    const target = render(
      <button type="button" data-testid="context-ring">
        Context
      </button>,
    );
    const el = target.getByTestId("context-ring") as HTMLElement;
    mounted = render(
      <PinnedNote el={el} name="Context" onClose={() => {}} onLost={onLost}>
        <span>Lead</span>
      </PinnedNote>,
    );
    expect(onLost).toHaveBeenCalledWith(false);
    expect(screen.getByTestId("pin").style.visibility).toBe("hidden");
  });

  it("draws no mark across the rail's fixed quick buttons", () => {
    vi.stubGlobal("innerWidth", 800);
    vi.stubGlobal("innerHeight", 600);
    mockRects(() => rect(0, 540, 280, 40));
    const rail = document.createElement("div");
    rail.className = "ah-rail ah-rail-convs";
    const row = document.createElement("button");
    row.type = "button";
    row.dataset.testid = "context-ring";
    const chips = document.createElement("div");
    chips.className = "ah-rail-beyond";
    chips.dataset.edge = "below";
    rail.append(row, chips);
    document.body.append(rail);
    const el = row as HTMLElement;
    mounted = render(
      <PinnedNote el={el} name="Context" onClose={() => {}}>
        <span>Lead</span>
      </PinnedNote>,
    );
    const mark = document.querySelector(".ah-pin-mark");
    expect(mark?.getAttribute("d")).toBeTruthy();
    // No point of the raised surface falls inside the quick-button strip.
    const numbers =
      (mark?.getAttribute("d") ?? "").match(/-?\d+(?:\.\d+)?/g) ?? [];
    for (let i = 0; i + 1 < numbers.length; i += 2) {
      const x = Number(numbers[i]);
      const y = Number(numbers[i + 1]);
      expect(x < 280 && y > 574).toBe(false);
    }
    rail.remove();
  });
});
