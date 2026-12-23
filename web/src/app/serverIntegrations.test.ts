import { afterEach, expect, it, vi } from "vitest";
import { readAccess } from "./serverAccess";
import { readIntegrationApps } from "./serverIntegrations";

afterEach(() => vi.restoreAllMocks());

const at = "2026-10-24T12:00:00Z";
// Every written form of who made a change: root on the command line, or the
// administrator's subject from each sign-in source.
const actors = [
  "root",
  "42",
  `local:${"a".repeat(26)}`,
  `oidc:${"0a".repeat(32)}`,
];
const reply = (value: unknown) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(
    async () =>
      new Response(JSON.stringify(value), {
        headers: { "Content-Type": "application/json" },
      }),
  );
const integrations = (actor: string) => ({
  schema_version: 1,
  browser_setup: true,
  apps: [
    {
      provider: "dropbox",
      client_id: "p3n8vq1zt6ka0rw",
      usable: true,
      source: "site_admin",
      actor,
      at,
    },
  ],
  tenants: [
    {
      tenant_id: "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903",
      label: "Client One",
      source: "site_admin",
      actor,
      at,
    },
  ],
});

it.each(actors)("loads integrations saved by %s", async (actor) => {
  reply(integrations(actor));
  expect((await readIntegrationApps()).apps[0].actor).toBe(actor);
});

it("still refuses a malformed actor", async () => {
  reply(integrations("local:someone"));
  await expect(readIntegrationApps()).rejects.toThrow();
});

it.each(actors)(
  "loads the access list with a team listed by %s",
  async (actor) => {
    reply({
      schema_version: 1,
      mode: "allowlist",
      runtime_admission: true,
      teams: [
        {
          org_id: "700",
          org: "example-org",
          slug: "habitat",
          pinned: true,
          actor,
          at,
        },
      ],
      entries: [],
    });
    expect((await readAccess()).teams[0].actor).toBe(actor);
  },
);
