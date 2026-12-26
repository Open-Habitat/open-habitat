import { fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import type { AgentNavModel } from "./Navigation";
import { PhoneWaitingRow } from "./PhoneWaitingRow";

const row = {
  agentId: "pi:11111111-1111-4111-8111-111111111111",
  href: "/workspaces/ws_example123?conversation=pi:11111111-1111-4111-8111-111111111111",
  title: "Kysymys odottaa",
  activityLabel: "Odottaa sinua",
  controlLabel: "",
  workspaceName: "aurinkokello",
} as AgentNavModel;

it("says how many wait and opens their list only when pressed", () => {
  const view = render(
    <MemoryRouter>
      <PhoneWaitingRow waiting={[row]} />
    </MemoryRouter>,
  );
  const toggle = view.getByTestId("phone-waiting-toggle");
  expect(toggle.textContent).toBe("1 odottaa sinua");
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(view.queryByTestId("phone-waiting-list")).toBeNull();
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  const list = view.getByTestId("phone-waiting-list");
  expect(list.textContent).toContain(row.title);
  expect(list.textContent).toContain("aurinkokello");
  expect(list.querySelector("a")?.getAttribute("href")).toBe(row.href);
});

it("renders nothing when nobody waits", () => {
  const view = render(
    <MemoryRouter>
      <PhoneWaitingRow waiting={[]} />
    </MemoryRouter>,
  );
  expect(view.queryByTestId("phone-waiting")).toBeNull();
});
