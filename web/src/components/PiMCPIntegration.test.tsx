import { render, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import type { Provider } from "../app/integrations";
import { ConnectDialog } from "./Integrations";

const provider: Provider = {
  id: "atlassian",
  available: true,
  login: "pasted_redirect",
  services: ["jira", "confluence"],
  levels: [
    { id: "read", available: true },
    { id: "full", available: true },
  ],
};
const noop = () => {};
it("defaults to a read request and passes an explicit write choice to the login", async () => {
  const onContinue = vi.fn();
  const view = render(
    <ConnectDialog
      provider={provider}
      stage={{ stage: "intro" }}
      onContinue={onContinue}
      onPassword={noop}
      onPaste={noop}
      onFolders={noop}
      onRestart={noop}
      onClose={noop}
    />,
  );
  expect(
    (
      within(view.getByTestId("integration-level-read")).getByRole(
        "radio",
      ) as HTMLInputElement
    ).checked,
  ).toBe(true);
  await userEvent.click(view.getByTestId("integration-level-full"));
  await userEvent.click(view.getByTestId("integration-continue"));
  expect(onContinue).toHaveBeenCalledWith("full");
});
it.each([
  ["atlassian", provider],
  ["trello", { ...provider, id: "trello", services: ["trello"] } as Provider],
] as const)(
  "offers %s's static administrator request on demand during sign-in and after refusal",
  async (id, p) => {
    const user = userEvent.setup();
    const login = {
      schema_version: 1,
      provider: id,
      attempt_id: "20261109T100000.000000001",
    } as const;
    const dialog = (
      stage: React.ComponentProps<typeof ConnectDialog>["stage"],
    ) => (
      <ConnectDialog
        provider={p}
        stage={stage}
        onContinue={noop}
        onPassword={noop}
        onPaste={noop}
        onFolders={noop}
        onRestart={noop}
        onClose={noop}
      />
    );
    const view = render(dialog({ stage: "intro" }));
    expect(view.queryByTestId(`${id}-approval-help`)).toBeNull();
    view.rerender(
      dialog({
        stage: "login",
        view: {
          ...login,
          state: "open_url",
          authorization_url:
            "https://auth.atlassian.com/authorize?state=fixture",
          redirect_prefix: "http://127.0.0.1:45678/callback",
          expires_at: "2099-01-01T00:00:00Z",
        },
      }),
    );
    const show = async () => {
      expect(view.queryByTestId(`${id}-approval-text`)).toBeNull();
      await user.click(view.getByTestId(`${id}-approval-help`));
      return (await view.findByTestId(`${id}-approval-text`)).textContent;
    };
    const request = await show();
    expect(request).toContain(
      id === "atlassian" ? "Confluence" : "mcp.trello.com",
    );
    await user.click(view.getByTestId("integration-provider-link"));
    expect(view.getByTestId("integration-redirect-input")).toBeTruthy();
    expect(await show()).toBe(request);
    view.rerender(
      dialog({
        stage: "login",
        view: { ...login, state: "failed", failure: "permission_refused" },
      }),
    );
    expect(view.getByRole("alert").textContent).toContain(
      p.id === "atlassian" ? "Atlassian" : "Trello",
    );
    expect(await show()).toBe(request);
    await user.click(view.getByTestId(`${id}-copy-request`));
    expect(await navigator.clipboard.readText()).toBe(request);
  },
);
it("says the sign-in page could not be prepared when the host found no authorization step", () => {
  const view = render(
    <ConnectDialog
      provider={provider}
      stage={{
        stage: "login",
        view: {
          schema_version: 1,
          state: "failed",
          provider: "atlassian",
          attempt_id: "20261109T100000.000000001",
          failure: "authorization_unavailable",
        },
      }}
      onContinue={noop}
      onPassword={noop}
      onPaste={noop}
      onFolders={noop}
      onRestart={noop}
      onClose={noop}
    />,
  );
  expect(
    view.getByTestId("integration-authorization-unavailable").textContent,
  ).toMatch(/Atlassian/);
  // The title names the provider without an article that only fits some names.
  expect(document.body.textContent).toMatch(
    /Connect an account: Atlassian|Yhdistä tili: Atlassian/,
  );
  expect(document.body.textContent).not.toMatch(/a Atlassian/);
});
