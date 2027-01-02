import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });

type Workspace = { workspace_id: string; name: string };

async function signIn(page: Page, width: number, theme: "light" | "dark") {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  await page.evaluate((t) => {
    document.documentElement.dataset.theme = t;
  }, theme);
  const snap = (await (await page.request.get("/api/v1/snapshot")).json()) as {
    workspaces: Workspace[];
  };
  const id = (name: string) => {
    const ws = snap.workspaces.find((w) => w.name === name);
    if (!ws) throw new Error(`missing workspace ${name}`);
    return ws.workspace_id;
  };
  return { id };
}

async function openNew(page: Page, workspace: string) {
  await page.goto(
    `${new URL(labOrigin).origin}/workspaces/${workspace}?conversation=new`,
  );
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${workspace}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toBeEnabled();
}

async function capture(
  page: Page,
  testInfo: { outputPath: (name: string) => string },
  name: string,
) {
  if (process.env.OH_VISUAL_CAPTURE !== "1") return;
  const dir = process.env.OH_CAPTURE_DIR;
  await snapshot(page, dir ? `${dir}/${name}` : testInfo.outputPath(name), {
    labOrigin,
  });
}

async function fieldTop(page: Page) {
  const box = await page.getByTestId("message-input").boundingBox();
  if (!box) throw new Error("message field missing");
  return box.y;
}

/** The settled view for axe: finite animations and transitions finished. */
const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );

for (const width of [1440, 390]) {
  for (const theme of ["light", "dark"] as const) {
    test(`@lab @a11y new conversation start page ${width} ${theme}`, async ({
      page,
    }, testInfo) => {
      const { id } = await signIn(page, width, theme);
      await openNew(page, id("aurinkokello"));
      const start = page.getByTestId("new-conversation-start");
      await expect(start).toBeVisible();
      await expect(page.getByTestId("landing-title")).toHaveText(
        "Aurinkopolku",
      );
      await expect(page.getByTestId("starting-goal")).toHaveCount(6);
      const geometry = await page.evaluate(() => {
        const rect = (selector: string) => {
          const element = document.querySelector(selector);
          if (!element) throw new Error(`missing ${selector}`);
          return element.getBoundingClientRect();
        };
        const stream = rect('[data-testid="conversation-stream"]');
        const startBox = rect('[data-testid="new-conversation-start"]');
        const place = rect('[data-testid="place"]');
        const field = rect('[data-testid="message-input"]');
        return {
          streamTop: stream.top,
          streamBottom: stream.bottom,
          startTop: startBox.top,
          startBottom: startBox.bottom,
          placeTop: place.top,
          fieldTop: field.top,
          fieldBottom: field.bottom,
          viewport: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
        };
      });
      // The page fills the area above the workspace name, then the workspace
      // place and the field keep their places.
      expect(geometry.startTop).toBeGreaterThanOrEqual(geometry.streamTop);
      expect(geometry.startTop).toBeLessThan(geometry.streamBottom);
      expect(geometry.placeTop).toBeGreaterThanOrEqual(geometry.streamBottom);
      expect(geometry.fieldTop).toBeGreaterThan(geometry.placeTop);
      expect(geometry.fieldBottom).toBeLessThanOrEqual(
        width === 390 ? 844 : 900,
      );
      expect(geometry.pageWidth).toBeLessThanOrEqual(geometry.viewport + 1);
      // More room between the heading and the show-all button above it.
      const more = await page.getByTestId("landing-more").boundingBox();
      const heading = await page
        .getByRole("heading", { name: "Mitä haluat tehdä?" })
        .boundingBox();
      if (!more || !heading) throw new Error("heading or more missing");
      expect(heading.y - (more.y + more.height)).toBeGreaterThan(8);
      await settled(page);
      const audit = await new AxeBuilder({ page })
        .include('[data-testid="new-conversation-start"]')
        .include(".ah-composer")
        .analyze();
      expect(audit.violations).toEqual([]);
      await capture(page, testInfo, `new-start-${width}-${theme}`);
    });
  }
}

test("@lab new conversation start page holds its field at 1280 and 900 px", async ({
  page,
}) => {
  const { id } = await signIn(page, 1280, "light");
  for (const width of [1280, 900]) {
    for (const theme of ["light", "dark"] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await openNew(page, id("aurinkokello"));
      await expect(page.getByTestId("new-conversation-start")).toBeVisible();
      await page.evaluate((t) => {
        document.documentElement.dataset.theme = t;
      }, theme);
      const layout = await page.evaluate(() => {
        const rect = (selector: string) => {
          const element = document.querySelector(selector);
          if (!element) throw new Error(`missing ${selector}`);
          return element.getBoundingClientRect();
        };
        const stream = rect('[data-testid="conversation-stream"]');
        const start = rect('[data-testid="new-conversation-start"]');
        const place = rect('[data-testid="place"]');
        const field = rect('[data-testid="message-input"]');
        return {
          inStream: start.top >= stream.top - 1,
          abovePlace: stream.bottom <= place.top + 1,
          fieldVisible: field.top >= 0 && field.bottom <= innerHeight,
          fits: document.documentElement.scrollWidth <= innerWidth + 1,
        };
      });
      expect(layout).toEqual({
        inStream: true,
        abovePlace: true,
        fieldVisible: true,
        fits: true,
      });
    }
  }
});

test("@lab new conversation start page edits goals, asks before adding and folds while writing", async ({
  page,
}) => {
  const { id } = await signIn(page, 1440, "light");
  await openNew(page, id("aurinkokello"));
  const field = page.getByTestId("message-input");
  const sent: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      /\/(send|steer|follow_up)$/.test(new URL(request.url()).pathname)
    )
      sent.push(request.url());
  });

  // Switching workspace with typed text swaps the page, keeps the text and
  // does not move the field; the workspace without a page shows nothing.
  await field.fill("Oma teksti.");
  await expect(page.getByTestId("new-start-line")).toBeVisible();
  const beforeSwitch = await field.boundingBox();
  await page.getByTestId(`place-${id("muistiinpanot")}`).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${id("muistiinpanot")}\\?conversation=new$`),
  );
  await expect(field).toHaveValue("Oma teksti.");
  await expect(page.getByTestId("new-conversation-start")).toHaveCount(0);
  await expect(page.getByTestId("new-start-line")).toHaveCount(0);
  await expect(page.getByTestId("landing")).toHaveCount(0);
  const switched = await field.boundingBox();
  expect(switched?.x).toBe(beforeSwitch?.x);
  expect(switched?.y).toBe(beforeSwitch?.y);
  expect(switched?.width).toBe(beforeSwitch?.width);
  expect(switched?.height).toBe(beforeSwitch?.height);
  // Changing back shows the chosen workspace's page folded behind the line.
  await page.getByTestId(`place-${id("aurinkokello")}`).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${id("aurinkokello")}\\?conversation=new$`),
  );
  await expect(field).toHaveValue("Oma teksti.");
  await expect(page.getByTestId("new-start-line")).toBeVisible();
  await expect(page.getByTestId("landing")).toHaveCount(0);
  await field.fill("");
  await expect(page.getByTestId("landing")).toBeVisible();
  expect(sent).toEqual([]);

  // A goal in an empty field prepares an editable draft and never sends.
  const firstGoal = page.getByTestId("starting-goal").first();
  await firstGoal.focus();
  await page.keyboard.press("Enter");
  await expect(field).toHaveValue("[kuvaile havainto]");
  await expect(page.getByTestId("goal-chip")).toBeVisible();
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((node: HTMLTextAreaElement) =>
      node.value.slice(node.selectionStart, node.selectionEnd),
    ),
  ).toBe("[kuvaile havainto]");
  await expect(page.getByTestId("new-start-line")).toBeVisible();
  await expect(page.getByTestId("landing")).toHaveCount(0);
  expect(sent).toEqual([]);

  // Emptying the field (here removing the chosen goal and its text) brings
  // the page back.
  await page.getByTestId("goal-chip-remove").click();
  await field.fill("");
  await expect(page.getByTestId("landing")).toBeVisible();
  await expect(page.getByTestId("new-start-line")).toHaveCount(0);

  // With own text, the person decides before anything is added.
  await field.fill("Oma muistiinpano.");
  await expect(page.getByTestId("new-start-line")).toBeVisible();
  const line = page.getByTestId("new-start-line");
  await line.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("landing")).toBeVisible();
  await page.getByTestId("starting-goal").nth(1).click();
  await expect(page.getByTestId("new-start-confirm")).toBeVisible();
  expect(await field.inputValue()).toBe("Oma muistiinpano.");
  await expect(page.getByTestId("new-start-confirm-text")).toContainText(
    "Lue repon ohjeet",
  );
  // Typing closes the question without adding anything.
  await field.focus();
  await page.keyboard.type("X");
  await expect(page.getByTestId("new-start-confirm")).toHaveCount(0);
  expect(await field.inputValue()).toBe("Oma muistiinpano.X");
  await field.fill("Oma muistiinpano.");
  await page.getByTestId("new-start-line").click();
  await page.getByTestId("starting-goal").nth(1).click();
  await expect(page.getByTestId("new-start-confirm")).toBeVisible();
  await page.getByTestId("new-start-append").focus();
  await page.keyboard.press("Enter");
  const appended =
    "Oma muistiinpano.\n\nLue repon ohjeet ja kerro lyhyesti, mitä Aurinkopolku tekee. Näytä tärkeimmät hakemistot ja mistä testit ajetaan. Älä muuta tiedostoja.";
  await expect(field).toHaveValue(appended);
  await expect(field).toBeFocused();
  expect(sent).toEqual([]);
});

test("@lab immediate goal in a new conversation waits to be edited and sent", async ({
  page,
}) => {
  const { id } = await signIn(page, 1440, "light");
  await page.route("**/workspaces/start_page?*", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.start_page?.goals?.length) {
      body.start_page.goals = [
        {
          title: "Heti valmis",
          guide: "none",
          prompt: "Tee heti.",
          start: "immediate",
        },
      ];
    }
    await route.fulfill({ response, json: body });
  });
  await openNew(page, id("aurinkokello"));
  const field = page.getByTestId("message-input");
  const sent: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      /\/(send|steer|follow_up)$/.test(new URL(request.url()).pathname)
    )
      sent.push(request.url());
  });
  await page.getByTestId("starting-goal").first().click();
  await expect(field).toHaveValue("Tee heti.\n\n");
  await page.waitForTimeout(150);
  expect(sent).toEqual([]);
  await expect(page).toHaveURL(/conversation=new$/);
  // The same edit goes out only when the person sends it.
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/v1/conversations",
  );
  await field.press("Enter");
  await created;
  await expect(page).toHaveURL(/conversation=pi/);
});

test("@lab a start-page goal keeps its name and model for the conversation", async ({
  page,
}) => {
  const { id } = await signIn(page, 1440, "light");
  await page.route("**/workspaces/start_page?*", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.start_page?.goals?.length) {
      body.start_page.goals = [
        {
          title: "Tee suunnitelma",
          guide: "none",
          prompt: "Tee suunnitelma.",
          name: "Oma nimi",
          model: "openai-codex/gpt-6-luna",
          thinking: "low",
        },
      ];
    }
    await route.fulfill({ response, json: body });
  });
  await openNew(page, id("aurinkokello"));
  const field = page.getByTestId("message-input");
  await page.getByTestId("starting-goal").first().click();
  await expect(field).toHaveValue("Tee suunnitelma.\n\n");
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/v1/conversations",
  );
  await field.press("Enter");
  expect((await created).postDataJSON()).toMatchObject({
    goal_model: "openai-codex/gpt-6-luna",
    thinking: "low",
    name: "Oma nimi",
  });
  await expect(page).toHaveURL(/conversation=pi/);
});

test("@lab short windows and a long start page scroll inside the area and keep the field", async ({
  page,
}) => {
  const { id } = await signIn(page, 1440, "dark");
  const longText = Array.from(
    { length: 8 },
    (_, i) => `Pitkä kappale ${i + 1} kertoo työtilan tavasta tehdä töitä.`,
  ).join("\n\n");
  await page.route("**/workspaces/start_page?*", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.start_page?.goals?.length) {
      body.start_page.body = `${body.start_page.body}\n\n${longText}`;
      const goals = body.start_page.goals;
      const more = Array.from({ length: 8 }, (_, i) => ({
        ...goals[i % goals.length],
        title: `Tavoite ${i + 1}`,
      }));
      body.start_page.goals = more;
    }
    await route.fulfill({ response, json: body });
  });
  for (const [width, height] of [
    [1440, 470],
    [1440, 900],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await openNew(page, id("aurinkokello"));
    const before = await fieldTop(page);
    if (height === 470) {
      const line = page.getByTestId("new-start-line");
      await expect(line).toHaveAttribute("aria-expanded", "false");
      await line.click();
      await expect(line).toHaveAttribute("aria-expanded", "true");
      expect(await fieldTop(page)).toBe(before);
    }
    await expect(page.getByTestId("landing-title")).toBeVisible();
    await expect(page.getByTestId("starting-goal")).toHaveCount(8);
    const stream = page.getByTestId("conversation-stream");
    await expect(stream).toHaveAttribute("data-start-more-below", "");
    await expect(stream).toHaveCSS("mask-image", /linear-gradient/);
    const scroll = await page.evaluate(() => {
      const rect = (selector: string) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error(`missing ${selector}`);
        return element.getBoundingClientRect();
      };
      const stream = document.querySelector(
        '[data-testid="conversation-stream"]',
      );
      if (!(stream instanceof HTMLElement)) throw new Error("missing stream");
      const field = rect('[data-testid="message-input"]');
      const start = rect('[data-testid="new-conversation-start"]');
      const streamBox = stream.getBoundingClientRect();
      const scrolls = stream.scrollHeight > stream.clientHeight;
      return {
        scrolls,
        topAtStart: start.top >= streamBox.top - 1,
        fieldVisible: field.top >= 0 && field.bottom <= innerHeight,
      };
    });
    expect(scroll.scrolls).toBe(true);
    expect(scroll.topAtStart).toBe(true);
    expect(scroll.fieldVisible).toBe(true);
    await stream.hover({ position: { x: 8, y: 80 } });
    await page.mouse.wheel(0, 4000);
    await expect
      .poll(() =>
        stream.evaluate(
          (el) => el.scrollHeight - el.clientHeight - el.scrollTop,
        ),
      )
      .toBeLessThanOrEqual(1);
    await expect(stream).not.toHaveAttribute("data-start-more-below");
    await expect(stream).toHaveCSS("mask-image", "none");
    expect(await fieldTop(page)).toBe(before);
  }
});

test("@lab a slow or failed start page read leaves writing and sending free", async ({
  page,
}) => {
  const { id } = await signIn(page, 1440, "light");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requested = false;
  await page.route("**/workspaces/start_page?*", async (route) => {
    requested = true;
    await gate;
    await route.continue().catch(() => undefined);
  });
  const open = openNew(page, id("aurinkokello"));
  await open;
  await expect.poll(() => requested).toBe(true);
  const field = page.getByTestId("message-input");
  await expect(field).toBeEnabled();
  await expect(page.getByTestId("new-conversation-start")).toHaveCount(0);
  await field.fill("Kirjoitan ennen kuin sivu ehtii.");
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/v1/conversations",
  );
  await field.press("Enter");
  await created;
  release();
  await expect(page).toHaveURL(/conversation=pi/);
  await page.unroute("**/workspaces/start_page?*");

  // A failed read offers a retry and still leaves the field usable.
  let failures = 0;
  await page.route("**/workspaces/start_page?*", async (route) => {
    if (failures++ === 0) await route.fulfill({ status: 503, body: "" });
    else await route.continue();
  });
  await openNew(page, id("aurinkokello"));
  await expect(page.getByTestId("new-start-error")).toBeVisible();
  await expect(page.getByTestId("new-start-retry")).toBeVisible();
  const failedField = page.getByTestId("message-input");
  await expect(failedField).toBeEnabled();
  await failedField.fill("Silti kirjoitan");
  await expect(failedField).toHaveValue("Silti kirjoitan");
  await failedField.fill("");
  await page.getByTestId("new-start-retry").click();
  await expect(page.getByTestId("landing-title")).toBeVisible();
});

async function expectDraftToolsFit(page: Page, buttons: number) {
  const tools = page.locator(".ncp-draft-tools");
  const quick = tools.locator(".ncp-five .ncp-go:visible");
  await expect(quick).toHaveCount(buttons);
  expect(
    await tools.evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBeLessThanOrEqual(1);
  // Check hit targets without Playwright scrolling any of them into view.
  await expect
    .poll(() =>
      quick.evaluateAll((elements) =>
        elements
          .filter((button) => {
            const { top, right, bottom, left, width, height } =
              button.getBoundingClientRect();
            const hit = document.elementFromPoint(
              left + width / 2,
              top + height / 2,
            );
            return (
              top < 0 ||
              left < 0 ||
              bottom > innerHeight ||
              right > innerWidth ||
              !button.contains(hit)
            );
          })
          .map((button) => button.getAttribute("data-testid")),
      ),
    )
    .toEqual([]);
  await expect(page.getByTestId("message-input")).toBeInViewport({ ratio: 1 });
}

for (const count of [1, 3, 8]) {
  test(`@lab workspace buttons fit with six goals and ${count} workspaces`, async ({
    page,
  }, testInfo) => {
    const { id } = await signIn(page, 1440, "light");
    const selected = id("aurinkokello");
    const second = id("kotisivu");
    const ids = [
      selected,
      second,
      id("muistiinpanot"),
      ...Array.from({ length: 5 }, (_, i) => `ws_fictional_${i}`),
    ].slice(0, count);
    await page.route("**/api/v1/snapshot", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      const example = body.workspaces.find(
        (w: Workspace) => w.workspace_id === selected,
      );
      body.workspaces = ids.map((workspace_id, i) => ({
        ...(body.workspaces.find(
          (w: Workspace) => w.workspace_id === workspace_id,
        ) ?? example),
        workspace_id,
        // These are established workspaces, not recent clones. The lab's
        // directory birth time would also mark copies of this row as new.
        directory_created_at: undefined,
        name:
          i < 3
            ? body.workspaces.find(
                (w: Workspace) => w.workspace_id === workspace_id,
              ).name
            : `project-${i}`,
        display_name:
          i === 0
            ? "Aurinkokello"
            : `Experimental Observatory Design Workshop ${i}`,
      }));
      await route.fulfill({ response, json: body });
    });
    await page.route(
      "**/api/v1/account/workspace-quick-choices",
      async (route) => {
        await route.fulfill({
          json: {
            schema_version: 1,
            list: ids.slice(0, 5),
            answered: [],
            quick: ids.slice(0, 5),
            default: selected,
            offer: null,
            usage: {},
          },
        });
      },
    );
    if (count === 8) {
      await page.addInitScript(() => {
        const viewport = new EventTarget();
        Object.assign(viewport, { height: 844, offsetTop: 0, scale: 1 });
        Object.defineProperty(window, "visualViewport", { value: viewport });
      });
    }
    await openNew(page, selected);
    const sizes = [
      [1280, 640],
      [1280, 800],
      [1440, 900],
      [900, 700],
      [390, 844],
    ];
    if (count === 8) sizes.push([1632, 700]);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await expect(page.getByTestId("starting-goal")).toHaveCount(6);
      if (process.env.OH_VISUAL_CAPTURE === "1") {
        for (const theme of ["light", "dark"] as const) {
          await page.emulateMedia({ colorScheme: theme });
          await page.evaluate((t) => {
            document.documentElement.dataset.theme = t;
          }, theme);
          await settled(page);
          await capture(page, testInfo, `${width}x${height}-${count}-${theme}`);
        }
      }
      if (count === 1) {
        await expect(page.getByTestId("place")).toHaveCount(0);
        await expect(page.getByTestId("message-input")).toBeInViewport({
          ratio: 1,
        });
      } else {
        await expectDraftToolsFit(page, Math.min(5, count) + 1);
      }
      if (width === 1632) {
        // Both lines of text in the second row must be above the fade.
        const edge = await page
          .getByTestId("conversation-stream")
          .evaluate((el) => {
            const fade = Number.parseFloat(
              getComputedStyle(el).getPropertyValue("--ah-s5"),
            );
            return el.getBoundingClientRect().bottom - fade;
          });
        for (const goal of (
          await page.getByTestId("starting-goal").all()
        ).slice(2, 4)) {
          const description = await goal.locator("span").boundingBox();
          expect(
            description && description.y + description.height,
          ).toBeLessThanOrEqual(edge + 1);
        }
      }
    }
    if (count === 8) {
      await page.setViewportSize({ width: 1280, height: 640 });
      // The product tokens use px, so scale them as well as root-relative text.
      await page.evaluate(() => {
        const root = document.documentElement;
        const sizes = ["h1", "h2", "title", "body", "ui", "meta", "code"];
        const style = getComputedStyle(root);
        const doubled = sizes.map((name) => {
          const token = `--ah-size-${name}`;
          return [
            token,
            `${2 * Number.parseFloat(style.getPropertyValue(token))}px`,
          ];
        });
        root.style.fontSize = "200%";
        for (const [token, value] of doubled)
          root.style.setProperty(token, value);
      });
      if (process.env.OH_VISUAL_CAPTURE === "1") {
        for (const theme of ["light", "dark"] as const) {
          await page.emulateMedia({ colorScheme: theme });
          await page.evaluate((t) => {
            document.documentElement.dataset.theme = t;
          }, theme);
          await capture(page, testInfo, `1280x640-${count}-${theme}-text200`);
        }
      }
      await expectDraftToolsFit(page, 2);
      await expect(page.getByTestId("new-start-line")).toHaveAttribute(
        "aria-expanded",
        "false",
      );

      await page.setViewportSize({ width: 390, height: 844 });
      await openNew(page, selected); // Drop the text scale override.
      const field = page.getByTestId("message-input");
      await field.focus();
      await page.evaluate(() => {
        const viewport = window.visualViewport;
        if (!viewport) throw new Error("missing visual viewport");
        Object.assign(viewport, { height: 440, offsetTop: 30 });
        viewport.dispatchEvent(new Event("resize"));
      });
      await expectDraftToolsFit(page, 2);
      expect(
        await field.evaluate((el) => el.getBoundingClientRect().bottom),
      ).toBeLessThanOrEqual(470);
      const before = await fieldTop(page);
      await expect(page.getByTestId("new-start-line")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await field.fill("X");
      expect(await fieldTop(page)).toBe(before);
      await expect(page.getByTestId("place-more")).toHaveAccessibleName(/7/);
      await page.getByTestId("place-more").click();
      const picker = page.getByRole("dialog");
      await expect
        .poll(async () => {
          const box = await picker.boundingBox();
          return !!box && box.y >= 30 && box.y + box.height <= 470;
        })
        .toBe(true);
      await capture(page, testInfo, "390x844-8-keyboard-others");
      const other = page.getByRole("option", {
        name: /Experimental Observatory Design Workshop 1/,
      });
      await other.click();
      await expect(page.getByTestId(`place-${second}`)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(field).toHaveValue("X");
      expect(await fieldTop(page)).toBe(before);
      await field.fill("");

      const { csrf } = await (await page.request.get("/auth/session")).json();
      const preference = await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": csrf,
        },
        data: { language: "ja" },
      });
      expect(preference.ok()).toBe(true);
      await page.setViewportSize({ width: 900, height: 700 });
      await openNew(page, selected);
      await expect(page.locator("html")).toHaveAttribute("lang", "ja");
      await expect(field).toHaveValue("");
      const beforeJapaneseSwitch = await fieldTop(page);
      await page.getByTestId(`place-${second}`).click();
      await expect(page.getByTestId("ncp-undo-place")).toBeInViewport({
        ratio: 1,
      });
      const heading = await page.locator(".ncp-heading").evaluate((el) => {
        const label = el.querySelector(".ncp-lead");
        const name = el.querySelector("h2")?.getBoundingClientRect();
        if (!label || !name) throw new Error("missing heading");
        const lead = label.getBoundingClientRect();
        return {
          centering: Math.abs(
            lead.top + lead.height / 2 - name.top - name.height / 2,
          ),
          labelFits: label.scrollWidth <= label.clientWidth + 1,
        };
      });
      expect(heading.centering).toBeLessThanOrEqual(1);
      expect(heading.labelFits).toBe(true);
      await expect(field).toHaveValue("");
      expect(await fieldTop(page)).toBe(beforeJapaneseSwitch);
      await capture(page, testInfo, "900x700-8-ja-long-name");
    }
  });
}
