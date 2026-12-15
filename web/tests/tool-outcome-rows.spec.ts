import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

for (const width of [1440, 360]) {
  test(`typed tool failures stay beside their saved calls at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    expect(
      (await page.request.get("/fixture/history?mode=tool-outcomes")).status(),
    ).toBe(204);
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page.locator('a[href*="code=42"]').click();
    await page.goto("/agents/pi:11111111-1111-4111-8111-111111111111");
    const turn = page.getByTestId("agent-turn");
    const stage = turn.getByTestId("history-stage-toggle");
    await expect(stage).toBeVisible();
    if ((await stage.getAttribute("aria-expanded")) === "false")
      await stage.click();

    const tool = (name: string) =>
      turn.locator(".ah-pi-tool-use").filter({
        has: page
          .getByTestId("tool-row")
          .and(page.locator(`[data-tool-name="${name}"]`)),
      });
    for (const [name, status, message] of [
      [
        "mcp__ms_mail__send_mail",
        "uncertain",
        "Microsoft ei vahvistanut muutosta.",
      ],
      [
        "mcp__ms_mail__list_mail_messages",
        "info",
        "Microsoftilta ei saatu haettua tietoja.",
      ],
      [
        "mcp__ms_files__search_query",
        "info",
        "Microsoft-työkalu ei käynnistynyt.",
      ],
      [
        "mcp__ms_calendar__get_schedule",
        "info",
        "Microsoft-yhteyden kutsujono on täynnä.",
      ],
      [
        "mcp__signal__send_message",
        "uncertain",
        "Signal ei vahvistanut lähetystä.",
      ],
      [
        "mcp__whatsapp__send_message",
        "uncertain",
        "WhatsApp ei vahvistanut lähetystä.",
      ],
    ]) {
      const row = tool(name).locator(`[data-service-status="${status}"]`);
      await expect(row).toBeVisible();
      await expect(row).toContainText(message);
      await expect(
        row.getByRole("button").or(row.getByRole("link")),
      ).toHaveCount(0);
      expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
        true,
      );
    }
    const script = tool("codemode");
    await expect(
      script.locator('[data-service-status="uncertain"]'),
    ).toHaveCount(2);
    await expect(script.getByTestId("tool-row")).toHaveAttribute(
      "data-state",
      "succeeded",
    );
    const ordinary = tool("mcp__other__send_message");
    await expect(ordinary.getByTestId("tool-row")).toBeVisible();
    await expect(ordinary.locator("[data-service-status]")).toHaveCount(0);
  });
}
