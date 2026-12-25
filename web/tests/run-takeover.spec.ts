import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

// A new conductor takes over the workers of the conversation it continues
// (open-habitat agent run update --current --run …): the run is then listed
// at the bottom of the new conversation as its own and no longer in the one
// that started it. Real gateway and daemon, synthetic Taskfleet, fake Pi.

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});
test.beforeEach(async ({ page }) => {
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});
test.afterEach(async ({ page }) => {
  await page.request.get("/fixture/taskfleet?status=none");
});

const runID = "01m53wnktnxb4w2xgdd79a66de";
const editor = (page: Page) => page.getByTestId("message-input");
const send = (page: Page) =>
  page.getByTestId("send").and(page.locator('[data-mode="send"]'));
const workers = (page: Page) =>
  page
    .getByRole("region")
    .and(page.getByTestId("background-work"))
    .getByRole("button")
    .and(page.getByTestId("background-spinoffs"));

async function answeredConversation(page: Page, text: string) {
  await page.goto("/workspaces");
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  await editor(page).fill(text);
  await send(page).click();
  await expect(page.locator("main")).toContainText(`Kysyit: "${text}"`, {
    timeout: 20000,
  });
  return id;
}

async function listed(page: Page, id: string) {
  const reply = await page.request.get(`/api/v1/agents/${id}/spinoffs`);
  expect(reply.ok()).toBe(true);
  return ((await reply.json()).runs as { run_id: string }[]).map(
    (r) => r.run_id,
  );
}

test("@run-takeover a run taken over shows in the new conversation's worker list and leaves the old one", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByRole("navigation")).toBeVisible();
  const old = await answeredConversation(page, "käynnistä worker");
  const oldPage = await page.context().newPage();
  // The old conductor started the worker.
  expect(
    (
      await page.request.get(
        `/fixture/taskfleet?parent=${old.slice(3)}&workspace=ordinary-dir&status=running`,
      )
    ).status(),
  ).toBe(204);
  await oldPage.goto(page.url());
  await expect(workers(oldPage)).toBeVisible({ timeout: 20000 });

  const next = await answeredConversation(page, "jatka yötä");
  await expect(workers(page)).toHaveCount(0);
  expect(await listed(page, next)).toEqual([]);

  // The new conductor runs the command during its turn's context.
  expect(
    (
      await page.request.get(
        `/fixture/take-over-runs?id=${encodeURIComponent(next)}&run=${runID}`,
      )
    ).status(),
  ).toBe(204);
  expect(await listed(page, next)).toEqual([runID]);
  expect(await listed(page, old)).toEqual([]);

  // Both open conversations converge without navigation or reload.
  await expect(workers(page)).toBeVisible({ timeout: 20000 });
  await expect(workers(oldPage)).toHaveCount(0, { timeout: 20000 });

  // It is the new conversation's own worker, opened from its list.
  await workers(page).click();
  await expect(
    page
      .getByTestId("background-work")
      .getByRole("tabpanel")
      .getByTestId("spinoff-ui-test-ok"),
  ).toBeVisible();
});

const takeoverCopy = {
  fi: {
    locale: "fi-FI",
    moved: "siirsi työntekijät ui-test-ok",
    destinationPrefix: "keskusteluun",
  },
  en: {
    locale: "en-US",
    moved: "moved the workers ui-test-ok",
    destinationPrefix: "to the conversation",
  },
} as const;

async function takeoverShot(
  page: Page,
  name: string,
  width: number,
  lang: string,
) {
  const dir = process.env.OH_TAKEOVER_EVIDENCE;
  if (!dir) return;
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${name}-${width}-${lang}.png`) });
}

for (const width of [1440, 390])
  for (const lang of ["fi", "en"] as const) {
    const copy = takeoverCopy[lang];
    test.describe(`takeover waits ${width} ${lang}`, () => {
      test.use({ locale: copy.locale });
      test(`@run-takeover taking over a waited run stops the old wait and leaves a line (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(120000);
        await page.goto("/workspaces");
        await page.getByTestId("github-sign-in").click();
        await page
          .getByRole("link")
          .and(page.locator('a[href*="code=42"]'))
          .click();
        await expect(page.getByRole("navigation")).toBeVisible();
        await page
          .getByRole("navigation")
          .getByTestId("workspace-ordinary-dir")
          .click();
        await page
          .getByTestId(/^(new-conversation|conversation-start)$/)
          .click();
        await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
        const old = new URL(page.url()).searchParams.get("conversation") ?? "";
        await editor(page).fill("fixture taskfleet wait");
        await send(page).click();
        await expect(
          page.getByText("Fixture progress reply", { exact: true }),
        ).toBeVisible({
          timeout: 20000,
        });
        // The old conductor started the waited run.
        expect(
          (
            await page.request.get(
              `/fixture/taskfleet?parent=${old.slice(3)}&workspace=ordinary-dir&status=running`,
            )
          ).status(),
        ).toBe(204);
        const waiting = async () => {
          const snapshot = await (
            await page.request.get("/api/v1/snapshot")
          ).json();
          const agent = snapshot.agents?.find(
            (a: { agent_id: string }) => a.agent_id === `pi:${old.slice(3)}`,
          );
          return agent?.waiting_on?.length ?? 0;
        };
        await expect.poll(waiting).toBeGreaterThan(0);
        const oldPage = await page.context().newPage();
        await oldPage.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await oldPage.goto(page.url());
        if (width === 1440)
          await expect(
            oldPage
              .getByTestId("rail-running")
              .getByTestId(`agent-item-${old}`),
          ).toBeVisible({ timeout: 20000 });
        const next = await answeredConversation(page, "jatka yötä");
        expect(
          (
            await page.request.get(
              `/fixture/take-over-runs?id=${encodeURIComponent(next)}&run=${runID}`,
            )
          ).status(),
        ).toBe(204);
        // The old wait was stopped, so the old conversation leaves Running.
        await expect.poll(waiting).toBe(0);
        if (width === 1440)
          await expect(
            oldPage
              .getByTestId("rail-running")
              .getByTestId(`agent-item-${old}`),
          ).toHaveCount(0, { timeout: 20000 });
        await oldPage.reload();
        const line = oldPage.getByTestId("runs-moved");
        await expect(line).toBeVisible({ timeout: 20000 });
        await expect(line).toContainText(copy.moved);
        await expect(line).toContainText(copy.destinationPrefix);
        await expect(line.getByRole("link")).toHaveAttribute(
          "href",
          new RegExp(`conversation=pi:${next.slice(3)}`),
        );
        await expect(oldPage.getByText("Fixture wake reply")).toHaveCount(0);
        expect(
          await oldPage.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        await line.scrollIntoViewIfNeeded();
        await takeoverShot(oldPage, "runs-moved", width, lang);
      });
    });
  }
