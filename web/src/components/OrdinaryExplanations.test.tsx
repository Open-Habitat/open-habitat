import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExplainMode } from "./ExplainMode";
import { stop } from "./explainModeState";
import {
  ORDINARY_TIMES,
  OrdinaryExplanations,
  partOf,
  resetOrdinaryMemory,
} from "./OrdinaryExplanations";

vi.mock("../app/accountPreferences", async (original) => ({
  ...(await original<typeof import("../app/accountPreferences")>()),
  useExperimentalFeature: () => true,
}));

const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const at = (x: number, y: number) => new DOMRect(x, y, 120, 40);

function setup() {
  const rects = new Map<Element, DOMRect>();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this.classList.contains("ah-ordinary-box"))
        return new DOMRect(100, 150, 120, 40);
      if (this.classList.contains("ah-pin"))
        return new DOMRect(0, 0, window.innerWidth, window.innerHeight);
      if (this.classList.contains("ah-pin-box"))
        return new DOMRect(0, 0, 290, 120);
      return rects.get(this) ?? at(100, 100);
    },
  );
  const pointed = vi.fn();
  render(
    <>
      <button type="button" data-testid="context-ring" onClick={pointed}>
        Context
      </button>
      <button type="button" data-testid="toggle-editor">
        Editor
      </button>
      <ExplainMode />
      <OrdinaryExplanations />
    </>,
  );
  const control = screen.getByTestId("context-ring");
  return { control, pointed };
}

const hover = (el: Element, x = 150, y = 115) =>
  fireEvent.pointerMove(el, { pointerType: "mouse", clientX: x, clientY: y });

afterEach(() => {
  cleanup();
  stop();
  resetOrdinaryMemory();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the box at the pointer", () => {
  it("brings the name at 250 ms, the explanation at 1100 ms, and closes on leaving", () => {
    vi.useFakeTimers();
    const { control } = setup();
    hover(control);
    tick(ORDINARY_TIMES.name - 1);
    expect(screen.queryByTestId("ordinary-box")).toBeNull();
    tick(1);
    const box = screen.getByTestId("ordinary-box");
    expect(box.hasAttribute("data-told")).toBe(false);
    expect(box.getAttribute("data-card")).toBe("Y05");
    tick(ORDINARY_TIMES.tell - ORDINARY_TIMES.name - 1);
    expect(box.hasAttribute("data-told")).toBe(false);
    tick(1);
    expect(box.hasAttribute("data-told")).toBe(true);
    hover(document.body, 500, 500);
    tick(ORDINARY_TIMES.leave - 1);
    expect(screen.getByTestId("ordinary-box")).toBeTruthy();
    tick(1);
    expect(screen.queryByTestId("ordinary-box")).toBeNull();
  });

  it("replaces the name at once on the next control and waits for still pointer", () => {
    vi.useFakeTimers();
    const { control } = setup();
    const editor = screen.getByTestId("toggle-editor");
    hover(control);
    tick(ORDINARY_TIMES.tell);
    hover(editor, 400, 300);
    const box = screen.getByTestId("ordinary-box");
    expect(box.getAttribute("data-card")).toBe("Y07");
    expect(box.hasAttribute("data-told")).toBe(false);
    // Movement inside the control keeps the explanation from arriving mid-move.
    tick(1000);
    expect(box.hasAttribute("data-told")).toBe(false);
    hover(editor, 401, 301);
    tick(100);
    expect(box.hasAttribute("data-told")).toBe(false);
    tick(60);
    expect(box.hasAttribute("data-told")).toBe(true);
  });

  it("closes on Escape without swallowing it and stays quiet until the pointer comes back", () => {
    vi.useFakeTimers();
    const { control } = setup();
    const reached = vi.fn();
    window.addEventListener("keydown", reached);
    hover(control);
    tick(ORDINARY_TIMES.tell);
    fireEvent.keyDown(control, { key: "Escape" });
    expect(screen.queryByTestId("ordinary-box")).toBeNull();
    expect(reached).toHaveBeenCalled();
    hover(control, 151, 116);
    tick(ORDINARY_TIMES.tell);
    expect(screen.queryByTestId("ordinary-box")).toBeNull();
    hover(document.body, 500, 500);
    hover(control, 152, 117);
    tick(ORDINARY_TIMES.tell);
    expect(screen.getByTestId("ordinary-box").hasAttribute("data-told")).toBe(
      true,
    );
    window.removeEventListener("keydown", reached);
  });

  it("closes on a press while the button still does its own thing", () => {
    vi.useFakeTimers();
    const { control, pointed } = setup();
    hover(control);
    tick(ORDINARY_TIMES.tell);
    fireEvent.pointerDown(control, {
      pointerType: "mouse",
      button: 0,
      clientX: 150,
      clientY: 115,
    });
    fireEvent.click(control);
    expect(pointed).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("ordinary-box")).toBeNull();
  });

  it("falls silent at a control after reading twice, but ? still asks", () => {
    vi.useFakeTimers();
    const { control } = setup();
    for (let i = 0; i < 2; i++) {
      hover(control, 150 + i, 115);
      tick(ORDINARY_TIMES.tell);
      expect(screen.getByTestId("ordinary-box").hasAttribute("data-told")).toBe(
        true,
      );
      tick(1000);
      hover(document.body, 500, 500);
      tick(ORDINARY_TIMES.leave);
    }
    hover(control, 160, 115);
    tick(ORDINARY_TIMES.tell);
    expect(screen.getByTestId("ordinary-box").hasAttribute("data-told")).toBe(
      false,
    );
    fireEvent.keyDown(document.body, { key: "?" });
    expect(screen.getByTestId("ordinary-box").hasAttribute("data-told")).toBe(
      true,
    );
  });

  it("steps into Explain mode at the same control", () => {
    vi.useFakeTimers();
    const { control } = setup();
    hover(control);
    tick(ORDINARY_TIMES.tell);
    fireEvent.click(screen.getByTestId("ordinary-others"));
    tick(0);
    expect(screen.getByTestId("explain-card").getAttribute("data-card")).toBe(
      "Y05",
    );
    tick(0);
    expect(screen.queryByTestId("ordinary-box")).toBeNull();
  });

  it("does not explain a text field", () => {
    const { control } = setup();
    render(<textarea data-testid="message-input" />);
    expect(partOf(screen.getByTestId("message-input"))).toBeUndefined();
    expect(partOf(control)?.id).toBe("Y05");
  });
});
