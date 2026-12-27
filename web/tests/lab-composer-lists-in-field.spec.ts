import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { startEmptyConversation } from "./workspaces";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});

// The default composer's lists inside the field against the real gateway,
// daemon and the lab's aurinkokello
// checkout: scripts/ and tests/ hold changes, cmd/ does not. The folders,
// their counts, the ranked search and the previews come from the person's
// own daemon reading Git.

// OH_COMPOSER_LISTS_CAPTURE=<dir> writes screenshots and static HTML there.
const capture = process.env.OH_COMPOSER_LISTS_CAPTURE;
async function shot(page: Page, name: string) {
  if (!capture) return;
  const { snapshot } = await import("../lab/session.mjs");
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await snapshot(page, resolve(capture, `${name}-${scheme}`), {
      region: ".ah-composer",
      labOrigin: new URL(page.url()).origin,
    });
  }
  await page.emulateMedia({ colorScheme: "light" });
}

async function newConversation(page: Page, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  if (width < 600) await page.getByTestId("navigation-open").click();
  await startEmptyConversation(page, "aurinkokello");
  await expect(page.getByTestId("command-palette")).toBeVisible();
  return page.getByTestId("message-input");
}

const list = (page: Page) => page.getByTestId("composer-field-list");
const row = (page: Page, path: string) =>
  list(page).locator(`[role="option"][data-path="${path}"]`);
const selectedPath = (page: Page) =>
  list(page).locator('[role="option"][aria-selected="true"]');

test("@lab composer lists in the field: browse the tree, search by name, show in folder, mark two", async ({
  page,
}) => {
  test.setTimeout(120000);
  const field = await newConversation(page, 1440);
  await field.fill("Katso ");
  await page.getByTestId("file-picker").click();
  // The list is part of the field box, between the text and the row.
  await expect(list(page)).toBeVisible();
  await expect(
    page.locator(".ah-cbox").getByTestId("composer-field-list"),
  ).toHaveCount(1);
  const listBox = await list(page).boundingBox();
  const fieldBox = await field.boundingBox();
  const rowBox = await page.locator(".ah-crow").boundingBox();
  expect(listBox && fieldBox && rowBox).toBeTruthy();
  if (!listBox || !fieldBox || !rowBox) return;
  expect(listBox.y).toBeGreaterThanOrEqual(fieldBox.y + fieldBox.height - 1);
  expect(listBox.y + listBox.height).toBeLessThanOrEqual(rowBox.y + 1);
  await expect(page.getByTestId("composer-palette")).toHaveCount(0);

  // The folders holding changes start open with the changed files in place;
  // a folder without changes is closed.
  await expect(row(page, "scripts/")).toHaveAttribute("data-open", "true");
  await expect(row(page, "tests/")).toHaveAttribute("data-open", "true");
  await expect(row(page, "cmd/")).toHaveAttribute("data-open", "false");
  await expect(
    row(page, "scripts/status_rows.py").getByTestId("file-git-mark"),
  ).toHaveAttribute("data-git-mark", "modified");
  await expect(
    row(page, "scripts/").getByTestId("composer-folder-changed"),
  ).toBeVisible();
  // The selection starts on the first changed file; its diff shows beside.
  await expect(selectedPath(page)).toHaveAttribute("data-path", /./);
  const preview = list(page).locator(".ah-pal-prev");
  await expect(preview).toBeVisible();
  await expect(preview.locator("pre")).toBeVisible({ timeout: 10000 });
  expect(
    (await new AxeBuilder({ page }).include(".ah-choice-in").analyze())
      .violations,
  ).toEqual([]);
  await shot(page, "tree-1440");

  // A box marks without opening. Even with marks, the caret and name
  // navigate rather than toggling that mark (desktop and touch regression).
  await row(page, "cmd/").getByTestId("composer-mark").click();
  await expect(row(page, "cmd/")).toHaveAttribute("data-open", "false");
  await row(page, "cmd/").locator(".ah-choice-twist").click();
  await expect(row(page, "cmd/")).toHaveAttribute("data-open", "true");
  await expect(row(page, "cmd/main.go")).toBeVisible({ timeout: 10000 });
  await expect(row(page, "cmd/")).toHaveAttribute("data-marked", "true");
  await row(page, "cmd/").locator(".ah-choice-path").click();
  await expect(row(page, "cmd/")).toHaveAttribute("data-open", "false");
  await expect(row(page, "cmd/")).toHaveAttribute("data-marked", "true");
  await row(page, "cmd/").locator(".ah-choice-path").click();
  await row(page, "cmd/").getByTestId("composer-mark").click();
  await expect(row(page, "cmd/")).toHaveAttribute("data-open", "true");
  const search = field;
  await expect(field).toHaveValue("Katso @");
  await expect(field).toBeFocused();
  await search.press("ArrowLeft");
  await expect(row(page, "cmd/")).toHaveAttribute("data-open", "false");

  // A search lists by name with the folder after it, changed files first.
  await field.fill("Katso @status");
  await expect(page.getByTestId("composer-file-query")).toContainText("status");
  await expect(row(page, "scripts/status_rows.py")).toBeVisible({
    timeout: 10000,
  });
  const order = await list(page)
    .getByRole("option")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-path")));
  expect(order.slice(0, 2)).toEqual([
    "scripts/status_rows.py",
    "tests/test_status_rows.py",
  ]);
  await expect(page.getByTestId("composer-list-note")).toBeVisible();
  await expect(
    row(page, "scripts/status_rows.py").locator(".ah-choice-where"),
  ).toHaveText("scripts/");
  await shot(page, "search-1440");
  // → shows the selected file in its folder.
  await search.press("ArrowDown");
  await search.press("End");
  await search.press("ArrowRight");
  await expect(field).toHaveValue("Katso @");
  await expect(selectedPath(page)).toHaveAttribute(
    "data-path",
    "tests/test_status_rows.py",
  );

  // A root match names the root, never a workspace-named subfolder.
  // Revealing it keeps the native relative path and selects the top-level row.
  await field.fill("Katso @README");
  await expect(row(page, "README.md").locator(".ah-choice-where")).toHaveText(
    "/",
  );
  await expect(selectedPath(page)).toHaveAttribute("data-path", "README.md");
  await expect(preview.locator("h2")).toContainText("README.md");
  await shot(page, "root-search-1440");
  await field.press("End");
  await field.press("ArrowRight");
  await expect(field).toHaveValue("Katso @");
  await expect(selectedPath(page)).toHaveAttribute("data-path", "README.md");
  await expect(row(page, "README.md").locator(".ah-choice-path")).toHaveText(
    "README.md",
  );
  await expect(preview.locator("h2")).toContainText("README.md");
  // Return to the nested file for the multi-mark journey.
  await field.fill("Katso @test_status_rows");
  await expect(selectedPath(page)).toHaveAttribute(
    "data-path",
    "tests/test_status_rows.py",
  );
  await field.press("End");
  await field.press("ArrowRight");
  await expect(field).toHaveValue("Katso @");

  // Tab marks two rows and Enter adds both paths at the caret.
  await search.press("ArrowUp");
  const first = await selectedPath(page).getAttribute("data-path");
  await search.press("Tab");
  const second = await selectedPath(page).getAttribute("data-path");
  await search.press("Tab");
  await expect(page.getByTestId("composer-marked")).toBeVisible();
  await shot(page, "marked-1440");
  await search.press("Enter");
  await expect(list(page)).toHaveCount(0);
  await expect(field).toHaveValue(`Katso @${first} @${second} `);
  await expect(field).toBeFocused();

  // Komennot opens inside the field too; Enter puts the command first.
  await page.getByTestId("command-palette").click();
  await expect(list(page)).toHaveAttribute("data-kind", "cmd");
  const commandSearch = page.getByTestId("command-search");
  await commandSearch.fill("fix");
  // The command catalog loads independently of the file tree. Enter only
  // chooses a ready selection, not a future search result.
  await expect(
    list(page).getByTestId("composer-command-fix-tests"),
  ).toHaveAttribute("aria-selected", "true");
  await commandSearch.press("Enter");
  await expect(field).toHaveValue(`/fix-tests Katso @${first} @${second} `);
  await expect(list(page)).toHaveCount(0);
  await expect(field).toBeFocused();
});

test("@lab file preview updates keep the picker rows under a stationary pointer", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const paths = ["a-short.txt", "b-long.txt", "c-missing.txt", "d-last.txt"];
  await page.route("**/api/v1/workspaces/file_tree?*", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        workspace_id: new URL(route.request().url()).searchParams.get(
          "workspace_id",
        ),
        folders: [
          {
            path: "",
            entries: paths.map((path) => ({ kind: "file", path })),
            truncated: false,
          },
        ],
        changed: 0,
        truncated: false,
      },
    }),
  );
  let release: (() => void) | undefined;
  await page.route("**/api/v1/workspaces/file_preview?*", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const path = params.get("path");
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    if (path === paths[2]) return route.fulfill({ status: 404 });
    return route.fulfill({
      json: {
        schema_version: 1,
        workspace_id: params.get("workspace_id"),
        path,
        kind: "text",
        text:
          path === paths[1]
            ? "A long synthetic preview line.\n".repeat(80)
            : "Short.",
        truncated: false,
      },
    });
  });
  async function reply() {
    await expect.poll(() => typeof release).toBe("function");
    release?.();
    release = undefined;
  }
  const field = await newConversation(page, 1440);
  await page.clock.install();
  const preview = list(page).locator(".ah-pal-prev");
  await page.getByTestId("file-picker").click();
  await expect(selectedPath(page)).toHaveAttribute("data-path", paths[0]);
  await page.clock.runFor(200);
  const option = row(page, paths[0]);
  const rect = await option.boundingBox();
  if (!rect) throw new Error("missing pointer target");
  const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  await page.mouse.move(point.x, point.y);
  const geometry = () =>
    list(page).evaluate((picker, { x, y }) => {
      const nodes = [picker, ...picker.querySelectorAll('[role="option"]')];
      return {
        boxes: nodes.map((node) => {
          const box = node.getBoundingClientRect();
          return [box.x, box.y, box.width, box.height];
        }),
        hit: document
          .elementFromPoint(x, y)
          ?.closest('[role="option"]')
          ?.getAttribute("data-path"),
      };
    }, point);
  const baseline = await geometry();
  expect(baseline.hit).toBe(paths[0]);
  async function stable(stage: string) {
    expect(await geometry(), stage).toEqual(baseline);
  }
  await reply();
  await expect(preview.locator("pre")).toBeVisible();
  await stable("short loaded");

  const next = async (path: string) => {
    await field.press("ArrowDown");
    await expect(selectedPath(page)).toHaveAttribute("data-path", path);
    await page.clock.runFor(200);
    await expect(preview.locator("pre")).toHaveCount(0);
  };
  await next(paths[1]);
  await stable("long loading");
  await reply();
  await expect(preview.locator("pre")).toBeVisible();
  await stable("long loaded");
  expect(
    await preview.evaluate((el) => el.scrollHeight > el.clientHeight),
  ).toBe(true);

  await next(paths[2]);
  await stable("missing loading");
  const status = preview.locator(".ah-pal-none");
  const loading = await status.innerText();
  await reply();
  // Wait for the failed preview to replace loading without pinning its copy.
  await expect(status).not.toHaveText(loading);
  await stable("missing failed");
  await page.mouse.down();
  await page.mouse.up();
  await expect(field).toHaveValue(`@${paths[0]} `);
});

test("@lab command preview starts at the top for each selection", async ({
  page,
}) => {
  test.setTimeout(120000);
  // Long synthetic skill descriptions expose retained scrolling without
  // depending on how much text the lab's ordinary commands happen to have.
  await page.route("**/api/v1/**/commands*", async (route) => {
    await route.fulfill({
      json: {
        schema_version: 1,
        answered_by: "helper",
        commands: ["skill:alpha", "skill:beta"].map((name) => ({
          name,
          description: `${name} ${"Preview paragraph. ".repeat(50)}`,
          source: "skill",
          scope: "project",
          terminal_only: false,
        })),
      },
    });
  });
  await newConversation(page, 1440);
  await page.getByTestId("command-palette").click();
  const search = page.getByTestId("command-search");
  const preview = list(page).locator(".ah-pal-prev");
  // The built-ins (compact, new) are listed before the two skills; step down
  // to the first skill.
  const options = list(page).getByRole("option");
  await expect(
    options.and(page.getByTestId(/^composer-command-skill:/)),
  ).toHaveCount(2);
  const alpha = options.and(page.getByTestId("composer-command-skill:alpha"));
  for (let i = await options.count(); i > 0; i--) {
    if ((await alpha.getAttribute("aria-selected")) === "true") break;
    await search.press("ArrowDown");
  }
  await expect(preview.locator("h2")).toHaveText("/skill:alpha");
  await preview.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect
    .poll(() => preview.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  await search.press("ArrowDown");
  await expect(preview.locator("h2")).toHaveText("/skill:beta");
  await expect.poll(() => preview.evaluate((el) => el.scrollTop)).toBe(0);
  await preview.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect
    .poll(() => preview.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  await search.press("ArrowUp");
  await expect(preview.locator("h2")).toHaveText("/skill:alpha");
  await expect.poll(() => preview.evaluate((el) => el.scrollTop)).toBe(0);
});

test("@lab composer lists in the field on a phone: no preview, boxes mark and the row adds them", async ({
  page,
}) => {
  test.setTimeout(120000);
  const field = await newConversation(page, 390);
  await field.fill("");
  await page.getByTestId("file-picker").click();
  await expect(row(page, "scripts/status_rows.py")).toBeVisible({
    timeout: 10000,
  });
  await expect(list(page).locator(".ah-pal-prev")).toBeHidden();
  const box = await page.locator(".ah-cbox").boundingBox();
  const listBox = await list(page).boundingBox();
  if (!box || !listBox) throw new Error("no layout");
  expect(listBox.x).toBeGreaterThanOrEqual(box.x);
  expect(listBox.x + listBox.width).toBeLessThanOrEqual(box.x + box.width);
  await row(page, "scripts/status_rows.py")
    .getByTestId("composer-mark")
    .click();
  await row(page, "tests/").getByTestId("composer-mark").click();
  await row(page, "cmd/").locator(".ah-choice-twist").tap();
  await expect(row(page, "cmd/main.go")).toBeVisible();
  await row(page, "cmd/").locator(".ah-choice-path").tap();
  await expect(row(page, "cmd/")).toHaveAttribute("data-open", "false");
  await shot(page, "marked-390");
  await page.getByTestId("composer-marked-add").click();
  await expect(field).toHaveValue("@scripts/status_rows.py @tests/ ");
});

test("@lab typed and button @ share the list without taking typing out of the message", async ({
  page,
}) => {
  const field = await newConversation(page, 1440);
  await field.fill("Before after");
  await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(7, 7));
  await page.getByTestId("file-picker").click();
  await expect(field).toHaveValue("Before @after");
  await expect(field).toBeFocused();
  await field.pressSequentially("status");
  await expect(row(page, "scripts/status_rows.py")).toBeVisible();
  await expect(field).toHaveValue("Before @statusafter");
  await field.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(field).toHaveValue("Before @statusafter");

  await field.fill("Before @status");
  await expect(row(page, "scripts/status_rows.py")).toBeVisible();
  await expect(page.getByTestId("composer-file-query")).toContainText("status");
  await expect(page.getByTestId("command-search")).toHaveCount(0);
  await field.press("Tab");
  await expect(row(page, "scripts/status_rows.py")).toHaveAttribute(
    "data-marked",
    "true",
  );
  await expect(field).toHaveValue("Before @status");
  await field.press("Escape");
  await expect(field).toHaveValue("Before @status");

  await field.fill("Next ");
  await page.getByTestId("command-palette").click();
  await page.getByTestId("command-search").press("Control+p");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("Next @");
  await expect(page.getByTestId("command-search")).toHaveCount(0);
  await expect(page.getByTestId("composer-file-query")).toBeVisible();
});
