import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page, Route } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { openFold, openWorkspacePage, workspaceId } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

async function open(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  // The click returns while the signed-in document is still loading. A route
  // or listener added then can miss every request of that document (seen
  // under gate load: creation's POST went out unheld), so wait for the app.
  await openWorkspacePage(page, "ordinary-dir");
  await expect(newButton(page)).toBeEnabled();
}

async function holdCreation(page: Page) {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let posts = 0;
  await page.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() === "POST") {
      ++posts;
      await held;
    }
    await route.continue();
  });
  return { release, posts: () => posts };
}

const newButton = (page: Page) => page.getByTestId("conversation-start");

test("@placeholder @a11y workspace + opens a stable first-message field before creation replies", async ({
  page,
}) => {
  await open(page);
  const create = await holdCreation(page);
  try {
    await newButton(page).click();
    await expect(page).toHaveURL(/conversation=new$/);
    expect(create.posts()).toBe(0);
    const frame = page.locator(".ah-conversation-frame");
    await expect(frame.getByRole("heading", { level: 1 })).toBeVisible();
    // No creation status text: the field is usable at once (Jari 16.10.2026).
    await expect(frame.getByTestId("creation-progress")).toHaveCount(0);
    await expect(page.getByTestId("message-input")).toBeEnabled();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const headerBefore = await frame.locator(".ah-agent-header").boundingBox();
    // The field itself must not move. Conversation controls such as the
    // background strip join the composer above the field once it opens.
    const fieldBefore = await frame.locator(".ah-cbox").boundingBox();
    await page.getByTestId("message-input").fill("ensimmäinen viesti");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    // The first message starts the creation; the field stays usable while
    // the reply is out.
    await expect.poll(() => create.posts()).toBe(1);
    await expect(page.getByTestId("message-input")).toBeEnabled();
    create.release();
    await expect(page).toHaveURL(/conversation=pi:/);
    await expect(page.getByTestId("message-input")).toBeEnabled();
    // The placeholder's elements are replaced by the conversation's own once
    // the snapshot names it; measure whichever is mounted when the box resolves.
    const settledBox = async (selector: string) => {
      const boxes: Awaited<ReturnType<Locator["boundingBox"]>>[] = [];
      await expect
        .poll(async () => {
          boxes.unshift(await frame.locator(selector).boundingBox());
          return boxes[0];
        })
        .not.toBeNull();
      return boxes[0];
    };
    const headerAfter = await settledBox(".ah-agent-header");
    const fieldAfter = await settledBox(".ah-cbox");
    if (!headerBefore || !headerAfter || !fieldBefore || !fieldAfter)
      throw new Error("Missing conversation layout");
    expect(Math.abs(headerBefore.y - headerAfter.y)).toBeLessThan(1);
    expect(Math.abs(fieldBefore.y - fieldAfter.y)).toBeLessThan(1);
    expect(create.posts()).toBe(1);
  } finally {
    create.release();
  }
});

test("@placeholder lost creation reply reconciles on reload without replay", async ({
  page,
}) => {
  await open(page);
  // Any successful snapshot read reconciles the creation, and the new
  // session's own event requests one. Hold the reads that start once the
  // session exists, so the uncertain view is observed before the reload read,
  // not before a racing live one.
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const holdSnapshots = async (route: Route) => {
    await held;
    await route.continue().catch(() => {});
  };
  let posts = 0;
  await page.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    ++posts;
    await page.route("**/api/v1/snapshot", holdSnapshots);
    await route.fetch(); // A real native session exists, but the browser loses its reply.
    await route.abort("failed");
  });
  await newButton(page).click();
  await expect(page).toHaveURL(/conversation=new$/);
  await page.getByTestId("message-input").fill("odottaa");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(
    page.getByRole("main").getByTestId("creation-problem"),
  ).toBeVisible();
  await expect(page).toHaveURL(/conversation=new$/);
  // Typing stays possible, but nothing can be sent to an unconfirmed creation.
  await expect(
    page.getByTestId("send").and(page.locator('[data-mode="send"]')),
  ).toBeDisabled();
  await page.unroute("**/api/v1/snapshot", holdSnapshots);
  await page.reload();
  release(); // Reads held on the previous document can no longer reconcile it.
  // The reconnect fix reconciles settled creation on a successful reload read:
  // the created conversation opens, never replaying the POST.
  await expect(page).not.toHaveURL(/conversation=new$/);
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(page.getByTestId("message-input")).toBeEnabled();
  expect(posts).toBe(1);
});

test("@placeholder completing creation does not steal navigation after leaving its field", async ({
  page,
}) => {
  await open(page);
  const create = await holdCreation(page);
  try {
    await newButton(page).click();
    await expect(page).toHaveURL(/conversation=new$/);
    await page.getByTestId("message-input").fill("lähden tästä");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect.poll(() => create.posts()).toBe(1);
    await page.locator(".ah-header-workspace").click();
    await expect(page).not.toHaveURL(/conversation=/);
    const completed = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/v1/conversations") &&
        r.request().method() === "POST",
    );
    create.release();
    await completed;
    await expect(newButton(page)).toBeEnabled();
    await expect(page).not.toHaveURL(/conversation=/);
  } finally {
    create.release();
  }
});

for (const entry of ["workspace", "sidebar", "workspaces"] as const) {
  test(`@placeholder refused live default: ${entry} + offers a model at the first message and creates once`, async ({
    page,
  }) => {
    // Keep the refusal recent relative to the browser's real clock. The
    // product deliberately stops acting on a week-old refusal.
    const models = JSON.parse(
      readFileSync(
        new URL("./fixtures/plus-live-models.json", import.meta.url),
        "utf8",
      ),
    );
    for (const model of models.models as { observed_at?: string }[]) {
      if (model.observed_at) model.observed_at = new Date().toISOString();
    }
    await page.route("**/api/v1/pi/models", async (route) => {
      expect(route.request().method()).toBe("GET"); // never rewrite the default
      await route.fulfill({ json: models });
    });
    await open(page);
    let plus: Locator;
    if (entry === "workspace") plus = newButton(page);
    else if (entry === "sidebar")
      plus = page.getByTestId("new-conversation-plus");
    else {
      const ordinary = await workspaceId(page, "ordinary-dir");
      await page.goto("/workspaces");
      await openFold(page, "spaces");
      plus = page.getByTestId(`workspace-start-${ordinary}`);
    }
    const create = await holdCreation(page);
    try {
      await expect(plus).toBeEnabled();
      await plus.click();
      await expect(page).toHaveURL(/conversation=new$/);
      expect(create.posts()).toBe(0);
      await page.getByTestId("message-input").fill("viesti mallilla");
      // The refused default cannot be sent; the field's model picker offers
      // another model, and closing it leaves the refusal in place.
      const send = page
        .getByTestId("send")
        .and(page.locator('[data-mode="send"]'));
      await expect(send).toBeDisabled();
      expect(create.posts()).toBe(0);
      const picker = page.getByTestId("composer-model-picker");
      const menu = page.getByTestId("quick-model-panel");
      await picker.click();
      await expect(menu).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(send).toBeDisabled();
      if (entry === "workspace") {
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
          [],
        );
      }
      await picker.click();
      await expect(menu).toBeVisible();
      await menu.getByTestId("quick-all").click();
      await expect(
        menu.getByTestId("quick-pick-openai-codex-gpt-5.3-codex-spark"),
      ).toHaveCount(0);
      await menu.getByTestId("quick-pick-openai-codex-gpt-6.1-sol").click();
      await expect(send).toBeEnabled();
      await send.click();
      await expect.poll(() => create.posts()).toBe(1);
      await expect(page).toHaveURL(/conversation=new$/);
      // The field is usable while the chosen-model conversation is created.
      await expect(page.getByTestId("message-input")).toBeEnabled();
      create.release();
      await expect(page).toHaveURL(/conversation=pi:/);
      await expect(page.getByTestId("message-input")).toBeEnabled();
      expect(create.posts()).toBe(1);
    } finally {
      create.release();
    }
  });
}
