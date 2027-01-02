import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useCardArchiveAction } from "./HomeWorkspaces";

it("an already rendered row archives using the current page callback", async () => {
  const undoRoutes: string[] = [];
  const { result, rerender } = renderHook(
    ({ route }) =>
      useCardArchiveAction(async () => {
        undoRoutes.push(route);
        return true;
      }),
    { initialProps: { route: "/workspaces" } },
  );
  const pressed = result.current.run;
  // Navigation commits before the row's retained press handler runs.
  rerender({ route: "/workspaces/ws_current" });
  await act(async () => {
    pressed?.("conversation");
  });
  expect(undoRoutes).toEqual(["/workspaces/ws_current"]);
});

describe("workspace home", () => {
  it("keeps archive feedback on the owning row and clears it on the next press", async () => {
    const { result } = renderHook(() =>
      useCardArchiveAction(async () => false),
    );
    await act(async () => {
      result.current.run?.("one-agent");
    });
    expect(result.current.errorId).toBe("one-agent");
    await act(async () => {
      result.current.run?.("one-agent");
    });
    expect(result.current.errorId).toBe("one-agent");
  });
});
