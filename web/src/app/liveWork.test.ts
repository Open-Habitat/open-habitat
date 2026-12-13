import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  latestOutput,
  latestThought,
  silenceSeconds,
  useLiveWork,
} from "./liveWork";

afterEach(() => vi.useRealTimers());

it("keeps the previous sentence until the new one has substance", () => {
  expect(latestThought("  \n")).toBeUndefined();
  expect(latestThought("I checked the logs. Next")).toBe("I checked the logs.");
  expect(latestThought("I checked the logs. No.")).toBe("No.");
  expect(
    latestThought("I checked the logs.\n**Now I can run** `npm test`."),
  ).toBe("Now I can run npm test.");
});

it("keeps the last visible terminal line, not colors, OSC metadata or progress padding", () => {
  const esc = String.fromCharCode(27);
  const bell = String.fromCharCode(7);
  expect(
    latestOutput(
      `Old line\r\n0%\r${esc}[1;32m█████████████${esc}[0m   81%\r\n   \n`,
    ),
  ).toBe("███… 81%");
  expect(
    latestOutput(
      `${esc}]8;;https://example.test${bell}build${esc}]8;;${esc}\\\tpassed\n${esc}[K`,
    ),
  ).toBe("build passed");
  expect(latestOutput(`${esc}[?25l\r\n`)).toBeUndefined();
});

it("counts silence from the latest output or start and waits five full seconds", () => {
  expect(silenceSeconds(10_000, 14_999)).toBeUndefined();
  expect(silenceSeconds(10_000, 15_000)).toBe(5);
  expect(silenceSeconds(10_000, 45_992)).toBe(35);
  expect(silenceSeconds(44_000, 45_992)).toBeUndefined();
  expect(silenceSeconds(50_000, 45_992)).toBeUndefined();
});

type Input = {
  scope: string | undefined;
  phase: Parameters<typeof useLiveWork>[1];
};
const thinking: Input["phase"] = {
  key: "thought",
  activity: "thinking",
  preview: { kind: "thinking", sentence: "Check the workspace." },
};
const bash: Input["phase"] = {
  key: "tool:build",
  activity: "bash",
  preview: {
    kind: "command",
    name: "bash",
    command: "build",
    silenceSince: 12,
  },
};
const replying: Input["phase"] = {
  key: "answer",
  activity: "replying",
  replying: true,
};

it("passes only stable phases to both rows and keeps the accepted preview through the answer", () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(
    ({ scope, phase }: Input) => useLiveWork(scope, phase),
    { initialProps: { scope: "turn", phase: thinking } as Input },
  );
  const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  tick(800);
  expect(result.current).toEqual({
    activity: "thinking",
    preview: thinking.preview,
  });

  rerender({ scope: "turn", phase: bash });
  tick(700);
  rerender({ scope: "turn", phase: thinking });
  tick(800);
  expect(result.current.activity).toBe("thinking");
  expect(result.current.preview).toEqual(thinking.preview);

  rerender({ scope: "turn", phase: bash });
  tick(799);
  expect(result.current.activity).toBe("thinking");
  tick(1);
  expect(result.current).toEqual({ activity: "bash", preview: bash.preview });

  const output = {
    kind: "output",
    line: "build complete",
    silenceSince: 99,
  } as const;
  rerender({ scope: "turn", phase: { ...bash, preview: output } });
  expect(result.current.preview).toEqual(output);
  rerender({ scope: "turn", phase: replying });
  expect(result.current.activity).toBe("bash");
  tick(800);
  expect(result.current).toEqual({
    activity: "replying",
    preview: {
      kind: "output",
      line: "build complete",
      silenceSince: undefined,
    },
  });
  rerender({ scope: undefined, phase: replying });
  expect(result.current).toEqual({ activity: undefined, preview: undefined });
  rerender({ scope: "next-turn", phase: replying });
  tick(800);
  expect(result.current.preview).toEqual({ kind: "empty" });
});

it("does not flash a tool first seen less than 800 ms before it ends", () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(
    ({ scope, phase }: Input) => useLiveWork(scope, phase),
    { initialProps: { scope: "turn", phase: bash } as Input },
  );
  act(() => vi.advanceTimersByTime(799));
  expect(result.current.activity).toBeUndefined();
  expect(result.current.preview).toBeUndefined();
  rerender({ scope: "turn", phase: replying });
  act(() => vi.advanceTimersByTime(800));
  expect(result.current).toEqual({
    activity: "replying",
    preview: { kind: "empty" },
  });
});
