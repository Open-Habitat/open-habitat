import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./lab-host";

// Pending automatic names use motion, but not when the person asks to reduce it.
test.use({ reducedMotion: "no-preference" });

for (const width of [1440, 390]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`automatic title generation preserves the header at ${width}px ${colorScheme}`, async ({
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
      const agent = state.agents.find(
        (a: { agent_id: string }) =>
          a.agent_id === "pi:a1a1a1a1-0000-4000-8000-000000000001",
      );
      expect(agent).toMatchObject({ history: "readable" });
      const original =
        "CI-ajon aikakatkaisu, joka toistuu vain maanantaiaamuisin";
      const replacement = "Synteettinen uusi otsikko";
      let complete = false;
      await page.route("**/api/v1/snapshot", async (route) => {
        const response = await route.fetch();
        const body = await response.json();
        const target = body.agents.find(
          (a: { agent_id: string }) => a.agent_id === agent.agent_id,
        );
        target.title.display = complete ? replacement : original;
        target.title.generation_state = complete ? "not_requested" : "pending";
        await route.fulfill({ response, json: body });
      });
      await page.goto(
        `/workspaces/${agent.workspace_id}?conversation=${encodeURIComponent(agent.agent_id)}`,
      );
      await expect(page.getByTestId("agent-turn").first()).toBeVisible();
      const title = page.getByTestId("workspace-title");
      const row = page.getByTestId("conversation-title");
      const dots = page.getByTestId("title-dots").locator("i");
      await expect(row).toHaveAttribute("aria-busy", "true");
      await expect(title).toHaveText(original);
      expect(
        await dots.first().evaluate((el) => el.getAnimations().length),
      ).toBeGreaterThan(0);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      expect(
        await dots.first().evaluate((el) => el.getAnimations().length),
      ).toBe(0);
      await expect(
        page.getByTestId(
          width === 390 ? "conversation-menu" : "header-details",
        ),
      ).toBeInViewport({ ratio: 1 });
      expect(
        (await new AxeBuilder({ page }).exclude(".ah-feed").analyze())
          .violations,
      ).toEqual([]);
      complete = true;
      await page.reload();
      await expect(row).toHaveAttribute("aria-busy", "false");
      await expect(title).toHaveText(replacement);
      await page.emulateMedia({ colorScheme, reducedMotion: "no-preference" });
      expect(
        await dots.first().evaluate((el) => el.getAnimations().length),
      ).toBe(0);
    });
  }
}
