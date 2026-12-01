import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import type { Account, Provider } from "../app/integrations";
import { AccountCard, ConnectDialog } from "./Integrations";

const provider: Provider = {
  id: "iprally",
  available: true,
  login: "pasted_redirect",
  services: ["patents"],
};
const noop = () => {};
const account = (sign_in?: Account["sign_in"], state = "ok"): Account => ({
  provider: "iprally",
  address: "open_habitat_iprally",
  checked_at: "2026-12-01T09:00:00Z",
  services: [{ id: "patents", state: state as "ok", access: "read" }],
  grant: { granted: ["offline_access"], not_granted: [] },
  sign_in,
});
const card = (a: Account, onSignInAgain = noop) =>
  render(
    <AccountCard
      account={a}
      checking={false}
      onCheck={noop}
      onSignInAgain={onSignInAgain}
      onRemove={noop}
    />,
  );

it("connects without a level choice, says it only searches, and shows IPRally's administrator request", async () => {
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
  expect(view.queryByRole("radiogroup")).toBeNull();
  expect(view.getByTestId("iprally-scope").textContent).toMatch(/IPRally/);
  expect(view.getByTestId("iprally-approval-text").textContent).toContain(
    "https://mcp.iprally.com/mcp",
  );
  await userEvent.click(view.getByTestId("integration-continue"));
  expect(onContinue).toHaveBeenCalledWith(undefined);
});

it("shows until when a renewable access lasts, without asking to sign in", () => {
  const view = card(
    account({ expires_at: "2099-01-01T10:00:00Z", renews: true }),
  );
  const line = view.getByTestId("integration-sign-in");
  expect(line.dataset.renews).toBe("true");
  expect(line.dataset.ended).toBe("false");
  expect(view.queryByTestId("integration-reauth")).toBeNull();
});

it("calls an ended renewable access renewing rather than unknown, and offers to renew it now", async () => {
  const onSignInAgain = vi.fn();
  const view = card(
    account({ expires_at: "2020-01-01T10:00:00Z", renews: true }, "unknown"),
    onSignInAgain,
  );
  expect(view.getByTestId("integration-sign-in").dataset.ended).toBe("true");
  const state = view.getByTestId("integration-service-state");
  expect(state.className).not.toMatch(/warn/);
  expect(state.textContent).not.toMatch(/could not be found|ei saatu/);
  await userEvent.click(view.getByTestId("integration-reauth"));
  expect(onSignInAgain).toHaveBeenCalled();
});

it("leaves an expired sign-in without refresh to the expired state and its sign-in button", () => {
  const view = card(
    account(
      { expires_at: "2020-01-01T10:00:00Z", renews: false },
      "login_expired",
    ),
  );
  expect(view.queryByTestId("integration-sign-in")).toBeNull();
  expect(view.getByTestId("integration-service-state").dataset.state).toBe(
    "login_expired",
  );
  expect(view.getByTestId("integration-reauth")).toBeTruthy();
});
