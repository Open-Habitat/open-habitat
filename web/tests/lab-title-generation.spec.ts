import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { snapshot } from "../lab/session.mjs";
import { expect, test } from "./lab-host";

// The pending title's arrow and dots are motion; each case turns it off once
// to see them stop.
test.use({ reducedMotion: "no-preference" });

for (const width of [1440, 390]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`title generation preserves the header at ${width}px ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      const state = await (await page.request.get("/api/v1/snapshot")).json();
      // The lab's seeded history, not the first readable conversation:
      // other specs on this worker's host add conversations of their own.
      const agent = state.agents.find(
        (a: { agent_id: string }) =>
          a.agent_id === "pi:a1a1a1a1-0000-4000-8000-000000000001",
      );
      expect(agent).toMatchObject({ history: "readable" });
      const original =
        "CI-ajon aikakatkaisu, joka toistuu vain maanantaiaamuisin";
      let complete = false;
      const replacement = "Synteettinen uusi otsikko";
      await page.route("**/api/v1/snapshot", async (route) => {
        const response = await route.fetch();
        const body = await response.json();
        body.agents.find(
          (a: { agent_id: string }) => a.agent_id === agent.agent_id,
        ).title.display = complete ? replacement : original;
        await route.fulfill({ response, json: body });
      });
      await page.goto(
        `/workspaces/${agent.workspace_id}?conversation=${encodeURIComponent(agent.agent_id)}`,
      );
      const title = page.getByTestId("workspace-title");
      const row = page.getByTestId("conversation-title");
      // The action lives in the header menu at every width.
      const menu = page.getByTestId("conversation-menu");
      const action = page
        .getByRole("menuitem")
        .and(page.getByTestId("menu-retitle"));
      const openAction = async () => {
        if (!(await action.isVisible())) await menu.click();
      };
      await expect(title).toHaveText(original);
      // The title comes from the snapshot, before the history is read, and
      // retitling waits for something to name. A menu opened in between is
      // replaced when the history arrives, so open it on the read history.
      await expect(page.getByTestId("agent-turn").first()).toBeVisible();
      for (const failed of [false, true]) {
        let release!: () => void;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route("**/history_title", async (route) => {
          await held;
          if (!failed) complete = true;
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              schema_version: 1,
              state: failed ? "failed" : "done",
              ...(failed ? { reason: "model_unavailable" } : {}),
            }),
          });
        });
        await openAction();
        await action.click();
        await expect(row).toHaveAttribute("aria-busy", "true");
        await expect(title).toHaveText(failed ? replacement : original);
        await openAction();
        await expect(action).toBeDisabled();
        await page.keyboard.press("Escape");
        await expect(page.getByTestId("title-dots")).toBeVisible();
        const dots = page.getByTestId("title-dots").locator("i");
        expect(
          await dots.first().evaluate((el) => el.getAnimations().length),
        ).toBeGreaterThan(0);
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        expect(
          await dots.first().evaluate((el) => el.getAnimations().length),
        ).toBe(0);
        await expect(menu).toBeInViewport({ ratio: 1 });
        if (!failed) {
          expect(
            (await new AxeBuilder({ page }).exclude(".ah-feed").analyze())
              .violations,
          ).toEqual([]);
          if (process.env.OH_VISUAL_CAPTURE === "1")
            await snapshot(
              page,
              fileURLToPath(
                new URL(
                  `../../issues/title-regenerate-arrow-spin/evidence/pending-${width}-${colorScheme}`,
                  import.meta.url,
                ),
              ),
              { labOrigin: new URL(page.url()).origin },
            );
        }
        release();
        await expect(row).toHaveAttribute("aria-busy", "false");
        await expect(title).toHaveText(replacement);
        await openAction();
        await expect(action).toBeEnabled();
        await page.keyboard.press("Escape");
        await page.emulateMedia({
          colorScheme,
          reducedMotion: "no-preference",
        });
        expect(
          await dots.first().evaluate((el) => el.getAnimations().length),
        ).toBe(0);
        if (failed) await expect(page.getByTestId("title-error")).toBeVisible();
        await page.unroute("**/history_title");
        await page.emulateMedia({
          colorScheme,
          reducedMotion: "no-preference",
        });
      }
    });
  }
}
