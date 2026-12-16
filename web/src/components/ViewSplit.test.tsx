import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ViewSplit } from "./ViewPanel";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("leaves height following to the conversation but anchors content-width reflow", () => {
  let resize: ResizeObserverCallback = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  let rowTop = 20;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const top = this.matches(".ah-feed > li") ? rowTop : 0;
      return { top, bottom: top + 100, width: 440, height: 100 } as DOMRect;
    },
  );
  // A stream under display: none has no boxes.
  let laidOut = true;
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(
    () => (laidOut ? [{}] : []) as unknown as DOMRectList,
  );
  const view = render(
    <ViewSplit
      open={false}
      expanded={false}
      width={440}
      min={300}
      max={640}
      panel={null}
      onResize={() => {}}
      onReset={() => {}}
      onShowConversation={() => {}}
    >
      <section
        data-testid="reading-stream"
        className="ah-conversation-stream"
        style={{ paddingInline: "24px" }}
      >
        <ol className="ah-feed">
          <li>Reading anchor</li>
        </ol>
      </section>
    </ViewSplit>,
  );
  const stream = view.getByTestId("reading-stream");
  if (!stream) throw new Error("Missing conversation stream");
  let contentHeight = 1000;
  Object.defineProperties(stream, {
    scrollHeight: { get: () => contentHeight },
    clientHeight: { value: 400 },
    clientWidth: { get: () => (laidOut ? 440 : 0) },
  });
  const notify = (width: number, height: number, beforeResize?: () => void) =>
    act(() => {
      stream.style.paddingLeft = `${(440 - width) / 2}px`;
      stream.style.paddingRight = stream.style.paddingLeft;
      beforeResize?.();
      resize(
        [
          {
            target: stream,
            contentRect: {
              width,
              height,
              x: 0,
              y: 0,
              top: 0,
              left: 0,
              right: width,
              bottom: height,
              toJSON: () => ({}),
            },
            borderBoxSize: [],
            contentBoxSize: [],
            devicePixelContentBoxSize: [],
          },
        ],
        {} as ResizeObserver,
      );
    });
  stream.dataset.positioningHistory = "";
  notify(392, 400);
  delete stream.dataset.positioningHistory;
  stream.scrollTop = 100;
  fireEvent.scroll(stream);
  // A footer change must not restore a stale anchor over native following.
  rowTop = 50;
  notify(392, 368);
  expect(stream.scrollTop).toBe(100);
  // Padding can change the text width while the border box remains 440px.
  // A scroll notification from that layout must not overwrite the old anchor.
  rowTop = 80;
  notify(412, 368, () => fireEvent.scroll(stream));
  expect(stream.scrollTop).toBe(130);
  // A fitting authored guide is not a tail to pin when narrowing makes it tall.
  const intro = document.createElement("div");
  intro.dataset.readingIntro = "";
  stream.append(intro);
  contentHeight = 300;
  stream.scrollTop = 0;
  rowTop = 0;
  fireEvent.scroll(stream);
  contentHeight = 1000;
  notify(392, 368);
  expect(stream.scrollTop).toBe(0);
  // Ordinary native content still follows its end through the same reflow.
  intro.remove();
  contentHeight = 300;
  fireEvent.scroll(stream);
  contentHeight = 1000;
  notify(412, 368);
  expect(stream.scrollTop).toBe(1000);
  // A panel over the conversation takes the stream out of layout, where it
  // measures as nothing and the browser may drop its offset. A reader's row
  // comes back to its height when the stream is shown at the same width.
  contentHeight = 1000;
  stream.scrollTop = 100;
  rowTop = 80;
  fireEvent.scroll(stream);
  laidOut = false;
  stream.scrollTop = 0;
  fireEvent.scroll(stream);
  notify(0, 0);
  laidOut = true;
  rowTop = 180;
  notify(412, 368);
  expect(stream.scrollTop).toBe(100);
  // And a stream that was at its end is at its end again.
  stream.scrollTop = 600;
  fireEvent.scroll(stream);
  laidOut = false;
  stream.scrollTop = 0;
  notify(0, 0);
  laidOut = true;
  notify(412, 368);
  expect(stream.scrollTop).toBe(1000);
  view.unmount();
});
