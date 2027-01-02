import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { holdResponse } from "./held-response";
import { createHostTest, expect } from "./worker-host";

const migrated = createHostTest(false, {
  BROWSER_HOST_OIDC_SIGN_IN: "1",
  BROWSER_HOST_OIDC_GITHUB: "migrated",
});
const fresh = createHostTest(false, {
  BROWSER_HOST_OIDC_SIGN_IN: "1",
  BROWSER_HOST_OIDC_GITHUB: "fresh",
});
const origin = hostOrigin.replace("127.0.0.1", "localhost");
migrated.use({ baseURL: origin, ignoreHTTPSErrors: true });
fresh.use({ baseURL: origin, ignoreHTTPSErrors: true });

const repo = "fixture-org/team-tools";
const lookup = `/api/v1/onboarding/github/repository?full_name=${encodeURIComponent(repo)}`;
const login = "/api/v1/integrations/login";

async function signIn(page: Page) {
  await page.goto("/workspaces");
  // Wait for the session to be installed, not for the unrelated workspace
  // rendering work to finish under CPU throttle.
  const callback = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/auth/oidc/callback" && r.status() === 303,
  );
  await page.getByTestId("oidc-sign-in").click();
  await callback;
  const session = await page.request.get("/auth/session");
  expect(session.ok()).toBe(true);
  return session.json();
}

async function fixture(page: Page, mode = "") {
  const r = await page.request.post(`/fixture/github-approve?mode=${mode}`);
  expect(r.status()).toBe(204);
}

async function findRepository(page: Page) {
  await page.goto("/workspaces/new?source=github");
  await page.getByTestId("repository-search").fill(repo);
}

async function renewalSteps(page: Page) {
  await page
    .getByTestId("repository-lookup")
    .getByTestId("github-renew")
    .click();
  const dialog = page.getByTestId("github-renew-dialog");
  const orgLink = dialog.getByTestId("github-renew-sign-in");
  await expect(orgLink).toHaveAttribute(
    "href",
    "https://github.com/orgs/fixture-org/sso",
  );
  const popup = page.waitForEvent("popup");
  await orgLink.click();
  await (await popup).close();
  return dialog;
}

fresh(
  "a new OIDC account connects GitHub without changing its Habitat session",
  async ({ page }) => {
    const before = await signIn(page);
    const identity = await (await page.request.get("/api/v1/snapshot")).json();
    expect(identity.auth.provider).toBe("oidc");
    const administration = await page.request.get(
      "/api/v1/server/administration",
    );
    expect(administration.status()).toBe(403);
    await page.goto("/settings/code-hosts");
    await page.getByTestId("local-github-action").click();
    await page.getByTestId("local-github-continue").click();
    await expect(page.getByTestId("local-github-code")).toBeVisible();
    await fixture(page);
    await expect(page.getByTestId("local-github-dialog")).toHaveCount(0);
    expect(
      await (await page.request.get("/api/v1/integrations/github")).json(),
    ).toMatchObject({ state: "connected", login: "fixture-octo" });
    const after = await (await page.request.get("/auth/session")).json();
    expect(after).toMatchObject({
      provider: "oidc",
      csrf: before.csrf,
      web_identity_id: before.web_identity_id,
    });
    expect(
      (await page.request.get("/api/v1/server/administration")).status(),
    ).toBe(403);
  },
);

migrated(
  "an OIDC migration keeps the old GitHub connection when SSO or the account is wrong",
  async ({ page, context }) => {
    await signIn(page);
    await context.route("https://github.com/**", (route) =>
      route.fulfill({ body: "Synthetic GitHub" }),
    );
    await page.goto("/settings/code-hosts");
    await expect(page.getByTestId("github-native-state")).toBeAttached();
    await expect(page.getByTestId("github-reconnect")).toHaveCount(0);
    await expect(page.getByTestId("local-github-action")).toHaveCount(0);
    const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
    expect(snapshot.auth.provider_account_id).toBe("42");
    expect(
      (await page.request.get("/api/v1/server/administration")).status(),
    ).toBe(200);
    const checkRefused = async () => {
      expect(await (await page.request.get(lookup)).json()).toMatchObject({
        state: "restricted",
        restriction: "saml",
        cli_renew: true,
      });
    };
    await checkRefused();

    await findRepository(page);
    // Approving a device without the organisation's SSO does not replace the old token.
    let dialog = await renewalSteps(page);
    await dialog.getByTestId("github-renew-continue").click();
    await expect(dialog.getByTestId("github-renew-code")).toBeVisible();
    await fixture(page);
    await expect(dialog.getByTestId("github-renew-failure")).toHaveAttribute(
      "data-reason",
      "failed",
    );
    await checkRefused();

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await fixture(page, "sso");
    await fixture(page, "wrong");
    dialog = await renewalSteps(page);
    await dialog.getByTestId("github-renew-continue").click();
    await expect(dialog.getByTestId("github-renew-code")).toBeVisible();
    await fixture(page);
    await expect(dialog.getByTestId("github-renew-failure")).toHaveAttribute(
      "data-reason",
      "wrongAccount",
    );
    await checkRefused();
  },
);

migrated(
  "two OIDC tabs resume the same GitHub renewal after its start reply is lost",
  async ({ page, context }) => {
    const before = await signIn(page);
    await context.route("https://github.com/**", (route) =>
      route.fulfill({ body: "Synthetic GitHub" }),
    );
    await fixture(page, "sso");
    const other = await context.newPage();
    await findRepository(page);
    await findRepository(other);
    // Drop the reply after admission. The other tab sees the same attempt;
    // neither tab sends a replacement start, and the original can finish.
    const dialog = await renewalSteps(page);
    const held = await holdResponse(page, `*${login}`, "POST");
    let starts = 0;
    context.on("request", (r) => {
      if (new URL(r.url()).pathname === login && r.method() === "POST")
        starts++;
    });
    await dialog.getByTestId("github-renew-continue").click();
    const accepted = await held.reply;
    expect(accepted.status).toBe(200);
    const second = await renewalSteps(other);
    await second.getByTestId("github-renew-continue").click();
    await expect(second.getByTestId("github-renew-code")).toBeVisible();
    await accepted.drop();
    await expect(dialog.getByTestId("github-renew-code")).toBeVisible();
    expect(starts).toBe(1);
    await fixture(page);
    for (const shown of [dialog, second]) {
      await expect(shown.getByTestId("github-renew-result")).toHaveAttribute(
        "data-state",
        "found",
      );
    }
    expect(
      await (await page.request.get("/auth/session")).json(),
    ).toMatchObject({
      provider: "oidc",
      csrf: before.csrf,
      web_identity_id: before.web_identity_id,
    });
    expect(
      (await page.request.get("/api/v1/server/administration")).status(),
    ).toBe(200);
  },
);
