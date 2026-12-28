import { mkdirSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { workerHostPort } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { createHostTest, expect, type Page } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

const test = createHostTest(false, {
  BROWSER_HOST_VIEWS: "1",
  BROWSER_HOST_VIEW_SHARES: "1",
  BROWSER_HOST_VIEW_LINKS: "1",
});
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
const app = `https://app.oh.localhost:${port}`;
test.use({
  baseURL: app,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
  locale: "en-US",
});
const offerId = "41414141-4444-4444-8444-414141414141";

async function signIn(page: Page, id: "42" | "43") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page
    .getByRole("link")
    .and(page.locator(`a[href*="code=${id}"]`))
    .click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function offerGuide(page: Page, kind: "view" | "file" = "view") {
  await page.request.get("/fixture/scenario?value=ready");
  await signIn(page, "42");
  const { csrf } = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": csrf,
  };
  for (const data of [
    { language: "en-US" },
    { experimental: { "agent-show": true } },
  ]) {
    const preference = await page.request.put("/api/v1/account/preferences", {
      headers,
      data,
    });
    expect(preference.ok(), await preference.text()).toBe(true);
  }
  expect(
    (
      await page.request.post("/api/v1/pi/models", {
        headers,
        data: {
          provider: "openai-codex",
          model: "gpt-6.1-sol",
          thinking: "high",
        },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/workspaces");
  await openWorkspacePage(page, "ordinary-dir");
  const target = await startEmptyConversation(page);
  await openedConversation(page);
  const url = kind === "view" ? "/fixture/view" : "/fixture/files";
  const res = await page.request.get(
    `${url}?target=${encodeURIComponent(target)}&set=single`,
  );
  expect(res.ok()).toBe(true);
  const item = await res.json();
  const id = kind === "view" ? item.view_id : item.offer_ids[0];
  const card = page
    .getByTestId(`${kind}-offer`)
    .and(
      page.locator(
        kind === "view" ? `[data-view-id="${id}"]` : `[data-offer-id="${id}"]`,
      ),
    );
  await expect(card).toBeVisible();
  const title = await card.getByTestId("offer-title").innerText();
  let prompt: string | undefined;
  await page.route("**/show-history", (route) => {
    const body = route.request().postDataJSON();
    expect(body.share_output).toBe(true);
    prompt ??= body.prompts.at(-1);
    return route.fulfill({
      json: {
        schema_version: 1,
        offers: body.prompts.includes(prompt)
          ? [{ id: offerId, target: "share-output", prompt, item_id: id }]
          : [],
      },
    });
  });
  await page.route("**/show-presence", (route) =>
    route.fulfill({ json: { schema_version: 1, offer: null } }),
  );
  await page
    .getByTestId("message-input")
    .fill("How do I share this with a colleague?");
  await page.getByTestId("send").click();
  const start = page.getByTestId("agent-guide-button");
  await expect(start).toBeVisible();
  await expect(page.getByTestId("send")).toHaveAttribute("data-mode", "send");
  return { card, start, title };
}

const stepNames = [
  "Open the sharing menu",
  "Selected people",
  "Choose a person",
  "Confirm sharing",
];
async function step(page: Page, n: number) {
  const pin = page.getByTestId("pin-box");
  await expect(pin).toHaveAccessibleName(stepNames[n - 1]);
  await expect(pin).toContainText(`Step ${n} of 4`);
  return pin;
}

async function besideMenu(
  page: Page,
  control: ReturnType<Page["getByTestId"]>,
) {
  await expect
    .poll(async () => {
      const note = await page.getByTestId("pin-box").boundingBox();
      const menu = await page.getByTestId("view-sharing-menu").boundingBox();
      const anchor = await control.boundingBox();
      if (!note || !menu || !anchor) return false;
      const mid = anchor.y + anchor.height / 2;
      return (
        (note.x + note.width <= menu.x || note.x >= menu.x + menu.width) &&
        note.y <= mid &&
        note.y + note.height >= mid
      );
    })
    .toBe(true);
}

async function confirmStep(page: Page) {
  const menu = page.getByTestId("view-sharing-menu");
  await page
    .locator('[aria-details][data-testid="view-sharing-level"]')
    .click();
  await step(page, 2);
  await menu.getByTestId("view-sharing-named").click();
  await step(page, 3);
  await menu.getByRole("checkbox", { name: /Bob Example/ }).check();
  await step(page, 4);
  return menu.getByTestId("view-sharing-save");
}

for (const width of [1440, 390]) {
  test(`@a11y share guide follows the ${width === 390 ? "phone preview" : "card"} and waits for confirmation (${width})`, async ({
    page,
    browser,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const other = await browser.newContext({
      baseURL: app,
      ignoreHTTPSErrors: true,
    });
    try {
      const reader = await other.newPage();
      await page.request.get("/fixture/scenario?value=ready");
      await signIn(reader, "43");
      await reader.goto("/shares");
      await expect(reader.getByTestId("received-share-row")).toHaveCount(0);
      const { card, start, title } = await offerGuide(
        page,
        width === 390 ? "file" : "view",
      );
      await page.evaluate(() => {
        document.body.dataset.guideFrames = "";
        new MutationObserver((changes) => {
          for (const change of changes)
            for (const node of change.addedNodes) {
              if (
                node instanceof HTMLElement &&
                node.dataset.testid === "closing-frame"
              )
                document.body.dataset.guideFrames +=
                  node.dataset.near === "true" ? "n" : "f";
            }
        }).observe(document.body, { childList: true });
      });
      const capture = async (name: string) => {
        const dir = process.env.OH_CAPTURE_DIR;
        if (!dir) return;
        mkdirSync(dir, { recursive: true });
        await expect(page.getByTestId("closing-frame")).toHaveCount(0);
        await page.screenshot({ path: join(dir, `${width}-${name}.png`) });
      };
      await start.click();
      // The guide is passive even if the output has scrolled out of view.
      await expect(start).toBeFocused();
      const show = page.getByTestId("agent-guide-show-step");
      await expect(show.or(page.getByTestId("pin-box"))).toBeVisible();
      if (await show.isVisible()) await show.click();
      await step(page, 1);
      if (width === 390) {
        await card.getByTestId("offer-open").click();
        await expect(
          card.getByTestId("view-sharing-level"),
        ).not.toHaveAttribute("aria-details", /.+/);
        await step(page, 1);
      }
      await capture("1-output");
      await page
        .locator('[aria-details][data-testid="view-sharing-level"]')
        .click();
      const menu = page.getByTestId("view-sharing-menu");
      await step(page, 2);
      if (width === 1440)
        await besideMenu(page, menu.getByTestId("view-sharing-named"));
      await capture("2-named");
      await menu.getByTestId("view-sharing-named").click();
      await step(page, 3);
      const search = menu.getByRole("textbox");
      await expect(search).toBeFocused();
      if (width === 1440) await besideMenu(page, search);
      const recipient = menu.getByText("Bob Example", { exact: true });
      await expect(recipient).toBeVisible();
      await expect
        .poll(async () => {
          const name = await recipient.boundingBox();
          const note = await page.getByTestId("pin-box").boundingBox();
          return (
            !!name &&
            !!note &&
            (note.y + note.height <= name.y ||
              note.y >= name.y + name.height ||
              note.x + note.width <= name.x ||
              note.x >= name.x + name.width)
          );
        })
        .toBe(true);
      await capture("3-choose");
      const person = menu.getByRole("checkbox", { name: /Bob Example/ });
      await person.check();
      const pin = await step(page, 4);
      await expect(pin).toContainText(
        `Bob Example will see “${title}” when you press Share.`,
      );
      await expect(pin).toContainText("New versions too.");
      await expect(page.locator("body")).toHaveAttribute(
        "data-guide-frames",
        "nnn",
      );
      await capture("4-confirm");
      await person.uncheck();
      await step(page, 3);
      await person.check();
      await step(page, 4);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-testid="view-sharing-menu"]')
            .analyze()
        ).violations,
      ).toEqual([]);
      let release!: () => void;
      const wait = new Promise<void>((ready) => {
        release = ready;
      });
      let writes = 0;
      await page.route("**/api/v1/view-shares", async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        writes++;
        await wait;
        await route.continue();
      });
      await menu.getByTestId("view-sharing-save").click();
      try {
        await expect(
          menu.getByText(
            "Waiting for confirmation that the output was shared.",
          ),
        ).toBeVisible();
        await expect(page.getByTestId("agent-guide-done")).toHaveCount(0);
        await reader.reload();
        await expect(reader.getByTestId("received-share-row")).toHaveCount(0);
      } finally {
        release();
      }
      await expect(page.getByTestId("agent-guide-done")).toContainText(
        `Bob Example can now see “${title}”.`,
      );
      await expect(page.getByTestId("pin")).toHaveCount(0);
      expect(writes).toBe(1);
      await reader.reload();
      await expect(reader.getByTestId("received-share-row")).toContainText(
        title,
      );
      if (width === 390) {
        await expect(
          page.getByTestId("agent-guide-preview-result"),
        ).toBeVisible();
        await capture("5-confirmed");
        await page.getByTestId("slot-conversation").click();
      } else {
        await page.getByTestId("agent-guide-done").scrollIntoViewIfNeeded();
        await capture("5-confirmed");
      }
      await expect(card.getByTestId("share-follow")).toHaveAttribute(
        "data-share-state",
        "current",
      );
      await expect(card.getByTestId("share-follow")).toHaveAttribute(
        "data-share-updates",
        "following",
      );
      const offer = page.locator(
        '[data-testid="agent-show-offer"]:has([data-testid="agent-guide-done"])',
      );
      await offer.scrollIntoViewIfNeeded();
      await expect
        .poll(async () => {
          const title = await offer
            .locator(":scope > span")
            .first()
            .boundingBox();
          const result = await offer
            .getByTestId("agent-guide-done")
            .boundingBox();
          return !!title && !!result && result.y >= title.y + title.height - 1;
        })
        .toBe(true);
      await page.reload();
      await expect(start).toBeVisible();
      await expect(page.getByTestId("pin")).toHaveCount(0);
      await start.click();
      await expect(page.getByTestId("agent-guide-done")).toContainText(
        `Bob Example can already see “${title}”.`,
      );
    } finally {
      await other.close();
    }
  });
}

test("refusal stays a reason and a closed menu returns the guide to its trigger", async ({
  page,
  browser,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  const peer = await browser.newContext({
    baseURL: app,
    ignoreHTTPSErrors: true,
  });
  try {
    await signIn(await peer.newPage(), "43");
  } finally {
    await peer.close();
  }
  const { start } = await offerGuide(page);
  await start.click();
  await step(page, 1);
  await page
    .locator('[aria-details][data-testid="view-sharing-level"]')
    .click();
  await step(page, 2);
  // Clicking outside dismisses the menu; Escape instead stops the guide.
  await page.mouse.click(10, 10);
  await step(page, 1);
  const save = await confirmStep(page);
  await page.route("**/api/v1/view-shares", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 409,
          json: { error: { code: "view_share_person_unavailable" } },
        })
      : route.continue(),
  );
  await save.click();
  await expect(
    page.getByTestId("view-sharing-menu").getByRole("alert"),
  ).toContainText("A selected person is no longer available.");
  await expect(page.getByTestId("agent-guide-done")).toHaveCount(0);
  await expect(page.getByTestId("pin")).toHaveCount(0);
});

test("stopping while a manual share is pending does not reopen the guide", async ({
  page,
  browser,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  const peer = await browser.newContext({
    baseURL: app,
    ignoreHTTPSErrors: true,
  });
  try {
    await signIn(await peer.newPage(), "43");
  } finally {
    await peer.close();
  }
  const { start, card } = await offerGuide(page);
  await start.click();
  await step(page, 1);
  const save = await confirmStep(page);
  let release!: () => void;
  const wait = new Promise<void>((ready) => {
    release = ready;
  });
  let writes = 0;
  await page.route("**/api/v1/view-shares", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    writes++;
    await wait;
    await route.continue();
  });
  await save.click();
  try {
    await page
      .getByTestId("view-sharing-menu")
      .getByTestId("agent-guide-stop")
      .click();
  } finally {
    release();
  }
  await expect(card.getByTestId("view-shared-with")).toContainText(
    "Bob Example",
  );
  await expect(start).toBeEnabled();
  await expect(page.getByTestId("agent-guide-done")).toHaveCount(0);
  await expect(page.getByTestId("pin")).toHaveCount(0);
  expect(writes).toBe(1);
});

for (const reason of ["rule", "nobody"] as const) {
  test(`unavailable named sharing gives the reason: ${reason}`, async ({
    page,
  }) => {
    if (reason === "rule")
      await page.route("**/api/v1/view-shares", (route) =>
        route.fulfill({
          json: {
            schema_version: 1,
            named: false,
            owned: [],
            received: [],
            ended: [],
          },
        }),
      );
    else
      await page.route("**/api/v1/view-shares/people", (route) =>
        route.fulfill({ json: { schema_version: 1, people: [] } }),
      );
    const { start } = await offerGuide(page);
    await start.click();
    await expect(
      page.getByTestId("agent-show-offer").getByRole("status"),
    ).toContainText(
      reason === "rule"
        ? "This server doesn’t allow sharing outputs with selected people."
        : "There’s no one else on this server you can share the output with.",
    );
    await expect(page.getByTestId("pin")).toHaveCount(0);
  });
}

test("public access is described, but it does not finish a named-sharing guide", async ({
  page,
  browser,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  const peer = await browser.newContext({
    baseURL: app,
    ignoreHTTPSErrors: true,
  });
  try {
    await signIn(await peer.newPage(), "43");
  } finally {
    await peer.close();
  }
  const { start, card } = await offerGuide(page);
  await start.click();
  await step(page, 1);
  const trigger = card.getByTestId("view-sharing-level");
  await trigger.click();
  const menu = page.getByTestId("view-sharing-menu");
  await step(page, 2);
  await expect(
    menu.getByText(
      "If you choose public sharing, anyone with the link can see this output.",
    ),
  ).toBeVisible();
  await menu.getByTestId("view-sharing-public").click();
  await expect(trigger).toHaveAttribute("data-public", "true");
  const pin = await step(page, 1);
  await expect(pin).toContainText("Anyone with the link can see this output.");
  await expect(page.getByTestId("agent-guide-done")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("pin")).toHaveCount(0);
  await expect(trigger).toHaveAttribute("data-public", "true");
});
