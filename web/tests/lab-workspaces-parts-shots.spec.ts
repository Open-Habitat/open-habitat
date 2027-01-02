import { mkdirSync } from "node:fs";
import type { Route } from "@playwright/test";
import { expect, test } from "./lab-host";

// Review pictures of the Workspaces page's parts and a workspace's own page.
// Set OH_PARTS_DIR to capture them; the states are synthetic fixtures only.
test.skip(!process.env.OH_PARTS_DIR, "set OH_PARTS_DIR to capture pictures");
test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });

type Body = {
  agents: Record<string, unknown>[];
  workspaces: Record<string, unknown>[];
  sources: Record<string, unknown>[];
};

const uuid = (n: number) =>
  `pi:10000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;

function bigSpaces(body: Body) {
  const base = body.workspaces.find(
    (w) => w.presence === "present" && w.visibility === "visible",
  );
  if (!base) throw new Error("no visible workspace");
  const workspaces = [...body.workspaces];
  const have = workspaces.filter(
    (w) => w.presence === "present" && w.visibility === "visible",
  );
  for (let i = have.length; i < 20; i++) {
    workspaces.push({
      ...base,
      workspace_id: `ws_parts_${String(i).padStart(4, "0")}`,
      name: `tyotila-${String(i).padStart(2, "0")}`,
      display_name: `tyotila-${String(i).padStart(2, "0")}`,
      path: `/nonexistent/parts/tyotila-${i}`,
    });
  }
  return workspaces;
}

async function fixture(route: Route, mode: "large" | "small" | "broken") {
  const response = await route.fetch();
  const body = (await response.json()) as Body;
  const realVisible = body.workspaces.find(
    (w) => w.presence === "present" && w.visibility === "visible",
  );
  if (!realVisible) throw new Error("no workspace");
  const template =
    body.agents.find((a) => a.archive !== "archived") ??
    body.agents.find((a) => a.archive === "archived") ??
    body.agents[0];
  const now = Date.now();
  const workspaces =
    mode === "small" ? body.workspaces.slice(0, 2) : bigSpaces(body);
  const visible = workspaces.filter(
    (w) => w.presence === "present" && w.visibility === "visible",
  );
  const wsOf = (n: number) =>
    visible[n % visible.length].workspace_id as string;
  const agents: Record<string, unknown>[] = [];
  if (mode === "small") {
    for (let i = 0; i < 5; i++) {
      const archivedAt = new Date(now - (i + 1) * 86_400_000).toISOString();
      agents.push({
        ...template,
        agent_id: uuid(5000 + i),
        workspace_id: wsOf(i),
        title: { display: `Arkistoitu työ ${i + 1}`, source: "native_session" },
        archive: "archived",
        archived_at: archivedAt,
        changed_at: archivedAt,
        history: "readable",
        process: "confirmed_exited",
        control: "read_only",
        run_active: false,
        open_questions: [],
      });
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const a: Record<string, unknown> = {
        ...template,
        agent_id: uuid(i + 1),
        workspace_id: wsOf(i),
        title: { display: `Odottaa ${i + 1}`, source: "native_session" },
        archive: "active",
        process: "confirmed_exited",
        control: "owned",
        run_active: false,
        history: "readable",
        changed_at: new Date(now - (i + 1) * 60_000).toISOString(),
      };
      delete a.last_reply;
      delete a.pending_question;
      delete a.agent_section;
      delete a.failure;
      delete a.rest;
      delete a.interrupted_turn;
      delete a.waiting_on;
      delete a.non_waking_processes;
      delete a.spinoffs_working;
      delete a.spinoffs_idle;
      delete a.archived_at;
      delete a.turn_mark;
      a.turn_mark = { state: "raised", at: new Date(now).toISOString() };
      agents.push(a);
    }
    for (let i = 0; i < 240; i++) {
      const days = i < 4 ? 0 : i < 10 ? 1 : i < 25 ? 7 : i < 60 ? 30 : 120;
      const archivedAt = new Date(
        now - days * 86_400_000 - i * 60_000,
      ).toISOString();
      agents.push({
        ...template,
        agent_id: uuid(1000 + i),
        workspace_id: wsOf(i),
        title: {
          display: `Arkistoitu keskustelu ${i + 1}`,
          source: "native_session",
        },
        archive: "archived",
        archived_at: archivedAt,
        changed_at: archivedAt,
        history: "readable",
        process: "confirmed_exited",
        control: "read_only",
        run_active: false,
        open_questions: [],
      });
    }
    if (mode === "broken") {
      agents.push({
        ...template,
        agent_id: uuid(9001),
        workspace_id: wsOf(0),
        title: { display: "Kotisivun varmuuskopio", source: "native_session" },
        archive: "active",
        process: "confirmed_exited",
        control: "read_only",
        history: "readable",
        failure: "turn_error",
        changed_at: new Date(now - 30_000).toISOString(),
      });
    }
  }
  await route.fulfill({
    response,
    json: { ...body, workspaces, agents, sources: body.sources },
  });
}

const states = [
  "large-closed",
  "waits-open",
  "spaces-open",
  "archive-open",
  "broken-closed",
  "small-closed",
  "own-closed",
  "own-settings-open",
] as const;

test("captures the Workspaces parts and own page states", async ({ page }) => {
  test.setTimeout(600_000);
  const out = process.env.OH_PARTS_DIR ?? "";
  mkdirSync(out, { recursive: true });
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  let mode: "large" | "small" | "broken" = "large";
  await page.route("**/api/v1/snapshot", (route) => fixture(route, mode));
  await page.route("**/api/v1/agents/*/recap", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        latest_message: "latest",
        latest_message_at: new Date().toISOString(),
        recap: null,
      },
    }),
  );
  const real = (await (
    await page.request.get("/api/v1/snapshot")
  ).json()) as Body;
  const own = real.workspaces.find((w) => w.name === "aurinkokello")
    ?.workspace_id as string;
  for (const state of states) {
    mode =
      state === "small-closed"
        ? "small"
        : state === "broken-closed"
          ? "broken"
          : "large";
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      for (const width of [390, 900, 1280]) {
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await page.goto("/workspaces");
        await expect(page.getByTestId("workspaces-page")).toBeVisible({
          timeout: 30000,
        });
        await page.evaluate(() => {
          for (const key of Object.keys(localStorage))
            if (key.startsWith("nah:workspaces-parts:"))
              localStorage.removeItem(key);
        });
        if (state === "own-closed" || state === "own-settings-open") {
          await page.goto(`/workspaces/${own}`);
          await expect(page.getByTestId("own-page")).toBeVisible({
            timeout: 30000,
          });
          if (state === "own-settings-open")
            await page.getByTestId(`fold-own:${own}:settings`).click();
        } else {
          await page.reload();
          await expect(page.getByTestId("workspaces-page")).toBeVisible({
            timeout: 30000,
          });
          if (state === "waits-open")
            await page.getByTestId("fold-waits").click();
          if (state === "spaces-open")
            await page.getByTestId("fold-spaces").click();
          if (state === "archive-open")
            await page.getByTestId("fold-archive").click();
        }
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
        );
        await page.screenshot({
          path: `${out}/${state}-${theme}-${width}.png`,
          fullPage: false,
        });
      }
    }
  }
});
