import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { StartGoal } from "./composerReads";
import { guideOwner, setGuide } from "./goalGuide";
import { panelKey, patchPanel } from "./panelMemory";
import { GuideHeaderControl, ViewHost } from "./ViewHost";

it("offers a recovered guided goal but no toggle for a recovered guide-free goal", () => {
  const goal: StartGoal = {
    title: "Continue",
    prompt: "Continue the work.",
    when: "After a pause",
    what: "Progress",
    steps: ["Continue"],
  };
  // No in-tab selection: these props are what native history recovery supplies.
  const recovered = (value: StartGoal) => (
    <ViewHost>
      <GuideHeaderControl owner="recovered-goal" goal={value} page="Example" />
    </ViewHost>
  );
  const view = render(recovered(goal));
  expect(view.getByTestId("guide-toggle")).toBeTruthy();
  view.rerender(
    recovered({ title: goal.title, prompt: goal.prompt, guide: "none" }),
  );
  expect(view.queryByTestId("guide-toggle")).toBeNull();
  expect(view.queryByTestId("guide-panel")).toBeNull();
});

it("restores the saved guide from the authored page once the workspace is known", async () => {
  const identity = "guide-test";
  const scope = "pi:example";
  const owner = guideOwner(identity, scope);
  const key = panelKey(identity, scope);
  const goal = {
    title: "Check the draft",
    prompt: "Check the draft.",
    when: "Before sharing",
    what: "A checked draft",
    steps: ["Read the draft"],
  };
  patchPanel(key, { selection: { kind: "guide", title: goal.title } });
  const pagePath = "/api/v1/workspaces/start_page?workspace_id=ws_example";
  const fetch = vi.fn(async (url: string) =>
    url === pagePath
      ? Response.json({
          schema_version: 1,
          start_page: {
            title: "Example",
            body: "Choose a goal.",
            goals: [goal],
          },
        })
      : new Response(null, { status: 404 }),
  );
  vi.stubGlobal("fetch", fetch);
  const host = (workspaceId?: string) => (
    <ViewHost
      identity={identity}
      scope={scope}
      csrf="csrf"
      guideWorkspaceId={workspaceId}
    >
      <GuideHeaderControl owner={owner} goal={goal} page="Example" />
    </ViewHost>
  );
  const view = render(host());
  try {
    expect(view.queryByTestId("guide-panel")).toBeNull();
    view.rerender(host("ws_example"));
    expect((await view.findByTestId("guide-panel")).textContent).toContain(
      "Read the draft",
    );
    expect(fetch.mock.calls.map(([url]) => url)).toContain(pagePath);
    expect(fetch.mock.calls.map(([url]) => url)).not.toContain(
      "/api/v1/conversations/example/commands",
    );
  } finally {
    view.unmount();
    setGuide(owner, undefined);
    patchPanel(key, { selection: undefined });
    vi.unstubAllGlobals();
  }
});
