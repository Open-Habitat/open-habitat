import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { Schedule } from "../src/app/schedules";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest(false, { BROWSER_HOST_SCHEDULE_CONTINUATION: "1" });
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

async function example(page: Page, device: string): Promise<Schedule> {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const url = "/api/v1/schedules";
  const legacy = await (await page.request.get(url)).json();
  expect(legacy.continuation_enabled).toBeUndefined();
  expect(legacy.schedules[0].conversation_mode).toBeUndefined();
  expect(
    legacy.schedules[0].runs.every((r: { continued?: true }) => !r.continued),
  ).toBe(true);
  const read = async () =>
    (await (
      await page.request.get(url, {
        headers: { "X-Open-Habitat-Schedule-Continuation": "1" },
      })
    ).json()) as { continuation_enabled?: boolean; schedules: Schedule[] };
  expect((await read()).continuation_enabled).toBeUndefined();
  await page.goto("/settings/experimental#schedule-continuation");
  const card = page.getByTestId("experimental-schedule-continuation");
  const off = card.getByTestId("segment-off");
  const on = card.getByTestId("segment-on");
  await expect(off).toHaveAttribute("aria-pressed", "true");
  await on.click();
  await expect(on).toHaveAttribute("aria-pressed", "true");
  await expect(card.locator(".ex-schedule-picture")).toBeVisible();
  const directory = process.env.OH_CAPTURE_DIR;
  if (directory) {
    await mkdir(directory, { recursive: true });
    await card.screenshot({
      path: join(directory, `${device}-settings.png`),
      animations: "disabled",
    });
  }
  const current = await read();
  expect(current.continuation_enabled).toBe(true);
  return current.schedules[0];
}

async function picture(page: Page, device: string, scene: string) {
  const directory = process.env.OH_CAPTURE_DIR;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({
    path: join(directory, `${device}-${scene}.png`),
    animations: "disabled",
  });
}

for (const device of ["desktop", "phone"] as const) {
  test.describe(device, () => {
    test.use({
      deviceScaleFactor: 2,
      viewport:
        device === "phone"
          ? { width: 390, height: 844 }
          : { width: 1280, height: 940 },
    });

    test("saves the next-run choice and opens the exact run start", async ({
      page,
    }) => {
      const s = await example(page, device);
      await page.goto(`/schedules?schedule=${s.id}`);
      const edit = page.getByTestId("schedule-conversation-edit");
      await edit.click();
      await expect(
        page.getByTestId("schedule-conversation-continue"),
      ).toBeChecked();
      await picture(page, device, "schedule");
      await page.getByTestId("schedule-conversation-fresh").click();
      await expect(edit).toHaveAttribute("aria-expanded", "false");
      await edit.click();
      await expect(
        page.getByTestId("schedule-conversation-fresh"),
      ).toBeChecked();
      await page.getByTestId("schedule-conversation-continue").click();
      await expect(edit).toHaveAttribute("aria-expanded", "false");
      await page.getByTestId("schedule-pane-runs").locator("summary").click();
      const runs = page.getByTestId("schedule-run-list");
      const group = runs
        .locator(".sc-run-group")
        .filter({ has: page.getByTestId("schedule-run-1") });
      await expect(group.getByTestId("schedule-run-2")).toBeVisible();
      await expect(group.getByTestId("schedule-run-3")).toBeVisible();
      await expect(runs.locator('[data-state="skipped"]')).toBeVisible();
      await runs.scrollIntoViewIfNeeded();
      await picture(page, device, "grouped-runs");
      await page.getByTestId("schedule-run-1").click();
      await expect(page.locator(".ah-search-target")).toHaveAttribute(
        "data-reply-entry",
        "start-1",
      );
      const draft = page.getByTestId("message-input");
      await draft.fill("Tämä luonnos säilyy ajojen välillä.");
      await page.goto(`/schedules?schedule=${s.id}`);
      const next = page.getByTestId("schedule-run-2");
      if (!(await next.isVisible()))
        await page.getByTestId("schedule-pane-runs").locator("summary").click();
      await next.click();
      await expect(page.locator(".ah-search-target")).toHaveAttribute(
        "data-reply-entry",
        "start-2",
      );
      await expect(draft).toContainText("Tämä luonnos säilyy ajojen välillä.");
      await picture(page, device, "continued-conversation");
    });

    test("opens the note, corrects and removes rows, and warns before an invitation", async ({
      page,
    }) => {
      const s = await example(page, device);
      const agent = s.runs?.find((r) => r.agent_id)?.agent_id;
      expect(agent).toBeTruthy();
      const conversation = `/workspaces/${s.workspace_id}?conversation=${agent}`;
      await page.goto(conversation);
      const note = page.getByTestId("schedule-memory");
      const open = page.getByTestId("schedule-memory-open");
      const rows = page.getByTestId("schedule-memory-row");
      await open.click();
      await expect(rows).toHaveCount(3);
      await note.scrollIntoViewIfNeeded();
      await picture(page, device, "note");
      const short = page.getByTestId("schedule-memory-short-tail");
      await expect(short).toBeVisible();
      await expect(short).not.toContainText("schedule-fixture");
      await short.scrollIntoViewIfNeeded();
      await picture(page, device, "shortened-tail");
      await rows.first().getByTestId("schedule-memory-source").click();
      await expect(
        page.locator('.ah-search-target[data-reply-entry="report-1"]'),
      ).toContainText("37 euroa");
      // The note is a separate stop in the history. Return to it before
      // editing instead of asking the test pointer to cross the reader's jump.
      await page.goto(conversation);
      await open.click();
      await rows.first().getByTestId("schedule-memory-correct").click();
      const correction = page
        .getByTestId("schedule-memory-edit")
        .locator("textarea");
      await correction.fill("Koulun huoltotarjous on 42 euroa.");
      await correction.scrollIntoViewIfNeeded();
      await picture(page, device, "correction");
      const save = page.getByTestId("schedule-memory-save");
      const firstWrite = page.waitForRequest("**/schedule-memory");
      // Lose the write without advancing the native checkpoint. Its next
      // history read must unlock this editor without retrying the write.
      let writes = 0;
      await page.route("**/schedule-memory", async (route) => {
        writes++;
        if (writes === 1) await route.abort();
        else await route.continue();
      });
      await save.click();
      const submitted = (await firstWrite).postDataJSON();
      await expect(note.getByRole("status")).toHaveText(
        "Muutosta ei voitu vahvistaa. Tarkista muistiinpano ennen uutta yritystä.",
      );
      await expect(rows.first().locator("p").first()).toHaveText(
        "Koulun huoltotarjous on 37 euroa.",
      );
      await expect(correction).toHaveValue("Koulun huoltotarjous on 42 euroa.");
      await expect(save).toBeEnabled();
      expect(writes).toBe(1);
      const retryWrite = page.waitForRequest("**/schedule-memory");
      await save.click();
      expect((await retryWrite).postDataJSON()).toEqual(submitted);
      await expect(rows.first().locator("p").first()).toHaveText(
        "Koulun huoltotarjous on 42 euroa.",
      );
      await expect(note).toHaveAttribute("open", "");
      await rows.last().getByTestId("schedule-memory-remove").click();
      await page.getByTestId("schedule-memory-save").click();
      await expect(rows).toHaveCount(2);
      const draft = page.getByTestId("message-input");
      await draft.fill("Pidä tämä luonnos tallessa.");
      await page.getByTestId("people-invite").click();
      const invite = page.getByTestId("invite-dialog");
      await expect(invite.getByTestId("schedule-share-warning")).toBeVisible();
      await picture(page, device, "sharing-warning");
      await invite.getByTestId("invite-dialog-close").click();
      await expect(draft).toContainText("Pidä tämä luonnos tallessa.");
    });
  });
}
