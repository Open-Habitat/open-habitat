import { labOrigin } from "../test-ports.mjs";
import { pressHeaderRow } from "./conversation-view";
import { expect, test } from "./lab-host";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

for (const width of [1440, 390]) {
  test(`@lab reviews and sends multiple places in one message at ${width}px`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    expect(
      (await page.request.get("/fixture/conversations-reset")).status(),
    ).toBe(204);
    expect(
      (await page.request.get("/fixture/scenario?value=pi-snapshots")).status(),
    ).toBe(204);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await page
      .getByRole("navigation")
      .getByTestId("workspace-tilastoharjoitus")
      .click();
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    const input = page.getByTestId("message-input");
    await input.fill("Aja skripti tilastoille");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    const card = page.getByTestId("turn-changes").last();
    await expect(card).toBeVisible({ timeout: 20_000 });
    const opener = card.getByTestId("turn-changes-review");
    await expect(opener).toHaveCount(0);
    const conversation = page.url();
    await page.goto("/settings/experimental");
    const setting = page.getByTestId("experimental-line-review-choice");
    await expect(setting.getByTestId("segment-off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await setting.getByTestId("segment-on").click();
    await expect(setting.getByTestId("segment-on")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.goto(conversation);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await input.fill("Separate conversation draft");
    const explain = page.getByTestId("explain-card");
    await pressHeaderRow(page, "explain");
    await opener.hover();
    await expect(explain).toHaveAttribute("data-card", "LR01");
    await expect(explain.getByRole("heading")).toHaveText("Katselmoi");
    await expect(explain).toBeInViewport();
    await page.screenshot({
      path: testInfo.outputPath("review-explain-fi.png"),
    });
    await page.getByTestId("explain-stop").click();
    await opener.click();
    const review = page.getByTestId("line-review");
    await expect(review).toBeVisible();
    if (width === 390) {
      await expect(review).toHaveRole("dialog");
      const box = await review.boundingBox();
      expect(box?.width).toBe(width);
      expect(box?.x).toBe(0);
    } else {
      await expect(input).toBeInViewport();
      const box = await review.boundingBox();
      expect(box?.x).toBeGreaterThan(width / 2);
    }
    const data = review.locator('[data-path="data.csv"]');
    const analysis = review.locator('[data-path="analyysi.py"]');
    const edit = review.getByTestId("review-comment-input");
    const save = review.getByTestId("review-save");
    const comments = review.getByTestId("review-comment");
    await analysis
      .getByRole("button", { name: "Kommentoi riviä 1", exact: true })
      .click();
    await edit.fill("Explain the analysis.");
    await save.click();
    await data
      .getByRole("button", { name: "Kommentoi riviä 1", exact: true })
      .click();
    await review.getByTestId("review-range").click();
    await data
      .getByRole("button", { name: "Kommentoi riviä 2", exact: true })
      .click();
    await edit.fill("Keep these values together.");
    // Even the editor text that has not been added yet is part of the draft.
    await page.reload();
    await opener.click();
    await expect(edit).toHaveValue("Keep these values together.");
    await save.click();
    await expect(
      comments.filter({ hasText: "Keep these values together." }),
    ).toContainText("data.csv:1–2");
    await expect(comments).toHaveCount(width === 390 ? 1 : 2);
    if (width === 390) await review.getByTestId("review-prev").click();
    const first = comments.filter({ hasText: "Explain the analysis." });
    await first.getByTestId("review-edit").click();
    await edit.fill("Explain the result.");
    await save.click();
    await comments
      .filter({ hasText: "Explain the result." })
      .getByTestId("review-remove")
      .click();
    await review.getByTestId("review-undo").click();
    await expect(
      comments.filter({ hasText: "Explain the result." }),
    ).toBeVisible();

    // Another editor writes through the real workspace service between visits.
    const session = await (await page.request.get("/auth/session")).json();
    const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
    const workspace = snapshot.workspaces.find(
      (w: { name: string }) => w.name === "tilastoharjoitus",
    ).workspace_id;
    for (const [path, content] of [
      ["analyysi.py", "second revision\n"],
      ["data.csv", "new heading\n4,2\n"],
    ]) {
      const url = `/api/v1/workspaces/editor/file?${new URLSearchParams({ workspace_id: workspace, path })}`;
      const response = await page.request.get(url);
      expect(response.status(), await response.text()).toBe(200);
      const doc = await response.json();
      const saved = await page.request.put("/api/v1/workspaces/editor/file", {
        headers: { Origin: labOrigin, "X-Agent-Host-CSRF": session.csrf },
        data: {
          workspace_id: workspace,
          path,
          base_version: doc.version,
          content,
          bom: doc.bom,
          newline: doc.newline,
        },
      });
      expect(saved.status(), await saved.text()).toBe(200);
    }
    await page.reload();
    await opener.click();
    const stale = review.getByTestId("review-stale");
    const changed = comments.filter({ hasText: "Explain the result." });
    await expect(changed.getByTestId("review-stale")).toContainText(
      "synteettinen analyysi",
    );
    await expect(changed.getByTestId("review-stale")).toContainText(
      "second revision",
    );
    await page.screenshot({ path: testInfo.outputPath("review-stale.png") });
    await changed.getByTestId("review-move").click();
    await expect(changed.getByTestId("review-stale")).toHaveCount(0);
    if (width === 390) await review.getByTestId("review-next").click();
    await expect(stale).toContainText("new heading");
    await expect(review.getByTestId("review-note")).toHaveValue("");
    const sent: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/send"))
        sent.push(request.postDataJSON().message);
    });
    const send = review.getByTestId("review-send");
    if (width === 1440) {
      await pressHeaderRow(page, "explain");
      await send.hover();
      await expect(explain).toHaveAttribute("data-card", "LR15");
      await send.click();
      await expect(review).toBeVisible();
      expect(sent).toHaveLength(0);
      await page.getByTestId("explain-stop").click();
    }
    await send.click();
    await expect(review).toHaveCount(0);
    const message = page
      .locator('.ah-feed > li[data-kind="user"]')
      .getByTestId("message")
      .filter({ hasText: "Katselmoinnin kommentit" });
    await expect(message).toHaveCount(1);
    await expect(message).toContainText("Explain the result.");
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain(
      '### "analyysi.py"\n\nRivi 1 päivitetyssä kohdassa\n\n```\nsecond revision\n```',
    );
    expect(sent[0]).toContain(
      '### "data.csv"\n\nRivit 1–2 katselmoidussa versiossa\n\n```\nsynteettinen sisältö\n4,2\n```',
    );
    expect(sent[0]).toContain(
      "Kohta on muuttunut: nykyiset rivit 1–2\n\n```\nnew heading\n4,2\n```",
    );
    await expect(input).toHaveValue("Separate conversation draft");

    const language = await page.request.put("/api/v1/account/preferences", {
      headers: { Origin: labOrigin, "X-Agent-Host-CSRF": session.csrf },
      data: { language: "en-US" },
    });
    expect(language.ok()).toBe(true);
    await page.reload();
    await expect(opener).toHaveText("Review");
    await pressHeaderRow(page, "explain");
    await opener.hover();
    await expect(explain).toHaveAttribute("data-card", "LR01");
    await expect(explain.getByRole("heading")).toHaveText("Review");
    await expect(explain).toBeInViewport();
    await page.screenshot({
      path: testInfo.outputPath("review-explain-en.png"),
    });
  });
}
