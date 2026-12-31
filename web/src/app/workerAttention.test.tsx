import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { AgentNavModel } from "../components/Navigation";
import { WorkerAttentionNotice } from "./workerAttention";

const worker: AgentNavModel = {
  agentId: "pi:paper-studio",
  href: "/workspaces/paper-studio",
  title: "Paper studio",
  activityLabel: "Waiting",
  controlLabel: "Writable",
  selected: true,
  workerAttention: {
    key: "fixture:question-1",
    title: "Paper packager",
    kind: "question",
    others: 0,
  },
};
const notice = () => screen.queryByTestId("worker-attention-notice");
const view = (row: AgentNavModel) => (
  <WorkerAttentionNotice connected identity="fixture" rows={[row]} />
);

afterEach(() => {
  localStorage.removeItem("nah:fixture:worker-notices");
  vi.restoreAllMocks();
});

it("does not cover the open conversation, and tells the same episode only once", () => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const { rerender, unmount } = render(view(worker));
  expect(notice()).toBeNull();
  rerender(view({ ...worker, selected: false }));
  expect(notice()).not.toBeNull();
  rerender(view(worker));
  expect(notice()).toBeNull();
  unmount();
  render(view({ ...worker, selected: false }));
  expect(notice()).toBeNull();
});

it("can tell a waiting conversation in a hidden tab", () => {
  const visibility = vi
    .spyOn(document, "visibilityState", "get")
    .mockReturnValue("visible");
  render(view(worker));
  expect(notice()).toBeNull();
  act(() => {
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(notice()).not.toBeNull();
});
