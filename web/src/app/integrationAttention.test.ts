import { describe, expect, it } from "vitest";
import { integrationAttentionAt } from "./integrationAttention";
import {
  type Account,
  connectionRow,
  type IntegrationList,
} from "./integrations";

const now = Date.parse("2026-12-22T00:00:00Z");
const account: Account = {
  provider: "iprally",
  address: "open_habitat_iprally",
  checked_at: new Date(now).toISOString(),
  services: [{ id: "patents", state: "ok" }],
};
const list = (...accounts: Account[]): IntegrationList => ({
  schema_version: 1,
  providers: [],
  accounts,
  skill: "current",
});

describe("account-menu integration attention", () => {
  it("starts exactly fourteen days before a nonrenewing sign-in ends", () => {
    const sign_in = { expires_at: "2027-01-05T00:00:00Z", renews: false };
    expect(integrationAttentionAt(list({ ...account, sign_in }), [])).toBe(now);
    expect(
      integrationAttentionAt(
        list({ ...account, sign_in: { ...sign_in, renews: true } }),
        [],
      ),
    ).toBe(Infinity);
  });

  it("counts observed expiry, but not a sync abort or removed tenant", () => {
    const state = (service: Account["services"][number]) => ({
      ...account,
      services: [service],
    });
    expect(
      integrationAttentionAt(
        list(state({ id: "patents", state: "login_expired" })),
        [],
      ),
    ).toBe(-Infinity);
    expect(
      integrationAttentionAt(
        list(
          state({
            id: "patents",
            state: "login_expired",
            failure: "tenant_removed",
          }),
          state({
            id: "onedrive",
            state: "sync_failed",
            failure: "needs_resync",
          }),
        ),
        [],
      ),
    ).toBe(Infinity);
  });

  it("uses GitLab's UTC expiry date and its explicit expired response", () => {
    expect(
      integrationAttentionAt(list(), [
        {
          connection_id: "gitlab_example",
          api: "ok",
          token: { push: "yes", expires_at: "2027-01-05" },
        },
      ]),
    ).toBe(now);
    expect(
      integrationAttentionAt(list(), [
        { connection_id: "gitlab_example", api: "token_expired" },
      ]),
    ).toBe(-Infinity);
  });
});

it("uses the same escaped fragment as the generated skill, including the tenant", () => {
  expect(
    connectionRow("microsoft", "p+work@example.test", "example-tenant"),
  ).toBe("connection/microsoft/p%2Bwork%40example.test/example-tenant");
});
