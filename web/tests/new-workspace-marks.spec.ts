import { execFileSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { hostOrigin } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { expect, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  locale: "fi-FI",
  reducedMotion: "reduce",
  viewport: { width: 1280, height: 844 },
});

test("a native clone appears in both open views until its first message", async ({
  page,
  hostProcess,
}) => {
  test.setTimeout(90_000);
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByTestId("workspace-navigation")).toBeVisible();
  await page.getByTestId("fold-spaces").click();
  const mobileMenu = page.locator(".ah-navigation-open");
  const menuBadge = () =>
    mobileMenu.locator(".ah-navigation-badge").allTextContents();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(mobileMenu).toBeVisible();
  const waitingBefore = await menuBadge();
  await page.setViewportSize({ width: 1280, height: 844 });

  const composer = await page.context().newPage();
  await composer.goto("/");
  await expect(composer.getByTestId("message-input")).toBeVisible();
  const quickButtons = () =>
    composer
      .locator('.ncp-five > [data-testid^="place-ws_"]')
      .evaluateAll((buttons) =>
        buttons.map((b) => b.getAttribute("data-testid")),
      );
  const before = await quickButtons();
  const home = join(await hostProcess.nativeRoot(), "alice");
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      env: { PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: "1" },
    });
  const source = join(home, "origin");
  await mkdir(source);
  git("init", "-q", "-b", "main", source);
  git(
    "-C",
    source,
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.test",
    "commit",
    "-qm",
    "Initial",
    "--allow-empty",
  );

  const capture = process.env.OH_NEW_WORKSPACE_CAPTURE;
  const newest = "kellokerho";
  const batch = [
    "sarjakuva",
    "puro",
    "varjot",
    "lintukirja",
    "kukat",
    "laituri",
    "aamurusko",
    "majakka",
    "tunturit",
    newest,
  ];
  // Hold a press on Quiet across the native invalidation. The Workspaces
  // page receiving the clone proves the same tab has the new snapshot.
  const quiet = page.getByTestId("rail-quiet");
  const quietHead = quiet.locator("h2");
  await quietHead.scrollIntoViewIfNeeded();
  const beforePress = await quietHead.boundingBox();
  if (!beforePress) throw new Error("Quiet heading has no box");
  await page.mouse.move(
    beforePress.x + 12,
    beforePress.y + beforePress.height / 2,
  );
  await page.mouse.down();
  try {
    for (const name of batch)
      git("clone", "-q", source, join(home, "src", name));
    await expect(
      page.getByTestId(/^workspace-row-/).filter({ hasText: newest }),
    ).toBeVisible();
    expect((await quietHead.boundingBox())?.y).toBeCloseTo(beforePress.y, 1);
  } finally {
    await page.mouse.up();
  }

  const railRow = page
    .getByTestId("rail-new-workspace")
    .filter({ hasText: newest });
  const freshButton = composer.getByTestId("new-place");
  await expect(railRow).toBeVisible();
  await expect(freshButton).toContainText(newest);
  await expect(freshButton).toHaveAccessibleName(new RegExp(newest));
  expect(await quickButtons()).toEqual(before);
  const sectionOrder = await page
    .getByTestId("rail-conversations")
    .locator(":scope > section")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
  expect(sectionOrder.indexOf("rail-new")).toBe(
    sectionOrder.indexOf("rail-running") + 1,
  );
  expect(sectionOrder.indexOf("rail-quiet")).toBe(
    sectionOrder.indexOf("rail-new") + 1,
  );

  const negotiated = async (headers: Record<string, string>) => {
    const response = await page.request.get("/api/v1/snapshot", { headers });
    expect(response.ok()).toBe(true);
    const body = await response.json();
    return body.workspaces.find((w: { name: string }) => w.name === newest);
  };
  expect(
    (await negotiated({ "X-Open-Habitat-Wire-Additions": "1" }))
      .directory_created_at,
  ).toBeUndefined();
  const workspace = await negotiated({ "X-Open-Habitat-Workspace-Birth": "1" });
  expect(workspace.directory_created_at).toBeTruthy();

  const more = composer.getByTestId("new-places-more");
  await more.focus();
  await composer.keyboard.press("Enter");
  const picker = composer.getByRole("dialog");
  await expect(picker.locator("input")).toBeFocused();
  const rows = await picker.getByRole("option").allTextContents();
  const afterQuick = rows.slice(
    rows.findIndex((text) => text.includes(newest)),
  );
  expect(
    afterQuick
      .slice(0, batch.length)
      .map((text) => batch.find((name) => text.includes(name))),
  ).toEqual([...batch].reverse());
  await composer.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(more).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(mobileMenu).toBeVisible();
  expect(await menuBadge()).toEqual(waitingBefore);
  await page.setViewportSize({ width: 1280, height: 844 });

  if (capture) {
    await mkdir(capture, { recursive: true });
    await composer.evaluate(() =>
      (document.activeElement as HTMLElement | null)?.blur(),
    );
    for (const theme of ["light", "dark"] as const) {
      for (const width of [390, 900, 1280]) {
        for (const tab of [page, composer]) {
          await tab.setViewportSize({ width, height: 844 });
          await tab.evaluate((value) => {
            localStorage.setItem("nah:theme", value);
            document.documentElement.dataset.theme = value;
          }, theme);
        }
        await composer.mouse.move(0, 0);
        await composer.screenshot({
          path: join(capture, `product-${theme}-${width}-conversation.png`),
        });
        if (width === 390) await mobileMenu.click();
        await expect(railRow).toBeVisible();
        await page.screenshot({
          path: join(capture, `product-${theme}-${width}-sidebar.png`),
        });
      }
    }
  }

  for (const [tab, target, card] of [
    [page, railRow, "S46"],
    [composer, freshButton, "NC06"],
  ] as const) {
    await tab.getByTestId("account-menu-trigger").click();
    await tab.getByTestId("menu-explain").click();
    await target.hover();
    await expect(tab.getByTestId("explain-card")).toHaveAttribute(
      "data-card",
      card,
    );
    if (capture)
      await tab.screenshot({
        path: join(capture, `product-explain-${card}.png`),
      });
    await tab.getByTestId("explain-stop").click();
  }
  const showMore = page.getByTestId("rail-new-more");
  await showMore.click();
  await expect(
    page.getByTestId("rail-new-workspace").filter({ hasText: batch[0] }),
  ).toBeVisible();
  await showMore.click();
  await expect(
    page.getByTestId("rail-new-workspace").filter({ hasText: batch[0] }),
  ).toHaveCount(0);
  await page.getByTestId("close-navigation").click();
  const compact = page.getByTestId("rail-new-workspace");
  await expect(compact).toHaveAccessibleName(new RegExp(newest));
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("navigation-open")
    .click();

  const moreBefore = (await more.textContent()) ?? "";
  await freshButton.focus();
  await composer.keyboard.down("Space");
  const incoming = join(home, "src", "next-clone");
  try {
    git("clone", "-q", source, incoming);
    await expect(
      page.getByTestId(/^workspace-row-/).filter({ hasText: "next-clone" }),
    ).toBeVisible();
    // The other tab switched to the newest clone; the pressed button must
    // still show and choose the workspace the person pressed.
    await expect(
      page.getByTestId("rail-new-workspace").filter({ hasText: "next-clone" }),
    ).toBeVisible();
    await expect(more).not.toHaveText(moreBefore);
    await expect(freshButton).toContainText(newest);
  } finally {
    await composer.keyboard.up("Space");
  }
  await expect(composer).toHaveURL(
    new RegExp(`/workspaces/${workspace.workspace_id}\\?conversation=new`),
  );
  await rm(incoming, { recursive: true });

  await expect(railRow).toBeVisible();
  await railRow.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${workspace.workspace_id}\\?conversation=new`),
  );
  await expect(page.getByTestId("message-input")).toBeFocused();
  await expect(
    page.getByTestId("rail-new-workspace").filter({ hasText: newest }),
  ).toBeVisible();
  await expect(page.locator(".ncp-why")).toContainText(
    /Ei vielä keskusteluja|No conversations yet/,
  );
  await page.getByTestId("message-input").fill("List this workspace");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await openedConversation(page);
  const agentId = new URL(page.url()).searchParams.get("conversation");
  await expect(page.getByTestId(`agent-item-${agentId}`)).toBeVisible();
  await expect(railRow).toHaveCount(0);
  await expect(freshButton.filter({ hasText: newest })).toHaveCount(0);
});
