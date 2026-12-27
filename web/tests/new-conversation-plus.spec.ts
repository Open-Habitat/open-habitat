import { hostOrigin } from "../test-ports.mjs";
import { headerAction, prepareHeaderAction } from "./conversation-view";
import { expect, type Locator, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

type Choices = {
  schema_version: 1;
  list: string[] | null;
  answered: string[];
  quick: string[];
  default: string | null;
  offer: string | null;
  usage: Record<string, { days_used: number; last_used_days?: number }>;
};

async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

/** Three visible workspaces from the fixture, the first two in a saved list
 * and the third offered as newly common. */
async function quickChoices(page: Page) {
  const snapshot = (await (
    await page.request.get("/api/v1/snapshot")
  ).json()) as {
    workspaces: {
      workspace_id: string;
      name: string;
      display_name?: string;
      visibility?: string;
    }[];
  };
  const visible = snapshot.workspaces.filter(
    (w) => w.visibility === "visible" && !w.name.startsWith("."),
  );
  expect(visible.length).toBeGreaterThanOrEqual(3);
  const [one, two, three] = visible;
  let choices: Choices = {
    schema_version: 1,
    list: [one.workspace_id, two.workspace_id],
    answered: [],
    quick: [one.workspace_id, two.workspace_id],
    default: one.workspace_id,
    offer: three.workspace_id,
    usage: {
      [one.workspace_id]: { days_used: 9, last_used_days: 0 },
      [two.workspace_id]: { days_used: 4, last_used_days: 1 },
      [three.workspace_id]: { days_used: 3, last_used_days: 2 },
    },
  };
  const writes: unknown[] = [];
  await page.route(
    "**/api/v1/account/workspace-quick-choices",
    async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({ json: choices });
        return;
      }
      const change = route.request().postDataJSON() as {
        list?: string[] | null;
        offer?: { workspace_id: string; answer: "add" | "no" };
      };
      writes.push(change);
      if ("list" in change) {
        const list = change.list ?? null;
        choices = {
          ...choices,
          list,
          answered: list ? choices.answered : [],
          quick: list
            ? list.filter((id) => visible.some((w) => w.workspace_id === id))
            : [one.workspace_id, two.workspace_id],
          default: list ? (list[0] ?? null) : one.workspace_id,
          offer: list ? three.workspace_id : null,
        };
      } else if (change.offer) {
        choices = {
          ...choices,
          answered: [...choices.answered, change.offer.workspace_id],
          offer: null,
          quick:
            change.offer.answer === "add" &&
            choices.list &&
            choices.list.length < 5
              ? [...choices.list, change.offer.workspace_id]
              : choices.quick,
          list:
            change.offer.answer === "add" &&
            choices.list &&
            choices.list.length < 5
              ? [...choices.list, change.offer.workspace_id]
              : choices.list,
        };
      }
      await route.fulfill({ json: choices });
    },
  );
  return { visible, one, two, three, writes };
}

const captures = process.env.OH_COMPOSER_CAPTURE_DIR;
if (captures) {
  for (const locale of ["fi-FI", "en-US"]) {
    for (const width of [1440, 390]) {
      test.describe(`${locale} ${width}px`, () => {
        test.use({ locale, viewport: { width, height: 900 } });
        test("@composer-capture the new field", async ({ page }) => {
          await signIn(page);
          await quickChoices(page);
          await page.reload();
          await page
            .getByTestId(
              width === 390
                ? "new-conversation-plus-phone"
                : "new-conversation-plus",
            )
            .click();
          await expect(page.getByTestId("place")).toBeVisible();
          await expect(page.locator("html")).toHaveAttribute(
            "lang",
            locale === "fi-FI" ? "fi" : "en-US",
          );
          await page
            .getByTestId("message-input")
            .fill(
              locale === "fi-FI"
                ? "Muistiinpanoja majakalta"
                : "Notes from the lighthouse",
            );
          await expect(page.getByTestId("send")).toBeEnabled();
          await page.screenshot({
            path: `${captures}/composer-${locale}-${width}.png`,
          });
        });
      });
    }
  }
}

for (const action of ["plus", "Alt+N", "rail", "archive", "Back"] as const) {
  test(`@composer-owner fast input belongs to the destination after ${action}`, async ({
    page,
  }) => {
    await signIn(page);
    const field = page.getByTestId("message-input");
    const create = async () => {
      await openWorkspacePage(page, "ordinary-dir");
      await startEmptyConversation(page);
      await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
      await expect(field).toBeEnabled();
      return page.url();
    };
    const id = (href: string) => new URL(href).searchParams.get("conversation");
    const seed = async (href: string, text: string) => {
      await field.fill(text);
      await field.press("Enter");
      await expect
        .poll(async () => {
          const response = await page.request.get(
            `/api/v1/conversations/${id(href)?.replace(/^pi:/, "")}/status`,
          );
          return (await response.json()).turn_settled?.state;
        })
        .toBe("settled");
    };
    const newConversation = action === "plus" || action === "Alt+N";
    const target = newConversation ? undefined : await create();
    if (target) await seed(target, "Read the tides");
    const origin = await create();
    await seed(origin, "Check the weather");
    const originId = id(origin)?.replace(/^pi:/, "");
    const targetId = target && id(target)?.replace(/^pi:/, "");
    expect(originId).toBeTruthy();
    if (!newConversation) expect(targetId).toBeTruthy();
    expect(originId).not.toBe(targetId);
    // The rail case also covers the shipped shell, without the experiment.
    if (action !== "rail") {
      await quickChoices(page);
      await page.goto(target ?? origin);
      await expect(page.getByTestId("new-conversation-plus")).toBeVisible();
      await expect(field).toBeEnabled();
      if (target) {
        await page
          .getByTestId(`agent-item-${id(origin)}`)
          .getByTestId("agent-link")
          .click();
      }
    }
    await expect(page).toHaveURL(origin);
    await expect(field).toBeEnabled();
    if (action === "archive") {
      // A shipped Taskfleet with no helpers doesn't need a confirmation.
      expect(
        (await page.request.get("/fixture/taskfleet?status=empty")).status(),
      ).toBe(204);
      await expect(
        page
          .getByTestId("rail-yours")
          .locator(`[data-testid="agent-link"]:not([href*="${originId}"])`)
          .first(),
      ).toHaveAttribute("href", new RegExp(String(targetId)));
      await prepareHeaderAction(page);
      await expect(headerAction(page, "archive")).toBeEnabled();
    }
    // Match the common case of pressing the shortcut or Back while writing.
    if (action === "Alt+N" || action === "Back") await field.focus();
    const oldInput = await field.evaluateHandle((input) => input);
    const checkDeparture = await page.evaluateHandle((input) => {
      let editable: boolean | undefined;
      const address = location.href;
      const check = () => {
        if (location.href === address) return;
        // Observe after the navigation event and React's discrete commits,
        // but before a later render task can hide a retained old field.
        queueMicrotask(() =>
          queueMicrotask(() => {
            editable ??=
              input.isConnected &&
              !(input as HTMLTextAreaElement).disabled &&
              !input.closest("[inert]");
          }),
        );
      };
      const push = history.pushState.bind(history);
      history.pushState = (...args) => {
        push(...args);
        check();
      };
      addEventListener("popstate", check, { once: true });
      return () => editable;
    }, oldInput);
    const courier = "Notes from the lighthouse";
    const posts: { path: string; body: string | null }[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (
        request.method() === "POST" &&
        /\/conversations(?:\/[^/]+\/send)?$/.test(path)
      )
        posts.push({ path, body: request.postData() });
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 350,
      downloadThroughput: 200_000,
      uploadThroughput: 100_000,
    });
    if (action === "plus")
      await page.getByTestId("new-conversation-plus").click();
    else if (action === "Alt+N") await page.keyboard.press("Alt+n");
    else if (action === "rail")
      await page
        .getByTestId(`agent-item-pi:${targetId}`)
        .getByTestId("agent-link")
        .click();
    else if (action === "archive") await headerAction(page, "archive").click();
    else {
      // Await the history traversal, not the destination React render.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            addEventListener("popstate", () => resolve(), { once: true });
            history.back();
          }),
      );
    }

    // As with clicking the field and pasting, target the editable field that
    // exists now, not a locator waiting for the destination to mount.
    const editedOldField = await page.evaluate(
      ({ oldInput, newConversation }) => {
        const input = document.querySelector<HTMLTextAreaElement>(
          '[data-testid="message-input"]:enabled',
        );
        if (!input?.getClientRects().length) return false;
        // + and Alt+N are commands to start writing; they focus the new field.
        // A rail link can retain its own focus, so aim to paste into the field.
        if (!newConversation) input.focus();
        return input === oldInput;
      },
      { oldInput, newConversation },
    );
    await page.keyboard.insertText(courier);
    await page.keyboard.press("Enter");
    expect(
      editedOldField,
      "the departed composer was still editable at paste",
    ).toBe(false);
    expect(
      await checkDeparture.evaluate((check) => check()),
      "the departed composer survived the navigation event",
    ).toBe(false);
    const destination = newConversation
      ? "/api/v1/conversations"
      : `/api/v1/conversations/${targetId}/send`;
    await expect.poll(() => posts[0]?.path).toBe(destination);
    if (newConversation) {
      await expect(
        page.getByTestId("user-content").filter({ hasText: courier }),
      ).toBeVisible();
    } else expect(posts[0].body).toContain(courier);
    expect(posts.map((post) => post.path)).not.toContain(
      `/api/v1/conversations/${originId}/send`,
    );
  });
}

test("@composer-owner typing continues after a place button or a complete # name", async ({
  page,
}) => {
  await signIn(page);
  const { one, two } = await quickChoices(page);
  await page.reload();
  await page.getByTestId("new-conversation-plus").click();
  const field = page.getByTestId("message-input");
  await field.fill("First line. ");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await page.keyboard.insertText("Second line.");
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${two.workspace_id}\\?conversation=new$`),
  );
  await expect(field).toHaveValue("First line. Second line.");

  await field.fill(`#${one.name} `);
  await page.keyboard.insertText("A new note.");
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(field).toHaveValue("A new note.");
});

test("@new-conversation-plus opens an empty field, carries the text when the place changes and creates only on send", async ({
  page,
}) => {
  await signIn(page);
  const { one, two } = await quickChoices(page);
  let creates = 0;
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().endsWith("/api/v1/conversations")
    )
      creates += 1;
  });
  await page.reload();
  const plus = page.getByTestId("new-conversation-plus");
  await expect(plus).toBeVisible();
  await plus.click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("place")).toBeVisible();
  await expect(page.getByTestId("place")).toContainText(
    one.display_name ?? one.name,
  );
  await expect(page.getByTestId("place")).not.toContainText("Oletuksesi");
  await expect(page.getByTestId("place")).toContainText(
    `Oletus ${one.display_name ?? one.name}, kun mikään työtila ei ole auki`,
  );
  await expect(page.getByTestId("message-input")).toHaveAttribute(
    "placeholder",
    `Kirjoita agentille, ${one.display_name ?? one.name}`,
  );
  await expect(page.getByTestId("explain-strip")).toHaveCount(0);
  await expect(page.getByTestId("start-here")).toHaveCount(0);
  // The empty conversation is not a row or a number before the first send.
  await expect(page.getByTestId("rail-yours")).not.toContainText(
    "Uusi keskustelu",
  );
  await expect(page.getByTestId("rail-yours-count")).toHaveCount(0);
  await expect(page.locator(".ah-workspace-list .ah-rail-count")).toHaveCount(
    0,
  );
  await expect(page.getByTestId("message-input")).toBeEnabled();
  expect(creates).toBe(0);
  const text = "Paljonko sähkö maksoi marraskuussa?";
  await page.getByTestId("message-input").fill(text);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${two.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toHaveValue(text);
  expect(creates).toBe(0);
  // Leaving the page keeps the draft; the plus finds it again.
  await page.goto("/workspaces");
  await expect(page.getByTestId("new-conversation-plus")).toHaveAttribute(
    "data-unsent",
    "true",
  );
  await page.getByTestId("new-conversation-plus").click();
  await expect(page.getByTestId("message-input")).toHaveValue(text);
  await expect(page.getByTestId("ncp-start-blank")).toBeVisible();
  // A whole name and a space is a place too; the text clears and no
  // creation runs before the person sends.
  await page.getByTestId("ncp-start-blank").click();
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await page.getByTestId("message-input").fill(`#${one.name} `);
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toHaveValue("");
  expect(creates).toBe(0);
  await page.getByTestId("message-input").fill(text);
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      request.url().endsWith("/api/v1/conversations"),
  );
  await page.getByTestId("message-input").press("Enter");
  await created;
  expect(creates).toBeGreaterThan(0);
});

async function expectWorkspaceFocus(target: Locator, backdrop: string) {
  await expect(target).toHaveCSS("outline-style", "solid");
  await expect(target).toHaveCSS("outline-width", "2px");
  await expect(target).toHaveCSS("outline-offset", "1px");
  const contrast = await target.evaluate((node, surface) => {
    const style = getComputedStyle(node);
    const luminance = (rgb: number[]) =>
      rgb.reduce((sum, channel, index) => {
        const s = channel / 255;
        const linear = s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        return sum + linear * [0.2126, 0.7152, 0.0722][index];
      }, 0);
    const rgb = style.outlineColor.match(/\d+/g)?.map(Number) ?? [];
    const hex = (token: string) => {
      const color = style.getPropertyValue(token).trim().slice(1);
      const channels = color.length === 3 ? color.replace(/./g, "$&$&") : color;
      return channels.match(/../g)?.map((c) => parseInt(c, 16)) ?? [];
    };
    const background = hex(surface);
    if (
      rgb.join() !== hex("--ah-composer-focus").join() ||
      background.length !== 3
    )
      return 0;
    const a = luminance(rgb);
    const b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }, backdrop);
  expect(contrast).toBeGreaterThanOrEqual(3);
}

for (const theme of ["light", "dark"]) {
  for (const width of [1440, 390]) {
    test.describe(`${theme} ${width}px`, () => {
      test.use({ viewport: { width, height: 900 } });
      test("@workspace-choice-focus distinguish the current workspace from the keyboard target", async ({
        page,
      }) => {
        await page.addInitScript(
          (theme) => localStorage.setItem("nah:theme", theme),
          theme,
        );
        await signIn(page);
        const { one, two } = await quickChoices(page);
        await page.reload();
        await page
          .getByTestId(
            width === 390
              ? "new-conversation-plus-phone"
              : "new-conversation-plus",
          )
          .click();
        const current = page.getByTestId(`place-${one.workspace_id}`);
        const next = page.getByTestId(`place-${two.workspace_id}`);
        await expect(current).toHaveAttribute("aria-pressed", "true");
        const capture = async (label: string) => {
          const dir = process.env.OH_WORKSPACE_FOCUS_CAPTURE_DIR;
          if (dir)
            await page.screenshot({
              path: `${dir}/${theme}-${width}-${label}.png`,
              animations: "disabled",
            });
        };
        const moreButton = page.getByTestId("place-more");
        const normal = await next.evaluate(
          (el) => getComputedStyle(el).backgroundColor,
        );
        await moreButton.hover();
        await expect(moreButton).not.toHaveCSS("background-color", normal);
        await capture("quick-hover");
        await current.focus();
        await page.keyboard.press("ArrowRight");
        await expect(next).toBeFocused();
        await expectWorkspaceFocus(next, "--ah-bg");
        await expect(moreButton).toHaveCSS("background-color", normal);
        await capture("quick-keyboard");
        await page.keyboard.press("ArrowLeft");
        await capture("quick-current");
        await moreButton.click();
        const more = page.getByRole("dialog");
        const rows = more.getByRole("option");
        const transparent = "rgba(0, 0, 0, 0)";
        await rows.nth(1).hover();
        await expect(rows.nth(1)).not.toHaveCSS(
          "background-color",
          transparent,
        );
        await capture("more-hover");
        await page.keyboard.press("Tab");
        await expect(rows.first()).toBeFocused();
        await expectWorkspaceFocus(rows.first(), "--ah-surface");
        await expect(rows.nth(1)).toHaveCSS("background-color", transparent);
        await capture("more-keyboard");
        const search = more.getByRole("textbox");
        await search.fill(one.display_name ?? one.name);
        const alreadyChosen = more.getByRole("option", { selected: true });
        await expect(alreadyChosen).toBeVisible();
        await page.keyboard.press("Tab");
        await expect(alreadyChosen).toBeFocused();
        await expectWorkspaceFocus(alreadyChosen, "--ah-surface");
        await capture("more-current");
        await page.keyboard.press("Escape");
        const field = page.getByTestId("message-input");
        await field.fill("#");
        const list = page.getByTestId("hash-list");
        const hash = list.getByRole("option");
        await expect(hash.first()).toHaveAttribute("aria-selected", "true");
        await expect(hash.first()).toHaveAttribute("data-current", "true");
        await expectWorkspaceFocus(hash.first(), "--ah-surface");
        await capture("hash-current");
        await hash.nth(1).hover();
        await expect(hash.nth(1)).toHaveAttribute("aria-selected", "true");
        await field.press("ArrowUp");
        await expect(hash.first()).toHaveAttribute("aria-selected", "true");
        // Force scrolling even with this fixture's short result list.
        const limit = await page.addStyleTag({
          content: ".ncp-hash { max-height: 100px !important; }",
        });
        await field.press("ArrowUp");
        await expect(hash.last()).toHaveAttribute("aria-selected", "true");
        await expect(hash.last()).toBeInViewport({ ratio: 1 });
        await limit.evaluate((style) => {
          style.parentNode?.removeChild(style);
        });
        await field.press("ArrowDown");
        await hash.first().hover();
        await field.press("ArrowDown");
        await expect(hash.nth(1)).toHaveAttribute("aria-selected", "true");
        await expectWorkspaceFocus(hash.nth(1), "--ah-surface");
        await expect(hash.nth(1)).not.toHaveCSS(
          "background-color",
          transparent,
        );
        await expect(hash.first()).toHaveAttribute("data-current", "true");
        await expect(hash.first()).toHaveCSS("outline-style", "none");
        await capture("hash-keyboard");
        await field.fill(`#${two.name.slice(0, 3)}`);
        await expect(hash).toHaveCount(1);
        await expect(hash.first()).toHaveAttribute("aria-selected", "true");
        await expectWorkspaceFocus(hash.first(), "--ah-surface");
        await field.press("Enter");
        await expect(next).toHaveAttribute("aria-pressed", "true");
        await capture("hash-chosen");
      });
    });
  }
}

test("@new-conversation-plus # chooses a workspace only at the start and edits the own list with undo", async ({
  page,
}) => {
  await signIn(page);
  const { one, two, three, writes } = await quickChoices(page);
  await page.reload();
  await expect(page.getByTestId("new-conversation-plus")).toBeVisible();
  await page.keyboard.press("Alt+N");
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("place")).toBeVisible();
  // Arrow keys move between the place buttons and Escape closes a dialog.
  await page.getByTestId(`place-${one.workspace_id}`).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId(`place-${two.workspace_id}`)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId(`place-${one.workspace_id}`)).toBeFocused();
  const five = await page.locator(".ncp-five").boundingBox();
  const place = await page.getByTestId("place").boundingBox();
  await page.getByTestId("place-more").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const more = await page.getByRole("dialog").boundingBox();
  expect(more).not.toBeNull();
  expect(five).not.toBeNull();
  expect(place).not.toBeNull();
  // The list opens where the buttons are, not across the window's middle.
  expect(Math.abs((more?.x ?? 0) - (place?.x ?? 0))).toBeLessThanOrEqual(1);
  expect((more?.y ?? 0) + (more?.height ?? 0)).toBeLessThanOrEqual(
    (five?.y ?? 0) + 1,
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  // # at the start lists workspaces; Enter chooses one and removes the token.
  await page.getByTestId("message-input").fill("#ord");
  await page.getByTestId("hash-list").waitFor();
  await expect(page.getByTestId("hash-list")).toContainText("ordinary-dir");
  await page.getByTestId("message-input").press("Enter");
  const ordinary = (await (
    await page.request.get("/api/v1/snapshot")
  ).json()) as { workspaces: { workspace_id: string; name: string }[] };
  const ordinaryId = ordinary.workspaces.find(
    (w) => w.name === "ordinary-dir",
  )?.workspace_id;
  if (!ordinaryId) throw new Error("ordinary-dir missing from fixture");
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${ordinaryId}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toHaveValue("");
  // # elsewhere in the message is text and opens no list.
  await page.getByTestId("message-input").fill("Kirjoita #ord");
  await page.getByTestId("message-input").press("End");
  await expect(page.getByTestId("hash-list")).toHaveCount(0);
  // The offer of a newly common workspace is answered once.
  await page.getByTestId("place-offer-no").click();
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0]).toEqual({
    offer: { workspace_id: three.workspace_id, answer: "no" },
  });
  await expect(page.getByTestId("place-offer")).toHaveCount(0);
  // The list edits, says what changed and undoes it.
  await page.getByTestId("place-edit").click();
  await expect(page.getByRole("dialog")).toContainText("Omat napit");
  await page.getByTestId(`place-remove-${two.workspace_id}`).click();
  await expect.poll(() => writes.length).toBe(2);
  expect(writes[1]).toEqual({ list: [one.workspace_id] });
  await expect(page.getByRole("dialog")).toContainText("otettiin pois");
  await page.getByTestId("ncp-undo-list").click();
  await expect.poll(() => writes.length).toBe(3);
  expect(writes[2]).toEqual({
    list: [one.workspace_id, two.workspace_id],
  });
  await page.getByTestId("ncp-done").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("@new-conversation-plus is reachable and usable on a phone's upper corner", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  const { one } = await quickChoices(page);
  await page.reload();
  const plus = page.getByTestId("new-conversation-plus-phone");
  await expect(plus).toBeVisible();
  await plus.click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("place")).toBeVisible();
  await expect(page.getByTestId("message-input")).toBeEnabled();
  await expect(page.getByTestId("navigation-badge")).toHaveCount(0);
  const box = await page.getByTestId("place").boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(300);
  await page.getByTestId("place-edit").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(150);
  const edit = await page.getByRole("dialog").boundingBox();
  expect(Math.round(edit?.x ?? 0)).toBe(8);
  expect(Math.round((edit?.x ?? 0) + (edit?.width ?? 0))).toBe(382);
  expect(Math.round((edit?.y ?? 0) + (edit?.height ?? 0))).toBe(836);
});

test("@shell-review changing place keeps the destination's unfinished draft a press away", async ({
  page,
}) => {
  await signIn(page);
  const { one, two } = await quickChoices(page);
  await page.reload();
  // Leave an unfinished draft in the second workspace, then open a new
  // draft explicitly in the first so the plus does not resume the second.
  await page.goto(`/workspaces/${two.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const field = page.getByTestId("message-input");
  const kept = "Toisen työtilan vanha viesti";
  await field.fill(kept);
  await page.goto(`/workspaces/${one.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const incoming = "Työtilan ensimmäiseen kirjoitettu viesti";
  await field.fill(incoming);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${two.workspace_id}\\?conversation=new$`),
  );
  await expect(field).toHaveValue(incoming);
  const line = page.getByTestId("ncp-kept-draft");
  await expect(line).toContainText("toinen kesken oleva viesti");
  await page.getByTestId("ncp-restore-kept").click();
  await expect(field).toHaveValue(kept);
  // The text that came along is kept too, so one press brings it back.
  await page.getByTestId("ncp-restore-kept").click();
  await expect(field).toHaveValue(incoming);
});

test("@shell-review a second collision keeps every put-aside draft", async ({
  page,
}) => {
  await signIn(page);
  const { one, two, three } = await quickChoices(page);
  await page.reload();
  const field = page.getByTestId("message-input");
  const beta = "Toisen työtilan vanha viesti";
  await page.goto(`/workspaces/${two.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  await field.fill(beta);
  await page.goto(`/workspaces/${one.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const alpha = "Työtilan ensimmäiseen kirjoitettu viesti";
  await field.fill(alpha);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(field).toHaveValue(alpha);
  await page.goto(`/workspaces/${three.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const gamma = "Kolmannen työtilan viesti";
  await field.fill(gamma);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(field).toHaveValue(gamma);
  const restore = page.getByTestId("ncp-restore-kept");
  const seen: string[] = [];
  for (let i = 0; i < 3; i++) {
    await restore.click();
    seen.push(await field.inputValue());
  }
  expect(seen).toEqual([beta, alpha, gamma]);
});

test("@shell-review a composer render during native input cannot erase the draft", async ({
  page,
}) => {
  await signIn(page);
  const { one, two } = await quickChoices(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 350,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await page.goto(`/workspaces/${one.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const field = page.getByTestId("message-input");
  // Put a real composer update between native input and React's delegated
  // bubble handler instead of racing a late response on the test machine.
  await field.evaluate((input) => {
    const palette = document.querySelector<HTMLButtonElement>(
      '[data-testid="command-palette"]',
    );
    if (!palette) throw new Error("The composer has no command palette");
    input.addEventListener("input", () => palette.click(), { once: true });
  });
  const text = "Muistiinpanoja majakalta";
  await field.fill(text);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${two.workspace_id}\\?conversation=new$`),
  );
  await expect(field).toHaveValue(text);
});

test("@shell-review reloading an unfinished new conversation keeps its composer", async ({
  page,
}) => {
  await signIn(page);
  const { one } = await quickChoices(page);
  await page.reload();
  await page.getByTestId("new-conversation-plus").click();
  const field = page.getByTestId("message-input");
  const text = "Keskeneräinen viesti ennen latausta";
  await field.fill(text);
  await page.reload();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("place")).toBeVisible();
  await expect(page.getByTestId("message-input")).toHaveValue(text);
});

test("@shell-review the plus finds a kept draft after the active one was sent", async ({
  page,
}) => {
  await signIn(page);
  const { one, two } = await quickChoices(page);
  await page.reload();
  const field = page.getByTestId("message-input");
  const beta = "Toisen työtilan vanha viesti";
  await page.goto(`/workspaces/${two.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  await field.fill(beta);
  await page.goto(`/workspaces/${one.workspace_id}`);
  await page.getByTestId("conversation-start").click();
  const alpha = "Lähetettävä viesti";
  await field.fill(alpha);
  await page.getByTestId(`place-${two.workspace_id}`).click();
  await expect(field).toHaveValue(alpha);
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      request.url().endsWith("/api/v1/conversations"),
  );
  await field.press("Enter");
  await created;
  await expect(page).toHaveURL(/conversation=pi/);
  await page.goto("/workspaces");
  await page.getByTestId("new-conversation-plus").click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${two.workspace_id}\\?conversation=new$`),
  );
  await expect(page.getByTestId("message-input")).toHaveValue(beta);
  await expect(page.getByTestId("ncp-start-blank")).toBeVisible();
});

test("@shell-review the plus starts another empty conversation after this tab made one", async ({
  page,
}) => {
  await signIn(page);
  const { one } = await quickChoices(page);
  await page.reload();
  const plus = page.getByTestId("new-conversation-plus");
  await plus.click();
  await expect(page.getByTestId("place")).toBeVisible();
  const field = page.getByTestId("message-input");
  await field.fill("Ensimmäinen viesti");
  const created = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      request.url().endsWith("/api/v1/conversations"),
  );
  await field.press("Enter");
  await created;
  await expect(page).toHaveURL(/conversation=(pi|%3Api)/);
  const made = page.url();
  await plus.click();
  await expect(page).toHaveURL(
    new RegExp(`/workspaces/${one.workspace_id}\\?conversation=new$`),
  );
  await expect(field).toHaveValue("");
  expect(page.url()).not.toBe(made);
});

test("@new-conversation-plus returns to the conversation it came from", async ({
  page,
}) => {
  await signIn(page);
  await quickChoices(page);
  const snapshot = (await (
    await page.request.get("/api/v1/snapshot")
  ).json()) as {
    workspaces: { workspace_id: string }[];
    agents: {
      agent_id: string;
      workspace_id: string;
      title: { display: string; source: string };
    }[];
  };
  const agent = snapshot.agents.find((a) =>
    snapshot.workspaces.some((w) => w.workspace_id === a.workspace_id),
  );
  expect(agent).toBeTruthy();
  if (!agent) return;
  await page.reload();
  await page.goto(
    `/workspaces/${agent.workspace_id}?conversation=${agent.agent_id}`,
  );
  await expect(page.getByTestId("conversation-stream")).toBeVisible();
  await page.getByTestId("new-conversation-plus").click();
  const back = page.getByTestId("new-shell-back");
  await expect(back).toBeVisible();
  const title =
    agent.title.source === "new_conversation"
      ? "Uusi keskustelu"
      : agent.title.display;
  await expect(back).toContainText(`Palaa: ${title}`);
  await back.getByRole("button").click();
  await expect(page).toHaveURL(
    new RegExp(
      `(/workspaces/${agent.workspace_id}\\?conversation=${agent.agent_id}|/agents/${agent.agent_id})$`,
    ),
  );
});
