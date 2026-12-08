import { expect, test } from "./lab-host";

test("the first accepted message titles a new conversation before Pi saves history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.request.get("/fixture/conversations-reset");
  expect(
    (await page.request.get("/fixture/scenario?value=pi-visual-hold")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("workspace-aurinkokello")
    .click();
  await expect(page.getByTestId("landing")).toBeVisible();
  await page.getByTestId("conversation-start").click();
  await expect(page).toHaveURL(/\?conversation=pi:/);
  const id = new URL(page.url()).searchParams.get("conversation");
  const header = page.getByTestId("workspace-title");
  const row = page.getByTestId(`agent-item-${id}`);
  const prompt = "Tarkista retkireitin opasteet";
  await expect(row).toBeVisible();
  await page.getByTestId("message-input").fill(prompt);
  const started = Date.now();
  await page.getByTestId("send").click();
  try {
    await Promise.all([
      expect(header)
        .toHaveText(prompt)
        .then(() =>
          test.info().annotations.push({
            type: "header latency",
            description: `${Date.now() - started} ms`,
          }),
        ),
      expect(row)
        .toContainText(prompt)
        .then(() =>
          test.info().annotations.push({
            type: "rail latency",
            description: `${Date.now() - started} ms`,
          }),
        ),
    ]);
    const state = await (await page.request.get("/api/v1/snapshot")).json();
    expect(
      state.agents.find((a: { agent_id: string }) => a.agent_id === id),
    ).toMatchObject({
      history: "missing",
      title: { source: "first_message_fallback" },
    });
  } finally {
    await page.request.get("/fixture/scenario?value=ready");
  }
  await expect
    .poll(async () => {
      const state = await (await page.request.get("/api/v1/snapshot")).json();
      return state.agents.find((a: { agent_id: string }) => a.agent_id === id);
    })
    .toMatchObject({ history: "readable", title: { display: prompt } });
});
