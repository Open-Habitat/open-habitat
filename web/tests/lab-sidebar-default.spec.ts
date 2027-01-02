import { expect, test } from "./lab-host";
import { openWorkspacePage, workspaceId } from "./workspaces";

// Settings keeps the app rail beside it from 1400 px; below that the
// rail gives Settings its room and its plus is not on screen.
test.use({ viewport: { width: 1440, height: 900 } });

for (const surface of ["settings-sidebar", "home", "workspace"] as const) {
  test(`@sidebar-default saved default reaches ${surface} without reload`, async ({
    page,
  }) => {
    await page.goto("/workspaces");
    await page
      .getByRole("button")
      .and(page.getByTestId("github-sign-in"))
      .click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    // Seed a known-refused native default. Saving a healthy one must update
    // admission too, not merely the settings radio (or the provider's catalog).
    const { csrf } = await (await page.request.get("/auth/session")).json();
    expect(
      (
        await page.request.post("/api/v1/pi/models", {
          headers: {
            "X-Agent-Host-CSRF": csrf,
            Origin: new URL(page.url()).origin,
          },
          data: { model: "gpt-5.5", thinking: "off" },
        })
      ).status(),
    ).toBe(200);
    await openWorkspacePage(page, "aurinkokello");
    const workspaceURL = page.url();
    await page
      .getByRole("button")
      .and(page.getByTestId("account-menu-trigger"))
      .click();
    await page
      .getByRole("menuitem")
      .and(page.getByTestId("menu-settings"))
      .click();
    await page
      .getByRole("link")
      .and(page.getByTestId("settings-tekoaly"))
      .click();
    await page
      .getByRole("button")
      .and(page.getByTestId("default-model-trigger"))
      .click();
    const saved = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/v1/pi/models") &&
        r.request().method() === "POST",
    );
    await page.getByTestId("quick-pick-openai-codex-gpt-6.1-sol").click();
    expect((await saved).status()).toBe(200);
    await expect(
      page.getByTestId("quick-pick-openai-codex-gpt-6.1-sol"),
    ).toHaveAttribute("aria-pressed", "true");
    // Stay in this document: a reload could hide a stale default observation.
    // The Places shell puts the plus in the rail header, above the list.
    let plus = page
      .locator(".ah-rail-head")
      .getByTestId("new-conversation-plus");
    if (surface === "home") {
      await page.getByTestId("place-spaces").click();
      await expect(page.getByTestId("workspaces-page")).toBeVisible();
      await page.getByTestId("fold-spaces").click();
      plus = page
        .locator("main")
        .getByRole("button")
        .and(
          page.getByTestId(
            `workspace-start-${await workspaceId(page, "aurinkokello")}`,
          ),
        );
    } else if (surface === "workspace") {
      await page
        .getByRole("button")
        .and(page.getByTestId("settings-close"))
        .click();
      await expect(page).toHaveURL(workspaceURL);
      plus = page
        .getByRole("button")
        .and(page.getByTestId("conversation-start"));
      const id = new URL(workspaceURL).pathname.split("/").pop() ?? "";
      await page.getByTestId(`fold-own:${id}:settings`).click();
      await expect(page.getByTestId("workspace-path")).toBeVisible();
      await expect(
        page
          .getByTestId("workspace-path")
          .getByRole("button")
          .and(page.getByTestId("copy-path")),
      ).toBeVisible();
    }
    const creates: unknown[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        new URL(request.url()).pathname === "/api/v1/conversations"
      )
        creates.push(request.postDataJSON());
    });
    await expect(plus).toBeEnabled();
    await plus.click();
    const field = page
      .getByRole("textbox")
      .and(page.getByTestId("message-input"));
    await expect(field).toBeEnabled();
    expect(creates).toHaveLength(0);
    await field.fill("Synthetic default choice");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect.poll(() => creates.length).toBe(1);
    await expect(field).toBeEnabled();
    if (surface === "workspace") {
      // Conversation-header return and direct-load routes use the same page.
      await page.locator(".ah-header-workspace").click();
      await expect(page).toHaveURL(workspaceURL);
      const id = new URL(workspaceURL).pathname.split("/").pop() ?? "";
      await expect(page.getByTestId(`fold-own:${id}:settings`)).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      await expect(page.getByTestId("workspace-path")).toBeVisible();
      await page.reload();
      await expect(page.getByTestId(`fold-own:${id}:settings`)).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      await expect(
        page.getByRole("button").and(page.getByTestId("conversation-start")),
      ).toBeEnabled();
    }
    expect(
      (await (await page.request.get("/api/v1/pi/models")).json())
        .default_model,
    ).toBe("gpt-6.1-sol");
  });
}
