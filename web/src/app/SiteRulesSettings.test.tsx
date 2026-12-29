import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { landedExperimentalFeatures } from "./accountPreferences";
import { SiteRulesSettings } from "./SiteRulesSettings";

afterEach(() => vi.restoreAllMocks());

const refuse = (status: number, code: string) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ schema_version: 1, error: { code, message: "x" } }),
          { status, headers: { "Content-Type": "application/json" } },
        ),
    );

const id = "local:abcdefghijklmnopqrstuvwxyz";
const rule = {
  for: "everyone",
  id: "scheduled_runs",
  value: 5,
  source: "browser",
  locked: false,
  available: true,
  allowed: { min: 0, max: 100 },
  enforcement: "habitat_only",
  by: id,
  at: "2026-01-02T03:04:05Z",
};
const fixed = (id: string, value: unknown, allowed: object) => ({
  for: "everyone",
  id,
  value,
  source: "default",
  locked: false,
  available: true,
  allowed,
  enforcement: "habitat_only",
});
const allRules = (first: object) => [
  first,
  fixed("editor.extensions", "gallery", { choices: ["gallery", "builtin"] }),
  fixed("editor", true, { choices: [true, false] }),
  fixed("read_page", true, { choices: [true, false] }),
  fixed("own_machines", true, { choices: [true, false] }),
  fixed("server_history", true, { choices: [true, false] }),
  fixed("server_browser", "full", { choices: ["full", "nosave", "off"] }),
  fixed("public_links", 30, { min: 0, max: 365 }),
  fixed("file_offers.max_bytes", 536870912, { choices: [536870912] }),
  fixed("ai.providers", "all", {
    routes: [{ id: "openai", payment: "api_key" }],
  }),
  fixed("ai.own_keys", true, { choices: [true, false] }),
  fixed("mail_accounts", true, { choices: [true, false] }),
  fixed("microsoft.max_level", "full", {
    choices: ["full", "nosend", "drafts", "read", "off"],
  }),
  fixed("google.max_level", "full", { choices: ["full", "read", "off"] }),
  fixed("dropbox.max_level", "full", {
    choices: ["full", "read", "app_folder", "off"],
  }),
  fixed("shared_conversations", "full", { choices: ["full", "talk", "off"] }),
  fixed("experiments", "all", { members: [] }),
];
const accessList = (entries: object[]) => ({
  schema_version: 1,
  mode: "allowlist",
  runtime_admission: true,
  teams: [],
  entries,
});
it("uses different full-access labels for the browser and shared conversations", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const body = String(input).endsWith("/site-rules")
      ? { schema_version: 1, revision: "2", rows: allRules(rule) }
      : accessList([]);
    return Response.json(body);
  });
  render(<SiteRulesSettings csrf="csrf" />, { wrapper: MemoryRouter });
  const browser = await screen.findByTestId("rule-server-browser");
  expect(within(browser).getByText("Tavallinen käyttö")).toBeTruthy();
  expect(
    within(screen.getByTestId("rule-shared")).getByText(
      "Täydet oikeudet sallittu",
    ),
  ).toBeTruthy();
});

const person = (extra: object) => ({
  source: "none",
  state: "joined",
  administrator: true,
  denied: false,
  ...extra,
});

it.each([
  {
    people: [person({ id, display_name: "Robin Example", username: "robin" })],
    shown: "Robin Example",
    hidden: id,
  },
  {
    people: [
      person({ id, display_name: "Robin Example", username: "robin" }),
      person({ id: "42", display_name: "Robin Example", username: "robin2" }),
    ],
    shown: "Robin Example (robin)",
    hidden: id,
  },
  // Someone the server no longer knows is still not anybody else.
  { people: [], shown: id, hidden: "Robin" },
])("names the last editor as $shown", async ({ people, shown, hidden }) => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    const body = url.endsWith("/site-rules")
      ? { schema_version: 1, revision: "2", rows: allRules(rule) }
      : url.endsWith("/access")
        ? accessList(people)
        : {};
    return new Response(JSON.stringify(body), {
      status: "schema_version" in body ? 200 : 404,
      headers: { "Content-Type": "application/json" },
    });
  });
  render(<SiteRulesSettings csrf="csrf" />, { wrapper: MemoryRouter });
  const row = await screen.findByTestId("rule-schedules");
  await waitFor(() => expect(row.textContent).toContain(shown));
  if (people.length) expect(row.textContent).not.toContain(hidden);
});

it("hides withheld experiments from the rule's choices", async () => {
  vi.spyOn(landedExperimentalFeatures, "has").mockImplementation(
    (id) => id === "microsoft-folder-pin",
  );
  const rules = allRules(rule).map((entry) =>
    (entry as { id?: string }).id === "experiments"
      ? {
          ...entry,
          value: ["microsoft-folder-pin", "side-answer"],
          allowed: {
            members: ["microsoft-folder-pin", "side-answer"],
          },
        }
      : entry,
  );
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    const body = url.endsWith("/site-rules")
      ? { schema_version: 1, revision: "2", rows: rules }
      : url.endsWith("/access")
        ? accessList([])
        : {};
    return new Response(JSON.stringify(body), {
      status: "schema_version" in body ? 200 : 404,
      headers: { "Content-Type": "application/json" },
    });
  });
  render(<SiteRulesSettings csrf="csrf" />, { wrapper: MemoryRouter });
  const row = await screen.findByTestId("rule-experiments");
  expect(
    await within(row).findByTestId("rule-route-microsoft-folder-pin"),
  ).toBeTruthy();
  expect(within(row).queryByTestId("rule-route-side-answer")).toBeNull();
});

it("names host apply while an upgraded server's rules wait for it", async () => {
  refuse(409, "site_rules_apply_required");
  render(<SiteRulesSettings csrf="csrf" />, { wrapper: MemoryRouter });
  const notice = await screen.findByTestId("rules-apply-required");
  expect(notice.textContent).toContain(
    "host apply --site /etc/open-habitat/site.json --dry-run",
  );
  expect(screen.getByTestId("rules-reload")).toBeTruthy();
});

it("suggests no command for rules that cannot be read", async () => {
  refuse(503, "site_rules_unavailable");
  render(<SiteRulesSettings csrf="csrf" />, { wrapper: MemoryRouter });
  expect(await screen.findByTestId("rules-reload")).toBeTruthy();
  expect(screen.queryByTestId("rules-apply-required")).toBeNull();
});
