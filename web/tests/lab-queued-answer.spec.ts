import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });

test("@lab a queued answer lowers the question row until the answer is withdrawn", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "aurinkokello");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  const field = page.getByTestId("message-input");
  await field.fill("Fixture: open two questions");
  await page.getByTestId("send").click();
  const notice = page.getByTestId("open-questions-notice");
  await expect(notice).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId("composer-stop")).toBeVisible();

  const nav = page
    .getByRole("navigation")
    .and(page.getByTestId("workspace-navigation"));
  const rowIn = (rail: "yours" | "running") =>
    nav.getByTestId(`rail-${rail}`).getByTestId(`agent-item-${id}`);
  // The question was asked during the running turn, so it holds the row.
  await expect(rowIn("yours")).toBeVisible();
  await expect(rowIn("running")).toHaveCount(0);

  // Answer through the open-question panel. While Pi works each answer goes
  // to the steering queue and stays there because the turn is held.
  const panel = page.getByTestId("open-questions-panel");
  const queue = page.getByTestId("composer-queue").getByRole("listitem");
  const steer = page
    .getByTestId("send")
    .and(page.locator('[data-mode="steer"]'));
  await notice.click();
  await expect(panel).toBeVisible();
  await panel.getByTestId("open-question-reply").first().click();
  await expect(page.getByTestId("composer-quote")).toContainText(
    "Which day should we meet?",
  );
  await field.fill("Tiistai sopii.");
  await expect(steer).toBeEnabled();
  await field.press("Enter");
  await expect(queue).toHaveCount(1);
  const conversation = id.startsWith("pi:") ? id.slice(3) : id;
  const queued = async () => {
    const status = await (
      await page.request.get(`/api/v1/conversations/${conversation}/status`)
    ).json();
    return status.queue?.steering?.length ?? 0;
  };
  await expect.poll(queued).toBe(1);
  // Another question is still unanswered, so the row still holds Your turn.
  await expect(rowIn("yours")).toBeVisible();
  await expect(rowIn("running")).toHaveCount(0);

  if (!(await panel.isVisible())) await notice.click();
  await expect(panel).toBeVisible();
  await panel.getByTestId("open-question-reply").last().click();
  await expect(page.getByTestId("composer-quote")).toContainText(
    "What budget should we use?",
  );
  await field.fill("Pieni budjetti.");
  await expect(steer).toBeEnabled();
  await field.press("Enter");
  await expect(queue).toHaveCount(2);
  await expect.poll(queued).toBe(2);

  // Every answer is on its way, so the row leaves Your turn before Pi takes
  // them.
  await expect(rowIn("running")).toBeVisible();
  await expect(rowIn("yours")).toHaveCount(0);
  expect(await queued()).toBe(2);

  // Taking the answer back out of the queue with the field's arrow returns
  // the row to Your turn, as the card's button does.
  await field.focus();
  await field.press("ArrowUp");
  await expect(page.getByTestId("composer-queue")).toHaveCount(0);
  await expect(rowIn("yours")).toBeVisible();
  await expect(rowIn("running")).toHaveCount(0);
  expect(await queued()).toBe(0);

  await page.request.get("/fixture/scenario?value=ready");
});
