import { act, fireEvent, render, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PiToolUse, toolDuration } from "./PiBlocks";

it.each([
  [0, "0:00"],
  [4, "0:04"],
  [59, "0:59"],
  [60, "1:00"],
  [102, "1:42"],
  [3599, "59:59"],
  [3600, "1:00:00"],
  [3665, "1:01:05"],
  [90000, "25:00:00"],
])("formats %i seconds as %s", (seconds, label) => {
  expect(toolDuration(seconds)).toBe(label);
});

it("updates the clock without reannouncing it, then announces the result", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(4000);
    const view = render(
      <PiToolUse name="bash" state="running" timing={{ startedAt: 0 }} />,
    );
    const clock = view.getByTestId("tool-elapsed");
    const announcement = view.getByTestId("tool-announcement");
    const running = announcement.textContent;
    expect(running).toBeTruthy();
    expect(announcement.getAttribute("aria-live")).toBe("polite");
    act(() => vi.advanceTimersByTime(3000));
    expect(clock.getAttribute("datetime")).toBe("PT7S");
    expect(announcement.textContent).toBe(running);
    // Native history can show the result before the journal supplies its end.
    view.rerender(
      <PiToolUse name="bash" state="succeeded" timing={{ startedAt: 0 }} />,
    );
    expect(view.queryByTestId("tool-elapsed")).toBeNull();
    expect(announcement.textContent).toBe("");
    view.rerender(
      <PiToolUse
        name="bash"
        state="succeeded"
        timing={{ startedAt: 0, finishedAt: 5800 }}
      />,
    );
    const finished = view.getByTestId("tool-elapsed");
    expect(finished.getAttribute("datetime")).toBe("PT5S");
    expect(announcement.textContent).toBeTruthy();
    expect(announcement.textContent).not.toBe(running);
    act(() => vi.advanceTimersByTime(3000));
    expect(finished.getAttribute("datetime")).toBe("PT5S");
  } finally {
    vi.useRealTimers();
  }
});

it("keeps the failed status and output without a duplicate notice", () => {
  const view = render(
    <PiToolUse name="bash" state="failed">
      <pre>Permission denied</pre>
    </PiToolUse>,
  );
  expect(view.getByRole("button")).toBeTruthy();
  expect(view.queryByText("Permission denied")).toBeNull();
  fireEvent.click(view.getByRole("button"));
  expect(view.getByText("Permission denied")).toBeTruthy();
});

it("starts loaded bash closed and live bash open, retaining a person's toggle", () => {
  const choices = new Map<string, boolean>();
  const expansion = {
    get: () => choices.get("call"),
    set: (value: boolean) => {
      choices.set("call", value);
    },
  };
  const loaded = render(
    <PiToolUse name="bash" state="succeeded" expansion={expansion}>
      <p>Output</p>
    </PiToolUse>,
  );
  expect(loaded.queryByText("Output")).toBeNull();
  fireEvent.click(within(loaded.container).getByRole("button"));
  expect(loaded.getByText("Output")).toBeTruthy();
  loaded.unmount();
  const returned = render(
    <PiToolUse name="bash" state="succeeded" expansion={expansion}>
      <p>Output</p>
    </PiToolUse>,
  );
  expect(returned.getByText("Output")).toBeTruthy();
  returned.unmount();
  const live = render(
    <PiToolUse name="bash" state="running">
      <p>Live output</p>
    </PiToolUse>,
  );
  expect(live.getByText("Live output")).toBeTruthy();
  live.unmount();
  const liveChoice = new Map<string, boolean>();
  const carried = {
    get: () => liveChoice.get("call"),
    set: (value: boolean) => {
      liveChoice.set("call", value);
    },
  };
  const arriving = render(
    <PiToolUse name="bash" state="running" expansion={carried}>
      <p>Running</p>
    </PiToolUse>,
  );
  expect(arriving.getByText("Running")).toBeTruthy();
  arriving.unmount();
  const saved = render(
    <PiToolUse name="bash" state="succeeded" expansion={carried}>
      <p>Saved</p>
    </PiToolUse>,
  );
  expect(saved.queryByText("Saved")).toBeNull();
  fireEvent.click(within(saved.container).getByRole("button"));
  expect(saved.getByText("Saved")).toBeTruthy();
});

it("closes a streaming block on completion unless the reader chose to open it", () => {
  const view = render(
    <PiToolUse name="bash" state="running">
      <p>Running output</p>
    </PiToolUse>,
  );
  expect(view.getByText("Running output")).toBeTruthy();
  view.rerender(
    <PiToolUse name="bash" state="succeeded">
      <p>Saved output</p>
    </PiToolUse>,
  );
  expect(view.queryByText("Saved output")).toBeNull();
  fireEvent.click(view.getByRole("button"));
  view.rerender(
    <PiToolUse name="bash" state="succeeded">
      <p>Saved output</p>
    </PiToolUse>,
  );
  expect(view.getByText("Saved output")).toBeTruthy();
});
