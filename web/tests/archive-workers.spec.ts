import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Request, Route } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import {
  expectHeaderRow,
  prepareHeaderAction,
  pressHeaderRow,
} from "./conversation-view";
import { expect, test } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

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
    cancel: string;
    confirm: string;
    workerLead: string;
    stoppedBranch: string;
    workerStarted: string;
    helperLead: string;
    helperStopped: string;
    helperKept: string;
    helperStays: string;
    helperRestore: string;
    unknown: string;
    unknownLead: string;
    archiveAnyway: string;
    skipped: string;
  }
> = {
  fi: {
    locale: "fi-FI",
    dialogTitle: "Arkistoidaanko keskustelu?",
    cancel: "Peruuta",
    confirm: "Arkistoi ja pysäytä",
    workerLead: "keskeneräisiä workereita",
    stoppedBranch: "työ jää haaraansa",
    workerStarted: "käynnisti 1 muun workerin, joka pysäytetään mukana",
    helperLead: "avustaja keskellä kierrosta",
    helperStopped: "Pysäytettiin avustajan kierros",
    helperKept: "sessio ja commitoimattomat muutokset jäivät",
    helperStays: "sessio ja commitoimattomat muutokset jäävät",
    helperRestore: "Palautus ei käynnistä uutta kierrosta.",
    unknown: "Avustajien tilaa ei saatu luettua",
    unknownLead:
      "Voit arkistoida silti, mutta silloin workereita ei pysäytetä.",
    archiveAnyway: "Arkistoi silti",
    skipped: "Arkistointi ei pysäyttänyt workereita.",
  },
  en: {
    locale: "en-US",
    dialogTitle: "Archive this conversation?",
    cancel: "Cancel",
    confirm: "Archive and stop",
    workerLead: "unfinished workers",
    stoppedBranch: "work stays in their branch",
    workerStarted: "started 1 other worker, which stops too",
    helperLead: "helper in the middle of a round",
    helperStopped: "Stopped helper round",
    helperKept: "session and uncommitted changes stayed",
    helperStays: "session and uncommitted changes stay",
    helperRestore: "Restore does not start a new round.",
    unknown: "The workers' state could not be read",
    unknownLead: "You can archive anyway, but no workers will be stopped.",
    archiveAnyway: "Archive anyway",
    skipped: "No workers were stopped.",
  },
};

const isArchive = (request: Request) =>
  request.method() === "POST" &&
  new URL(request.url()).pathname === "/api/v1/workspaces" &&
  request.postDataJSON()?.action === "conversation_archive";

type Reply = { status: number; body: unknown };

async function archiveReply(
  page: Page,
  action: () => Promise<void>,
): Promise<Reply> {
  let status = 0;
  let body: unknown;
  const capture = async (route: Route) => {
    if (!isArchive(route.request())) return route.continue();
    const upstream = await route.fetch();
    status = upstream.status();
    body = await upstream.json();
    await route.fulfill({ response: upstream, json: body });
  };
  await page.route("**/api/v1/workspaces", capture);
  try {
    await action();
    await expect.poll(() => body).toBeTruthy();
  } finally {
    await page.unroute("**/api/v1/workspaces", capture);
  }
  if (body === undefined) throw new Error("missing archive reply");
  return { status, body };
}

async function screenshot(page: Page, name: string, width: number, lang: Lang) {
  const dir = process.env.OH_ARCHIVE_EVIDENCE;
  if (!dir) return;
  await mkdir(dir, { recursive: true });
  await page.screenshot({
    path: join(dir, `${name}-${width}-${lang}.png`),
  });
}

async function openConversation(
  page: Page,
  prompt = "fixture archive processes",
) {
  expect(
    (await page.request.get("/fixture/scenario?value=ready")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const input = page.getByTestId("message-input");
  await input.fill(prompt);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(
    page.locator('[data-testid="stage-reply"][data-reply-role="final"]').last(),
  ).toBeVisible();
  const id = new URL(page.url()).searchParams.get("conversation");
  if (!id) throw new Error("Missing conversation id");
  await expect
    .poll(async () => {
      const snapshot = await (
        await page.request.get("/api/v1/snapshot")
      ).json();
      return snapshot.agents.find(
        (agent: { agent_id: string }) => agent.agent_id === id,
      )?.history;
    })
    .toBe("readable");
  await page.reload();
  await expectHeaderRow(page, "archive", "enabled");
  return { id, url: page.url() };
}

async function archiveState(page: Page, id: string) {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  return snapshot.agents.find(
    (agent: { agent_id: string }) => agent.agent_id === id,
  )?.archive;
}

async function pressArchive(page: Page) {
  await prepareHeaderAction(page);
  await pressHeaderRow(page, "archive");
}

for (const width of [1440, 390]) {
  for (const lang of ["fi", "en"] as const) {
    const text = wording[lang];
    test.describe(`archive workers at ${width} ${lang}`, () => {
      test.use({ locale: text.locale });

      test(`@archive one question names processes and workers, then stops both (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(120_000);
        await page.request.get("/fixture/taskfleet?status=empty");
        const archiveWrites: unknown[] = [];
        page.on("request", (request) => {
          if (isArchive(request)) archiveWrites.push(request.postDataJSON());
        });
        const { id, url } = await openConversation(page);
        expect(
          (
            await page.request.get(
              `/fixture/taskfleet?parent=${id.slice(3)}&workspace=ordinary-dir&status=running`,
            )
          ).status(),
        ).toBe(204);
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await page.waitForTimeout(500);
        await pressArchive(page);
        const dialog = page.getByTestId("archive-confirmation");
        await expect(dialog).toBeVisible();
        await expect(page).toHaveURL(url);
        await expect(dialog.getByRole("heading")).toHaveText(text.dialogTitle);
        await expect(dialog).toContainText(text.workerLead);
        await expect(dialog.getByTestId("archive-process-row")).toHaveCount(2);
        const workers = dialog.getByTestId("archive-worker-row");
        await expect(workers).toHaveCount(1);
        await expect(workers).toContainText("ui-test-ok");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        const axe = await new AxeBuilder({ page })
          .include('[data-testid="archive-confirmation"]')
          .analyze();
        expect(axe.violations).toEqual([]);
        await screenshot(page, "workers-question", width, lang);

        await dialog.getByTestId("archive-process-cancel").click();
        await expect(dialog).toHaveCount(0);
        expect(await archiveState(page, id)).toBe("active");
        expect(
          archiveWrites.some(
            (body) =>
              (body as { stop_workers?: unknown }).stop_workers !== undefined,
          ),
        ).toBe(false);

        await pressArchive(page);
        await expect(dialog).toBeVisible();
        await expect(dialog.getByTestId("archive-process-confirm")).toHaveText(
          text.confirm,
        );
        const reply = await archiveReply(page, () =>
          dialog.getByTestId("archive-process-confirm").click(),
        );
        expect(reply.status).toBe(200);
        const body = reply.body as {
          stopped_workers: { run_id: string; title: string }[];
        };
        expect(body.stopped_workers).toHaveLength(1);
        expect(body.stopped_workers[0].title).toBe("ui-test-ok");
        const agreed = archiveWrites.at(-1) as {
          stop_processes?: unknown[];
          stop_workers?: { run_id: string; round: number }[];
        };
        expect(agreed.stop_processes).toHaveLength(2);
        expect(agreed.stop_workers).toEqual([
          { run_id: body.stopped_workers[0].run_id, round: 0 },
        ]);
        const notice = page.getByTestId("archive-notice");
        await expect(notice).toBeVisible();
        const detail = notice.getByTestId("archive-notice-detail");
        await expect(detail).toContainText("ui-test-ok");
        await expect(detail).toContainText("preview (npm run dev)");
        await expect(detail).toContainText(text.stoppedBranch);
        await expect(page.getByTestId("archive-error")).toHaveCount(0);
        expect(await archiveState(page, id)).toBe("archived");
        await screenshot(page, "workers-notice", width, lang);
      });

      test(`@archive a worker's started children are counted, named once and stopped with it (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(120_000);
        await page.request.get("/fixture/taskfleet?status=empty");
        const archiveWrites: unknown[] = [];
        page.on("request", (request) => {
          if (isArchive(request)) archiveWrites.push(request.postDataJSON());
        });
        const { id, url } = await openConversation(page, "Palkkaa lapsi");
        expect(
          (
            await page.request.get(
              `/fixture/taskfleet?parent=${id.slice(3)}&workspace=ordinary-dir&status=running&children=1`,
            )
          ).status(),
        ).toBe(204);
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await page.waitForTimeout(500);
        await pressArchive(page);
        const dialog = page.getByTestId("archive-confirmation");
        await expect(dialog).toBeVisible();
        await expect(page).toHaveURL(url);
        const workers = dialog.getByTestId("archive-worker-row");
        await expect(workers).toHaveCount(2);
        await expect(workers.filter({ hasText: "ui-test-ok" })).toContainText(
          text.workerStarted,
        );
        await expect(
          workers.filter({ hasText: "ui-test-child" }),
        ).toContainText("ui-test-child");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        const axe = await new AxeBuilder({ page })
          .include('[data-testid="archive-confirmation"]')
          .analyze();
        expect(axe.violations).toEqual([]);
        await screenshot(page, "workers-children-question", width, lang);

        const reply = await archiveReply(page, () =>
          dialog.getByTestId("archive-process-confirm").click(),
        );
        expect(reply.status).toBe(200);
        const body = reply.body as {
          stopped_workers: { title: string }[];
        };
        expect(body.stopped_workers).toHaveLength(2);
        expect(body.stopped_workers.map((w) => w.title).sort()).toEqual([
          "ui-test-child",
          "ui-test-ok",
        ]);
        const agreed = archiveWrites.at(-1) as {
          stop_workers?: { run_id: string; round: number }[];
        };
        expect(agreed.stop_workers).toHaveLength(2);
        const notice = page.getByTestId("archive-notice");
        await expect(notice).toBeVisible();
        const detail = notice.getByTestId("archive-notice-detail");
        await expect(detail).toContainText("ui-test-ok");
        await expect(detail).toContainText("ui-test-child");
        expect(await archiveState(page, id)).toBe("archived");
        await screenshot(page, "workers-children-notice", width, lang);
      });

      test(`@archive a waiting helper is left out and only its running worker is asked about (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(120_000);
        await page.request.get("/fixture/taskfleet?status=empty");
        const { id, url } = await openConversation(
          page,
          "Odota avustajaa ja lasta",
        );
        expect(
          (
            await page.request.get(
              `/fixture/taskfleet?parent=${id.slice(3)}&workspace=ordinary-dir&status=running&resident=waiting&rounds=2&children=1`,
            )
          ).status(),
        ).toBe(204);
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await page.waitForTimeout(500);
        await pressArchive(page);
        const dialog = page.getByTestId("archive-confirmation");
        await expect(dialog).toBeVisible();
        await expect(page).toHaveURL(url);
        await expect(dialog).toContainText(text.workerLead);
        await expect(dialog).not.toContainText(text.helperLead);
        const workers = dialog.getByTestId("archive-worker-row");
        await expect(workers).toHaveCount(1);
        await expect(workers).toContainText("ui-test-child");
        await expect(dialog).not.toContainText("ui-test-ok");
        await screenshot(page, "waiting-helper-worker-question", width, lang);
        await dialog.getByTestId("archive-process-cancel").click();
        await expect(dialog).toHaveCount(0);
        expect(await archiveState(page, id)).toBe("active");
      });

      test(`@archive a working helper is named, its round interrupted, and its session kept (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(120_000);
        await page.request.get("/fixture/taskfleet?status=empty");
        const archiveWrites: unknown[] = [];
        page.on("request", (request) => {
          if (isArchive(request)) archiveWrites.push(request.postDataJSON());
        });
        const { id, url } = await openConversation(page, "Anna kierros");
        expect(
          (
            await page.request.get(
              `/fixture/taskfleet?parent=${id.slice(3)}&workspace=ordinary-dir&status=running&resident=working&rounds=2`,
            )
          ).status(),
        ).toBe(204);
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await page.waitForTimeout(500);
        await pressArchive(page);
        const dialog = page.getByTestId("archive-confirmation");
        await expect(dialog).toBeVisible();
        await expect(page).toHaveURL(url);
        await expect(dialog).toContainText(text.helperLead);
        await expect(dialog).toContainText(text.helperStays);
        await expect(dialog).toContainText(text.helperRestore);
        await expect(dialog.getByTestId("archive-process-row")).toHaveCount(0);
        await expect(dialog.getByTestId("archive-participant-row")).toHaveCount(
          0,
        );
        const helperText = (await dialog.textContent()) ?? "";
        expect(helperText.split(text.helperStays)).toHaveLength(2);
        expect(helperText.split(text.helperRestore)).toHaveLength(2);
        const workers = dialog.getByTestId("archive-worker-row");
        await expect(workers).toHaveCount(1);
        await expect(workers).toContainText("ui-test-ok");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        const axe = await new AxeBuilder({ page })
          .include('[data-testid="archive-confirmation"]')
          .analyze();
        expect(axe.violations).toEqual([]);
        await screenshot(page, "only-helper", width, lang);

        const reply = await archiveReply(page, () =>
          dialog.getByTestId("archive-process-confirm").click(),
        );
        expect(reply.status).toBe(200);
        const body = reply.body as {
          stopped_workers: { run_id: string; title: string; round: number }[];
        };
        expect(body.stopped_workers).toHaveLength(1);
        expect(body.stopped_workers[0]).toMatchObject({
          title: "ui-test-ok",
          round: 3,
        });
        const agreed = archiveWrites.at(-1) as {
          stop_workers?: { run_id: string; round: number }[];
        };
        expect(agreed.stop_workers).toEqual([
          { run_id: body.stopped_workers[0].run_id, round: 3 },
        ]);
        const notice = page.getByTestId("archive-notice");
        await expect(notice).toBeVisible();
        const detail = notice.getByTestId("archive-notice-detail");
        await expect(detail).toContainText(text.helperStopped);
        await expect(detail).toContainText(text.helperKept);
        await expect(detail).toContainText("ui-test-ok");
        await expect(page.getByTestId("archive-error")).toHaveCount(0);
        expect(await archiveState(page, id)).toBe("archived");
        await screenshot(page, "helpers-notice", width, lang);
      });

      test(`@archive a helper between rounds is not asked about (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(120_000);
        await page.request.get("/fixture/taskfleet?status=empty");
        const archiveWrites: unknown[] = [];
        page.on("request", (request) => {
          if (isArchive(request)) archiveWrites.push(request.postDataJSON());
        });
        const { id } = await openConversation(page, "Odota avustajaa");
        expect(
          (
            await page.request.get(
              `/fixture/taskfleet?parent=${id.slice(3)}&workspace=ordinary-dir&status=running&resident=waiting&rounds=2`,
            )
          ).status(),
        ).toBe(204);
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await page.waitForTimeout(500);
        const reply = await archiveReply(page, () => pressArchive(page));
        await expect(page.getByTestId("archive-confirmation")).toHaveCount(0);
        expect(reply.status).toBe(200);
        const body = reply.body as { stopped_workers?: unknown };
        expect(body.stopped_workers).toBeUndefined();
        expect(
          archiveWrites.some(
            (request) =>
              (request as { stop_workers?: unknown }).stop_workers !==
              undefined,
          ),
        ).toBe(false);
        expect(await archiveState(page, id)).toBe("archived");
      });

      test(`@archive unreadable worker state offers Archive anyway without stopping (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(90_000);
        await page.request.get("/fixture/taskfleet?status=none");
        const { url } = await openConversation(page, "Review this page");
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await pressArchive(page);
        const dialog = page.getByTestId("archive-confirmation");
        await expect(dialog).toBeVisible();
        await expect(page).toHaveURL(url);
        await expect(dialog).toContainText(text.unknown);
        await expect(dialog).toContainText(text.unknownLead);
        await expect(dialog.getByTestId("archive-process-confirm")).toHaveText(
          text.archiveAnyway,
        );
        await expect(dialog.getByTestId("archive-process-cancel")).toHaveText(
          text.cancel,
        );
        await screenshot(page, "workers-unreadable", width, lang);

        await dialog.getByTestId("archive-process-cancel").click();
        await expect(dialog).toHaveCount(0);

        await pressArchive(page);
        await expect(dialog).toBeVisible();
        const reply = await archiveReply(page, () =>
          dialog.getByTestId("archive-process-confirm").click(),
        );
        expect(reply.status).toBe(200);
        expect(
          (reply.body as { workers_skipped?: boolean }).workers_skipped,
        ).toBe(true);
        const notice = page.getByTestId("archive-notice");
        await expect(notice).toBeVisible();
        await expect(notice.getByTestId("archive-notice-detail")).toContainText(
          text.skipped,
        );
        await screenshot(page, "workers-skipped", width, lang);
      });
    });
  }
}
