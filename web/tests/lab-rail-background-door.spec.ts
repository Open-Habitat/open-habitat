import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

// mark-hides-background-work, round E Kehrä: while a process of the
// conversation runs, the rail mark carries one arc of a spindle round its
// resident for each, keeping the state; the door does not move for it. The
// lab's conversations are rewritten on the wire into live ones with
// synthetic processes.

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "no-preference",
});

/** The synthetic processes; a test ends one by clearing it. */
type World = { sleep: boolean };

const NEW_REPLY = "pi:a1a1a1a1-0000-4000-8000-000000000001";
// The second finished reply in this session in test/browser-host/lab.go.
const NATIVE_REPLY_ENTRY = "e0000009";
const QUIET_SLEEP = "pi:a1a1a1a1-0000-4000-8000-000000000002";
const WORKING = "pi:b2b2b2b2-0000-4000-8000-000000000003";
const BACKGROUND = "pi:c3c3c3c3-0000-4000-8000-000000000004";

const service = {
  process_id: "proc_5174",
  name: "vite --port 5174",
  kind: "process",
  run_ids: [],
  before_turn: true,
};
const build = {
  process_id: "proc_bench",
  name: "npm run bench",
  kind: "process",
  run_ids: [],
};

async function open(page: Page, door: boolean, world: World = { sleep: true }) {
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
        data: { experimental: { "rail-background-door": door } },
      })
    ).ok(),
  ).toBe(true);
  // Well after the browser's first read, so a loaded reload still captures
  // it as news to it.
  const at = new Date(Date.now() + 60_000).toISOString();
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const agent of body.agents) {
      const live = {
        process: "terminal_observed_live",
        control: "read_only",
        run_active: false,
      };
      if (agent.agent_id === NEW_REPLY) {
        // Make the seeded reply new, without giving it a key that has no
        // corresponding message in the native history.
        Object.assign(agent, live, {
          last_reply: { id: NATIVE_REPLY_ENTRY, at },
          waiting_on: [service],
        });
      } else if (agent.agent_id === QUIET_SLEEP)
        Object.assign(agent, live, {
          waiting_on: [],
          non_waking_processes: world.sleep
            ? [{ process_id: "proc_sleep", name: "sleep 900" }]
            : undefined,
        });
      else if (agent.agent_id === WORKING)
        Object.assign(agent, live, { run_active: true, waiting_on: [service] });
      else if (agent.agent_id === BACKGROUND)
        Object.assign(agent, live, { waiting_on: [build] });
    }
    await route.fulfill({ response, json: body });
  });
  await page.reload();
  // The permanent Outputs and Resources entries can make Quiet fold.
  const quiet = page.getByTestId("rail-quiet-fold");
  await expect(quiet).toBeVisible();
  if ((await quiet.getAttribute("aria-expanded")) === "false")
    await quiet.click();
  await expect(row(page, QUIET_SLEEP)).toBeVisible();
}

const row = (page: Page, id: string) =>
  page.getByRole("navigation").getByTestId(`agent-item-${id}`);
const mark = (page: Page, id: string) => row(page, id).getByTestId("rail-mark");
const ring = (page: Page, id: string) => mark(page, id).locator(".oh-ring");

/** Each row's state and how many processes its mark counts; the spindle
 * turns, or stands still under reduced motion, and the ring's door is as the
 * state has it. A wait target in the mark displaces the spindle and shows
 * its glyph in the centre (direction 2 Merkissä). */
async function expectMarks(
  page: Page,
  rows: [string, string, number, string?][],
  motion: "full" | "reduced",
) {
  for (const [id, state, processes, wait] of rows) {
    await expect(mark(page, id), id).toHaveAttribute("data-state", state);
    if (wait) {
      await expect(mark(page, id), id).toHaveAttribute("data-wait", wait);
      await expect(
        mark(page, id).locator(`.oh-wait[data-kind="${wait}"]`),
        id,
      ).toHaveCount(1);
      await expect(mark(page, id).locator(".oh-spindle"), id).toHaveCount(0);
      continue;
    }
    await expect(mark(page, id), id).not.toHaveAttribute("data-wait");
    if (!processes) {
      await expect(mark(page, id), id).not.toHaveAttribute("data-processes");
      await expect(mark(page, id).locator(".oh-spindle"), id).toHaveCount(0);
      continue;
    }
    await expect(mark(page, id), id).toHaveAttribute(
      "data-processes",
      String(processes),
    );
    const turn = mark(page, id).locator(".oh-spindle-turn");
    await expect(turn, id).toHaveCount(1);
    expect(
      await turn.evaluate((el) => getComputedStyle(el).animationName),
      id,
    ).toBe(motion === "full" ? "oh-spin" : "none");
    // A process does not move the door: no state's ring drifts for it.
    expect(
      await ring(page, id).evaluate((el) => getComputedStyle(el).animationName),
      id,
    ).not.toBe("oh-drift");
  }
}

const expected: [string, string, number, string?][] = [
  // A reply with a service left running: your turn, still, one arc.
  [NEW_REPLY, "waiting", 1],
  // A process that does not wake the agent: done, in Hiljaiset, one arc.
  [QUIET_SLEEP, "done", 1],
  // Working counts its process with the spindle.
  [WORKING, "working", 1],
  // Waiting for a process: the process glyph takes the centre.
  [BACKGROUND, "background", 1, "process"],
];

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme}`, () => {
    test.use({ colorScheme: scheme });
    test(`@rail-background-door the mark counts a process while it runs (${scheme})`, async ({
      page,
    }) => {
      const world = { sleep: true };
      await open(page, true, world);
      await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
      await expectMarks(page, expected, "full");
      // The non-waking process stays in Hiljaiset and is named in the row.
      await expect(
        page.getByTestId("rail-quiet").getByTestId(`agent-item-${QUIET_SLEEP}`),
      ).toBeVisible();
      await expect(row(page, QUIET_SLEEP)).toHaveAttribute(
        "title",
        /sleep 900/,
      );
      await expect(
        page.getByTestId("rail-running").getByTestId(`agent-item-${WORKING}`),
      ).toBeVisible();
      // The state keeps its colour: done is --ah-ok, your turn --ah-turn.
      const colours = await page.evaluate(
        ([done, turn]) => {
          const probe = document.createElement("span");
          document.body.append(probe);
          const read = (v: string) => {
            probe.style.color = `var(${v})`;
            return getComputedStyle(probe).color;
          };
          const result = {
            ok: read("--ah-ok"),
            turn: read("--ah-turn"),
            done: getComputedStyle(
              document.querySelector(
                `[data-testid="agent-item-${done}"] [data-testid="rail-mark"]`,
              ) as Element,
            ).color,
            waiting: getComputedStyle(
              document.querySelector(
                `[data-testid="agent-item-${turn}"] [data-testid="rail-mark"]`,
              ) as Element,
            ).color,
          };
          probe.remove();
          return result;
        },
        [QUIET_SLEEP, NEW_REPLY],
      );
      expect(colours.done).toBe(colours.ok);
      expect(colours.waiting).toBe(colours.turn);
      // Leave enough room for the finished reply as well as the later tool rows.
      await page.setViewportSize({ width: 1440, height: 1100 });
      // read-position-across-devices: the mark changes after the reply has
      // been in view in this used window, not simply because the row opened.
      await row(page, NEW_REPLY).getByTestId("agent-link").click();
      await expect(
        page
          .locator(`[data-reply-entry="${NATIVE_REPLY_ENTRY}"]`)
          .getByText(/Käytän nyt järjestelmän aikavyöhykettä/),
      ).toBeInViewport({ ratio: 1 });
      await expect(mark(page, NEW_REPLY)).toHaveAttribute(
        "data-state",
        "read",
        {
          timeout: 2000,
        },
      );
      await expectMarks(page, [[NEW_REPLY, "read", 1]], "full");
      // The sleep ends: the arc goes, the done door stays shut.
      world.sleep = false;
      await page.reload();
      await expectMarks(page, [[QUIET_SLEEP, "done", 0]], "full");
      await expect(ring(page, QUIET_SLEEP)).toHaveCSS(
        "stroke-dasharray",
        /^100(px)?,? 0(px)?$/,
      );
    });
  });
}

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("@rail-background-door still, the spindle stands still", async ({
    page,
  }) => {
    await open(page, true);
    await expectMarks(page, expected, "reduced");
  });
});

test("@rail-background-door works without an experimental choice", async ({
  page,
}) => {
  await open(page, false);
  await expectMarks(page, expected, "full");
  await expect(row(page, QUIET_SLEEP)).toHaveAttribute("title", /sleep 900/);
});
