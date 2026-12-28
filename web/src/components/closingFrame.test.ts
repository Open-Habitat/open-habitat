import { afterEach, describe, expect, it, vi } from "vitest";
import { closingFrame, FAR_MS, NEAR_MS } from "./closingFrame";

const box = { x: 300, y: 200, w: 100, h: 36 };

type FakeAnimation = Animation & { cancel: ReturnType<typeof vi.fn> };

function setup(matches = false) {
  vi.stubGlobal("innerWidth", 1440);
  vi.stubGlobal("innerHeight", 900);
  const media = {
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  } as unknown as MediaQueryList;
  vi.stubGlobal("matchMedia", () => media);
  const animations: FakeAnimation[] = [];
  const animate = vi.fn(() => {
    const animation = {
      cancel: vi.fn(),
      finished: new Promise<void>(() => {}),
    } as unknown as FakeAnimation;
    animations.push(animation);
    return animation;
  });
  (HTMLElement.prototype as unknown as { animate: typeof animate }).animate =
    animate;
  return { animate, animations, media };
}

afterEach(() => {
  for (const node of document.querySelectorAll(".ah-closing-frame"))
    node.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // Restore jsdom's default visibility.
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "visible",
  });
  Object.defineProperty(document, "hidden", {
    configurable: true,
    value: false,
  });
});

describe("closingFrame", () => {
  it("uses the near frame by default and closes in 260 ms from 55 px away", () => {
    const { animate } = setup();
    const finish = closingFrame(box);
    const stage = document.querySelector<HTMLElement>(".ah-closing-frame");
    expect(stage?.dataset.near).toBe("true");
    expect(
      stage?.querySelector(".ah-closing-shade")?.getAttribute("style"),
    ).toContain("opacity: 0.22");
    expect(stage?.querySelectorAll(".ah-closing-strip")).toHaveLength(4);
    expect(animate).toHaveBeenCalledTimes(4);
    for (const call of animate.mock.calls) {
      const timing = (
        call as unknown as [Keyframe[], KeyframeAnimationOptions]
      )[1];
      expect(timing.duration).toBe(NEAR_MS);
    }
    const strips = [
      ...(stage?.querySelectorAll<HTMLElement>(".ah-closing-strip") ?? []),
    ];
    const horizontal = strips[0].style;
    expect(horizontal.left).toBe("238px");
    expect(horizontal.top).toBe("138px");
    finish();
    expect(document.querySelector(".ah-closing-frame")).toBeNull();
  });

  it("starts at the screen edges for a far start and takes 690 ms", () => {
    const { animate } = setup();
    const finish = closingFrame(box, { from: { x: 1200, y: 850 } });
    const stage = document.querySelector<HTMLElement>(".ah-closing-frame");
    expect(stage?.dataset.near).toBe("false");
    expect(
      stage?.querySelector(".ah-closing-shade")?.getAttribute("style"),
    ).toContain("opacity: 0.62");
    const strips = [
      ...(stage?.querySelectorAll<HTMLElement>(".ah-closing-strip") ?? []),
    ];
    expect(strips[0].style.left).toBe("6px");
    expect(strips[3].style.left).toBe("1434px");
    for (const call of animate.mock.calls) {
      const timing = (
        call as unknown as [Keyframe[], KeyframeAnimationOptions]
      )[1];
      expect(timing.duration).toBe(FAR_MS);
    }
    finish();
  });

  it("uses the near frame when the start is within 300 px", () => {
    const { animate } = setup();
    const finish = closingFrame(box, { from: { x: 450, y: 230 } });
    const timing = (
      animate.mock.calls[0] as unknown as [Keyframe[], KeyframeAnimationOptions]
    )[1];
    expect(timing.duration).toBe(NEAR_MS);
    finish();
  });

  it("ends at its final state on key, press, typing, touch, wheel or resize without swallowing it", () => {
    const events = [
      () =>
        new KeyboardEvent("keydown", {
          key: "a",
          bubbles: true,
          cancelable: true,
        }),
      () =>
        new PointerEvent("pointerdown", { bubbles: true, cancelable: true }),
      () => new Event("input", { bubbles: true, cancelable: true }),
      () => new Event("touchstart", { bubbles: true, cancelable: true }),
      () => new Event("wheel", { bubbles: true, cancelable: true }),
      () => new Event("resize", { cancelable: true }),
    ];
    for (const make of events) {
      const { animations } = setup();
      const finish = closingFrame(box);
      expect(document.querySelector(".ah-closing-frame")).not.toBeNull();
      const event = make();
      window.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
      expect(document.querySelector(".ah-closing-frame")).toBeNull();
      expect(animations[0].cancel).toHaveBeenCalled();
      finish();
    }
  });

  it("leaves nothing behind when the tab is hidden or the user prefers reduced motion", () => {
    setup();
    const finish = closingFrame(box);
    expect(document.querySelector(".ah-closing-frame")).not.toBeNull();
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(document.querySelector(".ah-closing-frame")).toBeNull();
    finish();

    const reduced = setup(true);
    closingFrame(box);
    expect(reduced.animate).not.toHaveBeenCalled();
    expect(document.querySelector(".ah-closing-frame")).toBeNull();
  });

  it("does nothing when the control fills the screen or the tab is already hidden", () => {
    const { animate } = setup();
    closingFrame({ x: 0, y: 0, w: window.innerWidth, h: window.innerHeight });
    expect(animate).not.toHaveBeenCalled();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });
    closingFrame(box);
    expect(animate).not.toHaveBeenCalled();
  });
});
