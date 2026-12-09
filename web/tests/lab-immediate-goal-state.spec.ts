import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

test("@lab a named immediate skill goal converges across tabs during its first turn", async ({
  page,
  context,
}) => {
  test.setTimeout(110_000);
  expect((await page.request.get("/fixture/immediate-goal")).status()).toBe(
    204,
  );
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  const ws = page.getByRole("navigation").getByTestId("workspace-aurinkokello");
  const href = await ws.getAttribute("href");
  if (!href) throw new Error("missing seeded workspace route");
  const landingURL = new URL(href, page.url()).href;
  const goal = (tab: Page) =>
    tab.getByTestId("landing").getByTestId("starting-goal").first();
  await ws.click();
  await expect(page).toHaveURL(landingURL);
  // The URL changes before the large rail has rerendered and the workspace
  // has loaded its start page. Neither tab is testing cold-render latency.
  await expect(goal(page)).toBeVisible({ timeout: 25_000 });
  const second = await context.newPage();
  await second.goto(landingURL);
  await expect(goal(second)).toBeVisible({ timeout: 25_000 });
  const snap = await (await page.request.get("/api/v1/snapshot")).json();
  expect(snap.agents.length).toBeGreaterThanOrEqual(320);
  const workspace = snap.workspaces.find(
    (w: { name: string }) => w.name === "aurinkokello",
  );
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
  const create = "/api/v1/conversations";
  const others = await Promise.all(
    Array.from({ length: 3 }, async () => {
      const response = await page.request.post(create, {
        headers,
        data: { workspace_id: workspace.workspace_id },
      });
      expect(response.ok()).toBe(true);
      const id = (await response.json()).agent_id.slice(3);
      const send = await page.request.post(`${create}/${id}/send`, {
        headers,
        data: { command_id: randomUUID(), message: "pitkä ajo" },
      });
      expect(send.ok()).toBe(true);
      return id;
    }),
  );
  const evidencePath = process.env.OH_IMMEDIATE_GOAL_EVIDENCE;
  if (evidencePath)
    writeFileSync(
      `${evidencePath}.snapshot`,
      await (await page.request.get("/api/v1/snapshot")).text(),
    );
  const created = page.waitForResponse(
    (r) => r.url().endsWith(create) && r.request().method() === "POST",
  );
  const zero = performance.now();
  await goal(page).click();
  const reply = await (await created).json();
  const id = reply.agent_id as string;
  const row = (tab: Page) => tab.getByTestId(`agent-item-${id}`).first();
  const statusPath = `${create}/${id.slice(3)}/status`;
  const target = new URL(page.url());
  target.searchParams.set("conversation", id);
  const log = process.env.OH_IMMEDIATE_GOAL_EVIDENCE;
  if (log) {
    const records: unknown[] = [];
    try {
      let reloaded = false;
      for (;;) {
        const [response, snapshotResponse, ...live] = await Promise.all([
          page.request.get(statusPath),
          page.request.get("/api/v1/snapshot"),
          ...others.map((other) =>
            page.request
              .get(`${create}/${other}/status`)
              .then(async (r) => (await r.json()).run_active),
          ),
        ]);
        const status = await response.json();
        const snapshot = await snapshotResponse.json();
        const agent = snapshot.agents?.find(
          (a: { agent_id: string }) => a.agent_id === id,
        );
        const tabs = await Promise.all(
          [page, second].map((tab) =>
            tab.evaluate((agentId) => {
              const row = document.querySelector(
                `[data-testid="agent-item-${agentId}"]`,
              );
              return {
                row: row
                  ?.querySelector('[data-testid="agent-link"]')
                  ?.textContent?.trim(),
                mark: row
                  ?.querySelector('[data-testid="rail-mark"]')
                  ?.getAttribute("data-state"),
                header: document.querySelector(
                  '[data-testid="workspace-title"]',
                )?.textContent,
                title: document.title,
              };
            }, id),
          ),
        );
        const ms = Math.round(performance.now() - zero);
        records.push({
          ms,
          reloaded,
          tabs,
          live,
          agent: agent && {
            title: agent.title,
            process: agent.process,
            active: agent.run_active,
            history: agent.history,
          },
          snapshotJournal: snapshot.event_cursor,
          status: {
            active: status.run_active,
            history: status.native_history,
            proof: status.continuation,
            loss: status.event_loss,
            cursor: status.event_cursor,
            journal: status.journal_cursor,
            frames: status.events
              ?.slice(-4)
              .map((e: { type: string }) => e.type),
          },
        });
        if (ms > 70_000 || (ms > 58_000 && status.run_active === false)) break;
        if (!reloaded && status.run_active) {
          await Promise.all([page.reload(), second.goto(target.href)]);
          reloaded = true;
          expect(
            (
              await page.request.get("/fixture/immediate-goal?release=1")
            ).status(),
          ).toBe(204);
        }
        await new Promise((resolve) =>
          setTimeout(resolve, ms < 3000 ? 50 : 900),
        );
      }
    } finally {
      writeFileSync(log, JSON.stringify(records, null, 2));
    }
    return;
  }
  await expect(page.getByTestId("workspace-title")).toHaveText("Sihteeri", {
    timeout: 20_000,
  });
  for (const tab of [page, second]) {
    await expect(row(tab).getByTestId("agent-link")).toContainText("Sihteeri");
    await expect(row(tab).getByTestId("rail-mark")).toHaveAttribute(
      "data-state",
      "working",
      { timeout: 20_000 },
    );
  }
  await Promise.all([page.reload(), second.goto(target.href)]);
  for (const tab of [page, second]) {
    await expect(row(tab).getByTestId("rail-mark")).toHaveAttribute(
      "data-state",
      "working",
    );
    await expect(row(tab).getByTestId("agent-link")).toContainText("Sihteeri");
    await expect(tab.getByTestId("workspace-title")).toHaveText("Sihteeri");
  }
  expect(await (await page.request.get(statusPath)).json()).toMatchObject({
    run_active: true,
    native_history: "missing",
  });
  expect(
    (await page.request.get("/fixture/immediate-goal?release=1")).status(),
  ).toBe(204);
});
