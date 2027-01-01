import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import type { Provider, ProviderId } from "../app/integrations";
import {
  type AppChange,
  type IntegrationApps,
  invalidApp,
} from "../app/serverIntegrations";
import { fixCommand, ServerIntegrations } from "./ServerIntegrations";

const googleID =
  "704213598812-k3v9q2mfa0b7s1dn5e8rjhtc4lpu6xwo.apps.googleusercontent.com";
const provider = (
  id: ProviderId,
  available: boolean,
  extra: Partial<Provider> = {},
): Provider => ({
  id,
  available,
  login: "app_password",
  services: ["mail"],
  ...extra,
});
// Google in use, Microsoft waiting for its app, Dropbox missing rclone.
const providers: Provider[] = [
  provider("google", true),
  provider("microsoft", false, {
    unavailable_reason: "app_credentials_required",
  }),
  provider("apple", true),
  provider("imap", true),
  provider("caldav", true),
  provider("carddav", true),
  provider("dropbox", false, {
    unavailable_reason: "tool_unavailable",
    missing_tools: ["rclone"],
  }),
];
const apps: IntegrationApps = {
  schema_version: 1,
  browser_setup: true,
  tenants: [],
  apps: [
    {
      provider: "google",
      client_id: googleID,
      usable: true,
      source: "site_admin",
      actor: "42",
      at: "2026-10-24T12:00:00Z",
    },
  ],
};

function setup(
  props: Partial<Parameters<typeof ServerIntegrations>[0]> = {},
  reply: AppChange = { kind: "changed", view: apps },
) {
  const calls = {
    onSave: vi.fn(async () => reply),
    onRemove: vi.fn(),
    onRefresh: vi.fn(),
    onOpenOnboarding: vi.fn(),
  };
  render(
    <ServerIntegrations
      providers={providers}
      apps={apps}
      steps={["google", "microsoft", "apple"]}
      onboardingHref="/settings/onboarding"
      {...calls}
      {...props}
    />,
    { wrapper: MemoryRouter },
  );
  return calls;
}
const row = (p: ProviderId) => screen.getByTestId(`si-row-${p}`);
const dialog = () => screen.getByTestId("si-setup-dialog");
const type = (testId: string, value: string) =>
  fireEvent.change(screen.getByTestId(testId), { target: { value } });

it("orders the server providers and offers each state's one action", () => {
  setup();
  expect(
    screen
      .getAllByTestId(/^si-row-/)
      .map((r) => [r.dataset.testid, r.dataset.status]),
  ).toEqual([
    ["si-row-google", "ready"],
    // Microsoft's four levels are one row (MicrosoftLevels.test.tsx); a
    // provider whose tools are missing has no level to set.
    ["si-row-microsoft", "needs_app"],
    ["si-row-apple", "ready"],
    ["si-row-imap", "ready"],
    ["si-row-caldav", "ready"],
    ["si-row-carddav", "ready"],
    ["si-row-dropbox", "tool_missing"],
    // Zoom needs its app even when there is no provider catalog entry yet.
    ["si-row-zoom", "needs_app"],
  ]);
  expect(within(row("google")).getByTestId("si-menu-google")).toBeTruthy();
  expect(
    within(row("microsoft")).getByTestId("si-setup-microsoft"),
  ).toBeTruthy();
  expect(within(row("dropbox")).getByTestId("si-fix-dropbox")).toBeTruthy();
  expect(within(row("zoom")).getByTestId("si-setup-zoom")).toBeTruthy();
  expect(within(row("apple")).queryByRole("button")).toBeNull();
  expect(screen.getByTestId("si-connect-note")).toBeTruthy();
  // A ready DAV row has nothing to do.
  expect(within(row("imap")).queryByRole("button")).toBeNull();
});

it("marks only providers with an onboarding step, hidden while not ready", () => {
  const calls = setup();
  expect(screen.getByTestId("si-step-google").dataset.hidden).toBeUndefined();
  expect(screen.getByTestId("si-step-microsoft").dataset.hidden).toBe("true");
  expect(screen.getByTestId("si-step-apple").dataset.hidden).toBeUndefined();
  expect(screen.queryByTestId("si-step-imap")).toBeNull();
  // The pill says the service is on offer, not that setup is unfinished.
  expect(screen.getByTestId("si-step-google").textContent).toBe("Tarjolla");
  expect(
    screen.getByTestId("si-step-google").getAttribute("aria-label"),
  ).toContain("Asetukset › Tiedot agenteille");
  expect(screen.getByTestId("si-step-microsoft").textContent).toBe(
    "Ei tarjolla · vaihe piilossa",
  );
  fireEvent.click(screen.getByTestId("si-step-microsoft"));
  expect(calls.onOpenOnboarding).toHaveBeenCalledOnce();
});

it("takes Apple's missing-tool status from the catalog and hides its onboarding step", () => {
  setup({
    providers: providers.map((p) =>
      p.id === "apple"
        ? provider("apple", false, {
            unavailable_reason: "tool_unavailable",
            missing_tools: ["himalaya"],
          })
        : p,
    ),
  });
  expect(row("apple").dataset.status).toBe("tool_missing");
  expect(screen.getByTestId("si-step-apple").dataset.hidden).toBe("true");
  expect(screen.queryByTestId("si-setup-apple")).toBeNull();
  expect(screen.queryByTestId("si-menu-apple")).toBeNull();
  fireEvent.click(screen.getByTestId("si-fix-apple"));
  expect(screen.getByTestId("si-fix-dialog")).toBeTruthy();
});

it("names the rule that pauses mail accounts, not a missing tool", () => {
  const ruled = {
    providers: providers.map((p) =>
      p.id === "apple" || p.id === "imap"
        ? provider(p.id, false, { unavailable_reason: "site_rule" })
        : p,
    ),
  };
  setup({ ...ruled, rulesHref: "/settings/rules#rule-mail" });
  for (const id of ["apple", "imap"] as const) {
    expect(row(id).dataset.status).toBe("site_rule");
    expect(screen.queryByTestId(`si-fix-${id}`)).toBeNull();
    expect(screen.getByTestId(`si-rule-${id}`).getAttribute("href")).toBe(
      "/settings/rules#rule-mail",
    );
  }
  cleanup();
  // The Rules page is an experiment: without it the row only says why.
  setup(ruled);
  expect(row("imap").dataset.status).toBe("site_rule");
  expect(screen.queryByTestId("si-rule-imap")).toBeNull();
});

it("keeps Dropbox registrations editable when the site rule offers none of them", () => {
  const configured: IntegrationApps = {
    ...apps,
    apps: ["dropbox", "dropbox_app_folder"].map((p) => ({
      provider: p as "dropbox" | "dropbox_app_folder",
      client_id: `synthetic-${p}`,
      source: "site_admin",
      actor: "42",
      at: "2026-10-24T12:00:00Z",
      usable: true,
    })),
  };
  setup({
    apps: configured,
    cloudRuleHrefs: {
      google: "/settings/rules#rule-google",
      dropbox: "/settings/rules#rule-dropbox",
    },
    providers: providers.map((p) =>
      p.id === "dropbox"
        ? provider("dropbox", false, {
            unavailable_reason: "site_rule",
            cloud_max_level: "off",
            levels: [
              { id: "full", available: false, reason: "site_rule" },
              { id: "app_folder", available: false, reason: "site_rule" },
            ],
          })
        : p,
    ),
  });
  expect(row("dropbox").dataset.status).toBe("site_rule");
  expect(screen.getByTestId("si-row-dropbox_app_folder").dataset.status).toBe(
    "site_rule",
  );
  expect(screen.getByTestId("si-rule-dropbox").getAttribute("href")).toBe(
    "/settings/rules#rule-dropbox",
  );
  expect(screen.getByTestId("si-menu-dropbox")).toBeTruthy();
  expect(screen.getByTestId("si-menu-dropbox_app_folder")).toBeTruthy();
  expect(screen.queryByTestId("si-fix-dropbox")).toBeNull();
});

it("counts offered Microsoft levels separately from saved registrations", () => {
  const configured: IntegrationApps = {
    ...apps,
    apps: ["microsoft", "microsoft_read"].map((p, i) => ({
      provider: p as "microsoft" | "microsoft_read",
      client_id: `00000000-0000-4000-8000-00000000000${i}`,
      tenant_id: "00000000-0000-4000-8000-0000000000aa",
      source: "site_admin",
      actor: "42",
      at: "2026-10-24T12:00:00Z",
      usable: true,
    })),
  };
  setup({
    apps: configured,
    microsoftRuleHref: "/settings/rules#rule-microsoft",
    providers: providers.map((p) =>
      p.id === "microsoft"
        ? provider("microsoft", true, {
            microsoft_max_level: "read",
            levels: [
              { id: "full", available: false },
              { id: "read", available: true },
            ],
          })
        : p,
    ),
  });
  expect(screen.getByTestId("si-status-microsoft").textContent).toContain(
    "1/4",
  );
  expect(screen.getByTestId("si-rule-microsoft").getAttribute("href")).toBe(
    "/settings/rules#rule-microsoft",
  );
});

/** Walks the guide to its last step, checking every step opens its console
 * page directly, and returns the step ids. */
function walk(): string[] {
  const steps: string[] = [];
  for (;;) {
    steps.push(within(dialog()).getByTestId("si-stepname").dataset.step ?? "");
    const links = within(dialog()).queryAllByTestId("si-console-link");
    for (const a of links)
      expect(a.getAttribute("href")).toMatch(
        /^https:\/\/(console\.cloud\.google\.com|entra\.microsoft\.com|www\.dropbox\.com)\//,
      );
    const next = within(dialog()).queryByTestId("si-next");
    if (!next) break;
    // Fields only on the last step, beside its console instructions.
    expect(within(dialog()).queryByTestId("si-split")).toBeNull();
    fireEvent.click(next);
  }
  expect(within(dialog()).getByTestId("si-split")).toBeTruthy();
  return steps;
}

it("asks whose Google accounts connect first, follows the path, and sends nothing invalid", async () => {
  const calls = setup({
    apps: { ...apps, apps: [] },
    providers: providers.map((p) =>
      p.id === "google"
        ? provider("google", false, {
            unavailable_reason: "app_credentials_required",
          })
        : p,
    ),
  });
  fireEvent.click(screen.getByTestId("si-setup-google"));
  // Nothing is preselected, and neither path nor skip opens before a choice.
  expect(within(dialog()).getByTestId("si-stepname").dataset.step).toBe(
    "audience",
  );
  const next = () => within(dialog()).getByTestId("si-next");
  expect((next() as HTMLButtonElement).disabled).toBe(true);
  expect(within(dialog()).queryByTestId("si-skip")).toBeNull();
  expect(
    within(dialog())
      .getAllByRole("radio")
      .some((r) => (r as HTMLInputElement).checked),
  ).toBe(false);

  // Personal accounts too: External, publishing and the cap come in.
  fireEvent.click(within(dialog()).getByTestId("gg-choose-personal"));
  expect(walk()).toEqual([
    "audience",
    "apis",
    "brand",
    "scopes",
    "publish",
    "client",
  ]);
  expect(within(dialog()).getByTestId("si-field-client_secret")).toBeTruthy();
  fireEvent.click(within(dialog()).getByTestId("si-save"));
  await waitFor(() =>
    expect(
      screen.getByTestId("si-field-client_id").getAttribute("aria-invalid"),
    ).toBe("true"),
  );
  fireEvent.click(within(dialog()).getByTestId("si-back"));
  // Habitat cannot read Google's publishing status: the administrator says.
  expect(within(dialog()).getByTestId("gg-testing")).toBeTruthy();
  fireEvent.click(within(dialog()).getByTestId("segment-production"));
  expect(within(dialog()).queryByTestId("gg-testing")).toBeNull();
  expect(within(dialog()).getByTestId("gg-cap")).toBeTruthy();
  fireEvent.click(within(dialog()).getByTestId("si-back"));
  // Each scope as Data Access › Add or Remove Scopes lists it.
  expect(
    within(dialog()).getByTestId("si-scopes").querySelector("pre")?.textContent,
  ).toBe(
    [
      "openid",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/drive",
      "https://www.googleapis.com/auth/gmail.modify",
      "https://www.googleapis.com/auth/calendar",
      "https://www.googleapis.com/auth/contacts",
      "https://www.googleapis.com/auth/drive.readonly",
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/calendar.readonly",
      "https://www.googleapis.com/auth/contacts.readonly",
    ].join("\n"),
  );
  fireEvent.click(within(dialog()).getByTestId("si-back"));
  fireEvent.click(within(dialog()).getByTestId("si-back"));
  fireEvent.click(within(dialog()).getByTestId("si-back"));

  // Organisation only: Internal, no publishing step.
  fireEvent.click(within(dialog()).getByTestId("gg-choose-org"));
  expect(walk()).toEqual(["audience", "apis", "brand", "scopes", "client"]);
  for (let n = 0; n < 4; n++)
    fireEvent.click(within(dialog()).getByTestId("si-back"));
  fireEvent.click(within(dialog()).getByTestId("gg-choose-personal"));

  // Minulla on jo asiakas opens only the fields; Takaisin returns to the
  // guide's start with the choice kept.
  fireEvent.click(within(dialog()).getByTestId("si-skip"));
  expect(within(dialog()).queryByTestId("si-stepname")).toBeNull();
  expect(within(dialog()).getByTestId("si-step-enter")).toBeTruthy();
  fireEvent.click(within(dialog()).getByTestId("si-back"));
  expect(within(dialog()).getByTestId("si-stepname").dataset.step).toBe(
    "audience",
  );
  expect(
    (within(dialog()).getByTestId("gg-choose-personal") as HTMLInputElement)
      .checked,
  ).toBe(true);
  fireEvent.click(within(dialog()).getByTestId("si-skip"));
  type("si-field-client_id", "abc");
  type("si-field-client_secret", "GOCSPX-x");
  fireEvent.click(within(dialog()).getByTestId("si-save"));
  await waitFor(() =>
    expect(
      screen.getByTestId("si-field-client_id").getAttribute("aria-invalid"),
    ).toBe("true"),
  );
  expect(calls.onSave).not.toHaveBeenCalled();
  type("si-field-client_id", ` ${googleID} `);
  fireEvent.click(within(dialog()).getByTestId("si-save"));
  await waitFor(() =>
    expect(calls.onSave).toHaveBeenCalledWith("google", {
      client_id: googleID,
      client_secret: "GOCSPX-x",
    }),
  );
  // Saved is not tested: the guide goes on with the saved client's id in
  // the message to another organisation's administrator, then what to try.
  await waitFor(() =>
    expect(within(dialog()).getByTestId("si-step-workspace")).toBeTruthy(),
  );
  expect(within(dialog()).getByTestId("gg-handoff-msg").textContent).toContain(
    googleID,
  );
  fireEvent.click(within(dialog()).getByTestId("si-next"));
  expect(within(dialog()).getByTestId("gg-try")).toBeTruthy();
  fireEvent.click(within(dialog()).getByTestId("gg-done"));
  expect(screen.queryByTestId("si-setup-dialog")).toBeNull();
  expect(calls.onSave).toHaveBeenCalledOnce();
});

it("changes an existing client's audience from the row menu without a secret or a save", async () => {
  const calls = setup({ apps: { ...apps, browser_setup: false } });
  fireEvent.click(
    within(screen.getByTestId("si-menu-google")).getByRole("button"),
  );
  // It writes nothing, so a locked setup leaves it available.
  const item = await screen.findByTestId("menu-audience");
  expect(item.getAttribute("aria-disabled")).not.toBe("true");
  fireEvent.click(item);
  const guide = () => screen.getByTestId("gg-audience-dialog");
  expect(within(guide()).queryByRole("textbox")).toBeNull();
  expect(guide().querySelector("input[type=password]")).toBeNull();
  expect(
    (within(guide()).getByTestId("si-next") as HTMLButtonElement).disabled,
  ).toBe(true);
  // Organisation only: nothing to change, done at once.
  fireEvent.click(within(guide()).getByTestId("gg-choose-org"));
  expect(within(guide()).getByTestId("gg-done")).toBeTruthy();
  fireEvent.click(within(guide()).getByTestId("gg-choose-personal"));
  const steps: string[] = [];
  for (;;) {
    steps.push(within(guide()).getByTestId("si-stepname").dataset.step ?? "");
    const next = within(guide()).queryByTestId("si-next");
    if (!next) break;
    fireEvent.click(next);
  }
  expect(steps).toEqual(["audience", "brand", "publish", "workspace", "ready"]);
  fireEvent.click(within(guide()).getByTestId("si-back"));
  expect(within(guide()).getByTestId("gg-handoff-msg").textContent).toContain(
    googleID,
  );
  fireEvent.click(within(guide()).getByTestId("si-next"));
  fireEvent.click(within(guide()).getByTestId("gg-done"));
  expect(screen.queryByTestId("gg-audience-dialog")).toBeNull();
  expect(calls.onSave).not.toHaveBeenCalled();
});

const clientID = "5b7e0d3a-91c2-4f68-a4d1-2c9e8f60b7a3";
const tenantID = "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903";
const invalid = (testId: string) =>
  screen.getByTestId(testId).getAttribute("aria-invalid") === "true";

it("tells an audience keyword from a malformed id in an ignored section", () => {
  const ms = (tenant_id?: string, client_id = clientID) => ({
    provider: "microsoft" as const,
    client_id,
    tenant_id,
    usable: false,
    source: "operator" as const,
  });
  expect(
    ["Common", "organizations", "consumers"].map((t) => invalidApp(ms(t))),
  ).toEqual(["audience", "audience", "audience"]);
  expect(invalidApp(ms(undefined))).toBe("tenant");
  expect(invalidApp(ms("contoso.onmicrosoft.com"))).toBe("tenant");
  expect(invalidApp(ms(tenantID, "not-a-guid"))).toBe("client");
  expect(invalidApp({ ...ms(tenantID), usable: true })).toBeUndefined();
  // A Google section whose secret the browser never sees.
  expect(
    invalidApp({
      provider: "google",
      client_id: googleID,
      usable: false,
      source: "operator",
    }),
  ).toBe("other");
});

const dropboxNeedsApp = providers.map((p) =>
  p.id === "dropbox"
    ? provider("dropbox", false, {
        unavailable_reason: "app_credentials_required",
      })
    : p,
);

it("walks Dropbox's App Console pages with the keys last and sends nothing the broker would refuse", async () => {
  const calls = setup({ providers: dropboxNeedsApp });
  fireEvent.click(screen.getByTestId("si-setup-dropbox"));
  // The guide ends on the Settings page, which also shows the keys.
  expect(walk()).toEqual(["create", "permissions", "settings"]);
  expect(
    within(dialog()).getByTestId("si-field-client_secret").getAttribute("type"),
  ).toBe("password");

  // A secret outside the broker's alphabet, or the App key pasted twice in
  // another case, stays in its field.
  type("si-field-client_id", "p3n8vq1zt6ka0rw");
  for (const secret of [
    "h2m5 c9xj4ub7ye1",
    "h2m5.c9xj4ub7ye1",
    "P3N8VQ1ZT6KA0RW",
  ]) {
    type("si-field-client_secret", secret);
    fireEvent.click(within(dialog()).getByTestId("si-save"));
    await waitFor(() => expect(invalid("si-field-client_secret")).toBe(true));
  }
  expect(calls.onSave).not.toHaveBeenCalled();
  type("si-field-client_secret", " h2m5c9xj4ub7ye1 ");
  fireEvent.click(within(dialog()).getByTestId("si-save"));
  await waitFor(() =>
    expect(calls.onSave).toHaveBeenCalledWith("dropbox", {
      client_id: "p3n8vq1zt6ka0rw",
      client_secret: "h2m5c9xj4ub7ye1",
    }),
  );
});

it("offers only removal for Dropbox's app and keeps the Development-status rule in its menu", async () => {
  const calls = setup({
    providers: providers.map((p) =>
      p.id === "dropbox" ? provider("dropbox", true) : p,
    ),
    apps: {
      ...apps,
      apps: [
        ...apps.apps,
        {
          provider: "dropbox",
          client_id: "p3n8vq1zt6ka0rw",
          usable: true,
          source: "site_admin",
          actor: "42",
          at: "2026-10-24T12:00:00Z",
        },
      ],
    },
  });
  fireEvent.click(
    within(screen.getByTestId("si-menu-dropbox")).getByRole("button"),
  );
  await screen.findByTestId("menu-remove");
  expect(screen.queryByTestId("menu-replace")).toBeNull();
  expect(screen.getByTestId("si-limit-note")).toBeTruthy();
  fireEvent.click(screen.getByTestId("menu-remove"));
  const confirm = screen.getByTestId("si-remove-dialog");
  expect(within(confirm).getByTestId("si-sync-stops")).toBeTruthy();
  fireEvent.click(within(confirm).getByTestId("si-remove-confirm"));
  expect(calls.onRemove).toHaveBeenCalledWith("dropbox");
});

it("replaces only Google's secret, for the same client", async () => {
  const calls = setup();
  fireEvent.click(
    within(screen.getByTestId("si-menu-google")).getByRole("button"),
  );
  fireEvent.click(await screen.findByTestId("menu-replace"));
  expect(within(dialog()).queryByTestId("si-field-client_id")).toBeNull();
  expect(within(dialog()).queryByTestId("si-next")).toBeNull();
  type("si-field-client_secret", "GOCSPX-new");
  fireEvent.click(within(dialog()).getByTestId("si-save"));
  await waitFor(() =>
    expect(calls.onSave).toHaveBeenCalledWith("google", {
      client_id: googleID,
      client_secret: "GOCSPX-new",
    }),
  );
});

it("opens every Google API's enable flow in the client's own project", async () => {
  setup();
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  fireEvent.click(
    within(screen.getByTestId("si-menu-google")).getByRole("button"),
  );
  fireEvent.click(await screen.findByTestId("menu-apis"));
  const url = new URL(String(open.mock.calls[0][0]));
  expect(url.origin + url.pathname).toBe(
    "https://console.cloud.google.com/apis/enableflow",
  );
  expect(url.searchParams.get("project")).toBe("704213598812");
  expect(url.searchParams.get("apiid")?.split(",")).toEqual(
    expect.arrayContaining([
      "sheets.googleapis.com",
      "docs.googleapis.com",
      "slides.googleapis.com",
      "drive.googleapis.com",
    ]),
  );
  open.mockRestore();
});

it("confirms a removal with its consequences before asking the host", async () => {
  const calls = setup();
  fireEvent.click(
    within(screen.getByTestId("si-menu-google")).getByRole("button"),
  );
  fireEvent.click(await screen.findByTestId("menu-remove"));
  const confirm = screen.getByTestId("si-remove-dialog");
  // New connections, signing in again and the onboarding step.
  expect(within(confirm).getAllByRole("listitem")).toHaveLength(3);
  expect(calls.onRemove).not.toHaveBeenCalled();
  fireEvent.click(within(confirm).getByTestId("si-remove-confirm"));
  expect(calls.onRemove).toHaveBeenCalledWith("google");
});

it("locks credential writes while root's switch is off", () => {
  setup({ apps: { ...apps, browser_setup: false } });
  expect(
    (screen.getByTestId("si-setup-microsoft") as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(screen.getByTestId("si-setup-off")).toBeTruthy();
});

it("shows a change in flight as waiting and an uncertain one with a refresh", () => {
  const calls = setup({ pending: { google: "clear", microsoft: "uncertain" } });
  expect(row("google").dataset.status).toBe("clear");
  expect(within(row("google")).queryByTestId("si-menu-google")).toBeNull();
  fireEvent.click(screen.getByTestId("si-refresh-microsoft"));
  expect(calls.onRefresh).toHaveBeenCalledOnce();
});

it("copies the one command that installs a missing tool", async () => {
  const writeText = vi.fn(async () => {});
  Object.assign(navigator, { clipboard: { writeText } });
  setup();
  fireEvent.click(screen.getByTestId("si-fix-dropbox"));
  await act(async () => {
    fireEvent.click(
      within(screen.getByTestId("si-fix-dialog")).getByTestId("si-copy"),
    );
  });
  expect(writeText).toHaveBeenCalledWith(fixCommand);
});
