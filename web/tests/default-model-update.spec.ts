import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const managed = createHostTest(false, {
  BROWSER_HOST_DEFAULT_UPDATE: "managed",
});
const personal = createHostTest(false, {
  BROWSER_HOST_DEFAULT_UPDATE: "personal",
});
for (const test of [managed, personal])
  test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true, locale: "en-US" });

const before = "claude-opus-5-5";
const after = "claude-opus-5-6";
const models = "/api/v1/pi/models";
const notice = (page: Page) => page.getByTestId("default-model-update");
const response = async (page: Page) => {
  const res = await page.request.get(models);
  expect(res.ok()).toBe(true);
  return res.json();
};

async function signIn(page: Page) {
  // The background check starts several native helpers one after another, so
  // its length follows the machine. Wait for the catalog that has its answer.
  const settled = page.waitForResponse(
    async (res) =>
      res.ok() &&
      res.url().endsWith(models) &&
      res.request().method() === "GET" &&
      !(await res.json()).default_check_pending,
    { timeout: 25_000 },
  );
  const firstCatalog = page.waitForResponse(
    (res) =>
      res.ok() &&
      res.url().endsWith(models) &&
      res.request().method() === "GET",
  );
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const initial = await (await firstCatalog).json();
  expect(initial.default_model).toBe(before);
  expect(initial.default_check_pending).toBe(true);
  expect(initial.default_update).toBeUndefined();
  return { settled };
}

managed(
  "tabs get the same move, and a stale undo cannot reverse a later choice",
  async ({ page }) => {
    const { settled } = await signIn(page);
    const second = await page.context().newPage();
    try {
      await second.goto("/workspaces");
      await settled;
      await expect(notice(page)).toHaveAttribute("data-state", "moved");
      await expect(notice(second)).toHaveAttribute("data-state", "moved");
      await expect(notice(page)).toContainText("Opus 5.5 → Opus 5.6");
      const [main, other] = await Promise.all([
        response(page),
        response(second),
      ]);
      expect(main.default_model).toBe(after);
      expect(main.default_thinking).toBe("high");
      expect(main.default_update).toEqual(other.default_update);
      const posted = page.waitForRequest(
        (req) => req.url().endsWith(models) && req.method() === "POST",
      );
      await notice(page)
        .getByRole("button", { name: "Restore previous model" })
        .click();
      const undo = await posted;
      await expect(notice(page)).toBeHidden();
      const repeated = await second.request.post(models, {
        headers: {
          Origin: new URL(second.url()).origin,
          "X-Agent-Host-CSRF":
            (await undo.headerValue("x-agent-host-csrf")) ?? "",
        },
        data: undo.postDataJSON(),
      });
      expect(repeated.status()).toBe(409);
      expect((await repeated.json()).error.code).toBe("default_update_stale");
      await second.reload();
      const saved = await response(second);
      expect(saved.default_model).toBe(before);
      expect(saved.default_thinking).toBe("high");
      expect(saved.default_update).toBeUndefined();
      await expect(notice(second)).toBeHidden();
    } finally {
      await second.close();
    }
  },
);

personal(
  "the open page picks up a background offer and can switch in one press",
  async ({ page }) => {
    const { settled } = await signIn(page);
    await settled;
    // The visible page gets the offer without navigation or a focus change.
    await expect(notice(page)).toHaveAttribute("data-state", "offer");
    await expect(notice(page)).toContainText("Opus 5.6 is available");
    expect((await response(page)).default_model).toBe(before);
    await notice(page)
      .getByRole("button", { name: "Switch default model" })
      .click();
    await expect(notice(page)).toBeHidden();
    const saved = await response(page);
    expect(saved.default_model).toBe(after);
    expect(saved.default_thinking).toBe("high");
    expect(saved.default_update).toBeUndefined();
  },
);

personal(
  "a dismissed offer stays gone even when its reply is lost",
  async ({ page }) => {
    const { settled } = await signIn(page);
    await settled;
    await expect(notice(page)).toHaveAttribute("data-state", "offer");
    let writes = 0;
    await page.route(`**${models}`, async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      expect((await route.fetch()).ok()).toBe(true);
      ++writes;
      await route.abort("failed");
    });
    await notice(page).getByRole("button", { name: "Dismiss notice" }).click();
    await expect(notice(page)).toBeHidden();
    expect(writes).toBe(1);
    await page.reload();
    const saved = await response(page);
    expect(saved.default_model).toBe(before);
    expect(saved.default_update).toBeUndefined();
    await expect(notice(page)).toBeHidden();
  },
);
