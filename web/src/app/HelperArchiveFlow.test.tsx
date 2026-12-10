import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ArchivedHelpers, useArchiveHelperRead } from "./HelperArchiveFlow";
import { readSpinoffs, type Spinoff, type Spinoffs } from "./spinoffs";

vi.mock("./spinoffs", async (original) => ({
  ...(await original<typeof import("./spinoffs")>()),
  readSpinoffs: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());
const helper: Spinoff = {
  run_id: "01m6r1q934veb852ke10x2r3ac",
  title: "Review",
  state: "unknown",
  summary: "",
  created_at: "",
  branch: "",
  worktree: "",
  source_branch: "main",
  preserved: false,
  resident: {
    name: "reviewer",
    round_state: "waiting",
    rounds: 2,
    landed_round: 2,
  },
};
const reply = (
  availability: Spinoffs["availability"],
  runs: Spinoff[] = [],
): Spinoffs => ({
  schema_version: 1,
  parent_id: "parent",
  availability,
  runs,
  transcripts: [],
});

it("reads several conversations at once and names a complete read's helpers", async () => {
  vi.mocked(readSpinoffs)
    .mockResolvedValueOnce(reply("available", [helper]))
    .mockResolvedValueOnce(reply("available"));
  const { result } = renderHook(() => useArchiveHelperRead("session"));
  let both!: Awaited<ReturnType<typeof result.current>>[];
  await act(async () => {
    both = await Promise.all([result.current("a"), result.current("b")]);
  });
  expect(both[0]).toEqual({ runs: [helper], incomplete: false });
  expect(both[1]).toEqual({ runs: [], incomplete: false });
});

it("answers nothing for a read that belongs to a replaced session", async () => {
  let finish!: (value: Spinoffs) => void;
  vi.mocked(readSpinoffs).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { result, rerender } = renderHook(
    ({ binding }) => useArchiveHelperRead(binding),
    { initialProps: { binding: "one" } },
  );
  let request!: Promise<unknown>;
  act(() => {
    request = result.current("parent");
  });
  const signal = vi.mocked(readSpinoffs).mock.calls[0][2];
  rerender({ binding: "two" });
  expect(signal.aborted).toBe(true);
  await act(async () => {
    finish(reply("available", [helper]));
    expect(await request).toBeUndefined();
  });
});

it("a failed or partial read is incomplete only when helpers may exist", async () => {
  const { result } = renderHook(() => useArchiveHelperRead("session"));
  const read = async (
    value: Spinoffs | "error",
    runsKnown?: boolean,
  ): Promise<unknown> => {
    if (value === "error")
      vi.mocked(readSpinoffs).mockRejectedValueOnce(new Error("unavailable"));
    else vi.mocked(readSpinoffs).mockResolvedValueOnce(value);
    let out: unknown;
    await act(async () => {
      out = await result.current("parent", runsKnown);
    });
    return out;
  };
  expect(await read("error")).toEqual({ runs: [], incomplete: false });
  expect(await read("error", true)).toEqual({ runs: [], incomplete: true });
  expect(await read(reply("partial"))).toEqual({ runs: [], incomplete: false });
  expect(await read(reply("partial", [helper]))).toEqual({
    runs: [helper],
    incomplete: true,
  });
});

it("keeps partial rows and reads branch details only when opened", async () => {
  vi.mocked(readSpinoffs)
    .mockResolvedValueOnce(reply("partial", [helper]))
    .mockResolvedValueOnce(
      reply("available", [
        { ...helper, branch: "wt/review", worktree: "/synthetic/review" },
      ]),
    );
  render(<ArchivedHelpers agent="parent" />);
  await waitFor(() =>
    expect(screen.getAllByTestId("helper-archive-row")).toHaveLength(1),
  );
  expect(screen.getByRole("status")).toBeTruthy();
  expect(readSpinoffs).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByTestId("helper-archive-branch"));
  await waitFor(() =>
    expect(screen.getByTestId("helper-branch-name").textContent).toBe(
      "wt/review",
    ),
  );
  expect(vi.mocked(readSpinoffs).mock.calls[1][1]).toBe(helper.run_id);
});
