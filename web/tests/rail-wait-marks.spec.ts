import { resolve } from "node:path";
import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

// status-marks-waits-in-mark: direction 2 Merkissä, the centre of the
// stationary mark shows what the agent waits for besides the person. The
// lab's own four synthetic conversations are rewritten on the wire into the
// wait states; nothing touches a real installation.
test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "no-preference",
});

const PERSON = "pi:a1a1a1a1-0000-4000-8000-000000000001";
const WORKER = "pi:a1a1a1a1-0000-4000-8000-000000000002";
const PROCESS = "pi:b2b2b2b2-0000-4000-8000-000000000003";
const WAKE = "pi:c3c3c3c3-0000-4000-8000-000000000004";

const processWait = {
  process_id: "proc_build",
  name: "npm test",
  kind: "process",
  run_ids: [],
};

const future = () => {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return d.toISOString();
};

async function open(page: Page, language = "fi") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data: { language },
      })
    ).ok(),
  ).toBe(true);
  const now = new Date().toISOString();
  await page.unroute("**/api/v1/snapshot");
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const agent of body.agents) {
      const live = {
        process: "daemon_managed_live",
        control: "read_only",
        run_active: false,
      };
      if (agent.agent_id === PERSON)
        Object.assign(agent, live, {
          last_reply: undefined,
          open_questions: [
            { entry_key: "q1", opened_at: now, text: "Which date?" },
          ],
          waiting_on: [processWait],
          wakes: undefined,
          spinoffs_working: undefined,
          agent_section: undefined,
        });
      else if (agent.agent_id === WORKER)
        Object.assign(agent, live, {
          last_reply: undefined,
          waiting_on: [],
          wakes: undefined,
          spinoffs_working: 2,
          agent_section: undefined,
        });
      else if (agent.agent_id === PROCESS)
        Object.assign(agent, live, {
          last_reply: undefined,
          waiting_on: [processWait],
          wakes: undefined,
          spinoffs_working: undefined,
          agent_section: undefined,
        });
      else if (agent.agent_id === WAKE)
        Object.assign(agent, live, {
          last_reply: { id: "reply-4", at: now },
          waiting_on: [],
          spinoffs_working: undefined,
          wakes: [
            {
              id: "wk_0123456789abcdef",
              at: future(),
              note: "Synthetic wake",
              set_by: "agent",
              set_at: now,
            },
          ],
          agent_section: { section: "quiet", at: now },
        });
    }
    await route.fulfill({ response, json: body });
  });
  await page.reload();
  const quiet = page.getByTestId("rail-quiet-fold");
  if (
    (await quiet.count()) &&
    (await quiet.getAttribute("aria-expanded")) === "false"
  )
    await quiet.click();
  const nav = page
    .getByRole("navigation")
    .and(page.getByTestId("workspace-navigation"));
  await expect(nav.getByTestId(`agent-item-${PERSON}`)).toBeVisible();
}

const row = (page: Page, id: string) =>
  page
    .getByRole("navigation")
    .and(page.getByTestId("workspace-navigation"))
    .getByTestId(`agent-item-${id}`);
const mark = (page: Page, id: string) => row(page, id).getByTestId("rail-mark");

async function expectWaitMarks(page: Page) {
  // The person wins: an open question with a process waiting stays waiting,
  // with its spindle, and no wait glyph.
  await expect(mark(page, PERSON)).toHaveAttribute("data-state", "waiting");
  await expect(mark(page, PERSON)).not.toHaveAttribute("data-wait");
  await expect(mark(page, PERSON).locator(".oh-spindle")).toHaveCount(1);
  // Waiting for workers: the background mark, empty centre, workers orbit.
  await expect(mark(page, WORKER)).toHaveAttribute("data-state", "background");
  await expect(mark(page, WORKER)).toHaveAttribute("data-wait", "worker");
  await expect(mark(page, WORKER).locator(".oh-sub")).toHaveCount(2);
  await expect(mark(page, WORKER).locator(".oh-wait")).toHaveCount(0);
  expect(
    await mark(page, WORKER)
      .locator(".oh-dot")
      .evaluate((el) => getComputedStyle(el).display),
  ).toBe("none");
  // Waiting for a process: the process glyph takes the centre and the
  // spindle gives way.
  await expect(mark(page, PROCESS)).toHaveAttribute("data-state", "background");
  await expect(mark(page, PROCESS)).toHaveAttribute("data-wait", "process");
  await expect(
    mark(page, PROCESS).locator('.oh-wait[data-kind="process"]'),
  ).toHaveCount(1);
  await expect(mark(page, PROCESS).locator(".oh-spindle")).toHaveCount(0);
  // Waiting for a wake: the clock glyph, still in Hiljaiset, with its time.
  await expect(mark(page, WAKE)).toHaveAttribute("data-state", "background");
  await expect(mark(page, WAKE)).toHaveAttribute("data-wait", "wake");
  await expect(
    mark(page, WAKE).locator('.oh-wait[data-kind="wake"]'),
  ).toHaveCount(1);
  await expect(row(page, WAKE)).toHaveAttribute(
    "title",
    /Odottaa herätystä|Waiting for a wake/,
  );
  await expect(
    page.getByTestId("rail-quiet").getByTestId(`agent-item-${WAKE}`),
  ).toBeVisible();
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme}`, () => {
    test.use({ colorScheme: scheme });
    test(`@wait-marks the mark shows what the agent waits for (${scheme}, wide and phone), with the ring badge in the narrow rail`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await open(page);
      await expectWaitMarks(page);
      // Both themes keep the glyph in the accent colour, readable.
      const colour = await mark(page, PROCESS).evaluate((el) => {
        const probe = document.createElement("span");
        document.body.append(probe);
        probe.style.color = "var(--ah-accent)";
        const accent = getComputedStyle(probe).color;
        probe.remove();
        return {
          mark: getComputedStyle(el).color,
          accent,
          stroke: getComputedStyle(el.querySelector(".oh-wait path") as Element)
            .stroke,
        };
      });
      expect(colour.mark).toBe(colour.accent);
      expect(colour.stroke).toBe(colour.accent);
      // The phone's drawer is the same list with the same marks.
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByTestId("navigation-open").click();
      await expect(row(page, WORKER)).toBeVisible();
      const quiet = page.getByTestId("rail-quiet-fold");
      if (
        (await quiet.count()) &&
        (await quiet.getAttribute("aria-expanded")) === "false"
      )
        await quiet.click();
      await expectWaitMarks(page);
    });
  });
}

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("@wait-marks still, the wait glyphs stay and nothing moves", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
    await expectWaitMarks(page);
    expect(
      await mark(page, WORKER)
        .locator(".oh-spin")
        .evaluate((el) => getComputedStyle(el).animationName),
    ).toBe("none");
  });
});

test("@wait-marks visual captures for both layouts, languages and themes", async ({
  page,
}) => {
  test.setTimeout(120000);
  const out = process.env.OH_WAIT_CAPTURE;
  if (!out) {
    test.skip();
    return;
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, process.env.OH_WAIT_LANGUAGE ?? "fi");
  for (const width of [1440, 390]) {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      if (width === 390) {
        await page.getByTestId("navigation-open").click();
        const quiet = page.getByTestId("rail-quiet-fold");
        if (
          (await quiet.count()) &&
          (await quiet.getAttribute("aria-expanded")) === "false"
        )
          await quiet.click();
      }
      await expectWaitMarks(page);
      await page.screenshot({
        path: resolve(
          out,
          `rail-${width}-${process.env.OH_WAIT_LANGUAGE ?? "fi"}-${scheme}.png`,
        ),
      });
      if (width === 390) await page.locator(".ah-mobile-close").click();
    }
  }
});
