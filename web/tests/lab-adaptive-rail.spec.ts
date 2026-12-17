import { mkdir, writeFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./lab-host";
import { rewrite, type World } from "./rail-worlds";

// The default rail (rail-space round 3, Jari
// 22.11.2026: C Leveämpi with B's logic). The rule itself is tested in
// railAllocation.test.ts; here the real rail at the round's laptop heights
// in its worlds: ordinary (4 waiting, 2 running, 12 quiet, 18 workspaces),
// little content (3 / 0 / 5, 6) and crowded (6 / 4 / 30, 40).

const ORDINARY: World = { yours: 4, running: 2, quiet: 12, workspaces: 18 };
const LITTLE: World = { yours: 3, running: 0, quiet: 5, workspaces: 6 };
const CROWDED: World = { yours: 6, running: 4, quiet: 30, workspaces: 40 };

const rail = (page: Page) =>
  page.getByRole("navigation").and(page.getByTestId("workspace-navigation"));

async function expectOwnTooltip(page: Page, control: Locator) {
  // Re-enter after a layout change even when the new control ends up
  // underneath the pointer's old position.
  await page.mouse.move(0, 0);
  await control.hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toHaveCount(1);
  await expect(tip).toBeVisible();
  const label = await control.getAttribute("aria-label");
  expect(label).toBeTruthy();
  await expect(tip).toHaveText(label ?? "");
  await expect(control).toHaveAccessibleDescription(label ?? "");
  // Native titles inherit. An ancestor title can show even while the
  // correctly associated React Aria tooltip is already open.
  expect(await control.evaluate((el) => !!el.closest("[title]"))).toBe(false);
}

const selected = (page: Page) =>
  rail(page).locator(
    'li[data-testid^="agent-item-"]:has([aria-current="page"])',
  );

/** Signs in to the lab world and opens its first waiting conversation. */
async function open(page: Page, w: World) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(rail(page)).toBeVisible();
  let first = "";
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const body = rewrite(await response.json(), w);
    first ||= `${body.agents.find((a) => a.turn_mark)?.agent_id}`;
    await route.fulfill({ response, json: body });
  });
  await page.reload();
  await expect(
    rail(page).locator('li[data-testid^="agent-item-"]').first(),
  ).toBeVisible();
  await rail(page)
    .getByTestId(`agent-item-${first}`)
    .getByRole("link")
    .first()
    .click();
  await expect(selected(page)).toHaveCount(1);
  await settled(page);
  return first;
}

/** The rule measures after layout; wait until its result holds still. */
async function settled(page: Page) {
  await expect(rail(page)).toHaveAttribute("data-ready", "");
  let last = "";
  await expect
    .poll(async () => {
      const now = await rail(page).evaluate(
        (el) => `${el.dataset.step}|${el.getAttribute("style")}`,
      );
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
}

/** Rows wholly in sight: inside the window and every clipping ancestor up
 * to the rail, and on top at their middle (not under an edge chip). */
const seen = (page: Page) =>
  page.evaluate(() => {
    const inSight = (el: Element) => {
      const r = el.getBoundingClientRect();
      if (!r.height) return false;
      const top = r.top + 2;
      const bottom = r.bottom - 2;
      if (top < 0 || bottom > innerHeight) return false;
      for (let a = el.parentElement; a; a = a.parentElement) {
        if (getComputedStyle(a).overflowY !== "visible") {
          const b = a.getBoundingClientRect();
          if (top < b.top || bottom > b.bottom) return false;
        }
        if (a.matches(".ah-rail")) break;
      }
      const x = r.left + Math.min(14, r.width / 2);
      const hit = document.elementFromPoint(x, (r.top + r.bottom) / 2);
      return !!hit && el.contains(hit);
    };
    const count = (sel: string) =>
      [...document.querySelectorAll(`.ah-rail ${sel}`)].filter(inSight).length;
    return {
      conv: count('li[data-testid^="agent-item-"]'),
      ws: count(".ah-workspace-list > li"),
    };
  });

const capture = process.env.OH_VISUAL_CAPTURE === "1";
async function shoot(page: Page, name: string) {
  if (!capture) return;
  const dir = "/var/tmp/agent-keep/rail-adaptive-graduate";
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
  await writeFile(`${dir}/${name}.html`, await page.content());
}

test.use({ reducedMotion: "reduce" });

for (const height of [720, 900, 1080]) {
  test.describe(`ordinary 1280 × ${height}`, () => {
    test.use({ viewport: { width: 1280, height } });
    test(`@adaptive-rail shares the height out by the rule at ${height}`, async ({
      page,
    }) => {
      await open(page, ORDINARY);
      const box = await rail(page).boundingBox();
      if (!box) throw new Error("no rail");
      // Wider in a window that leaves the conversation its room.
      expect(box.width).toBeGreaterThan(340);
      // Every place and the search are in sight; the rail never scrolls.
      for (const id of [
        "home-link",
        "rail-shares",
        "rail-resources",
        "search-door",
      ])
        await expect(rail(page).getByTestId(id)).toBeInViewport({ ratio: 1 });
      await expect(rail(page).getByTestId("workspace-create")).toBeInViewport({
        ratio: 1,
      });
      await expect(
        rail(page).getByTestId("account-menu-trigger"),
      ).toBeInViewport({ ratio: 1 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollHeight <= innerHeight,
        ),
      ).toBe(true);
      // Ordinary content is below "enough" at laptop heights: the places
      // stay an icon row, and the lists get what they free.
      await expect(rail(page)).toHaveAttribute("data-step", "0");
      const now = await seen(page);
      // The conversations keep their minimum (seven rows, one of them may
      // sit under an edge chip) and Työtilat its floor.
      expect(now.conv).toBeGreaterThanOrEqual(6);
      expect(now.ws).toBeGreaterThanOrEqual(3);
      // Hiljaiset stays open; past a dozen workspaces the filter sits on
      // Työtilat's heading row.
      await expect(rail(page).getByTestId("rail-quiet-fold")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      const filter = await rail(page)
        .getByTestId("workspace-filter")
        .boundingBox();
      const create = await rail(page)
        .getByTestId("workspace-create")
        .boundingBox();
      if (!filter || !create) throw new Error("no heading row");
      expect(
        Math.abs(filter.y + filter.height / 2 - (create.y + create.height / 2)),
      ).toBeLessThan(6);
      // A row's icon names its workspace; the title gets the name's room.
      await expect(rail(page).getByTestId("rail-row-workspace")).toHaveCount(0);
      // Työtilat's lower edge says how many lie below, and pages the list.
      const below = rail(page).getByTestId("rail-ws-below");
      await expect(below).toBeVisible();
      expect(await below.getAttribute("aria-label")).toBeTruthy();
      await shoot(page, `ordinary-${height}-on`);
      const list = rail(page).getByTestId("rail-workspace-scroll");
      await below.click();
      await expect
        .poll(() => list.evaluate((el) => el.scrollTop))
        .toBeGreaterThan(0);
      await expect(rail(page).getByTestId("rail-ws-above")).toBeVisible();
      await rail(page).getByTestId("rail-ws-above").click();
      await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(0);
    });
  });
}

test.describe("little content 1280 × 1080", () => {
  test.use({ viewport: { width: 1280, height: 1080 } });
  test("@adaptive-rail with everything shown the places grow to rows", async ({
    page,
  }) => {
    await open(page, LITTLE);
    await expect(rail(page)).toHaveAttribute("data-step", "2");
    await shoot(page, "little-1080-on");
    const now = await seen(page);
    expect(now).toEqual({
      conv: LITTLE.yours + LITTLE.quiet,
      ws: LITTLE.workspaces,
    });
    await expect(rail(page).getByTestId("rail-ws-below")).toHaveCount(0);
    // Six workspaces need no filter.
    await expect(rail(page).getByTestId("workspace-filter")).toHaveCount(0);
    await expect(rail(page).getByTestId("search-door")).toBeInViewport();
    await shoot(page, "little-1080-on");
    // Shrinking the window takes the places back to an icon row, and the
    // search stays a press away.
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(rail(page)).toHaveAttribute("data-step", "0");
    const home = rail(page).getByTestId("home-link");
    await home.focus();
    await rail(page).getByTestId("search-door").click();
    await expect(page.getByTestId("switcher-input")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(home).toBeFocused();
  });
});

test.describe("crowded 1280 × 720", () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test("@adaptive-rail crowded, Hiljaiset stays open and every place works", async ({
    page,
  }) => {
    await open(page, CROWDED);
    await expect(rail(page).getByTestId("rail-quiet-fold")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    const now = await seen(page);
    expect(now.conv).toBeGreaterThanOrEqual(5);
    expect(now.ws).toBeGreaterThanOrEqual(3);
    // The conversations scroll in their region with their edge chips.
    await expect(rail(page).getByTestId("rail-beyond-below")).toBeVisible();
    await shoot(page, "crowded-720-on");
    const axe = await new AxeBuilder({ page }).include(".ah-rail").analyze();
    expect(axe.violations).toEqual([]);
    // Folded by hand, Hiljaiset's workspace pills take its place: the
    // conversations keep their minimum and Työtilat its floor.
    await rail(page).getByTestId("rail-quiet-fold").click();
    await settled(page);
    // Reaching the heading scrolled the region; back at its top, count.
    await rail(page)
      .getByTestId("rail-conversations")
      .evaluate((el) => {
        el.scrollTop = 0;
      });
    await shoot(page, "crowded-720-folded");
    const folded = await seen(page);
    expect(folded.conv).toBeGreaterThanOrEqual(6);
    expect(folded.ws).toBeGreaterThanOrEqual(3);
    // A place leads where the fixed rail's row did.
    await rail(page).getByTestId("rail-shares").click();
    await expect(page).toHaveURL(/\/shares$/);
    await expect(rail(page).getByTestId("rail-shares")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await rail(page).getByTestId("home-link").click();
    await expect(page).toHaveURL(/\/workspaces$/);
  });
});

test.describe("narrower window 1100 × 900", () => {
  test.use({ viewport: { width: 1100, height: 900 } });
  test("@adaptive-rail narrows back before the conversation gives way", async ({
    page,
  }) => {
    await open(page, ORDINARY);
    const narrow = await rail(page).boundingBox();
    await page.setViewportSize({ width: 1280, height: 900 });
    await settled(page);
    const wide = await rail(page).boundingBox();
    if (!narrow || !wide) throw new Error("missing rail");
    expect(wide.width).toBeGreaterThan(narrow.width);
    await page.setViewportSize({ width: 1000, height: 900 });
    await settled(page);
    expect((await rail(page).boundingBox())?.width).toBe(narrow.width);
  });
});

test.describe("phone drawer", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  test("@adaptive-rail hover help follows the top controls through layout changes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 680 });
    await open(page, ORDINARY);
    await expect(rail(page)).toHaveAttribute("data-step", "0");
    const link = (id: string) =>
      rail(page).getByRole("link").and(rail(page).getByTestId(id));
    const button = (id: string) =>
      rail(page).getByRole("button").and(rail(page).getByTestId(id));
    await expectOwnTooltip(page, link("server-home"));
    await expectOwnTooltip(page, link("home-link"));
    await expectOwnTooltip(page, link("rail-shares"));
    await expectOwnTooltip(page, link("rail-resources"));
    const search = button("search-door");
    await search.hover();
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    const searchName = await search.getAttribute("aria-label");
    expect(searchName).toBeTruthy();
    await expect(search).toHaveAttribute("title", searchName ?? "");

    const close = button("close-navigation");
    await expectOwnTooltip(page, close);
    const closingLabel = await close.getAttribute("aria-label");
    await close.click();
    const expand = button("navigation-open");
    await expect(expand).toBeVisible();
    await expect(expand).not.toHaveAttribute("aria-label", closingLabel ?? "");
    await expectOwnTooltip(page, link("rail-shares"));
    await expectOwnTooltip(page, expand);
    await expand.click();

    await expectOwnTooltip(page, link("rail-schedules"));
    await expectOwnTooltip(page, link("rail-resources"));

    await page.setViewportSize({ width: 390, height: 850 });
    const openDrawer = page
      .getByRole("button")
      .and(page.getByTestId("navigation-open"));
    await openDrawer.click();
    await expect(rail(page)).toBeVisible();
    const drawerClose = page
      .getByRole("button")
      .and(page.getByTestId("close-navigation"));
    await expectOwnTooltip(page, drawerClose);
    // The full phone row already names itself, and must not inherit help
    // from the drawer or bring along the desktop icons' tooltip.
    const schedules = link("rail-schedules");
    await schedules.hover();
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    expect(await schedules.evaluate((el) => !!el.closest("[title]"))).toBe(
      false,
    );
    await drawerClose.click();
    await expect(rail(page)).not.toBeVisible();
  });

  test("@adaptive-rail the drawer's rows clear its close button and the menu icon is centred", async ({
    page,
  }) => {
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await page.locator('article a[href^="/agents/"]').first().click();
    const menu = page
      .getByRole("button")
      .and(page.getByTestId("conversation-menu"));
    await expect(menu).toBeVisible();
    const off = await menu.evaluate((el) => {
      const b = el.getBoundingClientRect();
      const i = (
        el.querySelector("svg") ?? el.firstElementChild
      )?.getBoundingClientRect();
      return i ? i.left + i.width / 2 - (b.left + b.width / 2) : NaN;
    });
    expect(Math.abs(off)).toBeLessThanOrEqual(1);
    await page
      .getByRole("button")
      .and(page.getByTestId("navigation-open"))
      .click();
    await expect(rail(page)).toBeVisible();
    await expect(page.getByTestId("close-navigation").last()).toBeVisible();
    const overlap = await page.evaluate(() => {
      const out: string[] = [];
      const controls = [
        ...document.querySelectorAll<HTMLElement>(
          ".ah-rail a, .ah-rail button",
        ),
      ].filter((el) => el.getBoundingClientRect().width > 0);
      for (const close of document.querySelectorAll<HTMLElement>(
        '[data-testid="close-navigation"]',
      )) {
        const a = close.getBoundingClientRect();
        if (!a.width) continue;
        for (const el of controls) {
          if (el === close || el.contains(close) || close.contains(el))
            continue;
          const r = el.getBoundingClientRect();
          const w = Math.min(a.right, r.right) - Math.max(a.left, r.left);
          const h = Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top);
          if (w > 0 && h > 0)
            out.push(`${el.dataset.testid ?? el.tagName} ${w * h}`);
        }
      }
      return out;
    });
    expect(overlap).toEqual([]);
  });

  test("@adaptive-rail the phone keeps its drawer", async ({ page }) => {
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await expect(page.getByTestId("navigation-open")).toBeVisible();
    await page.getByTestId("navigation-open").click();
    await expect(rail(page)).toBeVisible();
    await expect(rail(page)).not.toHaveClass(/ah-rail-adaptive/);
    await expect(rail(page).getByTestId("rail-places")).toHaveCount(0);
  });
});

// A tile is a column of the rail's width divided among the places; a label
// that does not fit its tile must shrink or ellipsise, never split a word
// across lines ("Schedule / s").
for (const [width, height] of [
  [1280, 1000],
  [1600, 1000],
] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`tile labels ${width} × ${height} ${colorScheme}`, () => {
      test.use({ viewport: { width, height }, colorScheme });
      test("@adaptive-rail a tile label never breaks inside a word", async ({
        page,
      }) => {
        await open(page, LITTLE);
        await expect(rail(page)).toHaveAttribute("data-step", "1");
        const broken = await rail(page).evaluate((nav) => {
          const out: string[] = [];
          for (const label of nav.querySelectorAll<HTMLElement>(
            ".ah-places .ah-place-tile .ah-place-label",
          )) {
            const text = label.firstChild;
            if (!text || text.nodeType !== Node.TEXT_NODE) continue;
            const value = text.textContent ?? "";
            for (const m of value.matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(text, m.index ?? 0);
              range.setEnd(text, (m.index ?? 0) + m[0].length);
              const lines = new Set(
                [...range.getClientRects()].map((r) => Math.round(r.top)),
              );
              if (lines.size > 1) out.push(m[0]);
            }
            // A word wider than the label is clipped, not wrapped.
            if (label.scrollWidth > label.clientWidth + 1)
              out.push(
                `${value} is clipped ${label.scrollWidth}/${label.clientWidth}`,
              );
          }
          // Wide tiles must not push the row past the rail.
          const row = nav.querySelector<HTMLElement>(".ah-places-tiles");
          if (row && row.scrollWidth > row.clientWidth + 1)
            out.push("tile row overflows the rail");
          return out;
        });
        expect(broken).toEqual([]);
      });
    });
  }
}
