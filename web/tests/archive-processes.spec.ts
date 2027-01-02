import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Request, Route } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import {
  expectHeaderRow,
  prepareHeaderAction,
  pressHeaderRow,
} from "./conversation-view";
import { expect, test } from "./worker-host";
import { openWorkspaceConversations, openWorkspacePage } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});
answeringTaskfleet(test);

type Lang = "fi" | "en";

const wording: Record<
  Lang,
  {
    locale: string;
    dialogTitle: string;
    cancel: string;
    confirm: string;
    stoppedSentence: string;
    stopFailedSentence: string;
  }
> = {
  fi: {
    locale: "fi-FI",
    dialogTitle: "Arkistoidaanko keskustelu?",
    cancel: "Peruuta",
    confirm: "Arkistoi ja pysäytä",
    stoppedSentence: "Palautus ei käynnistä pysäytettyjä prosesseja uudelleen.",
    stopFailedSentence: "Keskustelua ei arkistoitu.",
  },
  en: {
    locale: "en-US",
    dialogTitle: "Archive this conversation?",
    cancel: "Cancel",
    confirm: "Archive and stop",
    stoppedSentence: "Restore does not start stopped processes again.",
    stopFailedSentence: "The conversation was not archived.",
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

async function openConversationWithProcesses(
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
  ).toContainText("Käynnistin esikatselun ja testit.");
  const id = new URL(page.url()).searchParams.get("conversation");
  if (!id) throw new Error("Missing conversation id");
  // The newly written native session becomes the archive observation's
  // identity once a snapshot reads it; reload so the page holds that token.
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
    test.describe(`archive processes at ${width} ${lang}`, () => {
      test.use({ locale: text.locale });

      test(`@archive question, cancel, agreement and notice (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(90_000);
        await page.setViewportSize({ width: 1440, height: 900 });
        const archiveWrites: unknown[] = [];
        page.on("request", (request) => {
          if (isArchive(request)) archiveWrites.push(request.postDataJSON());
        });
        const { id, url } = await openConversationWithProcesses(page);
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await pressArchive(page);
        const dialog = page.getByTestId("archive-confirmation");
        await expect(dialog).toBeVisible();
        await expect(page).toHaveURL(url);
        await expect(page.getByTestId("archive-error")).toHaveCount(0);
        await expect(page.getByTestId("archive-notice")).toHaveCount(0);
        await expect(dialog.getByRole("heading")).toHaveText(text.dialogTitle);
        const rows = dialog.getByTestId("archive-process-row");
        await expect(rows).toHaveCount(2);
        await expect(rows.nth(0)).toContainText("preview");
        await expect(rows.nth(0)).not.toContainText("npm run dev");
        await expect(rows.nth(1)).toContainText("tests");
        await expect(rows.nth(1)).not.toContainText("npm test -- --watch");
        await rows.nth(0).getByTestId("archive-process-command").click();
        await expect(rows.nth(0)).toContainText("npm run dev");
        await rows.nth(1).getByTestId("archive-process-command").click();
        await expect(rows.nth(1)).toContainText("npm test -- --watch");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        const axe = await new AxeBuilder({ page })
          .include('[data-testid="archive-confirmation"]')
          .analyze();
        expect(axe.violations).toEqual([]);
        await screenshot(page, "question", width, lang);

        await dialog.getByTestId("archive-process-cancel").click();
        await expect(dialog).toHaveCount(0);
        await expect(page).toHaveURL(url);
        expect(await archiveState(page, id)).toBe("active");
        expect(
          archiveWrites.some(
            (body) =>
              (body as { stop_processes?: unknown }).stop_processes !==
              undefined,
          ),
        ).toBe(false);
        const processes = await (
          await page.request.get(
            `/api/v1/conversations/${id.slice(3)}/processes`,
          )
        ).json();
        expect(
          processes.processes
            .filter((p: { status: string }) => p.status === "running")
            .map((p: { id: string }) => p.id)
            .sort(),
        ).toEqual(["proc_a11a", "proc_b22b"]);

        await pressArchive(page);
        await expect(dialog).toBeVisible();
        await expect(dialog.getByTestId("archive-process-confirm")).toHaveText(
          text.confirm,
        );
        let replyStatus = 0;
        let replyBody: { stopped_processes: { id: string }[] } | undefined;
        const capture = async (route: Route) => {
          if (!isArchive(route.request())) return route.continue();
          const upstream = await route.fetch();
          replyStatus = upstream.status();
          replyBody = (await upstream.json()) as typeof replyBody;
          await route.fulfill({ response: upstream, json: replyBody });
        };
        await page.route("**/api/v1/workspaces", capture);
        try {
          await dialog.getByTestId("archive-process-confirm").click();
          await expect.poll(() => replyBody).toBeTruthy();
        } finally {
          await page.unroute("**/api/v1/workspaces", capture);
        }
        expect(replyStatus).toBe(200);
        if (!replyBody) throw new Error("missing archive reply");
        expect(
          replyBody.stopped_processes.map((process) => process.id).sort(),
        ).toEqual(["proc_a11a", "proc_b22b"]);
        const agreed = archiveWrites.at(-1) as {
          stop_processes?: {
            id: string;
            process_token?: string;
            token?: string;
          }[];
        };
        expect(agreed.stop_processes).toHaveLength(2);
        expect(
          agreed.stop_processes?.map((process) => process.id).sort(),
        ).toEqual(["proc_a11a", "proc_b22b"]);
        for (const process of agreed.stop_processes ?? []) {
          expect(process.process_token).toMatch(/^pt_\d+$/);
          expect(process).not.toHaveProperty("token");
        }
        await expect(page).toHaveURL(
          /\/workspaces\/ws_[^/?]+\?conversation=new$/,
        );
        const notice = page.getByTestId("archive-notice");
        await expect(notice).toBeVisible();
        const detail = notice.getByTestId("archive-notice-detail");
        await expect(detail).toContainText("preview (npm run dev)");
        await expect(detail).toContainText("tests (npm test -- --watch)");
        await expect(detail).toContainText(text.stoppedSentence);
        await expect(page.getByTestId("archive-error")).toHaveCount(0);
        expect(await archiveState(page, id)).toBe("archived");
        await screenshot(page, "notice", width, lang);
      });

      test(`@archive failed stop names what stopped and what did not (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(90_000);
        await page.setViewportSize({ width: 1440, height: 900 });
        const { id, url } = await openConversationWithProcesses(
          page,
          "fixture archive stubborn processes",
        );
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await pressArchive(page);
        const dialog = page.getByTestId("archive-confirmation");
        await expect(dialog).toBeVisible();
        await expect(page).toHaveURL(url);
        await dialog.getByTestId("archive-process-confirm").click();
        const error = page.getByTestId("archive-error");
        await expect(error).toBeVisible();
        await expect(error).toContainText("preview");
        await expect(error).toContainText("npm run dev");
        await expect(error).toContainText("tests");
        await expect(error).toContainText("npm test -- --watch");
        await expect(error).toContainText(text.stopFailedSentence);
        await expect(page).toHaveURL(url);
        const message = (await error.textContent()) ?? "";
        expect(message.split(text.stopFailedSentence)).toHaveLength(2);
        expect(message).not.toContain(
          lang === "fi"
            ? "Arkiston muutosta ei tehty"
            : "The archive was not changed",
        );
        expect(await archiveState(page, id)).toBe("active");
        await screenshot(page, "failure", width, lang);
      });
    });
  }
}

test("@archive the home card asks without reporting an error and stays enabled", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const { id } = await openConversationWithProcesses(page);
  await openWorkspacePage(page, "ordinary-dir");
  await openWorkspaceConversations(page, "ordinary-dir");
  const card = page.locator(`[data-matter="${id}"]`);
  await expect(card).toBeVisible();
  const archive = card.getByTestId("archive-conversation");
  await expect(archive).toBeEnabled();
  await archive.click();
  const dialog = page.getByTestId("archive-confirmation");
  await expect(dialog).toBeVisible();
  await expect(card.getByRole("alert")).toHaveCount(0);
  await dialog.getByTestId("archive-process-cancel").click();
  await expect(dialog).toHaveCount(0);
  await expect(card.getByRole("alert")).toHaveCount(0);
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
});
