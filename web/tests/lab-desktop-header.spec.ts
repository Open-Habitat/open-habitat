import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { openHeaderPanel } from "./conversation-view";
import { expect, test } from "./lab-host";

test.use({ reducedMotion: "reduce", deviceScaleFactor: 2 });

// The desktop conversation header is the phone's: the title on one row and
// the reading row (workspace, Git, context ring, model) under it. A long
// title, branch and model name must not take the title's room, beside the
// sidebar or the open editor.
const branch =
  "wt/korjaa-otsikkorivin-tilanjako-kapeassa-keskustelusarakkeessa";
const capture = process.env.OH_HEADER_CAPTURE;
for (const width of [860, 1000, 1280, 1600]) {
  test(`@a11y desktop conversation header keeps a readable title above its reading row at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 800 });
    await page.route("**/api/v1/workspaces/git?*", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      await route.fulfill({
        response,
        json: { ...body, branch, dirty_count: 0, ahead: 0, behind: 0 },
      });
    });
    // Give the fake Pi reply's provider-qualified model a long catalogue
    // name so the row must survive even the chip's shortened form.
    await page.route("**/api/v1/pi/models", async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      const body = await response.json();
      await route.fulfill({
        response,
        json: {
          ...body,
          // Every model provider in a routed catalogue must have a route.
          routes: [
            ...body.routes,
            {
              provider: "synthetic",
              service: "synthetic",
              payment: "api_key",
              region: "world",
              key_shape: "sk",
            },
          ],
          models: [
            ...body.models,
            {
              ...body.models[0],
              provider: "synthetic",
              id: "fake-pi",
              name: "Claude Opus 5.5 Extended Preview 1M",
            },
          ],
        },
      });
    });
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    const state = await (await page.request.get("/api/v1/snapshot")).json();
    const workspace = state.workspaces.find(
      (w: { name: string }) => w.name === "aurinkokello",
    );
    await page.goto(`/workspaces/${workspace.workspace_id}`);
    await page
      .getByTestId(/^(new-conversation|conversation-start)$/)
      .first()
      .click();
    await page
      .getByTestId("message-input")
      .fill(
        "Tarkista otsikkorivin tilanjako kapeassa keskustelusarakkeessa ja kerro, mitkä sirut lyhenevät ensin",
      );
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page.locator(".ah-rail")).toBeVisible();
    const header = page.locator(".ah-conversation-frame > .ah-agent-header");
    const git = header.getByTestId("git-chip");
    await expect(git).toHaveAttribute("data-branch", branch);
    const model = header.getByTestId("conversation-model");
    await expect(model).toHaveAttribute("data-model", "synthetic/fake-pi");
    await expect(model).toContainText("Extended Preview");

    // Even when clean, wide columns show the branch; no zero counts.
    const chipBranch = git.getByTestId("git-chip-branch");
    if (width >= 1280) {
      await expect(chipBranch).toBeVisible();
      await expect(chipBranch).toHaveText(branch);
      expect(
        await chipBranch.evaluate((el) => el.scrollWidth > el.clientWidth),
      ).toBe(true);
    } else await expect(chipBranch).toBeHidden();
    await expect(git.locator(".ah-gs-counts")).toHaveCount(0);
    await expect(git).toHaveAttribute("aria-label", new RegExp(branch));
    await expect(model).toHaveAttribute(
      "title",
      /^Opus 5.5 Extended Preview · ajattelutaso /,
    );
    await expect(model).toHaveAttribute("aria-label", /ajattelutaso/);
    await expect(model.locator(".ah-set-thinking")).toHaveCount(0);
    expect(
      await git.evaluate((el) => getComputedStyle(el).borderTopColor),
    ).toBe("rgba(0, 0, 0, 0)");

    // The first reply supplies context usage. Establish both it and the
    // long authored title before measuring which actions fit in the row.
    await expect(header.getByTestId("context-ring")).toBeVisible();
    const title =
      "Tarkista otsikkorivin tilanjako kapeassa keskustelusarakkeessa";
    await header.getByTestId("conversation-rename").click();
    const name = header.getByTestId("conversation-name-field");
    await name.fill(title);
    await name.press("Enter");
    await expect(name).toHaveCount(0);
    await expect(header.getByTestId("workspace-title")).toHaveText(title);

    await expectReadingHeader(page, header, width);
    await shoot(page, header, `${width}-sidebar`);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await expectReadingHeader(page, header, width);
      expect(
        (await new AxeBuilder({ page }).include(".ah-agent-header").analyze())
          .violations,
      ).toEqual([]);
    }
    await page.emulateMedia({ colorScheme: "light" });

    // The activity is a dot; its state shows as text on hover and on
    // keyboard focus, and is the dot's accessible name.
    const activity = header.getByTestId("header-activity");
    const tip = activity.locator(".ah-header-tip");
    await expect(tip).toBeHidden();
    await activity.hover();
    await expect(tip).toBeVisible({ timeout: 600 });
    await expect(tip).toBeInViewport({ ratio: 1 });
    // One read: the duration in both ticks while the turn runs.
    const [tipText, label] = await activity.evaluate((el) => [
      el.querySelector(".ah-header-tip")?.textContent,
      el.getAttribute("aria-label"),
    ]);
    expect(tipText).toBe(label);
    await page.mouse.move(2, 790);
    await expect(tip).toBeHidden();
    await activity.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(activity).toBeFocused();
    await expect(tip).toBeVisible();
    await shoot(page, header, `${width}-activity-tip`, 120);
    await page.keyboard.press("Escape");

    if (width === 1280) {
      const rename = header.getByTestId("conversation-rename");
      await rename.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(rename).toBeFocused();
      await expect(rename.locator(".ah-title-pencil")).toHaveCSS(
        "opacity",
        "1",
      );
      const reached = new Set<string>();
      for (let i = 0; i < 16; i++) {
        await page.keyboard.press("Tab");
        const id = await page.evaluate(() =>
          document.activeElement?.getAttribute("data-testid"),
        );
        if (id) reached.add(id);
        if (id === "header-archive") break;
      }
      for (const id of [
        "header-details",
        "toggle-editor",
        "toggle-terminal",
        "header-explain",
        "header-archive",
      ])
        expect(reached.has(id), id).toBe(true);
      await header.getByTestId("header-details").press("Enter");
      await expect(header.locator(".ah-details-popover")).toBeVisible();
      await header.getByTestId("header-details").press("Enter");
      await expect(header.locator(".ah-details-popover")).toHaveCount(0);
      await header.getByTestId("header-details").focus();
      await header.evaluate((el) => {
        el.style.width = "519px";
      });
      await expect(header.getByTestId("conversation-menu")).toBeFocused();
      await header.evaluate((el) => {
        el.style.width = "520px";
      });
      await expect(header.getByTestId("header-details")).toBeFocused();
      await header.evaluate((el) => {
        el.style.removeProperty("width");
      });

      // A held synthetic turn keeps Archive in place; keyboard focus on its
      // help trigger reveals the reason without making the action pressable.
      await page.request.get("/fixture/scenario?value=pi-visual-hold");
      await page.getByTestId("message-input").fill("Hold this synthetic turn");
      await page
        .getByTestId("send")
        .and(page.locator('[data-mode="send"]'))
        .click();
      await expect(header).toHaveAttribute("data-activity", "working");
      const archive = header.getByTestId("header-archive");
      await expect(archive).toBeDisabled();
      const help = header.getByRole("group").filter({
        has: page.getByTestId("header-archive"),
      });
      await header.getByTestId("header-explain").focus();
      await page.keyboard.press("Tab");
      await expect(help).toBeFocused();
      await expect(page.getByRole("tooltip")).toBeVisible();
      const tipId = await page.getByRole("tooltip").getAttribute("id");
      expect(tipId).toBeTruthy();
      expect(
        (await help.getAttribute("aria-describedby"))?.split(/\s+/),
      ).toContain(tipId);
      await page.keyboard.press("Escape");
      await shoot(page, header, `${width}-working`);

      // A panel narrows the conversation independently of the window.
      await header.getByTestId("toggle-editor").click();
      await expect(page.locator(".ah-editor-pane")).toBeVisible();
      // A fresh editor opens Files once it mounts. Dismiss that overlay
      // before opening the header menu so Files cannot take its focus.
      const files = page.getByTestId("editor-file-picker");
      await expect(files.getByRole("heading")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(files).toHaveCount(0);
      await expectReadingHeader(page, header, width);
      await shoot(page, header, `${width}-editor`);
      await openHeaderPanel(page, "toggle-editor");
      await expect(page.locator(".ah-editor-pane")).toBeHidden();
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(header.getByTestId("phone-header-facts")).toBeVisible();
      await expect(header.getByTestId("conversation-menu")).toBeVisible();
      await expect(header.getByTestId("header-archive")).toHaveCount(0);
      await shoot(page, header, "390-phone");
    }
  });
}

async function shoot(page: Page, header: Locator, name: string, _extra = 0) {
  if (!capture) return;
  const box = await header.boundingBox();
  if (!box) return;
  // A menu just closed returns focus to its trigger; the picture is of rest.
  if (!name.includes("tip"))
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await snapshot(page, resolve(capture, `${name}-${colorScheme}`), {
      labOrigin: new URL(page.url()).origin,
    });
  }
  await page.emulateMedia({ colorScheme: "light" });
}

async function expectReadingHeader(page: Page, header: Locator, width: number) {
  // The header lays out on the frame after a change, so two reads that agree
  // are taken, not one after a guessed delay.
  let geometry = await measure(header);
  await expect(async () => {
    const previous = JSON.stringify(geometry);
    geometry = await measure(header);
    expect(JSON.stringify(geometry), "layout settled").toBe(previous);
    // The title row, and the reading row (workspace, Git, context, model)
    // under it, in every column the conversation can have.
    expect(geometry.rows, `rows: ${geometry.parts}`).toBe(2);
    expect(geometry.overlaps).toBe(0);
    expect(geometry.outside).toBe(0);
    expect(
      geometry.title,
      `title share: ${geometry.parts}`,
    ).toBeGreaterThanOrEqual(
      Math.min(geometry.titleText, geometry.row * 0.4) - 1,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }).toPass({ timeout: 10_000 });

  // The reading row's buttons are always on the screen.
  for (const id of [
    "workspace-title",
    "header-activity",
    "conversation-workspace",
    "git-chip",
    "context-ring",
    "conversation-model",
  ])
    await expect(header.getByTestId(id)).toBeInViewport({ ratio: 1 });
  const menu = header.getByTestId("conversation-menu");
  const column = await header.evaluate((el) => el.clientWidth);
  if (column >= 520) {
    await expect(menu).toHaveCount(0);
    for (const id of [
      "header-details",
      "toggle-editor",
      "toggle-terminal",
      "header-explain",
      "header-archive",
    ])
      await expect(header.getByTestId(id)).toBeInViewport({ ratio: 1 });
    // Archive is replaced when the turn or a rename settles, and a box read
    // across that has no element. Read again; an absent action still fails.
    const readActions = () =>
      Promise.all(
        [
          "header-explain",
          "header-archive",
          "conversation-model",
          "header-details",
        ].map((id) => header.getByTestId(id).boundingBox()),
      );
    let [explain, archive, model, title] = await readActions();
    await expect(async () => {
      if (!explain || !archive || !model || !title)
        [explain, archive, model, title] = await readActions();
      expect([explain, archive, model, title]).not.toContain(null);
    }).toPass({ timeout: 5_000 });
    if (!explain || !archive || !model || !title)
      throw new Error("Missing header action");
    expect(explain.x).toBeGreaterThanOrEqual(model.x + model.width - 1);
    expect(archive.x).toBeGreaterThanOrEqual(explain.x + explain.width - 1);
    expect(archive.y).toBeGreaterThan(title.y);
    for (const id of ["header-explain", "header-archive"])
      expect(
        await header.getByTestId(id).evaluate((el) => !!el.textContent?.trim()),
      ).toBe(column >= 760);
  } else {
    await expect(header.getByTestId("header-details")).toHaveCount(0);
    await expect(header.getByTestId("toggle-editor")).toBeHidden();
    await expect(header.getByTestId("toggle-terminal")).toBeHidden();
    await menu.click();
    const items = page.getByRole("menu", {
      name: "Keskustelun toiminnot",
      exact: true,
    });
    const actionsPopover = page.locator(".ah-popover").filter({ has: items });
    for (const id of [
      "details",
      "rename",
      "explain",
      "archive",
      "toggle-editor",
      "toggle-terminal",
    ])
      await expect(items.getByTestId(`menu-${id}`)).toBeVisible();
    await expect(items.getByTestId("menu-recap")).toHaveCount(0);
    await expect(items.getByTestId("menu-retitle")).toHaveCount(0);
    const popover = await actionsPopover.boundingBox();
    expect(popover && popover.x + popover.width).toBeLessThanOrEqual(width);
    await expect(items).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(items).toHaveCount(0);
  }
}

function measure(header: Locator) {
  return header.evaluate((element) => {
    const row = element.querySelector(".ah-agent-topline") as HTMLElement;
    const title = element.querySelector("h1") as HTMLElement;
    const boxes = [...row.querySelectorAll(":scope > *, :scope > * > summary")]
      .map((child) => child.getBoundingClientRect())
      .filter((box) => box.width > 1 && box.height > 1);
    const tops = boxes.map((box) => box.top + box.height / 2);
    const own = row.getBoundingClientRect();
    const editor = element.querySelector('[data-testid="toggle-editor"]');
    return {
      row: own.width,
      right: own.right,
      panelsInline: !!editor && editor.getBoundingClientRect().width > 0,
      // What took the row, for a failure's message.
      parts: [...row.children]
        .map((child) => {
          const box = child.getBoundingClientRect();
          return box.width
            ? `${child.className.split(" ")[0]} ${Math.round(box.width)}`
            : "";
        })
        .filter(Boolean)
        .join(", "),
      title: title.getBoundingClientRect().width,
      titleText: title.scrollWidth,
      // A chip whose content spills out covers its neighbour.
      overlaps: boxes.filter((a, i) =>
        boxes.some(
          (b, j) =>
            j > i &&
            a.left < b.right - 1 &&
            b.left < a.right - 1 &&
            a.top < b.bottom - 1 &&
            b.top < a.bottom - 1 &&
            !(a.left <= b.left && a.right >= b.right) &&
            !(b.left <= a.left && b.right >= a.right),
        ),
      ).length,
      outside: boxes.filter((box) => box.right > own.right + 1).length,
      rows: tops.filter(
        (centre, i) => tops.findIndex((c) => Math.abs(c - centre) < 12) === i,
      ).length,
    };
  });
}
