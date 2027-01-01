import { expect, it } from "vitest";
import snapshot from "../../../contracts/v1/examples/snapshot.json";
import { parseSnapshot, readSnapshot } from "./snapshot";

it("accepts the exact refused repository in a snapshot's reconnect offer", () => {
  const native_github = {
    state: "connected",
    restricted_orgs: [
      {
        owner: "example-org",
        restriction: "saml",
        reconnect_repository: "example-org/private",
      },
    ],
  };
  const value = {
    ...snapshot,
    auth: { provider: "github", provider_account_id: "42", native_github },
  };
  expect(parseSnapshot(value).auth?.native_github).toEqual(native_github);
  native_github.restricted_orgs[0].reconnect_repository =
    "https://example.invalid";
  expect(() => parseSnapshot(value)).toThrow("invalid snapshot");
});

it("accepts a valid native snapshot beyond the old 1 MiB body limit", async () => {
  const uuid = "11111111-1111-4111-8111-111111111111";
  const observed = "2026-10-15T10:00:00Z";
  const workspaces = Array.from({ length: 2500 }, (_, i) => ({
    workspace_id: `ws_${String(i).padStart(8, "0")}`,
    observation_token: `obs_${String(i).padStart(8, "0")}`,
    name: `project-${i}`,
    display_name: `project-${i}`,
    path: `/synthetic/${"directory/".repeat(12)}project-${i}`,
    kind: "directory",
    visibility: "visible",
    mutation_state: "allowed",
    presence: "present",
    facts: [
      { source: "filesystem", state: "confirmed", observed_at: observed },
    ],
  }));
  const body = JSON.stringify({
    schema_version: 1,
    snapshot_id: uuid,
    captured_at: observed,
    server_instance_id: uuid,
    event_cursor: `ev1:${uuid}:0`,
    user_observation_token: "obs_person",
    write_state: "enabled",
    identity: { web_identity_id: "wid_12345678", display_name: "Alice" },
    sources: [
      { source: "filesystem", state: "confirmed", observed_at: observed },
    ],
    workspaces,
    agents: [],
    operations: [],
    command_ledger: {
      epoch: uuid,
      max_entries: 100,
      max_age_seconds: 60,
      entries: [],
    },
  });
  expect(new TextEncoder().encode(body).byteLength).toBeGreaterThan(
    1024 * 1024,
  );
  const parsed = await readSnapshot(new Response(body));
  expect(parsed.workspaces).toHaveLength(2500);
  expect(parsed.workspaces.at(-1)?.workspace_id).toBe("ws_00002499");
});
