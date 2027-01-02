import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page, Request, Route } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import {
  expectHeaderRow,
  prepareHeaderAction,
  pressHeaderRow,
} from "./conversation-view";
import { expect, test } from "./worker-host";
import { openWorkspaceSettings } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

type Lang = "fi" | "en";

const wording: Record<
  Lang,
  {
    locale: string;
    dialogTitle: string;
    invited: string;
    joined: string;
    sharingLead: string;
    sharingNote: string;
    sharingNotice: string;
    allLead: string;
    restoreProcesses: string;
    workStays: string;
    restoreWorkersAndHelper: string;
    helperStays: string;
  }
> = {
  fi: {
    locale: "fi-FI",
    dialogTitle: "Arkistoidaanko keskustelu?",
    invited: "Kutsuttu, ei vielä liittynyt",
    joined: "Mukana",
    sharingLead: "jakaminen päättyy",
    sharingNote: "Palautus ei tuo osallistujia tai kutsuja takaisin.",
    sharingNotice: "Palautus ei tuo osallistujia tai kutsuja takaisin.",
    allLead:
      "taustaprosesseja, keskeneräisiä workereita ja avustaja keskellä kierrosta",
    restoreProcesses:
      "Palautus ei käynnistä pysäytettyjä prosesseja uudelleen.",
    workStays: "työ jää haaraansa",
    restoreWorkersAndHelper:
      "Palautus ei käynnistä workereita uudelleen eikä aloita uutta avustajan kierrosta.",
    helperStays: "Avustaja, sen sessio ja commitoimattomat muutokset jäävät",
  },
  en: {
    locale: "en-US",
    dialogTitle: "Archive this conversation?",
    invited: "Invited, not joined yet",
    joined: "In the conversation",
    sharingLead: "Sharing ends",
    sharingNote: "Restore does not bring participants or invitations back.",
    sharingNotice: "Restore does not bring participants or invitations back.",
    allLead:
      "background processes running, unfinished workers and a helper in the middle of a round",
    restoreProcesses: "Restore does not start stopped processes again.",
    workStays: "work stays in their branch",
    restoreWorkersAndHelper:
      "Restore does not start workers again or start a new helper round.",
    helperStays: "The helper, its session and uncommitted changes stay",
  },
};

const isArchive = (request: Request) =>
  request.method() === "POST" &&
  new URL(request.url()).pathname === "/api/v1/workspaces" &&
  request.postDataJSON()?.action === "conversation_archive";

async function screenshot(page: Page, name: string, width: number, lang: Lang) {
  const dir = process.env.OH_ARCHIVE_EVIDENCE;
  if (!dir) return;
  await mkdir(dir, { recursive: true });
  await page.screenshot({
    path: join(dir, `${name}-${width}-${lang}.png`),
  });
}

async function signIn(page: Page, code: "42" | "43") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page
    .getByRole("link")
    .and(page.locator(`a[href*="code=${code}"]`))
    .click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function bobPage(browser: Browser, lang: Lang) {
  const context = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    viewport: { width: 1280, height: 900 },
    locale: wording[lang].locale,
  });
  const page = await context.newPage();
  await signIn(page, "43");
  return page;
}

async function openSharedConversation(
  page: Page,
  prompt = "Fixture archive sharing",
) {
  expect(
    (await page.request.get("/fixture/scenario?value=ready")).status(),
  ).toBe(204);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  );
  await page.goto(`/workspaces/${workspace.workspace_id}`);
  await openWorkspaceSettings(page);
  await page.getByTestId("start-multiplayer").click();
  const start = page.getByTestId("invite-dialog");
  await expect(start).toBeVisible();
  await start.getByTestId("invite-dialog-close").click();
  await page.getByTestId("message-input").fill(prompt);
  await page.getByTestId("send").click();
  await expect(page).toHaveURL(/conversation=pi:|\/agents\/pi:/, {
    timeout: 20000,
  });
  await expect(page.locator(".ah-turn-reply").last()).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByTestId("people-band")).toBeVisible();
  const id = new URL(page.url()).searchParams.get("conversation");
  if (!id) throw new Error("Missing conversation id");
  await page.reload();
  await expectHeaderRow(page, "archive", "enabled");
  return id;
}

async function inviteBob(page: Page) {
  await page.getByTestId("people-invite").click();
  const dialog = page.getByTestId("invite-dialog");
  const row = dialog
    .getByTestId("invite-person")
    .filter({ hasText: "Bob Example" });
  await expect(row).toBeVisible();
  await row.getByTestId("invite-person-add").click();
  await expect(row.getByTestId("invite-person-add")).toHaveCount(0);
  await dialog.getByTestId("invite-dialog-close").click();
  await expect(
    page.locator('.ah-mp-band [data-presence="invited"]'),
  ).toHaveCount(1);
}

async function archiveState(page: Page, id: string) {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  return snapshot.agents.find(
    (agent: { agent_id: string }) => agent.agent_id === id,
  )?.archive;
}

async function expectMemberLine(
  page: Page,
  id: string,
  event: string,
  subject: string,
) {
  await expect
    .poll(async () => {
      const reply = await page.request.get(
        `/api/v1/agents/${id}/history?messages=100`,
      );
      if (reply.status() !== 200) return false;
      const body = await reply.json();
      return (body.entries ?? []).some(
        (entry: {
          conversation_line?: {
            kind?: string;
            event?: string;
            subject?: string;
          };
        }) =>
          entry.conversation_line?.kind === "membership" &&
          entry.conversation_line.event === event &&
          entry.conversation_line.subject === subject,
      );
    })
    .toBe(true);
}

for (const width of [1440, 390]) {
  for (const lang of ["fi", "en"] as const) {
    const text = wording[lang];
    test.describe(`archive sharing at ${width} ${lang}`, () => {
      test.use({ locale: text.locale });

      test(`@archive one confirmation names sharing and a worker, then ends sharing and Restore keeps it ended (${width}, ${lang})`, async ({
        page,
        browser,
      }) => {
        test.setTimeout(180_000);
        expect(
          (await page.request.get("/fixture/conversations-reset")).status(),
        ).toBe(204);
        await page.request.get("/fixture/taskfleet?status=empty");
        await signIn(page, "42");
        const bob = await bobPage(browser, lang);
        try {
          const id = await openSharedConversation(page);
          await inviteBob(page);
          expect(
            (
              await page.request.get(
                `/fixture/taskfleet?parent=${id.slice(3)}&workspace=ordinary-dir&status=running`,
              )
            ).status(),
          ).toBe(204);
          const archiveWrites: unknown[] = [];
          page.on("request", (request) => {
            if (isArchive(request)) archiveWrites.push(request.postDataJSON());
          });
          await page.setViewportSize({
            width,
            height: width === 390 ? 844 : 900,
          });
          await page.waitForTimeout(500);

          // The pending invitation and the worker arrive in one question.
          await prepareHeaderAction(page);
          await pressHeaderRow(page, "archive");
          const dialog = page.getByTestId("archive-confirmation");
          await expect(dialog).toBeVisible();
          await expect(dialog.getByRole("heading")).toHaveText(
            text.dialogTitle,
          );
          await expect(dialog).toContainText(text.sharingLead);
          await expect(dialog.getByTestId("archive-worker-row")).toHaveCount(1);
          const invited = dialog.getByTestId("archive-participant-row");
          await expect(invited).toHaveCount(1);
          await expect(invited).toContainText("Bob Example");
          await expect(invited).toContainText(text.invited);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width);
          const axe = await new AxeBuilder({ page })
            .include('[data-testid="archive-confirmation"]')
            .analyze();
          expect(axe.violations).toEqual([]);
          await screenshot(page, "sharing-question", width, lang);

          // Cancel leaves the invitation, the worker and the conversation.
          await dialog.getByTestId("archive-process-cancel").click();
          await expect(dialog).toHaveCount(0);
          expect(await archiveState(page, id)).toBe("active");
          expect(
            archiveWrites.some(
              (body) =>
                (body as { stop_workers?: unknown }).stop_workers !==
                  undefined ||
                (body as { end_sharing?: unknown }).end_sharing !== undefined,
            ),
          ).toBe(false);
          await bob.goto("/workspaces");
          await expect(bob.getByTestId("shared-with-you-item")).toHaveAttribute(
            "data-state",
            "invited",
          );

          // Bob joins after the question was shown; the next question names
          // him as joined in the same single confirmation.
          await bob.getByTestId("shared-with-you-item").click();
          await bob.getByTestId("shared-join").click();
          await expect(bob.getByTestId("shared-conversation")).toBeVisible();
          // Bob's join is recorded in the native history as a membership
          // line. Let that fixture write settle before the archive proves a
          // settled history; the archive itself exercises the joined subject.
          await expectMemberLine(page, id, "joined", "github:43");
          const shareId = (
            await (await bob.request.get("/api/v1/shared")).json()
          ).shares[0].share_id as string;
          await page.bringToFront();
          await prepareHeaderAction(page);
          await pressHeaderRow(page, "archive");
          await expect(dialog).toBeVisible();
          const joined = dialog.getByTestId("archive-participant-row");
          await expect(joined).toHaveCount(1);
          await expect(joined).toContainText("Bob Example");
          await expect(joined).toContainText(text.joined);
          await expect(dialog.getByTestId("archive-worker-row")).toHaveCount(1);
          await screenshot(page, "sharing-question-joined", width, lang);

          let replyStatus: number | undefined;
          let replyBody:
            | {
                stopped_workers: { run_id: string }[];
                sharing_ended: {
                  subject: string;
                  display_name: string;
                  state: string;
                }[];
              }
            | undefined;
          await page.route("**/api/v1/workspaces", async (route: Route) => {
            if (!isArchive(route.request())) return route.continue();
            const upstream = await route.fetch();
            replyStatus = upstream.status();
            replyBody = await upstream.json();
            await route.fulfill({ response: upstream, json: replyBody });
          });
          await dialog.getByTestId("archive-process-confirm").click();
          await expect.poll(() => replyBody).toBeTruthy();
          expect(replyStatus).toBe(200);
          if (!replyBody) throw new Error("missing archive reply");
          const body = replyBody;
          expect(body.stopped_workers).toHaveLength(1);
          expect(body.sharing_ended).toEqual([
            {
              subject: "github:43",
              display_name: "Bob Example",
              state: "joined",
            },
          ]);
          const agreed = archiveWrites.at(-1) as {
            stop_workers?: { run_id: string; round: number }[];
            end_sharing?: string[];
          };
          expect(agreed.stop_workers).toEqual([
            { run_id: body.stopped_workers[0].run_id, round: 0 },
          ]);
          expect(agreed.end_sharing).toEqual(["github:43"]);
          const notice = page.getByTestId("archive-notice");
          await expect(notice).toBeVisible();
          const detail = notice.getByTestId("archive-notice-detail");
          await expect(detail).toContainText("ui-test-ok");
          await expect(detail).toContainText("Bob Example");
          await expect(detail).toContainText(text.sharingNotice);
          expect(await archiveState(page, id)).toBe("archived");
          expect(
            (await bob.request.get(`/api/v1/shared/${shareId}/state`)).status(),
          ).toBe(404);
          await screenshot(page, "sharing-notice", width, lang);

          // Restore brings back the conversation, never the sharing.
          await notice.getByTestId("restore-notice").click();
          await expect.poll(async () => archiveState(page, id)).toBe("active");
          expect(
            (await bob.request.get(`/api/v1/shared/${shareId}/state`)).status(),
          ).toBe(404);
          const members = await page.request.get(
            `/api/v1/conversations/${id}/members`,
          );
          if (members.status() === 200) {
            expect((await members.json()).members).toEqual([]);
          }
        } finally {
          await bob.context().close();
        }
      });

      test(`@archive only people asks once and keeps the restore fact in the note (${width}, ${lang})`, async ({
        page,
        browser,
      }) => {
        test.setTimeout(120_000);
        expect(
          (await page.request.get("/fixture/conversations-reset")).status(),
        ).toBe(204);
        await page.request.get("/fixture/taskfleet?status=empty");
        await signIn(page, "42");
        const bob = await bobPage(browser, lang);
        try {
          const id = await openSharedConversation(page);
          await inviteBob(page);
          const archiveWrites: unknown[] = [];
          page.on("request", (request) => {
            if (isArchive(request)) archiveWrites.push(request.postDataJSON());
          });
          await page.setViewportSize({
            width,
            height: width === 390 ? 844 : 900,
          });
          await prepareHeaderAction(page);
          await pressHeaderRow(page, "archive");
          const dialog = page.getByTestId("archive-confirmation");
          await expect(dialog).toBeVisible();
          await expect(dialog.getByRole("heading")).toHaveText(
            text.dialogTitle,
          );
          await expect(dialog).toContainText(text.sharingLead);
          await expect(dialog).toContainText(text.sharingNote);
          const peopleText = (await dialog.textContent()) ?? "";
          expect(peopleText.split(text.sharingLead)).toHaveLength(2);
          expect(peopleText.split(text.sharingNote)).toHaveLength(2);
          await expect(dialog.getByTestId("archive-process-row")).toHaveCount(
            0,
          );
          await expect(dialog.getByTestId("archive-worker-row")).toHaveCount(0);
          const participant = dialog.getByTestId("archive-participant-row");
          await expect(participant).toHaveCount(1);
          await expect(participant).toContainText("Bob Example");
          await expect(participant).toContainText(text.invited);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width);
          const axe = await new AxeBuilder({ page })
            .include('[data-testid="archive-confirmation"]')
            .analyze();
          expect(axe.violations).toEqual([]);
          await screenshot(page, "only-people", width, lang);
          await dialog.getByTestId("archive-process-cancel").click();
          await expect(dialog).toHaveCount(0);
          expect(
            archiveWrites.some(
              (body) =>
                (body as { end_sharing?: unknown }).end_sharing !== undefined,
            ),
          ).toBe(false);
          expect(await archiveState(page, id)).toBe("active");
        } finally {
          await bob.context().close();
        }
      });

      test(`@archive everything together says each fact once and fits (${width}, ${lang})`, async ({
        page,
        browser,
      }) => {
        test.setTimeout(180_000);
        expect(
          (await page.request.get("/fixture/conversations-reset")).status(),
        ).toBe(204);
        await page.request.get("/fixture/taskfleet?status=empty");
        await signIn(page, "42");
        const bob = await bobPage(browser, lang);
        try {
          const id = await openSharedConversation(
            page,
            "fixture archive processes",
          );
          expect(
            (
              await page.request.get(
                `/fixture/taskfleet?parent=${id.slice(3)}&workspace=ordinary-dir&status=running&resident=working&rounds=2&children=1`,
              )
            ).status(),
          ).toBe(204);
          await inviteBob(page);
          await page.setViewportSize({
            width,
            height: width === 390 ? 844 : 900,
          });
          await page.waitForTimeout(500);
          await prepareHeaderAction(page);
          await pressHeaderRow(page, "archive");
          const dialog = page.getByTestId("archive-confirmation");
          await expect(dialog).toBeVisible();
          await expect(dialog.getByRole("heading")).toHaveText(
            text.dialogTitle,
          );
          await expect(dialog).toContainText(text.allLead);
          await expect(dialog).toContainText(text.sharingLead);
          await expect(dialog.getByTestId("archive-process-row")).toHaveCount(
            2,
          );
          await expect(dialog.getByTestId("archive-worker-row")).toHaveCount(2);
          const workerRows = dialog.getByTestId("archive-worker-row");
          await expect(
            workerRows.filter({ hasText: "ui-test-child" }),
          ).toHaveCount(1);
          await expect(
            workerRows.filter({ hasText: "ui-test-ok" }),
          ).toHaveCount(1);
          const participant = dialog.getByTestId("archive-participant-row");
          await expect(participant).toHaveCount(1);
          await expect(participant).toContainText("Bob Example");
          const allText = (await dialog.textContent()) ?? "";
          expect(allText.split(text.restoreProcesses)).toHaveLength(2);
          expect(allText.split(text.workStays)).toHaveLength(2);
          expect(allText.split(text.restoreWorkersAndHelper)).toHaveLength(2);
          expect(allText.split(text.helperStays)).toHaveLength(2);
          expect(allText.split(text.sharingNote)).toHaveLength(2);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width);
          const axe = await new AxeBuilder({ page })
            .include('[data-testid="archive-confirmation"]')
            .analyze();
          expect(axe.violations).toEqual([]);
          await screenshot(page, "everything", width, lang);
          await dialog.getByTestId("archive-process-cancel").click();
          await expect(dialog).toHaveCount(0);
          expect(await archiveState(page, id)).toBe("active");
        } finally {
          await bob.context().close();
        }
      });
    });
  }
}

test("@archive unreadable worker state and a pending invitation share one confirmation", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
  await page.request.get("/fixture/taskfleet?status=none");
  await signIn(page, "42");
  const bob = await bobPage(browser, "en");
  try {
    await openSharedConversation(page, "fixture archive processes");
    await inviteBob(page);
    await prepareHeaderAction(page);
    await pressHeaderRow(page, "archive");
    const dialog = page.getByTestId("archive-confirmation");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("archive-process-row")).toHaveCount(2);
    const participant = dialog.getByTestId("archive-participant-row");
    await expect(participant).toHaveCount(1);
    await expect(participant).toContainText("Bob Example");
    await expect(dialog.getByTestId("archive-process-confirm")).toHaveText(
      "Arkistoi silti",
    );
    const archiveWrites: {
      skip_workers?: boolean;
      stop_processes?: unknown[];
      stop_workers?: unknown[];
      end_sharing?: string[];
    }[] = [];
    page.on("request", (request) => {
      if (isArchive(request))
        archiveWrites.push(
          request.postDataJSON() as {
            skip_workers?: boolean;
            stop_processes?: unknown[];
            stop_workers?: unknown[];
            end_sharing?: string[];
          },
        );
    });
    let replyStatus: number | undefined;
    let replyBody:
      | {
          workers_skipped?: boolean;
          stopped_processes?: unknown[];
          sharing_ended?: unknown[];
        }
      | undefined;
    await page.route("**/api/v1/workspaces", async (route: Route) => {
      if (!isArchive(route.request())) return route.continue();
      const upstream = await route.fetch();
      replyStatus = upstream.status();
      replyBody = await upstream.json();
      await route.fulfill({ response: upstream, json: replyBody });
    });
    await dialog.getByTestId("archive-process-confirm").click();
    await expect.poll(() => replyBody).toBeTruthy();
    expect(replyStatus).toBe(200);
    if (!replyBody) throw new Error("missing archive reply");
    const body = replyBody;
    expect(body.workers_skipped).toBe(true);
    expect(body.stopped_processes).toHaveLength(2);
    expect(body.sharing_ended).toHaveLength(1);
    const agreed = archiveWrites.at(-1);
    expect(agreed).toMatchObject({
      skip_workers: true,
      end_sharing: ["github:43"],
    });
    expect(agreed?.stop_processes).toHaveLength(2);
    expect(agreed?.stop_workers).toBeUndefined();
    await expect(page.getByTestId("archive-notice")).toBeVisible();
  } finally {
    await bob.context().close();
  }
});
