import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { askAdminText } from "../text/askAdmin";
import { IntegrationsSettings } from "./IntegrationsSettings";

// Gitea in Asetukset › Koodipalvelut against a stubbed host: what the
// page does with a write whose outcome it cannot know, and with a reply that
// arrives for a session that is no longer this tab's.

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const connection = {
  id: "gitea_0123456789abcdef01234567",
  base_url: "https://git.example.test",
  user: "person",
  kind: "pat",
  owned: true,
  ambiguous: false,
  git: "registered",
};
const list = (connections: unknown[]) => ({
  schema_version: 1,
  providers: [
    {
      id: "gitea",
      available: true,
      login: "personal_token",
      services: ["git"],
    },
  ],
  skill: "current",
  accounts: [],
  gitea: { state: "ok", connections },
});

/** A host whose tea file gains the connection when the connect write
 * reaches it; the reply to that write is decided by `reply`. A check,
 * which the page also makes by itself, answers with `push`. */
function host(
  reply: (written: () => void) => Promise<Response>,
  opts: { connected?: boolean; push?: string } = {},
) {
  const writes: unknown[] = [];
  const checks: unknown[] = [];
  let connected = !!opts.connected;
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === "/api/v1/integrations")
      return json(list(connected ? [connection] : []));
    if (url === "/api/v1/integrations/gitea" && init?.method === "POST") {
      const body = JSON.parse(String(init.body));
      if (body.action === "check") {
        checks.push(body);
        return json({
          schema_version: 1,
          outcome: "checked",
          connection,
          api: "ok",
          push: opts.push ?? "allowed",
        });
      }
      writes.push(body);
      return reply(() => {
        connected = true;
      });
    }
    return new Response("", { status: 404 });
  });
  vi.stubGlobal("fetch", fetch);
  return {
    writes,
    checks,
    reads: () =>
      fetch.mock.calls.filter(([u]) => String(u) === "/api/v1/integrations")
        .length,
  };
}

async function fillForm() {
  const tile = await screen.findByTestId("integration-tile-gitea");
  await userEvent.click(within(tile).getByTestId("integration-connect-open"));
  const dialog = await screen.findByTestId("gitea-dialog");
  await userEvent.type(
    within(dialog).getByTestId("gitea-address"),
    "git.example.test",
  );
  await userEvent.type(within(dialog).getByTestId("gitea-token"), "pat-1");
  return dialog;
}

it("reads tea's state after a lost connect reply and never sends the token again", async () => {
  const h = host(async (written) => {
    written();
    throw new TypeError("network");
  });
  render(<IntegrationsSettings csrf="session-a" />);
  const dialog = await fillForm();
  const before = h.reads();
  await userEvent.click(within(dialog).getByTestId("gitea-submit"));
  await waitFor(() =>
    expect(screen.getByTestId("gitea-dialog").getAttribute("data-stage")).toBe(
      "uncertain",
    ),
  );
  // The native state is observed: the connection the write made appears.
  await waitFor(() =>
    expect(screen.getAllByTestId("gitea-connection")).toHaveLength(1),
  );
  expect(h.reads()).toBeGreaterThan(before);
  expect(h.writes).toEqual([
    { action: "connect", base_url: "https://git.example.test", token: "pat-1" },
  ]);
  // Nothing in the uncertain dialog offers to send it again.
  expect(within(dialog).queryByTestId("gitea-submit")).toBeNull();
  expect(within(dialog).queryByTestId("gitea-token")).toBeNull();
});

it("a 5xx is as uncertain as a lost reply", async () => {
  const h = host(async (written) => {
    written();
    return json({ error: { code: "internal" } }, 502);
  });
  render(<IntegrationsSettings csrf="session-a" />);
  const dialog = await fillForm();
  await userEvent.click(within(dialog).getByTestId("gitea-submit"));
  await waitFor(() =>
    expect(dialog.getAttribute("data-stage")).toBe("uncertain"),
  );
  expect(h.writes).toHaveLength(1);
});

it("closes the form with its token when another login replaces the session", async () => {
  let answer: (r: Response) => void = () => {};
  const h = host(
    (written) =>
      new Promise<Response>((resolve) => {
        answer = (r) => {
          written();
          resolve(r);
        };
      }),
  );
  const view = render(<IntegrationsSettings csrf="session-a" />);
  const dialog = await fillForm();
  await userEvent.click(within(dialog).getByTestId("gitea-submit"));
  await waitFor(() =>
    expect(
      within(dialog).getByTestId("gitea-submit").hasAttribute("disabled"),
    ).toBe(true),
  );
  view.rerender(<IntegrationsSettings csrf="session-b" />);
  // The previous person's form, token and pending write are not the next
  // person's: the dialog is gone, not left waiting.
  expect(screen.queryByTestId("gitea-dialog")).toBeNull();
  await act(async () => {
    answer(
      json({
        schema_version: 1,
        outcome: "written",
        connection,
        api: "ok",
      }),
    );
  });
  expect(screen.queryByTestId("gitea-dialog")).toBeNull();
  expect(screen.queryByTestId("gitea-check-result")).toBeNull();
  expect(h.writes).toHaveLength(1);
});

it("checks a shown connection once by itself and names a read-only token", async () => {
  const h = host(async () => json({}, 500), {
    connected: true,
    push: "read_only",
  });
  render(<IntegrationsSettings csrf="session-a" />);
  const card = await screen.findByTestId("gitea-connection");
  await waitFor(() => expect(card.getAttribute("data-push")).toBe("read_only"));
  expect(within(card).getByTestId("gitea-push").textContent).toContain(
    "push ei onnistu",
  );
  expect(h.checks).toEqual([{ action: "check", connection_id: connection.id }]);
  expect(h.writes).toEqual([]);
});

it("a connect's own answer is not checked again", async () => {
  const h = host(async (written) => {
    written();
    return json({
      schema_version: 1,
      outcome: "written",
      connection,
      api: "ok",
      push: "allowed",
    });
  });
  render(<IntegrationsSettings csrf="session-a" />);
  const dialog = await fillForm();
  await userEvent.click(within(dialog).getByTestId("gitea-submit"));
  await waitFor(() => expect(dialog.getAttribute("data-stage")).toBe("done"));
  await waitFor(() =>
    expect(
      screen.getByTestId("gitea-connection").getAttribute("data-push"),
    ).toBe("allowed"),
  );
  expect(h.checks).toEqual([]);
});

it("the person's own write waits for the automatic check in flight", async () => {
  const order: string[] = [];
  let answerCheck: () => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/v1/integrations") return json(list([connection]));
      if (url !== "/api/v1/integrations/gitea")
        return new Response("", { status: 404 });
      const body = JSON.parse(String(init?.body));
      order.push(`${body.action}:start`);
      if (body.action === "check")
        await new Promise<void>((resolve) => {
          answerCheck = resolve;
        });
      order.push(`${body.action}:end`);
      return body.action === "check"
        ? json({
            schema_version: 1,
            outcome: "checked",
            connection,
            api: "ok",
            push: "read_only",
          })
        : json({
            schema_version: 1,
            outcome: "written",
            removed: { id: connection.id },
          });
    }),
  );
  render(<IntegrationsSettings csrf="session-a" />);
  const card = await screen.findByTestId("gitea-connection");
  await waitFor(() => expect(order).toEqual(["check:start"]));
  await userEvent.click(within(card).getByTestId("gitea-disconnect-open"));
  await userEvent.click(await screen.findByTestId("gitea-disconnect-confirm"));
  // Not sent beside the check, where the daemon would refuse it as busy.
  expect(order).toEqual(["check:start"]);
  await act(async () => answerCheck());
  await waitFor(() =>
    expect(order).toEqual([
      "check:start",
      "check:end",
      "disconnect:start",
      "disconnect:end",
    ]),
  );
});

// A start the host refuses before any attempt exists (here: another
// provider's first synchronization holds the single sign-in slot) says why,
// not only that the sign-in did not succeed.
it("shows why the host refused to start a sign-in", async () => {
  const starts: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/v1/integrations")
        return json({
          schema_version: 1,
          providers: [
            {
              id: "dropbox",
              available: true,
              login: "pasted_redirect",
              services: ["dropbox"],
            },
          ],
          skill: "current",
          accounts: [],
        });
      if (url === "/api/v1/integrations/login" && init?.method === "POST") {
        starts.push(JSON.parse(String(init.body)));
        return json(
          {
            schema_version: 1,
            error: {
              code: "attempt_active",
              message: "Request could not be completed",
              retryable: false,
              correlation_id: "req_00000000",
            },
          },
          409,
        );
      }
      if (url === "/api/v1/integrations/login")
        return json({ schema_version: 1, state: "none" });
      return new Response("", { status: 404 });
    }),
  );
  render(<IntegrationsSettings csrf="session-a" />);
  const tile = await screen.findByTestId("integration-tile-dropbox");
  await userEvent.click(within(tile).getByTestId("integration-connect-open"));
  const dialog = await screen.findByTestId("integration-dialog");
  const go = within(dialog).queryByTestId("integration-continue");
  if (go) await userEvent.click(go);
  const failed = await within(dialog).findByTestId("integration-login-failed");
  expect(starts).toEqual([{ action: "start", provider: "dropbox" }]);
  expect(failed.textContent).toContain("ensimmäinen synkronointi on kesken");
});

// A refused write's text belongs to the step it answered. When the daemon
// then fails the attempt for its own reason, the failure is not relabelled
// with the earlier refusal.
it("does not carry a refused paste into the daemon's later failure", async () => {
  const attempt = "20261110T080000.000000001";
  let state: "open_url" | "failed" = "open_url";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/v1/integrations")
        return json({
          schema_version: 1,
          providers: [
            {
              id: "dropbox",
              available: true,
              login: "pasted_redirect",
              services: ["dropbox"],
            },
          ],
          skill: "current",
          accounts: [],
        });
      if (url.split("?")[0] !== "/api/v1/integrations/login")
        return new Response("", { status: 404 });
      if (init?.method === "PUT") {
        state = "failed";
        return json(
          {
            schema_version: 1,
            error: {
              code: "redirect_invalid",
              message: "Request could not be completed",
              retryable: false,
              correlation_id: "req_00000000",
            },
          },
          422,
        );
      }
      return json(
        state === "open_url"
          ? {
              schema_version: 1,
              state,
              provider: "dropbox",
              attempt_id: attempt,
              authorization_url: "https://www.dropbox.com/oauth2/authorize",
              redirect_prefix: "http://127.0.0.1:53682/",
              expires_at: "2099-01-01T00:00:00Z",
            }
          : {
              schema_version: 1,
              state,
              provider: "dropbox",
              attempt_id: attempt,
              failure: "tool_failed",
            },
      );
    }),
  );
  render(<IntegrationsSettings csrf="session-a" />);
  const tile = await screen.findByTestId("integration-tile-dropbox");
  await userEvent.click(within(tile).getByTestId("integration-connect-open"));
  const dialog = await screen.findByTestId("integration-dialog");
  const go = within(dialog).queryByTestId("integration-continue");
  if (go) await userEvent.click(go);
  await userEvent.click(
    await within(dialog).findByTestId("integration-provider-link"),
  );
  await userEvent.type(
    within(dialog).getByTestId("integration-redirect-input"),
    "http://127.0.0.1:53682/?code=x&state=y",
  );
  await userEvent.keyboard("{Enter}");
  const failed = await within(dialog).findByTestId(
    "integration-login-failed",
    {},
    { timeout: 4000 },
  );
  expect(failed.textContent).toContain("Kirjautuminen ei onnistunut");
});

// Each provider has its own sign-in at the host. A dialog reads only its
// own provider's attempt, so another provider's first sync, which is the
// session's latest attempt, never stands in for it or stops its polling.
it("polls only its own provider's sign-in while another first sync runs", async () => {
  const attempt = "20261110T080000.000000002";
  let pasted = false;
  const reads: string[] = [];
  const microsoft = {
    schema_version: 1,
    state: "completing",
    provider: "microsoft",
    attempt_id: "20261110T090000.000000001",
    address: "person@work.example.test",
    progress: { service: "onedrive", phase: "transferring" },
  };
  const dropbox = (state: string) => ({
    schema_version: 1,
    state,
    provider: "dropbox",
    attempt_id: attempt,
    ...(state === "open_url"
      ? {
          authorization_url: "https://www.dropbox.com/oauth2/authorize",
          redirect_prefix: "http://127.0.0.1:53682/",
          expires_at: "2099-01-01T00:00:00Z",
        }
      : state === "completed"
        ? { address: "dbid:Synthetic_Account", email: "person@example.test" }
        : {}),
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/v1/integrations")
        return json({
          schema_version: 1,
          providers: [
            {
              id: "dropbox",
              available: true,
              login: "pasted_redirect",
              services: ["dropbox"],
            },
          ],
          skill: "current",
          accounts: [],
        });
      if (url.split("?")[0] !== "/api/v1/integrations/login")
        return new Response("", { status: 404 });
      if (init?.method === "POST") return json(dropbox("open_url"));
      if (init?.method === "PUT") {
        pasted = true;
        return json(dropbox("completing"));
      }
      reads.push(url);
      if (url.endsWith("?provider=dropbox"))
        return json(dropbox(pasted ? "completed" : "open_url"));
      return json(microsoft);
    }),
  );
  render(<IntegrationsSettings csrf="session-a" />);
  const tile = await screen.findByTestId("integration-tile-dropbox");
  await userEvent.click(within(tile).getByTestId("integration-connect-open"));
  const dialog = await screen.findByTestId("integration-dialog");
  const go = within(dialog).queryByTestId("integration-continue");
  if (go) await userEvent.click(go);
  await userEvent.click(
    await within(dialog).findByTestId("integration-provider-link"),
  );
  await userEvent.type(
    within(dialog).getByTestId("integration-redirect-input"),
    "http://127.0.0.1:53682/?code=x&state=y",
  );
  await userEvent.keyboard("{Enter}");
  const done = await within(dialog).findByTestId(
    "integration-connected",
    {},
    { timeout: 4000 },
  );
  expect(done.textContent).toContain("person@example.test");
  expect(done.textContent).not.toContain("dbid:Synthetic_Account");
  // The page's one unscoped read resumes a sign-in after a reload; every
  // poll of the open dialog names its provider.
  expect(reads.slice(1).length).toBeGreaterThan(0);
  expect(reads.slice(1).every((r) => r.endsWith("?provider=dropbox"))).toBe(
    true,
  );
});

// The connected dialog lists what the grant reached only from a list read
// after this sign-in completed: a renewal's account is already in the old
// list, with the old grant's services.
it("lists a Google grant's services only from a read after the sign-in completed", async () => {
  const attempt = "20261121T080000.000000001";
  const account = (drive: "none" | "full") => ({
    provider: "google",
    address: "person@example.test",
    checked_at: "2026-11-21T08:00:00Z",
    services: [
      { id: "mail", state: "ok", access: "full" },
      { id: "drive", state: "ok", access: drive },
    ],
  });
  const list = (drive: "none" | "full") => ({
    schema_version: 1,
    providers: [
      {
        id: "google",
        available: true,
        login: "pasted_redirect",
        services: ["drive", "mail"],
      },
    ],
    skill: "current",
    accounts: [account(drive)],
  });
  const login = (state: string) => ({
    schema_version: 1,
    state,
    provider: "google",
    attempt_id: attempt,
    relogin: true,
    ...(state === "open_url"
      ? {
          authorization_url:
            "https://accounts.example.test/auth?client_id=c&state=s",
          redirect_prefix: "http://127.0.0.1",
          expires_at: "2099-01-01T00:00:00Z",
        }
      : { address: "person@example.test" }),
  });
  let completed = false;
  let release: (r: Response) => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/v1/integrations")
        return completed
          ? new Promise<Response>((r) => {
              release = r;
            })
          : json(list("none"));
      if (url.split("?")[0] !== "/api/v1/integrations/login")
        return new Response("", { status: 404 });
      if (init?.method === "POST") return json(login("open_url"));
      if (init?.method === "PUT") {
        completed = true;
        return json(login("completed"));
      }
      return json(login(completed ? "completed" : "open_url"));
    }),
  );
  render(<IntegrationsSettings csrf="session-a" />);
  await userEvent.click(await screen.findByTestId("integration-add-google"));
  const dialog = await screen.findByTestId("integration-dialog");
  const go = within(dialog).queryByTestId("integration-continue");
  if (go) await userEvent.click(go);
  await userEvent.click(
    await within(dialog).findByTestId("integration-provider-link"),
  );
  await userEvent.type(
    within(dialog).getByTestId("integration-redirect-input"),
    "http://127.0.0.1/?code=x&state=s",
  );
  await userEvent.keyboard("{Enter}");
  await within(dialog).findByTestId("integration-connected");
  // The old list still says Drive was not granted; it is not shown.
  expect(within(dialog).queryByTestId("gc-grant-summary")).toBeNull();
  release(json(list("full")));
  const summary = await within(dialog).findByTestId("gc-grant-summary");
  expect(
    [...summary.querySelectorAll("li")].map((li) => li.dataset.access),
  ).toEqual(["full", "full"]);
});

// A list read that a removal overtakes may have left the host before the
// removal; its answer must not bring the removed connection back. Here the
// read the Tarkista press starts is held until the removal has answered.
it("does not let a list read older than a removal bring the removed connection back", async () => {
  const tenant = "9a4e7b21-5c3d-4f60-8e1a-7b2c9d0e4f35";
  const own = "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903";
  const account = (t: string) => ({
    provider: "microsoft",
    address: "person@work.example.test",
    tenant_id: t,
    checked_at: "2026-11-27T08:00:00Z",
    services: [{ id: "onedrive", state: "ok" }],
  });
  let removed = false;
  let release: () => void = () => {};
  let hold = false;
  const removals: unknown[] = [];
  const page = () => ({
    schema_version: 1,
    providers: [
      {
        id: "microsoft",
        available: true,
        login: "device_code",
        services: ["onedrive"],
      },
    ],
    skill: "current",
    accounts: removed ? [account(own)] : [account(own), account(tenant)],
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/v1/integrations") {
        // Answered as the host was when the read arrived.
        const body = page();
        if (hold) {
          hold = false;
          await new Promise<void>((r) => {
            release = r;
          });
        }
        return json(body);
      }
      if (url === "/api/v1/integrations/accounts") {
        removals.push(JSON.parse(String(init?.body)));
        removed = true;
        return json({
          schema_version: 1,
          removed: {
            provider: "microsoft",
            address: "person@work.example.test",
            tenant_id: tenant,
          },
          skill: "current",
        });
      }
      if (url.startsWith("/api/v1/integrations/login"))
        return json({ schema_version: 1, state: "none" });
      return new Response("", { status: 404 });
    }),
  );
  render(<IntegrationsSettings csrf="session-a" />);
  const cards = async () =>
    (await screen.findAllByTestId("integration-account-microsoft")).filter(
      (c) => c.dataset.tenant === tenant,
    );
  const [guest] = await cards();
  hold = true;
  await userEvent.click(within(guest).getByTestId("integration-recheck"));
  await userEvent.click(within(guest).getByTestId("integration-remove-open"));
  await userEvent.click(
    await screen.findByTestId("integration-remove-confirm"),
  );
  await waitFor(() => expect(removals).toHaveLength(1));
  expect(removals[0]).toMatchObject({ tenant_id: tenant });
  await act(async () => release());
  await waitFor(() =>
    expect(screen.getAllByTestId("integration-account-microsoft")).toHaveLength(
      1,
    ),
  );
  expect(
    screen.getByTestId("integration-account-microsoft").dataset.tenant,
  ).toBe(own);
});

const approval = {
  schema_version: 1,
  provider: "microsoft",
  level: "drafts",
  level_name: "Drafts, otherwise read only",
  possible: true,
  allows:
    "Agents can read mail, Teams messages, calendar, contacts and files, organise mail and write mail drafts.",
  unverified:
    "Microsoft shows Unverified when it has not verified the publisher's identity.",
  personal_account:
    "A personal Microsoft account cannot be approved by an organisation administrator.",
  organisation: {
    tenant_id: "e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903",
    own: true,
  },
  client_id: "7c2e5b1a-0d94-4f3b-8a61-3e9f2c7d0004",
  consent_url:
    "https://login.microsoftonline.com/e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903/v2.0/adminconsent?client_id=7c2e5b1a-0d94-4f3b-8a61-3e9f2c7d0004&scope=openid%20profile",
} as const;

const deviceView = {
  schema_version: 1,
  state: "device_code",
  attempt_id: "20261019T094000.000000001",
  provider: "microsoft",
  login_phase: "files",
  relogin: false,
  expires_at: "2099-01-01T00:00:00Z",
  verification_uri: "https://login.microsoft.com/device",
  user_code: "KAJO4XV7T",
  approval,
};

function approvalHost(
  options: {
    onDelete?: () => Response | Promise<Response>;
    view?: unknown;
  } = {},
) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url === "/api/v1/integrations")
        return json({
          schema_version: 1,
          providers: [
            {
              id: "microsoft",
              available: true,
              login: "device_code",
              services: ["mail", "onedrive"],
              levels: [
                {
                  id: "drafts",
                  available: true,
                },
              ],
            },
          ],
          skill: "current",
          accounts: [],
        });
      if (url === "/api/v1/integrations/login" && init?.method === "POST")
        return json(options.view ?? deviceView);
      if (url === "/api/v1/integrations/login" && init?.method === "DELETE") {
        if (options.onDelete) return options.onDelete();
        return json({
          schema_version: 1,
          state: "failed",
          attempt_id: deviceView.attempt_id,
          provider: "microsoft",
          failure: "cancelled",
        });
      }
      if (url === "/api/v1/integrations/login")
        return json(options.view ?? deviceView);
      return new Response("", { status: 404 });
    }),
  );
  return calls;
}

async function openMicrosoftDialog() {
  render(<IntegrationsSettings csrf="session-a" />);
  const tile = await screen.findByTestId("integration-tile-microsoft");
  await userEvent.click(within(tile).getByTestId("integration-connect-open"));
  const dialog = await screen.findByTestId("integration-dialog");
  await userEvent.click(within(dialog).getByTestId("integration-continue"));
  await within(dialog).findByTestId("integration-device-code");
  return dialog;
}

it("shows Microsoft's approval facts in the dialog and opens the ready message", async () => {
  approvalHost();
  const dialog = await openMicrosoftDialog();
  const line = dialog.querySelector("[data-approval-line]");
  expect(line).toBeTruthy();
  expect(within(dialog).getByTestId("integration-show-message")).toBeTruthy();
  await userEvent.click(within(dialog).getByTestId("integration-show-message"));
  const panel = within(dialog).getByTestId("integration-approval-message");
  expect(panel.textContent).toContain(approval.client_id);
  expect(panel.textContent).toContain(askAdminText.fi.allows.drafts);
  expect(panel.textContent).toContain(askAdminText.fi.unverified);
  expect(within(panel).getByTestId("copy-message-url").textContent).toBe(
    approval.consent_url,
  );
  expect(
    within(panel)
      .getByTestId("integration-approval-admin")
      .getAttribute("href"),
  ).toBe(approval.consent_url);
  await userEvent.click(within(panel).getByTestId("integration-approval-back"));
  await expect(
    within(dialog).findByTestId("integration-device-code"),
  ).resolves.toBeTruthy();
  expect(
    within(dialog).queryByTestId("integration-approval-message"),
  ).toBeNull();
});

it("offers only the ready message when no agent is available", async () => {
  approvalHost();
  const dialog = await openMicrosoftDialog();
  expect(within(dialog).queryByTestId("integration-agent-take")).toBeNull();
  expect(within(dialog).getByTestId("integration-show-message")).toBeTruthy();
});

it("cancels the browser sign-in before handing over and stays in the dialog with the error", async () => {
  const calls = approvalHost();
  let handed = false;
  let deleteSeenBeforeHand = false;
  const onAgentApproval = vi.fn(async () => {
    handed = true;
    deleteSeenBeforeHand = calls.includes("DELETE /api/v1/integrations/login");
    return {
      ok: false as const,
      reason: "send" as const,
      conversation: {
        workspace: "ws_fixturework",
        agent: "pi:11111111-1111-4111-8111-111111111111",
      },
    };
  });
  render(
    <IntegrationsSettings csrf="session-a" onAgentApproval={onAgentApproval} />,
  );
  const tile = await screen.findByTestId("integration-tile-microsoft");
  await userEvent.click(within(tile).getByTestId("integration-connect-open"));
  const dialog = await screen.findByTestId("integration-dialog");
  await userEvent.click(within(dialog).getByTestId("integration-continue"));
  await within(dialog).findByTestId("integration-device-code");
  await userEvent.click(within(dialog).getByTestId("integration-agent-take"));
  await waitFor(() => expect(handed).toBe(true));
  expect(deleteSeenBeforeHand).toBe(true);
  const error = await within(dialog).findByTestId("integration-handover-error");
  expect(error.textContent).toContain("perillemenoa");
  expect(
    within(error)
      .getByTestId("integration-handover-conversation")
      .getAttribute("href"),
  ).toBe(
    "/workspaces/ws_fixturework?conversation=pi%3A11111111-1111-4111-8111-111111111111",
  );
  expect(dialog).toBeTruthy();
  expect(onAgentApproval).toHaveBeenCalledWith(
    "drafts",
    "Luonnokset, muu vain luku",
    expect.any(Function),
  );
});

it("says why a level cannot be approved on this site instead of offering the buttons", async () => {
  approvalHost({
    view: {
      ...deviceView,
      approval: {
        schema_version: 1,
        provider: "microsoft",
        level: "drafts",
        level_name: "Drafts, otherwise read only",
        possible: false,
        reason: "site_rule",
        message: "The site's Microsoft 365 rule does not allow this level.",
        allows: approval.allows,
        unverified: approval.unverified,
        personal_account: approval.personal_account,
      },
    },
  });
  const dialog = await openMicrosoftDialog();
  const reason = await within(dialog).findByTestId(
    "integration-approval-reason",
  );
  expect(reason.textContent).toContain(askAdminText.fi.cannotApprove.site_rule);
  expect(within(dialog).queryByTestId("integration-agent-take")).toBeNull();
  expect(within(dialog).queryByTestId("integration-show-message")).toBeNull();
});

it("a late handoff result does not replace a replacement sign-in dialog", async () => {
  approvalHost();
  let resolveHandover: (value: { ok: false; reason: "send" }) => void =
    () => {};
  const onAgentApproval = vi.fn(
    () =>
      new Promise<{ ok: false; reason: "send" }>((resolve) => {
        resolveHandover = resolve;
      }),
  );
  render(
    <IntegrationsSettings csrf="session-a" onAgentApproval={onAgentApproval} />,
  );
  const tile = await screen.findByTestId("integration-tile-microsoft");
  await userEvent.click(within(tile).getByTestId("integration-connect-open"));
  const dialog = await screen.findByTestId("integration-dialog");
  await userEvent.click(within(dialog).getByTestId("integration-continue"));
  await within(dialog).findByTestId("integration-device-code");
  await userEvent.click(within(dialog).getByTestId("integration-agent-take"));
  await waitFor(() => expect(onAgentApproval).toHaveBeenCalledTimes(1));
  await userEvent.click(within(dialog).getByTestId("dialog-close"));
  await waitFor(() =>
    expect(screen.queryByTestId("integration-dialog")).toBeNull(),
  );
  // Open a replacement sign-in while the old handoff is still pending.
  await userEvent.click(within(tile).getByTestId("integration-connect-open"));
  const replacement = await screen.findByTestId("integration-dialog");
  await userEvent.click(
    within(replacement).getByTestId("integration-continue"),
  );
  await within(replacement).findByTestId("integration-device-code");
  await act(async () => {
    resolveHandover({ ok: false, reason: "send" });
  });
  expect(
    within(replacement).getByTestId("integration-device-code"),
  ).toBeTruthy();
  expect(screen.queryByTestId("integration-handover-error")).toBeNull();
});
