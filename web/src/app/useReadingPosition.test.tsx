import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { showMissedEvents } from "./BrowserConversation";
import { ConversationStore } from "./conversationStore";
import { HistoryView } from "./HistoryView";
import type { HistoryEntry } from "./history";
import type { Agent } from "./snapshot";
import {
  giveOpeningToReader,
  useFollowLatest,
  useOpeningPosition,
  useReadingPosition,
  useReadingPositionLayout,
  useReturnToPlace,
} from "./useReadingPosition";

// Reading places persist in session storage; each case starts without them.
afterEach(() => sessionStorage.clear());

const entry = (key: string): HistoryEntry => ({
  entry_key: key,
  kind: "assistant",
  content: { media_type: "text/plain", text: key, complete: true },
});

function Reader({
  id,
  entries,
  store,
  next,
  intro = false,
  days = false,
}: {
  id: string;
  entries: HistoryEntry[];
  store: ConversationStore;
  next?: string;
  intro?: boolean;
  days?: boolean;
}) {
  const position = useReadingPosition(entries, next, id, store);
  const { scrolled } = useFollowLatest({
    ...position,
    id,
    opened: true,
    rows: entries.length,
  });
  useReadingPositionLayout({
    entries,
    live: undefined,
    feed: position.feed,
    opening: position.opening,
    wasAtBottom: position.wasAtBottom,
    readingAnchor: position.readingAnchor,
    restoreAnchor: position.restoreAnchor,
    setUnseen: position.setUnseen,
  });
  const returning = useReturnToPlace({
    id,
    store,
    entries,
    next,
    feed: position.feed,
    skip: false,
    ready: true,
    adopt: position.adoptPlace,
    onCancel: (viewport) => {
      giveOpeningToReader(viewport, position.opening, position.wasAtBottom);
      position.captureAnchor();
    },
  });
  useOpeningPosition({
    feed: position.feed,
    opening: position.opening,
    following: position.wasAtBottom,
    historyReady: true,
    returning,
    findingHit: false,
    sinceAway: { ready: true, place: () => {} },
  });
  return (
    <div
      ref={position.feed as React.Ref<HTMLDivElement>}
      className="viewport"
      data-unseen={position.unseen}
      onScroll={() => {
        const viewport = position.feed.current;
        if (!viewport || position.opening.current) return;
        const move = scrolled(viewport);
        if (move === "layout-end") return;
        if (move === "end") {
          position.wasAtBottom.current = true;
          position.readingAnchor.current = undefined;
          store.savePosition(id);
        } else {
          if (move === "left") position.wasAtBottom.current = false;
          position.captureAnchor();
        }
      }}
    >
      {intro && <div data-reading-intro>Authored guide</div>}
      <ul className="ah-feed">
        {days && <li data-kind="day">Today</li>}
        {entries.map((e) => (
          <li key={e.entry_key} data-key={e.entry_key}>
            <button type="button">{e.entry_key}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// jsdom has no layout; model rows relative to the scroll container.
function geometry(
  resizes: (() => void)[] = [],
  observations?: Map<Element, { resize: () => void; hasRows: boolean }>,
  rowHeight = () => 100,
) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private targets = new Set<Element>();

      constructor(private callback: () => void) {
        resizes.push(callback);
      }
      observe(target: Element) {
        this.targets.add(target);
        observations?.set(target, {
          resize: this.callback,
          hasRows: !!target.querySelector(".ah-feed > li"),
        });
      }
      disconnect() {
        for (const target of this.targets) {
          if (observations?.get(target)?.resize === this.callback)
            observations.delete(target);
        }
        this.targets.clear();
      }
    },
  );
  const original = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function () {
    const row = this.matches(".ah-feed > li");
    const keys = [...document.querySelectorAll(".ah-feed > li")];
    const top = row
      ? keys.indexOf(this as HTMLLIElement) * rowHeight() -
        (this.closest(".viewport, .ah-conversation-stream")?.scrollTop ?? 0)
      : 0;
    const height = row ? rowHeight() : 300;
    return {
      top,
      bottom: top + height,
      left: 0,
      right: 0,
      width: 0,
      height,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    };
  };
  const height = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "scrollHeight",
  );
  const client = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "clientHeight",
  );
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
    configurable: true,
    get() {
      return this.querySelectorAll(".ah-feed > li").length * rowHeight();
    },
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 300,
  });
  return () => {
    vi.unstubAllGlobals();
    HTMLElement.prototype.getBoundingClientRect = original;
    if (height)
      Object.defineProperty(HTMLElement.prototype, "scrollHeight", height);
    else Reflect.deleteProperty(HTMLElement.prototype, "scrollHeight");
    if (client)
      Object.defineProperty(HTMLElement.prototype, "clientHeight", client);
    else Reflect.deleteProperty(HTMLElement.prototype, "clientHeight");
  };
}

it.each([
  { wasScrollable: false, initialHeight: 250, expectedHold: 0 },
  { wasScrollable: true, initialHeight: 320, expectedHold: 120 },
])(
  "holds a shrinking tail only if it was scrollable ($wasScrollable)",
  ({ wasScrollable, initialHeight, expectedHold }) => {
    const resizes: (() => void)[] = [];
    const restore = geometry(resizes);
    try {
      const view = render(
        <Reader
          id="controlled"
          entries={[entry("recent")]}
          store={new ConversationStore("reader")}
        />,
      );
      const viewport = view.container.querySelector<HTMLElement>(".viewport");
      const timeline = viewport?.querySelector(".ah-feed");
      if (!viewport || !timeline) throw new Error("missing timeline");
      let height = initialHeight;
      let scrollable = wasScrollable;
      Object.defineProperty(viewport, "scrollHeight", {
        get: () => (scrollable ? 320 : 300),
      });
      const rect = timeline.getBoundingClientRect();
      vi.spyOn(timeline, "getBoundingClientRect").mockImplementation(() => ({
        ...rect,
        bottom: height,
        height,
      }));
      for (const resize of resizes) resize();
      height = 200;
      scrollable = false;
      for (const resize of resizes) resize();
      const hold = viewport.style.getPropertyValue("--ah-stream-hold");
      expect(Number.parseFloat(hold || "0")).toBe(expectedHold);
    } finally {
      restore();
    }
  },
);

for (const gesture of ["pointerDown", "focusIn"] as const) {
  it(`keeps following output expanded at latest after ${gesture}`, () => {
    const resizes: (() => void)[] = [];
    const restore = geometry(resizes);
    try {
      const store = new ConversationStore("reader");
      const pages = Array.from({ length: 10 }, (_, i) => entry(`reply-${i}`));
      const view = render(
        <Reader id="controlled" entries={pages} store={store} />,
      );
      const viewport = view.container.querySelector<HTMLElement>(".viewport");
      if (!viewport) throw new Error("missing viewport");
      viewport.scrollTop = 700;
      fireEvent[gesture](view.getAllByRole("button")[9]);
      fireEvent.focusIn(view.getAllByRole("button")[9]);
      // Nested expansion changes height without changing native history.
      let height = 1400;
      Object.defineProperty(viewport, "scrollHeight", { get: () => height });
      for (const resize of resizes) resize();
      if (gesture === "pointerDown") {
        expect(viewport.scrollTop).toBe(700);
        fireEvent.pointerUp(view.getAllByRole("button")[9]);
        expect(viewport.scrollTop).toBe(700);
        fireEvent.click(view.getAllByRole("button")[9]);
      }
      expect(viewport.scrollTop).toBe(1400);
      expect(store.position("controlled")).toBeUndefined();
      // A subsequent host render must still follow too.
      viewport.scrollTop = 1100;
      height = 1500;
      view.rerender(
        <Reader
          id="controlled"
          entries={[...pages, entry("new")]}
          store={store}
        />,
      );
      expect(viewport.scrollTop).toBe(1500);
    } finally {
      restore();
    }
  });

  it(`preserves a history control during host renders and resizes after ${gesture}`, () => {
    const resizes: (() => void)[] = [];
    const restore = geometry(resizes);
    try {
      const store = new ConversationStore("reader");
      const pages = Array.from({ length: 10 }, (_, i) => entry(`reply-${i}`));
      const view = render(
        <Reader id="controlled" entries={pages} store={store} />,
      );
      const viewport = view.container.querySelector<HTMLElement>(".viewport");
      if (!viewport) throw new Error("missing viewport");
      // Browser scroll-into-view need not be preceded by a wheel gesture.
      viewport.scrollTop = 47;
      fireEvent[gesture](view.getAllByRole("button")[1]);
      expect(store.position("controlled")).toMatchObject({
        key: "reply-0",
        offset: -47,
      });
      view.rerender(
        <Reader
          id="controlled"
          entries={[...pages, entry("new")]}
          store={store}
        />,
      );
      expect(viewport.scrollTop).toBe(47);
      for (const resize of resizes) resize();
      expect(viewport.scrollTop).toBe(47);
      // A nested summary shrinks above the pressed control before focusin;
      // that focus event must not replace the pointer-down reading anchor.
      const rect = HTMLElement.prototype.getBoundingClientRect;
      HTMLElement.prototype.getBoundingClientRect = function () {
        const value = rect.call(this);
        return this.matches(".ah-feed > li")
          ? { ...value, top: value.top - 18, bottom: value.bottom - 18 }
          : value;
      };
      fireEvent.focusIn(view.getAllByRole("button")[1]);
      expect(viewport.scrollTop).toBe(29); // before pointer-up or ResizeObserver
      for (const resize of resizes) resize();
      expect(viewport.scrollTop).toBe(29);
    } finally {
      restore();
    }
  });
}

for (const ending of ["click", "pointerCancel", "outside"] as const) {
  it(`resumes a following press after scroll-into-view and ${ending}`, () => {
    const resizes: (() => void)[] = [];
    const restore = geometry(resizes);
    try {
      const store = new ConversationStore("reader");
      const pages = Array.from({ length: 10 }, (_, i) => entry(`reply-${i}`));
      const view = render(
        <Reader id="controlled" entries={pages} store={store} />,
      );
      const viewport = view.container.querySelector<HTMLElement>(".viewport");
      if (!viewport) throw new Error("missing viewport");
      // Scroll-into-view does not mean the reader chose to stop following.
      viewport.scrollTop = 47;
      const control = view.getAllByRole("button")[1];
      fireEvent.pointerDown(control);
      for (const resize of resizes) resize();
      expect(viewport.scrollTop).toBe(47);
      if (ending === "outside") fireEvent.pointerUp(document.body);
      else fireEvent[ending](control);
      expect(viewport.scrollTop).toBe(viewport.scrollHeight);
      expect(store.position("controlled")).toBeUndefined();
      // By contrast an already-reading view stays put through a full press.
      fireEvent.wheel(viewport, { deltaY: -653 });
      viewport.scrollTop = 47;
      fireEvent.scroll(viewport);
      fireEvent.pointerDown(control);
      fireEvent.pointerUp(control);
      fireEvent.click(control);
      for (const resize of resizes) resize();
      expect(viewport.scrollTop).toBe(47);
    } finally {
      restore();
    }
  });
}

it("does not tail-follow an authored introduction, and resumes for native history", () => {
  const restore = geometry();
  try {
    const store = new ConversationStore("reader");
    const pages = Array.from({ length: 10 }, (_, i) => entry(`reply-${i}`));
    const view = render(
      <Reader id="controlled" entries={pages} store={store} intro />,
    );
    const viewport = view.container.querySelector<HTMLElement>(".viewport");
    if (!viewport) throw new Error("missing viewport");
    viewport.scrollTop = 17;
    fireEvent.pointerDown(view.getAllByRole("button")[0]);
    fireEvent.click(view.getAllByRole("button")[0]);
    expect(viewport.scrollTop).toBe(17);
    view.rerender(
      <Reader id="controlled" entries={[...pages]} store={store} intro />,
    );
    expect(viewport.scrollTop).toBe(17);
    view.rerender(
      <Reader
        id="controlled"
        entries={[...pages, entry("new")]}
        store={store}
      />,
    );
    expect(viewport.scrollTop).toBe(viewport.scrollHeight);
  } finally {
    restore();
  }
});

for (const { row, offset } of [
  { row: 0, offset: 0 },
  { row: 12, offset: 47 },
]) {
  it(`keeps older-page reply ${row + 1} at viewport offset ${offset} while paging and on return`, () => {
    const restore = geometry();
    try {
      const store = new ConversationStore("reader-paging");
      const tail = Array.from({ length: 25 }, (_, n) =>
        entry(`reply-${n + 26}`),
      );
      const older = Array.from({ length: 25 }, (_, n) =>
        entry(`reply-${n + 1}`),
      );
      const view = render(
        <Reader id="controlled" entries={tail} store={store} />,
      );
      const viewport = view.container.querySelector<HTMLElement>(".viewport");
      if (!viewport) throw new Error("missing viewport");
      fireEvent.wheel(viewport, { deltaY: -2000 });
      viewport.scrollTop = 50;
      fireEvent.scroll(viewport); // capture before the older page joins
      view.rerender(
        <Reader id="controlled" entries={[...older, ...tail]} store={store} />,
      );
      viewport.scrollTop = row * 100 + offset;
      fireEvent.scroll(viewport);
      expect(store.position("controlled")).toEqual({
        key: `reply-${row + 1}`,
        offset: offset ? -offset : 0,
        tail: "reply-50",
      });
      view.unmount(); // Home removes the controlled route entirely
      // A reply arrived while the reader was away; the place still wins.
      const returned = render(
        <Reader
          id="controlled"
          entries={[...older, ...tail, entry("reply-51")]}
          store={store}
        />,
      );
      const feed = returned.container.querySelector<HTMLElement>(".viewport");
      if (!feed) throw new Error("missing viewport");
      expect(feed.scrollTop).toBe(row * 100 + offset);
      expect(feed.dataset.unseen).toBe("1");
      returned.unmount();
    } finally {
      restore();
    }
  });
}

it("lets a reader cancel a paged return without visiting an automatic tail", () => {
  const restore = geometry();
  try {
    const store = new ConversationStore("reader-cancels");
    store.savePosition("controlled", { key: "old-0", offset: 0 });
    const paging = vi
      .spyOn(store, "older")
      .mockReturnValue(new Promise(() => {}));
    const entries = Array.from({ length: 10 }, (_, n) => entry(`recent-${n}`));
    const view = render(
      <Reader id="controlled" entries={entries} next="older" store={store} />,
    );
    const viewport = view.container.querySelector<HTMLElement>(".viewport");
    if (!viewport) throw new Error("missing viewport");
    expect(paging).toHaveBeenCalledOnce();
    fireEvent.keyDown(viewport, { key: "Tab" });
    expect(viewport.hasAttribute("data-positioning-history")).toBe(true);
    fireEvent.wheel(viewport, { deltaY: 150 });
    expect(viewport.hasAttribute("data-positioning-history")).toBe(false);
    expect(viewport.scrollTop).toBe(0);
    viewport.scrollTop = 150; // the browser applies the wheel's default movement
    fireEvent.scroll(viewport);
    view.rerender(
      <Reader
        id="controlled"
        entries={[entry("old-0"), entry("old-1"), ...entries]}
        store={store}
      />,
    );
    expect(viewport.scrollTop).toBe(350);
    expect(store.position("controlled")?.key).toBe("recent-1");
  } finally {
    restore();
  }
});

it.each([
  ["Shift+Space at the end reads upwards", true],
  ["Space at the end goes on following", false],
])("%s", (_, shiftKey) => {
  const resizes: (() => void)[] = [];
  const restore = geometry(resizes);
  try {
    const store = new ConversationStore(`reader-space-${shiftKey}`);
    const pages = Array.from({ length: 10 }, (_, i) => entry(`reply-${i}`));
    const view = render(
      <Reader id="controlled" entries={pages} store={store} />,
    );
    const viewport = view.container.querySelector<HTMLElement>(".viewport");
    if (!viewport) throw new Error("missing viewport");
    viewport.scrollTop = 700;
    fireEvent.keyDown(viewport, { key: " ", shiftKey });
    // The first step of a smooth scroll is still close to the end.
    if (shiftKey) viewport.scrollTop = 690;
    Object.defineProperty(viewport, "scrollHeight", { get: () => 1400 });
    for (const resize of resizes) resize();
    expect(viewport.scrollTop).toBe(shiftKey ? 690 : 1400);
  } finally {
    restore();
  }
});

it.each([
  ["a busy page dispatches the reader's scroll late", 0, false, 47],
  ["the page's own clamp to the end comes first", 0, true, 47],
  [
    "a scroll after the gesture has passed is not the reader's",
    50,
    false,
    1400,
  ],
])("%s", (_, later, clamped, top) => {
  const resizes: (() => void)[] = [];
  const restore = geometry(resizes);
  vi.useFakeTimers();
  try {
    const store = new ConversationStore(`reader-late-${later}-${clamped}`);
    const pages = Array.from({ length: 10 }, (_, i) => entry(`reply-${i}`));
    const view = render(
      <Reader id="controlled" entries={pages} store={store} />,
    );
    const viewport = view.container.querySelector<HTMLElement>(".viewport");
    if (!viewport) throw new Error("missing viewport");
    viewport.scrollTop = 700;
    fireEvent.scroll(viewport);
    fireEvent.wheel(viewport, { deltaY: -400 });
    // The gesture's own time has run out, but no frame has been drawn since.
    vi.advanceTimersByTime(600);
    vi.advanceTimersByTime(later);
    if (clamped) {
      Object.defineProperty(viewport, "scrollHeight", {
        configurable: true,
        get: () => 990,
      });
      viewport.scrollTop = 690;
      fireEvent.scroll(viewport);
    }
    viewport.scrollTop = 47;
    fireEvent.scroll(viewport);
    Object.defineProperty(viewport, "scrollHeight", { get: () => 1400 });
    for (const resize of resizes) resize();
    expect(viewport.scrollTop).toBe(top);
  } finally {
    vi.useRealTimers();
    restore();
  }
});

it("ends a move upwards when the view is taken to latest", () => {
  const resizes: (() => void)[] = [];
  const restore = geometry(resizes);
  try {
    const store = new ConversationStore("reader-to-latest");
    const pages = Array.from({ length: 10 }, (_, i) => entry(`reply-${i}`));
    const view = render(
      <Reader id="controlled" entries={pages} store={store} />,
    );
    const viewport = view.container.querySelector<HTMLElement>(".viewport");
    if (!viewport) throw new Error("missing viewport");
    viewport.scrollTop = 700;
    fireEvent.scroll(viewport);
    fireEvent.wheel(viewport, { deltaY: -400 });
    viewport.scrollTop = 300;
    fireEvent.scroll(viewport);
    viewport.scrollTop = 700; // Jump to latest
    fireEvent.scroll(viewport);
    Object.defineProperty(viewport, "scrollHeight", { get: () => 1400 });
    for (const resize of resizes) resize();
    expect(viewport.scrollTop).toBe(1400);
  } finally {
    restore();
  }
});

it("keeps reading anchors on native messages rather than day separators", () => {
  const restore = geometry();
  try {
    const store = new ConversationStore("reader-days");
    const entries = Array.from({ length: 20 }, (_, n) =>
      entry(`reply-${n + 1}`),
    );
    const view = render(
      <Reader id="controlled" entries={entries} store={store} days />,
    );
    const viewport = view.container.querySelector<HTMLElement>(".viewport");
    if (!viewport) throw new Error("missing viewport");
    fireEvent.wheel(viewport, { deltaY: -1500 });
    viewport.scrollTop = 150;
    fireEvent.scroll(viewport);
    expect(store.position("controlled")).toEqual({
      key: "reply-1",
      offset: -50,
      tail: "reply-20",
    });
    view.unmount();
    const returned = render(
      <Reader id="controlled" entries={entries} store={store} days />,
    );
    expect(
      returned.container.querySelector<HTMLElement>(".viewport")?.scrollTop,
    ).toBe(150);
    returned.unmount();
  } finally {
    restore();
  }
});

it("returns to latest, still following, when the reader left at the end", () => {
  const restore = geometry();
  try {
    const store = new ConversationStore("reader-end");
    const pages = Array.from({ length: 10 }, (_, i) => entry(`reply-${i}`));
    const view = render(
      <Reader id="controlled" entries={pages} store={store} />,
    );
    const viewport = view.container.querySelector<HTMLElement>(".viewport");
    if (!viewport) throw new Error("missing viewport");
    fireEvent.wheel(viewport, { deltaY: -500 });
    viewport.scrollTop = 200; // read mid-history, then back to the end
    fireEvent.scroll(viewport);
    expect(store.position("controlled")?.key).toBe("reply-2");
    fireEvent.wheel(viewport, { deltaY: 500 });
    viewport.scrollTop = viewport.scrollHeight - viewport.clientHeight;
    fireEvent.scroll(viewport);
    expect(store.position("controlled")).toBeUndefined();
    view.unmount();
    const more = [...pages, entry("reply-10")];
    const returned = render(
      <Reader id="controlled" entries={more} store={store} />,
    );
    const feed = returned.container.querySelector<HTMLElement>(".viewport");
    if (!feed) throw new Error("missing viewport");
    expect(feed.scrollTop).toBe(feed.scrollHeight);
    feed.scrollTop = feed.scrollHeight - feed.clientHeight; // a browser clamps
    returned.rerender(
      <Reader
        id="controlled"
        entries={[...more, entry("reply-11")]}
        store={store}
      />,
    );
    expect(feed.scrollTop).toBe(feed.scrollHeight);
    returned.unmount();
  } finally {
    restore();
  }
});

it.each([0, 1000])(
  "keeps the saved row on a clamp but clears it on a deliberate return (wheel age %d ms)",
  (elapsed) => {
    let rowHeight = 100;
    const restore = geometry([], undefined, () => rowHeight);
    const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
    try {
      const store = new ConversationStore("reader-clamp");
      const pages = Array.from({ length: 10 }, (_, i) => entry(`reply-${i}`));
      const view = render(
        <Reader id="controlled" entries={pages} store={store} />,
      );
      const viewport = view.container.querySelector<HTMLElement>(".viewport");
      if (!viewport) throw new Error("missing viewport");
      fireEvent.wheel(viewport, { deltaY: -150 });
      viewport.scrollTop = 550;
      fireEvent.scroll(viewport);
      const place = { key: "reply-5", offset: -50, tail: "reply-9" };
      expect(store.position("controlled")).toEqual(place);

      // Scroll can be delivered before ResizeObserver can repair the shift.
      // The reader can switch away before that observer ever runs.
      now.mockReturnValue(10_000 + elapsed);
      rowHeight = 80;
      viewport.scrollTop = viewport.scrollHeight - viewport.clientHeight;
      expect(viewport.scrollTop).toBe(500);
      fireEvent.scroll(viewport);
      expect(store.position("controlled")).toEqual(place);
      view.unmount();

      const returned = render(
        <Reader id="controlled" entries={pages} store={store} />,
      );
      const feed = returned.container.querySelector<HTMLElement>(".viewport");
      if (!feed) throw new Error("missing returned viewport");
      expect(feed.scrollTop).toBe(450);
      // A slow scrollbar drag still moves down from the anchor. It must
      // resume following even after the initial pointer intent has expired.
      fireEvent.pointerDown(feed);
      now.mockReturnValue(12_000 + elapsed);
      feed.scrollTop = feed.scrollHeight - feed.clientHeight;
      fireEvent.scroll(feed);
      expect(store.position("controlled")).toBeUndefined();
      returned.unmount();
    } finally {
      now.mockRestore();
      restore();
    }
  },
);

it("keeps a reading place across a reload in the same tab, not across identities", () => {
  const store = new ConversationStore("reload-reader");
  store.savePosition("pi:a", { key: "k", offset: -12, tail: "t" });
  store.dispose();
  expect(new ConversationStore("reload-reader").position("pi:a")).toEqual({
    key: "k",
    offset: -12,
    tail: "t",
  });
  expect(
    new ConversationStore("someone-else").position("pi:a"),
  ).toBeUndefined();
  sessionStorage.setItem("nah:reload-reader:place:pi:b", '{"key":1}');
  expect(
    new ConversationStore("reload-reader").position("pi:b"),
  ).toBeUndefined();
});

it("returns to a stored place on a read-only history return", async () => {
  const restore = geometry();
  try {
    const store = new ConversationStore("reader-archive");
    const agent: Agent = {
      agent_id: "pi:readonly",
      workspace_id: "ws",
      history: "readable",
      process: "unknown",
      control: "none",
      title: { display: "Archive" },
      live_tail: [],
    };
    store.view(agent.agent_id, true);
    store.applyPage(agent.agent_id, {
      schema_version: 1,
      agent_id: agent.agent_id,
      native_revision: "r1",
      entries: Array.from({ length: 40 }, (_, n) => entry(`reply-${n + 1}`)),
      older_complete: true,
    });
    const renderArchive = () =>
      render(
        <MemoryRouter>
          <HistoryView
            agent={agent}
            workspaceId="ws"
            workspaceName="Archive"
            onLogin={() => {}}
            store={store}
          />
        </MemoryRouter>,
      );
    const first = renderArchive();
    const viewport = first.container.querySelector<HTMLElement>(
      ".ah-conversation-stream",
    );
    if (!viewport) throw new Error("missing read-only stream");
    await waitFor(() => {
      expect(viewport.querySelectorAll(".ah-feed > li")).toHaveLength(40);
      expect(viewport.hasAttribute("data-positioning-history")).toBe(false);
    });
    fireEvent.wheel(viewport, { deltaY: -100 });
    viewport.scrollTop = 47;
    fireEvent.scroll(viewport);
    expect(store.position(agent.agent_id)).toMatchObject({
      key: "reply-1",
      offset: -47,
    });
    first.unmount();
    const frames: FrameRequestCallback[] = [];
    const frame = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback) => {
        frames.push(callback);
        return frames.length;
      });
    const cancelFrame = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => {});
    const flushFrame = () =>
      act(() => {
        for (const run of frames.splice(0)) run(0);
      });
    try {
      const returned = renderArchive();
      const feed = returned.container.querySelector<HTMLElement>(
        ".ah-conversation-stream",
      );
      if (!feed) throw new Error("missing returned read-only stream");
      // The opening holds the retained transcript for two frames before it
      // commits. Step those frames rather than racing a wall-clock wait.
      expect(feed.querySelectorAll(".ah-feed > li")).toHaveLength(0);
      flushFrame();
      expect(feed.querySelectorAll(".ah-feed > li")).toHaveLength(0);
      flushFrame();
      await waitFor(() => expect(feed.scrollTop).toBe(47));
      expect(store.position(agent.agent_id)).toMatchObject({
        key: "reply-1",
        offset: -47,
      });
      returned.unmount();
    } finally {
      frame.mockRestore();
      cancelFrame.mockRestore();
    }
  } finally {
    restore();
  }
});

it("holds a read-only reader's row when rows finish rendering later", async () => {
  const observations = new Map<
    Element,
    { resize: () => void; hasRows: boolean }
  >();
  const restore = geometry([], observations);
  const laidOut = HTMLElement.prototype.getBoundingClientRect;
  let view: ReturnType<typeof render> | undefined;
  try {
    const store = new ConversationStore("reader-late-render");
    const agent: Agent = {
      agent_id: "pi:late-render",
      workspace_id: "ws",
      history: "readable",
      process: "unknown",
      control: "none",
      title: { display: "Archive" },
      live_tail: [],
    };
    store.view(agent.agent_id, true);
    store.applyPage(agent.agent_id, {
      schema_version: 1,
      agent_id: agent.agent_id,
      native_revision: "r1",
      entries: Array.from({ length: 40 }, (_, n) => entry(`reply-${n + 1}`)),
      older_complete: true,
    });
    view = render(
      <MemoryRouter>
        <HistoryView
          agent={agent}
          workspaceId="ws"
          workspaceName="Archive"
          onLogin={() => {}}
          store={store}
        />
      </MemoryRouter>,
    );
    const viewport = view.container.querySelector<HTMLElement>(
      ".ah-conversation-stream",
    );
    if (!viewport) throw new Error("missing read-only stream");
    // Sample in the opening layout effect of the first commit with rows.
    // Waiting for visible rows can let React flush passive effects first.
    const timeline = viewport.querySelector(
      '[data-testid="conversation-timeline"]',
    );
    if (!timeline) throw new Error("missing timeline");
    let observedInRowCommit: boolean | undefined;
    const toggleAttribute = viewport.toggleAttribute.bind(viewport);
    vi.spyOn(viewport, "toggleAttribute").mockImplementation((name, force) => {
      if (
        observedInRowCommit === undefined &&
        name === "data-positioning-history" &&
        timeline.querySelector(".ah-feed > li")
      ) {
        observedInRowCommit = observations.get(timeline)?.hasRows ?? false;
      }
      return toggleAttribute(name, force);
    });
    await waitFor(() => {
      expect(viewport.querySelectorAll(".ah-feed > li")).toHaveLength(40);
      expect(viewport.hasAttribute("data-positioning-history")).toBe(false);
    });
    expect(observedInRowCommit).toBe(true);
    const resize = observations.get(timeline)?.resize;
    if (!resize) throw new Error("missing transcript resize observer");
    fireEvent.wheel(viewport, { deltaY: -100 });
    viewport.scrollTop = 147;
    fireEvent.scroll(viewport);
    expect(store.position(agent.agent_id)).toMatchObject({
      key: "reply-2",
      offset: -47,
    });
    // The first row grows by 60 px (a lazy renderer replaced its plain
    // words) without any new history entry.
    HTMLElement.prototype.getBoundingClientRect = function () {
      const box = laidOut.call(this);
      const rows = [...document.querySelectorAll(".ah-feed > li")];
      const shift = rows.indexOf(this as HTMLLIElement) > 0 ? 60 : 0;
      return { ...box, top: box.top + shift, bottom: box.bottom + shift };
    };
    resize();
    expect(viewport.scrollTop).toBe(207);
    // A newer scroll whose event has not arrived yet is the reader's own.
    viewport.scrollTop = 400;
    resize();
    expect(viewport.scrollTop).toBe(400);
  } finally {
    view?.unmount();
    HTMLElement.prototype.getBoundingClientRect = laidOut;
    restore();
  }
});

it("does not call the bounded status diagnostic tail a live-stream gap", () => {
  const status = {
    event_loss: true,
    native_history: "present",
    run_active: true,
  } as import("./conversations").Status;
  expect(showMissedEvents(false, status)).toBe(false);
  expect(showMissedEvents(true, status)).toBe(true);
  expect(
    showMissedEvents(false, { ...status, native_history: "missing" }),
  ).toBe(true);
});

it("reports missed events only while a turn is live", () => {
  // A fresh conversation opened after other conversations moved the journal
  // has a truncated tail, but no turn whose events could have been missed.
  const fresh = {
    event_loss: false,
    native_history: "missing",
    state: "starting",
    run_active: false,
  } as import("./conversations").Status;
  expect(showMissedEvents(true, fresh)).toBe(false);
  expect(showMissedEvents(true, { ...fresh, state: "idle" })).toBe(false);
  expect(showMissedEvents(true, { ...fresh, run_active: true })).toBe(true);
});

it("counts new native replies, not tool results, and does not recount older pages", () => {
  const store = new ConversationStore("reader");
  store.savePosition("one", { key: "a", offset: 0 });
  function Counter({ entries }: { entries: HistoryEntry[] }) {
    const reading = useReadingPosition(entries, undefined, "one", store);
    reading.wasAtBottom.current = false; // reader has moved away during this visit
    return <span data-testid="unread">{reading.unseen}</span>;
  }
  const view = render(<Counter entries={[entry("a")]} />);
  const tool: HistoryEntry = { ...entry("tool"), kind: "tool" };
  view.rerender(
    <Counter entries={[entry("a"), tool, entry("b"), entry("c")]} />,
  );
  expect(view.getByTestId("unread").textContent).toBe("2");
  view.rerender(
    <Counter
      entries={[entry("older"), entry("a"), tool, entry("b"), entry("c")]}
    />,
  );
  expect(view.getByTestId("unread").textContent).toBe("2");
});
