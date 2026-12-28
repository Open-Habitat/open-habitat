import AxeBuilder from "@axe-core/playwright";
import type { CDPSession } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest(false, {
  BROWSER_HOST_LOCAL_SIGN_IN: "1",
  BROWSER_HOST_LAB: process.env.OH_VISUAL_CAPTURE === "1" ? "1" : "0",
});
const host = hostOrigin.replace("127.0.0.1", "localhost");
test.use({
  baseURL: host,
  ignoreHTTPSErrors: true,
  locale: "fi-FI",
  reducedMotion: "reduce",
  viewport: { width: 1440, height: 1000 },
});
async function authenticator(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId: id } = await cdp.send(
    "WebAuthn.addVirtualAuthenticator",
    {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    },
  );
  return { cdp, id };
}
async function link(page: Page) {
  const result = await page.request.post(`${host}/fixture/sign-in-link`);
  return (await result.json()).secret as string;
}
async function completeOwnerSetup(page: Page) {
  const secret = await link(page);
  await page.goto(`/setup#${secret}`);
  await expect(page).toHaveURL(`${host}/setup`);
  await expect(page.getByTestId("name-taken")).toBeVisible();
  // Root's suggestion is enough for the name; only the occupied account
  // needs changing before the one passkey action enters Habitat.
  await expect(page.getByTestId("setup-display")).toHaveValue("alice");
  await page.getByTestId("name-alternative").click();
  await page.getByTestId("create-passkey").click();
  await expect(page).not.toHaveURL(/\/setup/);
  return secret;
}
async function setup(page: Page) {
  const secret = await completeOwnerSetup(page);
  await page.goto("/settings/account");
  await expect(page.getByTestId("passkey-row")).toHaveCount(1);
  return secret;
}
for (const width of [1440, 390]) {
  test(`@local-invites owner invites and the new person joins at ${width}px`, async ({
    page,
    browser,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await authenticator(page);
    await setup(page);
    await page.goto("/settings/users");
    const invites = page.getByTestId("server-invites");
    const mint = async (note: string, administrator = false) => {
      await invites.getByTestId("invite-open").click();
      await invites.getByTestId("invite-note").fill(note);
      if (administrator) await invites.getByRole("checkbox").check();
      await invites.getByTestId("invite-mint").click();
      const address = invites
        .getByTestId("invite-created")
        .getByRole("textbox");
      await expect(address).toHaveValue(
        /^https:\/\/localhost:\d+\/setup#[\w-]{43}$/,
      );
      const url = await address.inputValue();
      await invites.getByTestId("invite-done").click();
      await expect(address).toHaveCount(0);
      return url;
    };
    const revoked = await mint("Unused invite");
    await invites
      .getByTestId("invite-row")
      .filter({ hasText: "Unused invite" })
      .getByTestId("invite-revoke")
      .click();
    await expect(
      invites.getByTestId("invite-row").filter({ hasText: "Unused invite" }),
    ).toContainText("Peruttu");
    const administrator = width === 1440;
    const active = await mint("New collaborator", administrator);
    const other = await browser.newContext({
      baseURL: host,
      ignoreHTTPSErrors: true,
      locale: "fi-FI",
      viewport: { width, height: 900 },
      isMobile: width < 500,
      hasTouch: width < 500,
    });
    try {
      const invited = await other.newPage();
      await authenticator(invited);
      await invited.goto(revoked);
      await expect(invited.getByTestId("passkey-error")).toHaveAttribute(
        "data-code",
        "sign_in_link_revoked",
      );
      await invited.goto(active);
      await expect(invited).toHaveURL(`${host}/setup`);
      await expect(
        invited.getByRole("heading", { name: "Luo oma Habitat-tili" }),
      ).toBeVisible();
      await expect(invited.getByTestId("setup-display")).toHaveValue("");
      await invited.getByTestId("setup-account").fill("bob");
      await invited.getByTestId("setup-display").fill("New Collaborator");
      const finished = invited.waitForResponse((response) =>
        response.url().endsWith("/auth/setup/finish"),
      );
      await invited.getByTestId("create-passkey").click();
      expect((await finished).status()).toBe(200);
      await expect(invited).not.toHaveURL(/\/setup/);
      const access = await other.request.get(
        `${host}/api/v1/server/access/invites`,
      );
      expect(access.status()).toBe(administrator ? 200 : 403);
      const response = await page.request.get(`${host}/api/v1/server/access`);
      expect(response.status()).toBe(200);
      const { entries } = await response.json();
      const invitee = entries.find(
        (entry: { username?: string }) => entry.username === "bob",
      );
      expect(invitee).toMatchObject({
        source: "site_admin",
        state: "joined",
        actor: "local:aaaaaaaaaaaaaaaaaaaaaaaaaa",
      });
      await page.reload();
      await expect(page.getByTestId(`access-row-${invitee.id}`)).toBeVisible();
      await expect(page.getByTestId("access-list-warning")).toHaveCount(0);
      await expect(invites.getByTestId("invite-open")).toBeVisible();
      await expect(
        invites
          .getByTestId("invite-row")
          .filter({ hasText: "New collaborator" }),
      ).toHaveAttribute("data-state", "used");
      await invited.goto(active);
      await expect(invited.getByTestId("passkey-error")).toHaveAttribute(
        "data-code",
        "sign_in_link_used",
      );
    } finally {
      await other.close();
    }
  });

  test(`@invitee-recovery a person recovers the same invited account at ${width}px`, async ({
    page,
    browser,
  }) => {
    await authenticator(page);
    await completeOwnerSetup(page);
    const ownerSession = await page.request.get("/auth/session");
    expect(ownerSession.ok()).toBe(true);
    const { csrf } = await ownerSession.json();
    const invite = await page.request.post(
      "/api/v1/server/access/invites/mint",
      {
        headers: { Origin: host, "X-Agent-Host-CSRF": csrf },
        data: { note: "", administrator: false },
      },
    );
    expect(invite.ok()).toBe(true);
    const { link: invitation } = await invite.json();

    const newDevice = () =>
      browser.newContext({
        baseURL: host,
        ignoreHTTPSErrors: true,
        locale: "fi-FI",
        viewport: { width, height: 900 },
        isMobile: width < 500,
        hasTouch: width < 500,
      });
    const [original, recoveredContext] = await Promise.all([
      newDevice(),
      newDevice(),
    ]);
    try {
      const invited = await original.newPage();
      await authenticator(invited);
      await invited.goto(invitation);
      await invited.getByTestId("setup-account").fill("bob");
      await invited.getByTestId("setup-display").fill("New Collaborator");
      await invited.getByTestId("create-passkey").click();
      await expect(invited).not.toHaveURL(/\/setup/);
      const originalSession = await invited.request.get("/auth/session");
      expect(originalSession.ok()).toBe(true);
      const { web_identity_id: originalIdentity } =
        await originalSession.json();
      expect(originalIdentity).toMatch(/^wid_/);

      const recoveryLink = await page.request.post(
        `${host}/fixture/sign-in-link?person=bob`,
      );
      expect(recoveryLink.ok()).toBe(true);
      const { secret } = await recoveryLink.json();
      const recovered = await recoveredContext.newPage();
      await authenticator(recovered);
      await recovered.goto("/workspaces");
      await expect(
        recovered.getByText(/pyydä palvelimen ylläpitäjältä palautuslinkki/),
      ).toBeVisible();
      await recovered.goto(`/setup#${secret}`);
      await expect(recovered).toHaveURL(`${host}/setup`);
      await expect(
        recovered.getByRole("heading", {
          name: "Luo uusi pääsyavain tilillesi",
        }),
      ).toBeVisible();
      await expect(recovered.getByText("New Collaborator")).toBeVisible();
      await expect(recovered.getByText("bob", { exact: true })).toBeVisible();
      await recovered.getByTestId("create-passkey").click();
      await expect(recovered.getByTestId("recovery-remove")).toBeChecked();
      const keep = width === 390;
      await recovered
        .getByTestId(keep ? "recovery-keep" : "recovery-finish")
        .click();
      await expect(recovered).not.toHaveURL(/\/setup/);
      const session = await recovered.request.get("/auth/session");
      expect(session.ok()).toBe(true);
      expect(await session.json()).toMatchObject({
        web_identity_id: originalIdentity,
      });
      expect((await original.request.get("/auth/session")).status()).toBe(
        keep ? 200 : 401,
      );
      expect((await page.request.get("/auth/session")).status()).toBe(200);
      await recovered.goto(`/setup#${secret}`);
      await expect(recovered.getByTestId("passkey-error")).toHaveAttribute(
        "data-code",
        "sign_in_link_used",
      );
    } finally {
      await Promise.all([original.close(), recoveredContext.close()]);
    }
  });
}

test("@local-invites Explain mode blocks making an invite", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await authenticator(page);
  await setup(page);
  const session = await (await page.request.get("/auth/session")).json();
  const headers = { Origin: host, "X-Agent-Host-CSRF": session.csrf };
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers,
        data: { experimental: { "explain-mode": true } },
      })
    ).ok(),
  ).toBe(true);
  for (const language of ["fi", "en-US"]) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    expect(
      (
        await page.request.put("/api/v1/account/preferences", {
          headers,
          data: { language },
        })
      ).ok(),
    ).toBe(true);
    await page.goto("/workspaces");
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-explain").click();
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-settings").click();
    await page.getByTestId("settings-palvelin").click();
    await page.getByTestId("settings-kayttajat").click();
    await page.getByTestId("invite-open").click();
    const mintButton = page.getByTestId("invite-mint");
    const card = page.getByTestId("explain-card");
    let writes = 0;
    const watch = (r: { method(): string; url(): string }) => {
      if (r.method() === "POST" && r.url().endsWith("/invites/mint")) writes++;
    };
    page.on("request", watch);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.mouse.move(1, 41);
      await mintButton.scrollIntoViewIfNeeded();
      await mintButton.hover();
      await expect(card).toHaveAttribute("data-card", "M55");
      await expect(card).toBeVisible();
      await expect(card).toContainText(
        language === "fi" ? "Luo kutsulinkki" : "Create invitation link",
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (process.env.OH_INVITE_EXPLAIN_EVIDENCE) {
        await page.screenshot({
          path: `${process.env.OH_INVITE_EXPLAIN_EVIDENCE}/${language}-${width}.png`,
        });
      }
    }
    await mintButton.click();
    expect(writes).toBe(0);
    await expect(mintButton).toBeVisible();
    page.off("request", watch);
  }
});

async function localGitHub(page: Page) {
  await authenticator(page);
  await setup(page);
  await page.goto("/settings/code-hosts");
  return page.getByTestId("local-github-action");
}

async function getGitHubDeviceCode(page: Page) {
  await page.getByTestId("local-github-action").click();
  await expect(page.getByTestId("local-github-code")).toHaveCount(0);
  await page.getByTestId("local-github-continue").click();
  await expect(page.getByTestId("local-github-code")).toHaveText("B4K7-QX2M");
  await expect(page.getByTestId("local-github-device")).toHaveAttribute(
    "href",
    "https://github.com/login/device",
  );
}

test("@local-github local passkey settings can connect and disconnect without signing out of Habitat", async ({
  page,
}) => {
  const action = await localGitHub(page);
  const before = await (await page.request.get("/auth/session")).json();
  await getGitHubDeviceCode(page);
  const axe = await new AxeBuilder({ page })
    .include('[data-testid="local-github-dialog"]')
    .analyze();
  expect(axe.violations).toEqual([]);
  expect((await page.request.post("/fixture/github-approve")).status()).toBe(
    204,
  );
  await expect(page.getByTestId("local-github-dialog")).toHaveCount(0);
  await expect(page.getByTestId("local-github-status")).toContainText(
    "fixture-octo",
  );
  expect(
    (
      await page.request.delete("/api/v1/integrations/github", {
        headers: { Origin: host, "X-Agent-Host-CSRF": before.csrf },
        data: { generation: "a".repeat(64) },
      })
    ).ok(),
  ).toBe(false);
  await action.click();
  const finish = page.waitForResponse((response) =>
    response.url().endsWith("/auth/passkey/github-disconnect/finish"),
  );
  await page.getByTestId("local-github-confirm").click();
  expect((await finish).ok()).toBe(true);
  await expect(page.getByTestId("local-github-dialog")).toHaveCount(0);
  const status = await page.request.get("/api/v1/integrations/github");
  expect(await status.json()).toEqual({
    schema_version: 1,
    state: "disconnected",
  });
  const after = await (await page.request.get("/auth/session")).json();
  expect(after.csrf).toBe(before.csrf);
  await expect(page).toHaveURL(/\/settings\/code-hosts$/);
});

test("@local-github picks, searches and clones a private repository from a local account", async ({
  page,
}) => {
  await localGitHub(page);
  await getGitHubDeviceCode(page);
  expect((await page.request.post("/fixture/github-approve")).status()).toBe(
    204,
  );
  await expect(page.getByTestId("local-github-dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/settings\/code-hosts$/);
  await page.goto("/workspaces/new");
  const personal = page.getByTestId("repository-option-fixture-octo/personal");
  const team = page.getByTestId("repository-option-fixture-org/team-tools");
  await expect(personal).toBeVisible();
  await expect(team).toBeVisible();
  await page.getByTestId("repository-search").fill("team-tools");
  await expect(personal).toHaveCount(0);
  await team.click();
  expect((await page.request.post("/fixture/clone?mode=hold")).ok()).toBe(true);
  await page.getByTestId("repository-clone").click();
  await expect(page.getByTestId("clone-job")).toBeVisible();
  expect((await page.request.post("/fixture/clone?mode=release")).ok()).toBe(
    true,
  );
  await expect(page.getByTestId("cloned-workspace-open")).toBeVisible();
  await team.click();
  await expect(page.getByTestId("repo-details")).toHaveAttribute(
    "data-state",
    "workspace",
  );
});

test("@local-github cancelling the device dialog cancels the owned native attempt", async ({
  page,
}) => {
  await localGitHub(page);
  await getGitHubDeviceCode(page);
  const login = "/api/v1/integrations/login?provider=github";
  const before = await page.request.get(login);
  expect(before.status()).toBe(200);
  const attempt = await before.json();
  expect(attempt).toMatchObject({
    provider: "github",
    state: "device_code",
    attempt_id: expect.any(String),
  });
  await page.reload();
  await expect(page.getByTestId("local-github-code")).toHaveText("B4K7-QX2M");
  const cancelled = page.waitForResponse(
    (response) =>
      response.request().method() === "DELETE" &&
      response.url() === `${host}/api/v1/integrations/login`,
  );
  await page.getByTestId("local-github-cancel").click();
  const response = await cancelled;
  expect(response.request().postDataJSON()).toEqual({
    action: "cancel",
    attempt_id: attempt.attempt_id,
  });
  expect(response.status()).toBe(200);
  // A 200 waits for the native attempt to stop. Read its final state from
  // the host rather than relying on Chromium to retain the DELETE body.
  const after = await page.request.get(login);
  expect(after.status()).toBe(200);
  expect(await after.json()).toMatchObject({
    provider: "github",
    attempt_id: attempt.attempt_id,
    state: "failed",
    failure: "cancelled",
  });
  await expect(page.getByTestId("local-github-dialog")).toHaveCount(0);
  const status = await page.request.get("/api/v1/integrations/github");
  expect(await status.json()).toEqual({
    schema_version: 1,
    state: "disconnected",
  });
});

async function newKey(page: Page, old: { cdp: CDPSession; id: string }) {
  await old.cdp.send("WebAuthn.removeVirtualAuthenticator", {
    authenticatorId: old.id,
  });
  const next = await authenticator(page);
  await page.getByTestId("passkey-add").click();
  await expect(page.getByTestId("passkey-row")).toHaveCount(2);
  return next;
}
test("setup, second browser sign-in, add, rename, current revoke and last guard", async ({
  page,
  browser,
}) => {
  const original = await authenticator(page);
  await setup(page);
  await expect(page.getByTestId("passkey-revoke")).toBeDisabled();
  const { credentials } = await original.cdp.send("WebAuthn.getCredentials", {
    authenticatorId: original.id,
  });
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    locale: "fi-FI",
  });
  try {
    const other = await context.newPage();
    await other.clock.install();
    const imported = await authenticator(other);
    await imported.cdp.send("WebAuthn.addCredential", {
      authenticatorId: imported.id,
      credential: credentials[0],
    });
    await other.goto(host);
    await other.evaluate(() => {
      const get = navigator.credentials.get.bind(navigator.credentials);
      navigator.credentials.get = async () => {
        navigator.credentials.get = get;
        throw new DOMException("Canceled", "NotAllowedError");
      };
    });
    await other.getByTestId("passkey-sign-in").click();
    await expect(other.getByTestId("passkey-error")).toHaveAttribute(
      "data-code",
      "cancelled",
    );
    await other.getByTestId("passkey-sign-in").click();
    await expect(other.getByTestId("passkey-sign-in")).not.toBeVisible();
    await other.goto(`${host}/settings/account`);
    await expect(other.getByTestId("passkey-row")).toHaveCount(1);
    await newKey(other, imported);
    const added = other
      .getByTestId("passkey-row")
      .filter({ has: other.locator('[data-testid="passkey-rename"]') })
      .last();
    await added.getByTestId("passkey-rename").click();
    await other.getByTestId("passkey-name").fill("Spare key");
    await other.getByTestId("passkey-confirm-go").click();
    await expect(added).toContainText("Spare key");
    await other.request.post(`${host}/fixture/passkey-clock?seconds=660`);
    await other.clock.fastForward(11 * 60 * 1000);
    await other
      .locator('[data-testid="passkey-row"][data-current="true"]')
      .getByTestId("passkey-revoke")
      .click();
    await other.getByTestId("passkey-confirm-go").click();
    await expect(other.getByTestId("passkey-sign-in")).toBeVisible();
    await expect(other).toHaveURL(/passkey_removed=1/);
    await other.getByTestId("passkey-sign-in").click();
    await expect(other.getByTestId("passkey-sign-in")).not.toBeVisible();
    await other.goto(`${host}/settings/account`);
    await expect(other.getByTestId("passkey-row")).toHaveCount(1);
    await expect(other.getByTestId("passkey-revoke")).toBeDisabled();
    await page.reload();
    await expect(page.getByTestId("passkey-sign-in")).toBeVisible();
  } finally {
    await context.close();
  }
});
test("stale verification is in-card and device-link sessions cannot add or revoke", async ({
  page,
  browser,
}) => {
  let auth = await authenticator(page);
  await page.clock.install();
  await setup(page);
  // Control both clocks: the browser's affordance and the gateway's authority.
  await page.request.post(`${host}/fixture/passkey-clock?seconds=660`);
  await page.clock.fastForward(11 * 60 * 1000);
  await page.getByTestId("passkey-add").click();
  await expect(page.getByTestId("passkey-verify-reason")).toBeVisible();
  const assertion = page.waitForResponse((r) =>
    r.url().endsWith("/auth/passkey/verify/finish"),
  );
  // Hold add/begin until the verified key has been replaced by a fresh device.
  await page.route("**/auth/passkeys/add/begin", async (route) => {
    await auth.cdp.send("WebAuthn.removeVirtualAuthenticator", {
      authenticatorId: auth.id,
    });
    auth = await authenticator(page);
    await route.continue();
  });
  await page.getByTestId("passkey-confirm-go").click();
  expect((await assertion).status()).toBe(200);
  await expect(page.getByTestId("passkey-row")).toHaveCount(2);
  const session = await (await page.request.get(`${host}/auth/session`)).json();
  const minted = await page.request.post(`${host}/auth/link`, {
    headers: { Origin: host, "X-Agent-Host-CSRF": session.csrf },
  });
  const { token } = await minted.json();
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    locale: "fi-FI",
  });
  try {
    await context.request.post(`${host}/auth/link/redeem`, {
      headers: { Origin: host },
      data: { token },
    });
    const other = await context.newPage();
    await other.goto(`${host}/settings/account`);
    await expect(other.getByTestId("passkey-row")).toHaveCount(2);
    await expect(other.getByTestId("passkey-add")).toBeDisabled();
    for (const button of await other.getByTestId("passkey-revoke").all())
      await expect(button).toBeDisabled();
    await expect(other.getByTestId("passkey-link-sign-in")).toBeVisible();
  } finally {
    await context.close();
  }
});
test("used and expired links; recovery removes old credentials and ends their sessions", async ({
  page,
}) => {
  const auth = await authenticator(page);
  const secret = await setup(page);
  const previousCookie = (await page.context().cookies())
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  await page.goto(`/setup#${secret}`);
  await expect(page.getByTestId("passkey-error")).toHaveAttribute(
    "data-code",
    "sign_in_link_used",
  );
  const expired = await link(page);
  await page.request.post(`${host}/fixture/reset-clock`);
  await page.goto(`/setup#${expired}`);
  await expect(page.getByTestId("passkey-error")).toHaveAttribute(
    "data-code",
    "sign_in_link_expired",
  );
  const recovery = await link(page);
  expect(
    (
      await page.request.get(`${host}/auth/session`, {
        headers: { Cookie: previousCookie },
      })
    ).status(),
  ).toBe(200);
  await auth.cdp.send("WebAuthn.removeVirtualAuthenticator", {
    authenticatorId: auth.id,
  });
  await authenticator(page);
  await page.goto(`/setup#${recovery}`);
  await page.getByTestId("create-passkey").click();
  await expect(page.getByTestId("recovery-remove")).toBeChecked();
  // The registration expires before the grant. Retrying must create a new
  // ceremony, never resubmit the spent finish payload.
  await page.request.post(`${host}/fixture/passkey-clock?seconds=360`);
  await page.getByTestId("recovery-finish").click();
  await expect(page.getByTestId("passkey-error")).toHaveAttribute(
    "data-code",
    "passkey_challenge_unavailable",
  );
  await page.getByTestId("create-passkey").click();
  await expect(page.getByTestId("recovery-remove")).toBeChecked();
  await page.getByTestId("recovery-finish").click();
  await expect(page).not.toHaveURL(/\/setup/);
  await page.goto("/settings/account");
  await expect(page.getByTestId("passkey-row")).toHaveCount(1);
  expect(
    (
      await page.request.get(`${host}/auth/session`, {
        headers: { Cookie: previousCookie },
      })
    ).status(),
  ).toBe(401);
});
test("local sign-in preserves a conversation link's unsent draft", async ({
  page,
}) => {
  await authenticator(page);
  await setup(page);
  await page.goto("/settings/risky-features#conversation-links");
  await page.getByTestId("risky-conversation-links-allow").click();
  await page.getByTestId("risky-allow-confirm").click();
  await expect(
    page.getByTestId("risky-conversation-links-state"),
  ).toHaveAttribute("data-on", "");
  await page.context().clearCookies();
  await page.goto("/new/ordinary-dir#n=5&draft=hello");
  await page.getByTestId("passkey-sign-in").click();
  await expect(page.getByTestId("message-input")).toHaveValue("hello");
});
test("local onboarding never offers a way back into GitHub repositories", async ({
  page,
}) => {
  await authenticator(page);
  await setup(page);
  await page.request.get(`${host}/fixture/scenario?value=pi-onboarding`);
  await page.request.get(`${host}/fixture/pi-state?value=missing`);
  await page.goto("/");
  await expect(page.getByTestId("pi-sign-in-title")).toBeVisible();
  await expect(page.getByTestId("pi-back-to-repositories")).toHaveCount(0);
  await expect(page.getByTestId("onboarding-step-repositories")).toHaveCount(0);
  await expect(page.getByTestId("onboarding-step-github")).toHaveCount(0);
});
for (const locale of ["fi-FI", "en-US"])
  test.describe(locale, () => {
    test.use({ locale });
    for (const theme of ["light", "dark"])
      for (const width of [1440, 390]) {
        test(`accessibility ${theme} ${width}`, async ({ page }) => {
          await page.setViewportSize({ width, height: 1000 });
          await page.addInitScript(
            (theme) => localStorage.setItem("nah:theme", theme),
            theme,
          );
          await authenticator(page);
          const secret = await link(page);
          await page.goto(`/setup#${secret}`);
          await expect(page.getByTestId("name-taken")).toBeVisible();
          expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
            [],
          );
          if (process.env.OH_VISUAL_CAPTURE === "1")
            await snapshot(
              page,
              `/var/tmp/agent-keep/local-sign-in-6/setup-${locale}-${theme}-${width}`,
              { labOrigin: host },
            );
          await page.getByTestId("setup-display").fill("Example Owner");
          await page.getByTestId("name-alternative").click();
          await page.getByTestId("create-passkey").click();
          await expect(page).not.toHaveURL(/\/setup/);
          await page.goto("/settings/account");
          await expect(page.getByTestId("passkey-row")).toHaveCount(1);
          expect(
            (
              await new AxeBuilder({ page })
                .include('[data-testid="passkey-settings"]')
                .analyze()
            ).violations,
          ).toEqual([]);
          if (process.env.OH_VISUAL_CAPTURE === "1")
            await snapshot(
              page,
              `/var/tmp/agent-keep/local-sign-in-6/settings-${locale}-${theme}-${width}`,
              { labOrigin: host },
            );
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true);
          const session = await (
            await page.request.get(`${host}/auth/session`)
          ).json();
          expect(
            (
              await page.request.put(`${host}/api/v1/account/preferences`, {
                headers: { Origin: host, "X-Agent-Host-CSRF": session.csrf },
                data: { experimental: { "explain-mode": true } },
              })
            ).ok(),
          ).toBe(true);
          await page.reload();
          await page.getByTestId("settings-close").click();
          if (await page.getByTestId("navigation-open").isVisible())
            await page.getByTestId("navigation-open").click();
          await page.getByTestId("account-menu-trigger").click();
          await page.getByTestId("menu-explain").click();
          await page.getByTestId("account-menu-trigger").click();
          await page.getByTestId("menu-settings").click();
          await page.getByTestId("settings-tili").click();
          await page.getByTestId("passkey-add").hover();
          await expect(page.getByTestId("explain-card")).toHaveAttribute(
            "data-card",
            "PK02",
          );
          let starts = 0;
          page.on("request", (r) => {
            if (r.url().endsWith("/auth/passkeys/add/begin")) starts++;
          });
          await page.getByTestId("passkey-add").click();
          await expect(page.getByTestId("passkey-row")).toHaveCount(1);
          expect(starts).toBe(0);
          if (process.env.OH_VISUAL_CAPTURE === "1")
            await snapshot(
              page,
              `/var/tmp/agent-keep/local-sign-in-6/explain-${locale}-${theme}-${width}`,
              { labOrigin: host },
            );
        });
      }
  });

for (const width of [1440, 390]) {
  for (const [locale, cloneLabel, connectLabel, help] of [
    ["fi-FI", "Kloonaa GitHubista", "Yhdistä GitHub", /Avaa asetukset/],
    ["en-US", "Clone from GitHub", "Connect GitHub", /Opens Settings/],
  ] as const) {
    test.describe(`${locale}, ${width}px`, () => {
      test.use({ locale, viewport: { width, height: 900 } });
      test("@workspace-source local workspace starts on a folder and can lead to GitHub", async ({
        page,
      }) => {
        await authenticator(page);
        await setup(page);
        const session = await (await page.request.get("/auth/session")).json();
        expect(
          (
            await page.request.put("/api/v1/account/preferences", {
              headers: { Origin: host, "X-Agent-Host-CSRF": session.csrf },
              data: { experimental: { "explain-mode": true } },
            })
          ).ok(),
        ).toBe(true);
        await page.route("**/api/v1/snapshot", async (route) => {
          const response = await route.fetch();
          const body = await response.json();
          body.auth.native_github = { state: "disconnected" };
          await route.fulfill({ response, json: body });
        });
        const githubRequests: string[] = [];
        page.on("request", (r) => {
          if (r.url().includes("/auth/github/")) githubRequests.push(r.url());
        });
        await page.goto("/workspaces");
        await page.getByRole("main").getByTestId("workspace-create").click();
        await expect(page.getByTestId("directory-name")).toBeVisible();
        await expect(page.getByTestId("create-directory")).toBeVisible();
        await page.getByText(cloneLabel, { exact: true }).click();
        await page.reload();
        await expect(page.getByTestId("directory-name")).toHaveCount(0);
        const connect = page.getByRole("link", {
          name: connectLabel,
          exact: true,
        });
        await expect(connect).toBeVisible();
        if (width === 390) await page.getByTestId("navigation-open").click();
        await page.getByTestId("account-menu-trigger").click();
        await page.getByTestId("menu-explain").click();
        const drawerClose = page.locator(".ah-mobile-close");
        if (width === 390 && (await drawerClose.isVisible()))
          await drawerClose.click();
        await connect.hover();
        const card = page.getByTestId("explain-card");
        await expect(card).toHaveAttribute("data-card", "N20");
        await expect(card).toContainText(help);
        await expect(card).toBeInViewport();
        await connect.click();
        await expect(page.getByTestId("local-github-action")).toBeVisible();
        expect(githubRequests).toEqual([]);
      });
    });
  }
}

for (const journey of [
  { entry: "/", refuse: false },
  { entry: "/workspaces", refuse: false },
  { entry: "/", refuse: true },
])
  test(`@first-login preferences after passkey and model onboarding: ${journey.entry}, refusal=${journey.refuse}`, async ({
    page,
  }) => {
    await page.request.get("/fixture/scenario?value=pi-onboarding");
    await page.request.get("/fixture/pi-state?value=missing");
    await page.request.get("/fixture/keep-workspaces?names=none");
    await authenticator(page);
    const secret = await link(page);
    await page.goto(`/setup#${secret}`);
    await page.getByTestId("name-alternative").click();
    await page.getByTestId("create-passkey").click();
    await expect(page).toHaveURL(`${host}/`);
    if (journey.entry !== "/") await page.goto(journey.entry);
    await expect(page.getByTestId("pi-sign-in-title")).toBeVisible();
    await page.getByTestId("pi-attempt-start").click();
    await expect(page.getByTestId("pi-device-code")).toBeVisible();
    await page.request.get("/fixture/pi-state?value=usable");
    await expect(page.getByTestId("instructions-step")).toBeVisible({
      timeout: 12000,
    });
    let creates = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith("/api/v1/conversations"))
        creates++;
    });
    if (journey.refuse)
      await page.route("**/api/v1/workspaces", (route) =>
        route.request().method() === "POST"
          ? route.fulfill({ status: 503, json: { error: "unavailable" } })
          : route.continue(),
      );
    await page.getByTestId("note-start").click();
    if (journey.refuse) {
      await expect(page.getByTestId("rail-creation-problem")).toBeVisible();
      expect(creates).toBe(0);
      await page.unroute("**/api/v1/workspaces");
      // The failure leaves the ordinary Settings retry usable, not a lost request.
      await page.goto("/settings/tili");
      await page.getByTestId("instructions-with-agent").click();
      await page.getByTestId("note-start").click();
    }
    await expect(page).toHaveURL(/\/workspaces\/ws_[^?]+\?conversation=pi/);
    await expect(page.getByTestId("message-input")).toHaveValue("");
    expect(creates).toBe(1);
    const after = await (await page.request.get("/api/v1/snapshot")).json();
    expect(after.workspaces).toHaveLength(1);
  });

test("@first-login preferences create one local workspace after a failed attempt and double click", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=pi-onboarding");
  await page.request.get("/fixture/pi-state?value=usable");
  await page.request.get("/fixture/keep-workspaces?names=none");
  await authenticator(page);
  await setup(page);
  await page.goto("/settings/tili");
  const initial = await (await page.request.get("/api/v1/snapshot")).json();
  expect(initial.workspaces).toEqual([]);
  expect(initial.auth.native_github.state).not.toBe("connected");
  await page.getByTestId("instructions-with-agent").click();
  await expect(page.getByTestId("note-instruction")).toHaveCount(0);
  let creates = 0;
  const writes: unknown[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/api/v1/workspaces"))
      writes.push(r.postDataJSON());
    if (r.method() === "POST" && r.url().endsWith("/api/v1/conversations"))
      creates++;
  });
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/workspaces", async (route) => {
    await held;
    await route.fulfill({ status: 503, json: { error: "unavailable" } });
  });
  await page.getByTestId("note-start").click();
  await expect(page.getByTestId("step-later")).toBeDisabled();
  await expect(page.getByTestId("note-start")).toBeDisabled();
  release();
  await expect(page.getByTestId("note-start-error")).toBeVisible();
  expect(creates).toBe(0);
  await page.unroute("**/api/v1/workspaces");
  await page.getByTestId("note-start").dblclick();
  await expect(page).toHaveURL(/\/workspaces\/ws_[^?]+\?conversation=pi/);
  await expect(page.getByTestId("message-input")).toHaveValue("");
  const after = await (await page.request.get("/api/v1/snapshot")).json();
  expect(after.workspaces).toHaveLength(1);
  expect(writes).toHaveLength(2);
  expect(writes[1]).toMatchObject({
    action: "create",
    name: "personal",
    git: false,
  });
  expect(creates).toBe(1);
  expect(
    (
      await (
        await page.request.get("/api/v1/account/agent-instructions")
      ).json()
    ).exists,
  ).toBe(false);
});

test("@first-login preferences explain card blocks Start and fits both languages and widths", async ({
  page,
}) => {
  await authenticator(page);
  await setup(page);
  const session = await (await page.request.get("/auth/session")).json();
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers: { Origin: host, "X-Agent-Host-CSRF": session.csrf },
        data: { experimental: { "explain-mode": true } },
      })
    ).ok(),
  ).toBe(true);
  for (const language of ["fi", "en-US"]) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    expect(
      (
        await page.request.put("/api/v1/account/preferences", {
          headers: { Origin: host, "X-Agent-Host-CSRF": session.csrf },
          data: { language },
        })
      ).ok(),
    ).toBe(true);
    await page.goto("/workspaces");
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-explain").click();
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-settings").click();
    await page.getByTestId("settings-tili").click();
    await page.getByTestId("instructions-with-agent").click();
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.getByTestId("note-start").scrollIntoViewIfNeeded();
      await expect(page.getByTestId("note-start")).toBeInViewport();
      await page.getByTestId("note-start").hover();
      await expect(page.getByTestId("explain-card")).toHaveAttribute(
        "data-card",
        "NP02",
      );
      let sends = 0;
      const watch = (r: { method(): string; url(): string }) => {
        if (r.method() === "POST" && r.url().endsWith("/api/v1/conversations"))
          sends++;
      };
      page.on("request", watch);
      await page.getByTestId("note-start").click();
      await expect(page.getByTestId("instructions-step")).toBeVisible();
      expect(sends).toBe(0);
      page.off("request", watch);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (process.env.OH_VISUAL_CAPTURE === "1")
        await snapshot(
          page,
          `${process.cwd()}/../.cache/lab/note-first-login/${language}-${width}`,
          { labOrigin: host },
        );
    }
  }
});
