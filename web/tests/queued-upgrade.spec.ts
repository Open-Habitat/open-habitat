import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { expect, test } from "./worker-host";

// What a person has sent is never lost silently: a message that waits in the
// agent's queue when Habitat restarts for an upgrade goes on by itself, and
// after a crash it stands in the conversation until the person presses. The
// real gateway, daemon controller and its restart run against the synthetic
// fake Pi, whose queue dies with it.

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });
test.beforeEach(async ({ page }) => {
  expect((await page.request.get("/fixture/reset-clock")).status()).toBe(204);
  await page.request.get("/fixture/scenario?value=ready");
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});

const editor = (page: Page) => page.getByTestId("message-input");
const undelivered = (page: Page) => page.getByTestId("undelivered-message");
const waiting = (page: Page) => page.getByTestId("waiting-message");

async function userTexts(page: Page, id: string) {
  const reply = await page.request.get(
    `/api/v1/agents/${id}/history?limit=100&after=`,
  );
  if (!reply.ok()) return [];
  const body = await reply.json();
  return (body.entries as { kind: string; content?: { text?: string } }[])
    .filter((e) => e.kind === "user")
    .map((e) => e.content?.text ?? "");
}

/** A conversation whose agent works on a slow turn, with one steering
 * message and one follow-up waiting in its queue. */
async function queuedBehindATurn(
  page: Page,
  viewport: { width: number; height: number },
) {
  // The person writes at a desk; the page is looked at in either size.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  await editor(page).fill("hidas työ");
  await page.getByTestId("send").click();
  const state = async () =>
    (
      await (
        await page.request.get(`/api/v1/conversations/${id.slice(3)}/status`)
      ).json()
    ).run_active;
  await expect.poll(state).toBe(true);
  const queue = async () =>
    (
      await (
        await page.request.get(`/api/v1/conversations/${id.slice(3)}/status`)
      ).json()
    ).queue;
  await editor(page).fill("Käytä sinistä väriä");
  await editor(page).press("Enter");
  await expect.poll(async () => (await queue()).steering.length).toBe(1);
  await editor(page).fill("Kirjoita lopuksi yhteenveto");
  await editor(page).press("Alt+Enter");
  await expect.poll(async () => (await queue()).follow_up.length).toBe(1);
  await page.setViewportSize(viewport);
  return id;
}

for (const [size, viewport] of [
  ["desktop", { width: 1280, height: 720 }],
  ["phone", { width: 390, height: 844 }],
] as const)
  test.describe(size, () => {
    test(`@queued-upgrade ${size}: queued messages wait over an upgrade and follow the continued turn once`, async ({
      page,
    }) => {
      test.setTimeout(120000);
      const id = await queuedBehindATurn(page, viewport);
      expect((await page.request.get("/fixture/daemon-restart")).status()).toBe(
        204,
      );
      // The page that stayed open shows both, in order, as waiting.
      await expect(waiting(page)).toHaveCount(2, { timeout: 30000 });
      await expect(waiting(page).nth(0)).toContainText("Käytä sinistä väriä");
      await expect(waiting(page).nth(1)).toContainText("yhteenveto");
      await expect(undelivered(page)).toHaveCount(0);
      await expect(editor(page)).toHaveValue("");
      // So does one opened later.
      await page.reload();
      await openedConversation(page);
      await expect(waiting(page)).toHaveCount(2, { timeout: 30000 });

      expect((await page.request.get("/fixture/wake-resting")).status()).toBe(
        204,
      );
      await expect
        .poll(async () => (await userTexts(page, id)).slice(1), {
          timeout: 40000,
        })
        .toEqual(["Käytä sinistä väriä", "Kirjoita lopuksi yhteenveto"]);
      await expect(waiting(page)).toHaveCount(0, { timeout: 20000 });
      await expect(
        page.getByTestId("user-content").getByText("Käytä sinistä väriä"),
      ).toHaveCount(1);
      await expect(editor(page)).toHaveValue("");
    });

    test(`@queued-upgrade ${size}: after a crash the messages stand as not delivered until pressed`, async ({
      page,
    }) => {
      test.setTimeout(120000);
      const id = await queuedBehindATurn(page, viewport);
      expect(
        (await page.request.get("/fixture/daemon-restart?crash=1")).status(),
      ).toBe(204);
      await expect(undelivered(page)).toHaveCount(2, { timeout: 30000 });
      await expect(undelivered(page).nth(0)).toHaveAttribute(
        "data-certain",
        "true",
      );
      await page.reload();
      await openedConversation(page);
      await expect(undelivered(page)).toHaveCount(2, { timeout: 30000 });
      // Nothing sends them by itself.
      await page.request.get("/fixture/wake-resting");
      expect((await userTexts(page, id)).length).toBeLessThanOrEqual(1);
      for (const button of ["send", "edit", "remove"])
        await expect(
          undelivered(page).nth(0).getByTestId(`undelivered-${button}`),
        ).toBeInViewport({ ratio: 1 });
      // The page does not grow wider than the screen for them.
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(0);

      // One goes to the field and nowhere else, the other is sent once.
      await undelivered(page).nth(1).getByTestId("undelivered-edit").click();
      await expect(editor(page)).toHaveValue("Kirjoita lopuksi yhteenveto");
      await expect(undelivered(page)).toHaveCount(1);
      await undelivered(page).getByTestId("undelivered-send").click();
      await expect(undelivered(page)).toHaveCount(0, { timeout: 20000 });
      await expect
        .poll(
          async () =>
            (await userTexts(page, id)).filter((t) =>
              t.includes("Käytä sinistä väriä"),
            ).length,
          { timeout: 40000 },
        )
        .toBe(1);
      expect(
        (await userTexts(page, id)).filter((t) => t.includes("yhteenveto")),
      ).toEqual([]);
    });
  });
