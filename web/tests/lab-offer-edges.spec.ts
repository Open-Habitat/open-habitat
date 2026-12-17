import { join } from "node:path";
import { snapshot } from "../lab/session.mjs";
import { labWorkerHostPort } from "../test-ports.mjs";
import { fetchHistoryForRewrite } from "./history-rewrite";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(true, { BROWSER_HOST_VIEWS: "1" });
const port = labWorkerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
test.use({
  reducedMotion: "reduce",
  baseURL: `https://app.oh.localhost:${port}`,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
});

test("offers from a work row share its rail; standalone offers use the full feed width", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-aurinkokello")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi:/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  await page.getByTestId("message-input").fill("Check the sample.");
  await page.getByTestId("send").click();
  const reply = page.locator(".ah-turn-reply > .ah-message").last();
  await expect(reply).toBeVisible();
  await expect(page.getByTestId("send")).toHaveAttribute("data-mode", "send");
  const files = await page.request.get(
    `/fixture/files?target=${encodeURIComponent(id)}&set=types&native=1`,
  );
  expect(files.ok()).toBe(true);
  const { offer_ids: ids } = await files.json();
  const file = page.locator(
    `[data-testid="file-offer"][data-offer-id="${ids[3]}"]`,
  );
  await expect(file).toHaveAttribute("data-state", "ready");
  const viewResponse = await page.request.get(
    `/fixture/view?target=${encodeURIComponent(id)}&native=1`,
  );
  expect(viewResponse.ok()).toBe(true);
  const view = page.getByTestId("view-offer");
  await expect(view).toBeVisible();
  // Recreate the native order of a Pi tool publishing while it runs: Pi
  // saves the call, Habitat appends the offer, then Pi saves the result.
  // Leave the other file offers after the settled turn as standalone cards.
  await page.route("**/api/v1/agents/*/history*", async (route) => {
    const response = await fetchHistoryForRewrite(route);
    if (!response.ok()) return route.fulfill({ response });
    const body = await response.json();
    const entries: {
      kind: string;
      blocks?: { tool_call_id?: string }[];
      notice?: { view?: unknown; file_offer?: { offer_id: string } };
    }[] = body.entries;
    const offers = entries.filter(
      (entry) =>
        entry.notice?.view || entry.notice?.file_offer?.offer_id === ids[3],
    );
    const call = entries.findIndex((entry) =>
      entry.blocks?.some((block) => block.tool_call_id),
    );
    if (call >= 0 && offers.length === 2) {
      body.entries = entries.flatMap((entry, index) =>
        index === call
          ? [entry, ...offers]
          : offers.includes(entry)
            ? []
            : [entry],
      );
    }
    await route.fulfill({ response, json: body });
  });
  await page.reload();
  // Both offers must be saved and visible before checking their parent row.
  await expect(view).toBeVisible();
  await expect(file).toBeVisible();
  const turn = page.getByTestId("agent-turn").filter({ has: view });
  const toggle = turn.getByTestId("history-stage-toggle");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  const standalone = page.locator(
    `[data-testid="file-offer"][data-offer-id="${ids[0]}"]`,
  );
  for (const width of [390, 800, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      await page
        .locator("html")
        .evaluate(
          (html, value) => html.setAttribute("data-theme", value),
          theme,
        );
      await page.mouse.move(0, 0);
      for (const expanded of [false, true]) {
        if (expanded) await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", String(expanded));
        for (const card of [file, view]) {
          await expect(turn.locator(card)).toBeVisible();
          expect(
            await card.evaluate((element) => {
              const turn = element.closest(".ah-agent-turn");
              if (!turn) return false;
              const rail = getComputedStyle(turn, "::before");
              const bounds = turn.getBoundingClientRect();
              const box = element.getBoundingClientRect();
              const midpoint = box.top + box.height / 2;
              return (
                rail.content !== "none" &&
                parseFloat(rail.width) > 0 &&
                rail.backgroundColor ===
                  getComputedStyle(element).borderTopColor &&
                bounds.top + parseFloat(rail.top) <= midpoint &&
                bounds.bottom - parseFloat(rail.bottom) >= midpoint &&
                bounds.left + parseFloat(rail.left) + parseFloat(rail.width) <
                  box.left
              );
            }),
          ).toBe(true);
        }
        if (expanded) await toggle.click();
      }
      const standaloneBox = await standalone.boundingBox();
      const turnBox = await turn.boundingBox();
      expect(standaloneBox?.x).toBeCloseTo(turnBox?.x ?? NaN, 0);
      for (const card of [file, view, standalone]) {
        await card.scrollIntoViewIfNeeded();
        const box = await card.boundingBox();
        const replyBox = await reply.boundingBox();
        if (!box || !replyBox)
          throw new Error("Missing conversation card bounds");
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        if (card !== standalone)
          expect(Math.abs(box.x - replyBox.x)).toBeLessThanOrEqual(1);
        expect(
          Math.abs(box.x + box.width - replyBox.x - replyBox.width),
        ).toBeLessThanOrEqual(1);
        const inset = await card.evaluate((element) => {
          const chevron = element.querySelector(".ah-offer-chev");
          if (!chevron) throw new Error("Missing chevron");
          const style = getComputedStyle(element);
          return (
            element.getBoundingClientRect().right -
            chevron.getBoundingClientRect().right -
            Number.parseFloat(style.paddingRight) -
            Number.parseFloat(style.borderRightWidth) -
            // A saved offer has a reply corner; its chevron is offset to align below it.
            Number.parseFloat(getComputedStyle(chevron).marginRight)
          );
        });
        expect(Math.abs(inset)).toBeLessThanOrEqual(1);
      }
      const evidence = process.env.OH_OFFER_EDGES_EVIDENCE;
      if (evidence && [390, 1440].includes(width)) {
        await toggle.evaluate((row) => row.scrollIntoView({ block: "start" }));
        // The types fixture deliberately includes unsupported image previews.
        await page.locator("img").evaluateAll((images) =>
          images
            .filter(
              (image) =>
                image instanceof HTMLImageElement && !image.naturalWidth,
            )
            .forEach((image) => {
              image.remove();
            }),
        );
        await snapshot(page, join(evidence, `offers-${width}-${theme}`), {
          labOrigin: new URL(page.url()).origin,
        });
      }
    }
  }
});
