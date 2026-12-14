import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  draftModelKey,
  useDraftModelChoice,
  writeDraftModelChoice,
} from "./useDraftModelChoice";

const identity = "wid_synthetic_alice";
const workspace = "ws_synthetic_one";
const newDraft = "new-worktree";
const id = "pi:33333333-3333-4333-8333-333333333333";
const choice = {
  provider: "openai",
  model: "gpt-6-nova",
  thinking: "high",
} as const;
const key = draftModelKey(identity, workspace, newDraft);

afterEach(() => sessionStorage.clear());

it("scopes the explicit choice to the draft, workspace and identity", () => {
  const { result, rerender, unmount } = renderHook(useDraftModelChoice, {
    initialProps: key,
  });
  act(() => result.current[1](choice));
  for (const other of [
    draftModelKey(identity, workspace, id),
    draftModelKey(identity, "ws_synthetic_two", newDraft),
    draftModelKey("wid_synthetic_bob", workspace, newDraft),
  ]) {
    rerender(other);
    expect(result.current[0]).toBeUndefined();
  }
  unmount();
  expect(renderHook(() => useDraftModelChoice(key)).result.current[0]).toEqual(
    choice,
  );
});

it("spends the creation choice without copying it as an override on the allocated conversation", () => {
  const { result, rerender } = renderHook(useDraftModelChoice, {
    initialProps: key,
  });
  act(() => result.current[1](choice));
  writeDraftModelChoice(key);
  rerender(draftModelKey(identity, "ws_synthetic_worktree", id));
  expect(result.current[0]).toBeUndefined();
  rerender(key);
  expect(result.current[0]).toBeUndefined();
});
