import { join } from "node:path";
import { snapshot } from "../lab/session.mjs";
import { hostOrigin, labOrigin } from "../test-ports.mjs";
import { test as labTest } from "./lab-host";
import { test as browserTest, expect, type Page } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

const captures = process.env.OH_TEAMS_SIGNATURE_CAPTURE;
const test = captures ? labTest : browserTest;
const origin = captures ? labOrigin : hostOrigin;
const endpoint = "**/api/v1/integrations/teams-signature";
const identity = {
  address: "member@example.test",
  tenant_id: "11111111-2222-4333-8444-555555555555",
  organisation: "Example Studio",
};
const finnish = "Lähetetty tekoälyagentin avulla";

test.use({ baseURL: origin, ignoreHTTPSErrors: true });
if (captures) test.setTimeout(60_000);

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function signatureStandIn(
  page: Page,
  defaultText: string,
  beforeSave?: (patch: { text?: string; enabled?: boolean }) => Promise<void>,
) {
  let value = { enabled: true, text: defaultText };
  const writes: unknown[] = [];
  await page.route(endpoint, async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        json: { schema_version: 1, accounts: [{ ...identity, ...value }] },
      });
      return;
    }
    const { address, tenant_id, ...patch } = route.request().postDataJSON();
    expect({ address, tenant_id }).toEqual({
      address: identity.address,
      tenant_id: identity.tenant_id,
    });
    expect(route.request().headers()["x-agent-host-csrf"]).toBeTruthy();
    writes.push(patch);
    await beforeSave?.(patch);
    value = { ...value, ...patch };
    await route.fulfill({ json: { schema_version: 1, signature: value } });
  });
  return writes;
}

const routes = [
  ["fi-FI", "Agentin allekirjoitus", "Käytössä", finnish],
  ["en-US", "Agent signature", "On", "Sent with the help of an AI agent"],
  ["en-GB", "Agent signature", "On", "Sent with the help of an AI agent"],
  ["zh-CN", "智能体签名", "开启", "此消息由 AI 智能体协助发送"],
  ["zh-TW", "代理程式簽名", "開啟", "此訊息由 AI 代理程式協助傳送"],
  [
    "ja-JP",
    "エージェントの署名",
    "オン",
    "AIエージェントの支援を受けて送信しました",
  ],
] as const;

for (const [locale, label, on, text] of routes) {
  test.describe(locale, () => {
    test.use({ locale });
    test("text and controls use the interface language", async ({ page }) => {
      await signatureStandIn(page, text);
      await signIn(page);
      await page.goto("/settings/teams");
      const card = page.getByTestId("teams-signature-card");
      await expect(card.getByRole("textbox", { name: label })).toHaveValue(
        text,
      );
      await expect(
        card.getByRole("button", { name: on, exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
    });
  });
}

async function views(page: Page, view: string, verify: () => Promise<void>) {
  for (const width of [390, 900, 1280]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 820 });
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await verify();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (captures)
        await snapshot(page, join(captures, `${view}-${width}-${theme}`), {
          labOrigin,
        });
    }
  }
}

test("multiline settings, off and back on, empty restores, and search finds the saved words", async ({
  page,
}) => {
  const words = `${finnish}\nProjektin viestit`;
  const writes = await signatureStandIn(page, finnish);
  await signIn(page);
  await page.goto("/settings/teams");
  const card = page.getByTestId("teams-signature-card");
  const text = card.getByRole("textbox", { name: "Agentin allekirjoitus" });
  await text.fill(words);
  await text.press("Tab");
  await expect.poll(() => writes.length).toBe(1);
  await page.reload();
  await expect(text).toHaveValue(words);
  await text.fill("\n ");
  await text.press("Tab");
  await expect(text).toHaveValue(words);
  await card.getByTestId("segment-off").click();
  await expect(card.getByTestId("segment-off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(text).toHaveCount(0);
  await card.getByTestId("segment-on").click();
  await expect(text).toHaveValue(words);
  expect(writes).toEqual([
    { text: words },
    { enabled: false },
    { enabled: true },
  ]);
  await views(page, "settings", async () => {
    await expect(text).toBeInViewport();
    await expect(card.getByTestId("segment-off")).toBeInViewport();
  });
  await page.goto("/settings");
  for (const query of ["allekirjoitus", "Projektin viestit"]) {
    const field = page.getByTestId("settings-search");
    await field.fill(query);
    await expect(
      page.getByTestId("settings-result-row-teams-signature"),
    ).toBeVisible();
    await field.press("Enter");
    await expect(page).toHaveURL(/\/settings\/teams#teams-signature$/);
    await expect(text).toHaveValue(words);
    await page.goto("/settings");
  }
});

test("the latest text and switch choices win over a pending save", async ({
  page,
}) => {
  let releaseText = () => {};
  let releaseSwitch = () => {};
  const waitText = new Promise<void>((resolve) => {
    releaseText = resolve;
  });
  const waitSwitch = new Promise<void>((resolve) => {
    releaseSwitch = resolve;
  });
  const writes = await signatureStandIn(page, finnish, async (patch) => {
    if (patch.text === "Other wording") await waitText;
    if (patch.enabled === false) await waitSwitch;
  });
  await signIn(page);
  await page.goto("/settings/teams");
  const card = page.getByTestId("teams-signature-card");
  const text = card.getByRole("textbox", { name: "Agentin allekirjoitus" });
  await text.fill("Other wording");
  await text.press("Tab");
  await expect.poll(() => writes.length).toBe(1);
  await text.fill(finnish);
  await text.press("Tab");
  releaseText();
  await expect.poll(() => writes.length).toBe(2);

  await card.getByTestId("segment-off").click();
  await expect.poll(() => writes.length).toBe(3);
  await card.getByTestId("segment-on").click();
  releaseSwitch();
  await expect.poll(() => writes.length).toBe(4);
  await expect(card.getByTestId("segment-on")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.reload();
  await expect(text).toHaveValue(finnish);
  expect(writes).toEqual([
    { text: "Other wording" },
    { text: finnish },
    { enabled: false },
    { enabled: true },
  ]);
});

for (const [locale, width, title] of [
  ["fi-FI", 390, "Agentin allekirjoitus"],
  ["en-GB", 1440, "Agent signature"],
] as const) {
  test.describe(`Explain at ${width}px`, () => {
    test.use({ locale, viewport: { width, height: 900 } });
    test("explains the signature on the Settings card", async ({ page }) => {
      await signatureStandIn(page, finnish);
      await signIn(page);
      const session = await (await page.request.get("/auth/session")).json();
      expect(
        (
          await page.request.put("/api/v1/account/preferences", {
            headers: { Origin: origin, "X-Agent-Host-CSRF": session.csrf },
            data: { experimental: { "explain-mode": true } },
          })
        ).ok(),
      ).toBe(true);
      await page.reload();
      if (width === 390) await page.getByTestId("navigation-open").click();
      await page.getByTestId("account-menu-trigger").click();
      await page.getByTestId("menu-explain").click();
      await expect(page.getByTestId("explain-bar")).toBeVisible();
      await page.getByTestId("account-menu-trigger").click();
      await page.getByTestId("menu-settings").click();
      await page.getByTestId("settings-teams").click();
      await page
        .getByTestId("teams-signature-card")
        .getByText(title, { exact: true })
        .hover();
      const card = page.getByTestId("explain-card");
      await expect(card).toHaveAttribute("data-card", "TS01");
      await expect(card).toContainText(title);
      if (captures)
        await snapshot(page, join(captures, `explain-${width}-${locale}`), {
          labOrigin,
        });
    });
  });
}

test("no sending account means no signature card or search hit", async ({
  page,
}) => {
  await page.route(endpoint, (route) =>
    route.fulfill({ json: { schema_version: 1, accounts: [] } }),
  );
  await signIn(page);
  await page.goto("/settings/teams");
  await expect(
    page.getByText("Agentti ei voi lähettää Teams-viestejä millään tililläsi."),
  ).toBeVisible();
  await expect(page.getByTestId("teams-signature-card")).toHaveCount(0);
  await page.getByTestId("settings-search").fill("allekirjoitus");
  await expect(
    page.getByTestId("settings-result-row-teams-signature"),
  ).toHaveCount(0);
});

test("the approval card has the signature as message text, not a control", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await signIn(page);
  await openWorkspacePage(page, captures ? "aurinkokello" : "ordinary-dir");
  await startEmptyConversation(page);
  await page
    .getByTestId("message-input")
    .fill("pyydä lupaa — Teams preview with signature");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const preview = page.getByRole("region", {
    name: "Tarkistettava teksti",
    exact: true,
  });
  const question = page.getByTestId("permission-question");
  await expect(preview).toBeVisible();
  expect(await preview.textContent()).toBe(
    `Tapaamme torstaina klo 14.\n\n${finnish}\nProjektin viestit`,
  );
  await expect(question.getByRole("link")).toHaveCount(0);
  await expect(question.getByRole("switch")).toHaveCount(0);
  await expect(question.getByRole("textbox")).toHaveCount(0);
  await views(page, "approval", async () => {
    await expect(preview).toBeInViewport();
    await expect(page.getByTestId("permission-allow")).toBeInViewport();
  });
  await page.getByTestId("permission-deny").click();
  await expect(question).toHaveCount(0);
});
