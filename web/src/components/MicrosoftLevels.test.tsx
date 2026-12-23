import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { Provider, ProviderId } from "../app/integrations";
import type {
  AnySection,
  AppChange,
  IntegrationApp,
  IntegrationApps,
} from "../app/serverIntegrations";
import { ServerIntegrations } from "./ServerIntegrations";

// Microsoft 365's four levels on Palvelinintegraatiot: one row, the
// comparison table behind Mitä tasot sallivat, and one guided setup that
// skips the levels root's file already has.

const tenant = "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903";
const fullID = "5b7e0d3a-91c2-4f68-a4d1-2c9e8f60b7a3";
const readID = "11111111-2222-4333-8444-555555555555";
const nosendID = "22222222-3333-4444-8555-666666666666";
const draftsID = "33333333-4444-4555-8666-777777777777";

const provider = (id: ProviderId, available: boolean): Provider => ({
  id,
  available,
  login: "device_code",
  services: ["mail"],
  ...(available ? {} : { unavailable_reason: "app_credentials_required" }),
});
const section = (
  provider: AnySection,
  client_id: string,
  extra: Partial<IntegrationApp> = {},
): IntegrationApp => ({
  provider,
  client_id,
  tenant_id: tenant,
  usable: true,
  source: "site_admin",
  actor: "42",
  at: "2026-11-07T14:12:00Z",
  ...extra,
});
// Jari's situation: the full level set by clicking, the read level written
// by root, two levels missing.
const two: IntegrationApps = {
  schema_version: 1,
  browser_setup: true,
  tenants: [],
  apps: [
    section("microsoft", fullID),
    section("microsoft_read", readID, {
      source: "operator",
      actor: undefined,
      at: undefined,
    }),
  ],
};
const none: IntegrationApps = { ...two, apps: [] };

function setup(
  apps: IntegrationApps,
  reply: (s: AnySection) => AppChange = (s) => ({
    kind: "changed",
    view: { ...apps, apps: [...apps.apps, section(s, nosendID)] },
  }),
  props: Partial<Parameters<typeof ServerIntegrations>[0]> = {},
) {
  const calls = {
    onSave: vi.fn(async (s: AnySection) => reply(s)),
    onRemove: vi.fn(),
    onRefresh: vi.fn(),
  };
  const view = render(
    <ServerIntegrations
      providers={[
        provider("google", true),
        provider("microsoft", apps.apps.length > 0),
        provider("dropbox", true),
      ]}
      apps={apps}
      names={{ "42": "@kaisa-admin" }}
      onboardingHref="/settings/onboarding"
      {...calls}
      {...props}
    />,
  );
  return { calls, view };
}
const dialog = () => screen.getByTestId("ml-dialog");
const d = () => within(dialog());
const type = (testId: string, value: string) =>
  fireEvent.change(screen.getByTestId(testId), { target: { value } });
const cell = (table: HTMLElement, row: string, level: string) => {
  const r = within(table)
    .getAllByRole("row")
    .find((x) => x.querySelector("th")?.textContent?.startsWith(row));
  const cols = [...table.querySelectorAll("thead th")];
  const i = cols.findIndex(
    (c) => (c as HTMLElement).dataset.testid === `ml-col-${level}`,
  );
  return r?.children[i]?.getAttribute("data-on");
};

it("keeps Microsoft's four levels in one row, with the levels' count on its Levels button", () => {
  setup(two);
  // No row of its own for a level: they are all in Microsoft's.
  expect(
    screen
      .getAllByTestId(/^si-row-/)
      .map((r) => r.dataset.testid)
      .filter((t) => t?.startsWith("si-row-microsoft")),
  ).toEqual(["si-row-microsoft"]);
  const row = screen.getByTestId("si-row-microsoft");
  // The row names what is stored; the Levels button still counts levels,
  // not applications, and opens the comparison and setup.
  const saved = within(row).getByTestId("si-microsoft-saved");
  expect(saved.textContent).toContain(
    "Täysi (oma organisaatio), Vain luku (oma organisaatio)",
  );
  expect(saved.textContent).toContain("0 organisaatiota listalla");
  expect(within(row).queryByTestId("si-levels-note")).toBeNull();
  expect(within(row).queryByTestId("si-levels-microsoft")).toBeNull();
  expect(within(row).getByTestId("si-status-microsoft").textContent).toContain(
    "2/4 tasoa tarjolla",
  );
  const levels = within(row).getByTestId("si-setup-microsoft");
  expect(levels.dataset.count).toBe("2/4");
  expect(levels.className).toContain("ah-button-secondary");
  expect(within(row).getByTestId("si-orgs-microsoft").dataset.count).toBe("1");
  // What each level allows is in the Levels dialog's table.
  fireEvent.click(levels);
  const table = d().getByTestId("ml-table");
  // Everything but sending: drafts, no sending, calendars and files changed.
  expect(cell(table, "Lähettää", "nosend")).toBe("no");
  expect(cell(table, "Lähettää", "full")).toBe("yes");
  expect(cell(table, "Järjestelee", "nosend")).toBe("yes");
  expect(cell(table, "Muokkaa tapahtumia", "nosend")).toBe("yes");
  expect(cell(table, "Muokkaa tapahtumia", "drafts")).toBe("no");
  expect(cell(table, "Muokkaa ja voi jakaa", "nosend")).toBe("yes");
  // Teams sending goes with mail sending: only the full level sends.
  expect(cell(table, "Lähettää viestejä", "full")).toBe("yes");
  for (const l of ["nosend", "drafts", "read"])
    expect(cell(table, "Lähettää viestejä", l)).toBe("no");
});

it("reports consent for listed organisations served by a saved shared app, not for own apps or unusable sections", () => {
  const ownReadTenant = "00000000-0000-4000-8000-000000000001";
  const sharedReadTenant = "00000000-0000-4000-8000-000000000002";
  setup({
    ...two,
    apps: [
      section("microsoft_shared_read", readID),
      section("microsoft_read", fullID, { tenant_id: ownReadTenant }),
      section("microsoft_shared_drafts", draftsID, { usable: false }),
    ],
    tenants: [
      {
        tenant_id: tenant.toUpperCase(),
        label: "Example Owner",
        source: "operator",
      },
      {
        tenant_id: ownReadTenant,
        label: "Example Own App",
        source: "operator",
      },
      {
        tenant_id: sharedReadTenant,
        label: "Example Shared App",
        source: "operator",
      },
    ],
  });
  const line = screen.getByTestId("si-microsoft-saved").textContent;
  expect(line).toContain(
    "Vain luku (oma organisaatio + useita organisaatioita)",
  );
  expect(line).toContain(
    "Pääkäyttäjän hyväksyntä tarvitaan: Example Shared App.",
  );
  expect(line).not.toContain("Example Own App");
  expect(line).not.toContain("Oma organisaatio puuttuu");
  expect(line).not.toContain("Luonnokset");
});

it("keeps the other providers' tables behind Mitä tasot sallivat", () => {
  setup(two);
  expect(screen.queryByTestId("si-table-dropbox")).toBeNull();
  fireEvent.click(screen.getByTestId("si-levels-dropbox"));
  expect(
    screen.getByTestId("si-table-dropbox").querySelectorAll("thead th"),
  ).toHaveLength(4);
});

it("starts from the table, the set levels skipped and the missing ones ticked", () => {
  setup(two);
  fireEvent.click(screen.getByTestId("si-setup-microsoft"));
  expect(dialog().dataset.page).toBe("start");
  expect(d().getByTestId("ml-set-full")).toBeTruthy();
  expect(d().getByTestId("ml-set-read")).toBeTruthy();
  expect(d().queryByTestId("ml-pick-full")).toBeNull();
  // Where the guide knows them from: who and when, or root.
  expect(d().getByTestId("ml-known-full").textContent).toContain(
    "@kaisa-admin",
  );
  expect(d().getByTestId("ml-known-read").textContent).toContain(
    "asetettu palvelimella",
  );
  expect(d().getByTestId("ml-begin").textContent).toBe("Aloita: 2 tasoa");
  fireEvent.click(
    within(d().getByTestId("ml-pick-drafts")).getByRole("checkbox"),
  );
  expect(d().getByTestId("ml-begin").textContent).toBe("Aloita: 1 taso");
  fireEvent.click(
    within(d().getByTestId("ml-pick-nosend")).getByRole("checkbox"),
  );
  expect(d().getByTestId("ml-begin").textContent).toBe("Valitse taso");
  expect((d().getByTestId("ml-begin") as HTMLButtonElement).disabled).toBe(
    true,
  );
});

it("walks the chosen levels in full, reusing the saved tenant and refusing another level's id", async () => {
  const { calls } = setup(two);
  fireEvent.click(screen.getByTestId("si-setup-microsoft"));
  fireEvent.click(d().getByTestId("ml-begin"));
  expect(dialog().dataset.page).toBe("walk");
  expect(
    within(d().getByTestId("ml-rail"))
      .getAllByRole("listitem")
      .map((l) => l.dataset.testid),
  ).toEqual(["ml-rail-nosend", "ml-rail-drafts"]);
  expect(d().getByTestId("ml-skipped").textContent).toBe(
    "Ei tässä asetuksessa: Täysi, Vain luku",
  );
  // The first application carries the one-time link to App registrations.
  expect(d().getByTestId("ml-console-link").getAttribute("href")).toMatch(
    /^https:\/\/entra\.microsoft\.com\//,
  );
  expect(d().getByTestId("ml-stepname").dataset.level).toBe("nosend");
  // Seventeen sub-items, one forward button.
  let presses = 0;
  while (!d().queryByTestId("ml-save")) {
    fireEvent.click(d().getByTestId("ml-next"));
    presses++;
  }
  expect(presses).toBe(16);
  expect(d().getByTestId("ml-tenant-known").textContent).toBe(tenant);
  expect(d().queryByTestId("ml-field-tenant")).toBeNull();

  // The client id of a level already set is refused in its field.
  fireEvent.click(d().getByTestId("ml-back"));
  type("ml-field-client-nosend", fullID);
  fireEvent.click(d().getByTestId("ml-next"));
  fireEvent.click(d().getByTestId("ml-save"));
  await waitFor(() =>
    expect(
      screen.getByTestId("ml-field-client-nosend").getAttribute("aria-invalid"),
    ).toBe("true"),
  );
  expect(calls.onSave).not.toHaveBeenCalled();
  type("ml-field-client-nosend", ` ${nosendID} `);
  fireEvent.click(d().getByTestId("ml-next"));
  fireEvent.click(d().getByTestId("ml-save"));
  await waitFor(() =>
    expect(calls.onSave).toHaveBeenCalledWith("microsoft_nosend", {
      client_id: nosendID,
      tenant_id: tenant,
    }),
  );
  // Saved: on to the next chosen level, from its first sub-item.
  await waitFor(() =>
    expect(d().getByTestId("ml-stepname").dataset.level).toBe("drafts"),
  );
  expect(d().getByTestId("ml-stepname").dataset.step).toBe("register");
  expect(d().getByTestId("ml-rail-nosend").dataset.done).toBe("true");
});

it("shows the permissions of each level, the no-send one without Mail.Send", () => {
  setup(two);
  fireEvent.click(screen.getByTestId("si-setup-microsoft"));
  fireEvent.click(d().getByTestId("ml-begin"));
  for (let i = 0; i < 40 && !d().queryByTestId("ml-perms"); i++)
    fireEvent.click(d().getByTestId("ml-next"));
  const names = within(d().getByTestId("ml-perms"))
    .getAllByRole("listitem")
    .map((l) => l.textContent);
  expect(names).toContain("Calendars.ReadWrite");
  expect(names).toContain("Mail.ReadWrite");
  expect(names).not.toContain("Mail.Send");
  expect(names).not.toContain("User.Read");
  // Every level finds the person's teams and reads their messages; the
  // no-send level sends no Teams message either.
  expect(names).toContain("Team.ReadBasic.All");
  expect(names).toContain("Channel.ReadBasic.All");
  expect(names).toContain("Chat.Read");
  expect(names).toContain("ChannelMessage.Read.All");
  expect(names).not.toContain("ChatMessage.Send");
  expect(names).not.toContain("ChannelMessage.Send");
});

it("asks the tenant in the first application when nothing is set, and keeps a refusal's input", async () => {
  const { calls } = setup(none, () => ({ kind: "refused", code: "host_busy" }));
  expect(screen.getByTestId("si-setup-microsoft").textContent).toBe(
    "Luo sovellukset…",
  );
  fireEvent.click(screen.getByTestId("si-setup-microsoft"));
  expect(d().getByTestId("ml-begin").textContent).toBe("Aloita: 4 tasoa");
  fireEvent.click(d().getByTestId("ml-begin"));
  // An existing application goes straight to its ids.
  fireEvent.click(d().getByTestId("ml-have-app"));
  expect(d().getByTestId("ml-panel").dataset.part).toBe("consent.full.client");
  type("ml-field-client-full", fullID);
  fireEvent.click(d().getByTestId("ml-next"));
  type("ml-field-tenant", "common");
  fireEvent.click(d().getByTestId("ml-save"));
  await waitFor(() =>
    expect(
      screen.getByTestId("ml-field-tenant").getAttribute("aria-invalid"),
    ).toBe("true"),
  );
  expect(calls.onSave).not.toHaveBeenCalled();
  type("ml-field-tenant", tenant);
  expect(d().getByTestId("ml-consent-link").textContent).toContain(
    `https://login.microsoftonline.com/${tenant}/adminconsent?client_id=${fullID}`,
  );
  fireEvent.click(d().getByTestId("ml-save"));
  await waitFor(() => expect(d().getByTestId("ml-refusal")).toBeTruthy());
  expect(calls.onSave).toHaveBeenCalledWith("microsoft", {
    client_id: fullID,
    tenant_id: tenant,
  });
  expect(
    (screen.getByTestId("ml-field-tenant") as HTMLInputElement).value,
  ).toBe(tenant);
});

const openLevels = () =>
  fireEvent.click(screen.getByTestId("si-setup-microsoft"));
const press = (id: string) => fireEvent.click(d().getByTestId(`ml-${id}`));
const pickKind = (kind: "own" | "shared") =>
  fireEvent.click(
    within(d().getByTestId("ml-kind")).getByTestId(`segment-${kind}`),
  );
const onlyRead = () => {
  for (const l of ["full", "nosend", "drafts"]) {
    const pick = d().queryByTestId(`ml-pick-${l}`);
    if (pick) fireEvent.click(within(pick).getByRole("checkbox"));
  }
};
const reopen = async () => {
  press("close");
  await waitFor(() => expect(screen.queryByTestId("ml-dialog")).toBeNull());
  openLevels();
};

it("resumes an own-only draft even when the first opening defaults to shared", async () => {
  const { calls } = setup({
    ...none,
    apps: [section("microsoft_shared", fullID, { usable: false })],
  });
  openLevels();
  expect(dialog().dataset.kind).toBe("shared");
  pickKind("own");
  onlyRead();
  press("begin");
  press("have-app");
  type("ml-field-client-read", readID);
  press("next");
  type("ml-field-tenant", tenant);
  await reopen();
  expect(dialog().dataset.kind).toBe("own");
  expect(d().getByTestId("ml-panel").dataset.part).toBe("consent.read.tenant");
  expect((d().getByTestId("ml-field-tenant") as HTMLInputElement).value).toBe(
    tenant,
  );
  expect(
    within(d().getByTestId("ml-rail")).getAllByRole("listitem"),
  ).toHaveLength(1);
  expect(calls.onSave).not.toHaveBeenCalled();
  press("save");
  await waitFor(() => expect(dialog().dataset.page).toBe("start"));
  await reopen();
  expect(dialog().dataset.page).toBe("start");
  expect(calls.onSave).toHaveBeenCalledExactlyOnceWith("microsoft_read", {
    client_id: readID,
    tenant_id: tenant,
  });
});

it("resumes a new shared app instead of converting or switching to the own kind", async () => {
  const { calls } = setup(two, undefined, {
    onTenantSet: vi.fn(
      async (): Promise<AppChange> => ({ kind: "changed", view: two }),
    ),
  });
  openLevels();
  expect(dialog().dataset.kind).toBe("own");
  pickKind("shared");
  onlyRead();
  const create = () =>
    within(d().getByTestId("ml-convert")).getAllByRole<HTMLInputElement>(
      "radio",
    )[1];
  fireEvent.click(create());
  await reopen();
  expect(create().checked).toBe(true);
  press("begin");
  press("next");
  type("ml-field-org", "Example Org");
  await reopen();
  expect(dialog().dataset.kind).toBe("shared");
  expect(d().getByTestId("ml-panel").dataset.part).toBe(
    "register.read.publisher",
  );
  expect((d().getByTestId("ml-field-org") as HTMLInputElement).value).toBe(
    "Example Org",
  );
  press("back");
  press("have-app");
  type("ml-field-client-read", draftsID);
  await reopen();
  expect(
    (d().getByTestId("ml-field-client-read") as HTMLInputElement).value,
  ).toBe(draftsID);
  expect(calls.onSave).not.toHaveBeenCalled();
  press("next");
  press("save");
  await waitFor(() => expect(dialog().dataset.page).toBe("start"));
  expect(calls.onSave).toHaveBeenCalledExactlyOnceWith(
    "microsoft_shared_read",
    {
      client_id: draftsID,
      tenant_id: tenant,
    },
  );
});

it.each(["refused", "uncertain"] as const)(
  "keeps a converted app saved across a %s list write and reopening",
  async (kind) => {
    const onTenantSet = vi
      .fn<
        NonNullable<Parameters<typeof ServerIntegrations>[0]["onTenantSet"]>
      >()
      .mockResolvedValueOnce(
        kind === "refused" ? { kind, code: "tenant_limit" } : { kind },
      )
      .mockResolvedValueOnce({ kind: "changed", view: two });
    const { calls } = setup(two, undefined, { onTenantSet });
    openLevels();
    pickKind("shared");
    onlyRead();
    press("begin");
    for (let i = 0; i < 3; i++) press("next");
    expect(d().getByTestId("ml-panel").dataset.part).toBe(
      "convert.read.publisher",
    );
    type("ml-field-org", "Example Org");
    press("next");
    press("next");
    press("save");
    await waitFor(() => expect(d().getByTestId("ml-refusal")).toBeTruthy());
    await reopen();
    expect(d().getByTestId("ml-panel").dataset.part).toBe("save.read.ids");
    expect(d().getByTestId("ml-rail-read").dataset.done).toBe("true");
    expect(d().getByTestId("ml-refusal")).toBeTruthy();
    expect(onTenantSet).toHaveBeenCalledExactlyOnceWith(tenant, "Example Org");
    if (kind === "refused") {
      press("save");
      await waitFor(() => expect(dialog().dataset.page).toBe("start"));
      expect(onTenantSet).toHaveBeenCalledTimes(2);
    }
    expect(calls.onSave).toHaveBeenCalledExactlyOnceWith(
      "microsoft_shared_read",
      {
        client_id: readID,
        tenant_id: tenant,
      },
    );
  },
);

it("removes one level's credentials from the start page as a level, not the provider", () => {
  const { calls } = setup(two);
  fireEvent.click(screen.getByTestId("si-setup-microsoft"));
  fireEvent.click(d().getByTestId("ml-remove-read"));
  const confirm = screen.getByTestId("si-remove-dialog");
  expect(within(confirm).queryByTestId("si-remove-other")).toBeNull();
  fireEvent.click(within(confirm).getByTestId("si-remove-confirm"));
  expect(calls.onRemove).toHaveBeenCalledWith("microsoft_read");
});

it("says why root's ignored section is not set and offers it again", () => {
  setup({
    ...two,
    apps: [
      ...two.apps,
      section("microsoft_drafts", draftsID, {
        tenant_id: "common",
        usable: false,
        source: "operator",
      }),
    ],
  });
  expect(screen.getByTestId("si-invalid-microsoft_drafts")).toBeTruthy();
  fireEvent.click(screen.getByTestId("si-setup-microsoft"));
  expect(d().getByTestId("ml-known-drafts").dataset.usable).toBeUndefined();
  expect(d().getByTestId("ml-pick-drafts")).toBeTruthy();
});

it("shows a level's change in flight on the row, and an uncertain one with a refresh", () => {
  const { calls, view } = setup(two, undefined, {
    pending: { microsoft_nosend: "set" },
  });
  expect(screen.getByTestId("si-row-microsoft").dataset.status).toBe("set");
  view.rerender(
    <ServerIntegrations
      providers={[provider("microsoft", true)]}
      apps={two}
      pending={{ microsoft_nosend: "uncertain" }}
      onboardingHref="/settings/onboarding"
      {...calls}
    />,
  );
  fireEvent.click(screen.getByTestId("si-refresh-microsoft"));
  expect(calls.onRefresh).toHaveBeenCalledOnce();
});

it("reads every level done and offers the levels behind one quiet button", () => {
  setup({
    ...two,
    apps: [
      ...two.apps,
      section("microsoft_nosend", nosendID),
      section("microsoft_drafts", draftsID),
    ],
  });
  const levels = screen.getByTestId("si-setup-microsoft");
  expect(levels.dataset.count).toBe("4/4");
  expect(levels.className).toContain("ah-button-quiet");
  fireEvent.click(levels);
  expect(d().getByTestId("ml-finish")).toBeTruthy();
  expect(d().queryByTestId("ml-begin")).toBeNull();
});

it("says Dropbox's App folder level shares too, inside its own folder", () => {
  setup(two);
  fireEvent.click(screen.getByTestId("si-levels-dropbox"));
  const table = screen.getByTestId("si-table-dropbox");
  // The App folder application asks sharing.write like the full one.
  expect(cell(table, "Jakaa", "app_folder")).toBe("part");
  expect(cell(table, "Jakaa", "read")).toBe("no");
  expect(cell(table, "Jakaa", "full")).toBe("yes");
});

it("keeps an unsaved application's id when the walk goes back to the start", () => {
  setup(two);
  fireEvent.click(screen.getByTestId("si-setup-microsoft"));
  fireEvent.click(d().getByTestId("ml-begin"));
  fireEvent.click(d().getByTestId("ml-have-app"));
  type("ml-field-client-nosend", nosendID);
  // Back to the first sub-item, then out to the table.
  fireEvent.click(d().getByTestId("ml-rail-nosend"));
  while (dialog().dataset.page === "walk")
    fireEvent.click(d().getByTestId("ml-back"));
  fireEvent.click(d().getByTestId("ml-begin"));
  fireEvent.click(d().getByTestId("ml-have-app"));
  expect(
    (screen.getByTestId("ml-field-client-nosend") as HTMLInputElement).value,
  ).toBe(nosendID);
});

it("sends a shared walk that skipped the organisation's name back to it before anything is saved", async () => {
  const onTenantSet = vi.fn(
    async (): Promise<AppChange> => ({ kind: "refused", code: "host_busy" }),
  );
  const { calls } = setup(none, undefined, { onTenantSet });
  fireEvent.click(screen.getByTestId("si-setup-microsoft"));
  fireEvent.click(
    within(d().getByTestId("ml-kind")).getByTestId("segment-shared"),
  );
  fireEvent.click(d().getByTestId("ml-begin"));
  // Minulla on jo sovellus passes the name and publisher sub-item by.
  fireEvent.click(d().getByTestId("ml-have-app"));
  type("ml-field-client-full", fullID);
  fireEvent.click(d().getByTestId("ml-next"));
  type("ml-field-tenant", tenant);
  fireEvent.click(d().getByTestId("ml-save"));
  await waitFor(() =>
    expect(d().getByTestId("ml-panel").dataset.part).toBe(
      "register.full.publisher",
    ),
  );
  expect(screen.getByTestId("ml-field-org").getAttribute("aria-invalid")).toBe(
    "true",
  );
  expect(calls.onSave).not.toHaveBeenCalled();
  expect(onTenantSet).not.toHaveBeenCalled();
});
