import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

// An administrator write from a session whose sign-in is more than ten
// minutes old is held by the gateway until the person signs in again. One
// sheet rises over whatever change was waiting, and the write goes once the
// sign-in is made; for the next ten minutes nothing is asked.

const stale = async (page: Page, origin: string) => {
  const r = await page.request.post(
    `${origin}/fixture/passkey-clock?seconds=601`,
  );
  expect(r.status()).toBe(204);
};

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  locale: "fi-FI",
  reducedMotion: "reduce",
  viewport: { width: 1280, height: 900 },
});

test("a GitHub confirmation refuses another account, comes back to the change and makes it with one press", async ({
  page,
}) => {
  await page.goto("/settings");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(0).click();
  await page.goto("/settings");
  await page
    .getByRole("link")
    .and(page.getByTestId("settings-palvelin"))
    .click();
  const field = page.getByTestId("server-name-input");
  const original = (await (await page.request.get("/api/v1/server")).json())
    .name;
  const sheet = page.getByRole("dialog").and(page.getByTestId("confirm-sheet"));
  const who = async () =>
    (await (await page.request.get("/auth/session")).json()).web_identity_id;
  const alice = await who();

  await stale(page, hostOrigin);
  await field.fill("Vahvistettu nimi");
  await field.press("Enter");
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("data-sign-in", "github");
  await expect(sheet.getByTestId("confirm-change")).toHaveAttribute(
    "data-purpose",
    "/api/v1/server/administration",
  );

  // Another GitHub account: refused, and the session stays Alice's.
  await sheet.getByTestId("confirm-github").click();
  await page.getByRole("link").nth(1).click();
  await expect(sheet).toBeVisible();
  await expect(sheet.getByTestId("confirm-note")).toHaveAttribute(
    "data-state",
    "wrong_account",
  );
  expect(new URL(page.url()).search).toBe("");
  expect(await who()).toBe(alice);
  expect((await (await page.request.get("/api/v1/server")).json()).name).toBe(
    original,
  );

  // Cancelling at GitHub: nothing changes either.
  await sheet.getByTestId("confirm-github").click();
  await page.getByRole("link").nth(3).click();
  await expect(sheet.getByTestId("confirm-note")).toHaveAttribute(
    "data-state",
    "cancelled",
  );
  expect((await (await page.request.get("/api/v1/server")).json()).name).toBe(
    original,
  );

  // The right account comes back to the change, which one press makes.
  await sheet.getByTestId("confirm-github").click();
  await page.getByRole("link").nth(0).click();
  const returned = page
    .getByRole("dialog")
    .and(page.getByTestId("confirm-returned"));
  await expect(returned).toBeVisible();
  expect(await who()).toBe(alice);
  await returned.getByTestId("confirm-make").click();
  await expect(returned).toHaveCount(0);
  await expect(field).toHaveValue("Vahvistettu nimi");
  expect((await (await page.request.get("/api/v1/server")).json()).name).toBe(
    "Vahvistettu nimi",
  );

  // The window is open now: the next change is not asked about.
  await field.fill(original);
  await field.press("Enter");
  await expect(page.getByTestId("inline-setting-status")).toHaveAttribute(
    "data-state",
    "saved",
  );
  await expect(sheet).toHaveCount(0);
});
