import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(false, { BROWSER_HOST_OIDC_SIGN_IN: "1" });
const host = hostOrigin.replace("127.0.0.1", "localhost");
test.use({ baseURL: host, ignoreHTTPSErrors: true });

test("organization sign-in from a new workspace returns to the workspace list", async ({
  page,
}) => {
  await page.goto("/workspaces/new");
  await page.getByTestId("oidc-sign-in").click();
  await expect(page).toHaveURL("/workspaces");
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
});

test("organization sign-in preserves the existing Habitat account", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await expect(page.getByTestId("oidc-sign-in")).toBeVisible();
  await expect(page.getByTestId("passkey-sign-in")).toBeVisible();
  await expect(page.getByTestId("github-sign-in")).toHaveCount(0);
  await page.getByTestId("oidc-sign-in").click();
  await expect
    .poll(async () => (await page.request.get("/auth/session")).status())
    .toBe(200);
  const session = await (await page.request.get("/auth/session")).json();
  expect(session.provider).toBe("oidc");
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  expect(snapshot.auth.provider_account_id).toBe("42");
  expect(
    (await page.request.get("/api/v1/server/administration")).status(),
  ).toBe(200);

  const out = await page.request.post("/auth/logout", {
    headers: { Origin: host, "X-Agent-Host-CSRF": session.csrf },
  });
  expect(out.status()).toBe(204);
  expect((await page.request.get("/auth/session")).status()).toBe(401);
  await page.reload();
  await page.getByTestId("oidc-sign-in").click();
  await expect
    .poll(async () => (await page.request.get("/auth/session")).status())
    .toBe(200);
  expect(
    (await (await page.request.get("/auth/session")).json()).web_identity_id,
  ).toBe(session.web_identity_id);
});
