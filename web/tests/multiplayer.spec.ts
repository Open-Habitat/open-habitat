import type { Browser, Locator, Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { apiReply } from "./api-reply";
import { experimentLanded } from "./experiment-catalog";
import { expect, test } from "./worker-host";
import { openWorkspaceSettings } from "./workspaces";

// Other people in a conversation (ADR 0038), through the real gateway, the
// owner's real daemon with its guest socket and route table, and the fake
// Pi's stand-in for the companion's bridge (fakepi_bridge.go). Alice owns the
// conversation; Bob, the other synthetic person on the server, participates.
// Host-backed synthetic evidence: both people run under the test's own UID.

const locale = process.env.OH_MULTIPLAYER_TEST_LOCALE ?? "fi-FI";

test.use({
  locale,
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});
test.beforeEach(async ({ page }) => {
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});

async function signIn(page: Page, code: "42" | "43") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page
    .getByRole("link")
    .and(page.locator(`a[href*="code=${code}"]`))
    .click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function bobPage(browser: Browser, width = 1280) {
  const context = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    viewport: { width, height: 900 },
    locale,
  });
  const page = await context.newPage();
  await signIn(page, "43");
  return page;
}

/** Alice opens a conversation and the agent answers her once. */
async function aliceConversation(page: Page) {
  await signIn(page, "42");
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  );
  await page.goto(`/workspaces/${workspace.workspace_id}`);
  await openWorkspaceSettings(page);
  await page.getByTestId("start-multiplayer").click();
  const start = page.getByTestId("invite-dialog");
  await expect(start).toBeVisible();
  await start.getByTestId("invite-dialog-close").click();
  await page.getByTestId("message-input").fill("Mitä täällä on?");
  await page.getByTestId("send").click();
  await expect(page).toHaveURL(/conversation=pi:|\/agents\/pi:/, {
    timeout: 20000,
  });
  await expect(page.locator(".ah-turn-reply").last()).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByTestId("people-band")).toBeVisible();
}

/** Alice invites Bob; Bob finds it under Jaettu kanssasi and joins. */
async function inviteAndJoin(alice: Page, bob: Page) {
  await alice.getByTestId("people-invite").click();
  const dialog = alice.getByTestId("invite-dialog");
  const row = dialog
    .getByTestId("invite-person")
    .filter({ hasText: "Bob Example" });
  await expect(row).toBeVisible();
  await row.getByTestId("invite-person-add").click();
  await expect(row.getByTestId("invite-person-add")).toHaveCount(0);
  await dialog.getByTestId("invite-dialog-close").click();
  await expect(
    alice.locator('.ah-mp-band [data-presence="invited"]'),
  ).toHaveCount(1);

  await bob.goto("/workspaces");
  const item = bob.getByTestId("shared-with-you-item");
  await expect(item).toHaveAttribute("data-state", "invited");
  await expect(item).toContainText("Alice Example");
  await item.click();
  const invite = bob.getByTestId("shared-invite");
  await expect(invite).toContainText("Alice Example");
  // Nothing of the conversation before joining.
  await expect(bob.getByTestId("shared-feed")).toHaveCount(0);
  await bob.getByTestId("shared-join").click();
  await expect(bob.getByTestId("shared-conversation")).toBeVisible();
  await expect(bob.getByTestId("shared-feed")).toContainText("Mitä täällä on?");
  // Alice's message carries her name, not "Sinä", in Bob's view.
  await expect(bob.getByTestId("shared-feed")).toContainText("Alice Example");
  await expect(bob.locator(".ah-crow-attach")).toBeVisible();
  await expect(bob.getByTestId("shared-strip")).toHaveAttribute(
    "data-mode",
    "text_only",
  );
  // Habitat's line, written into Alice's Pi once it is idle.
  await expect(
    alice.locator('[data-testid="habitat-line"][data-event="joined"]'),
  ).toContainText("Bob Example", { timeout: 20000 });
}

test("@conversation-ends guests jump to either end without writing the owner's reading marks", async ({
  page: alice,
  browser,
}) => {
  await aliceConversation(alice);
  const bob = await bobPage(browser);
  try {
    await inviteAndJoin(alice, bob);
    const stream = bob.getByTestId("shared-conversation-stream");
    const input = bob.getByTestId("message-input");
    const start =
      process.platform === "darwin" ? "Meta+ArrowUp" : "Control+Home";
    const end =
      process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End";
    let writes = 0;
    bob.on("request", (request) => {
      if (
        request.method() === "PUT" &&
        request.url().includes("/api/v1/account/read-positions/")
      )
        writes++;
    });
    await bob.emulateMedia({ reducedMotion: "reduce" });
    await bob.addStyleTag({
      content:
        "[data-testid=shared-feed] > li:has([data-testid=user-content]) { padding-bottom: 1000px }",
    });
    const gap = () =>
      stream.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
    const top = () => stream.evaluate((el) => el.scrollTop);
    await input.focus();
    await bob.keyboard.press(end);
    await expect.poll(gap).toBeLessThan(2);
    await expect.poll(top).toBeGreaterThan(200);
    await bob.keyboard.press(start);
    await expect.poll(top).toBeLessThan(2);
    await expect(
      stream.getByText("Mitä täällä on?", { exact: true }),
    ).toBeInViewport();
    await bob.keyboard.press(end);
    await expect.poll(gap).toBeLessThan(2);
    await expect(bob.getByTestId("undo-read-through")).toHaveCount(0);
    expect(writes).toBe(0);
  } finally {
    await bob.context().close();
  }
});

test("@browser-wait a shared conversation does not show the owner's browser request to a guest", async ({
  page: alice,
  browser,
}) => {
  await aliceConversation(alice);
  const bob = await bobPage(browser);
  try {
    await inviteAndJoin(alice, bob);
    const session = await (await alice.request.get("/auth/session")).json();
    const url = new URL(alice.url());
    const id =
      url.searchParams.get("conversation") ??
      url.pathname.split("/").at(-1) ??
      "";
    expect(id).toMatch(/^pi:/);
    expect(
      (
        await alice.request.post("/api/v1/browser/start", {
          headers: { Origin: url.origin, "X-Agent-Host-CSRF": session.csrf },
        })
      ).ok(),
    ).toBe(true);
    const words = "Confirm sign-in on the example page";
    expect(
      (
        await alice.request.get(
          `/fixture/browser?request=${encodeURIComponent(words)}&conversation=${encodeURIComponent(id)}`,
        )
      ).ok(),
    ).toBe(true);
    // Read as each actual page, after the fixture installed the owner's
    // request. An API-context GET wouldn't prove which reply Bob rendered.
    const ownerRead = apiReply(alice, "GET", "/api/v1/browser");
    await alice.reload();
    expect((await ownerRead).ok()).toBe(true);
    await expect(alice.getByTestId("browser-wait-header")).toBeVisible();
    const guestRead = apiReply(bob, "GET", "/api/v1/browser");
    await bob.reload();
    const guestReply = await guestRead;
    expect(guestReply.ok()).toBe(true);
    expect((await guestReply.json()).request).toBeUndefined();
    await expect(bob.getByTestId("shared-conversation")).toBeVisible();
    await expect(bob.getByTestId("browser-wait-header")).toHaveCount(0);
    await expect(bob.getByTestId("browser-wait-announcement")).toBeEmpty();
    await expect(bob.getByText(words)).toHaveCount(0);
  } finally {
    await bob.context().close();
  }
});

for (const width of [1440, 390]) {
  test(`@shared-reading-space a shared reader stays put when composer space disappears (${width}px)`, async ({
    page,
    browser,
  }) => {
    await aliceConversation(page);
    const bob = await bobPage(browser);
    try {
      await inviteAndJoin(page, bob);
      await bob.setViewportSize({ width, height: 844 });
      await bob.bringToFront();
      const positions = await bob
        .getByTestId("shared-feed")
        .evaluate(async (feed) => {
          const viewport = feed.closest(".ah-conversation-stream");
          const strip = viewport?.parentElement?.querySelector(
            '[data-testid="shared-strip"]',
          );
          if (!viewport || !strip) throw new Error("Missing shared layout");
          const row = document.createElement("div");
          row.style.height = "53px";
          strip.append(row);
          const painted = () =>
            new Promise<void>((done) =>
              requestAnimationFrame(() => requestAnimationFrame(() => done())),
            );
          await painted();
          const before = {
            top: feed.getBoundingClientRect().top,
            bottom: viewport.getBoundingClientRect().bottom,
          };
          row.remove();
          await painted();
          return {
            before,
            after: {
              top: feed.getBoundingClientRect().top,
              bottom: viewport.getBoundingClientRect().bottom,
            },
          };
        });
      expect(positions.after.bottom - positions.before.bottom).toBeGreaterThan(
        52,
      );
      expect(Math.abs(positions.after.top - positions.before.top)).toBeLessThan(
        2,
      );
    } finally {
      await bob.context().close();
    }
  });
}

async function expectBubble(
  bubble: Locator,
  name: string | undefined,
  side: "left" | "right",
  initials?: string,
) {
  const author = bubble.locator("header strong");
  await expect(author).toBeVisible({ timeout: 20000 });
  if (name) await expect(author).toContainText(name);
  if (initials) {
    const avatar = bubble.locator("header .ah-mp-avatar");
    await expect(avatar).toBeVisible();
    await expect(avatar).toHaveText(initials);
  }
  await expect(bubble).toHaveCSS("border-top-width", "1px");
  const edges = await bubble.evaluate((el) => {
    const row = el.closest("li")?.getBoundingClientRect();
    if (!row) throw new Error("Message bubble is outside the feed");
    const box = el.getBoundingClientRect();
    return { left: box.left - row.left, right: row.right - box.right };
  });
  expect(Math.abs(edges[side])).toBeLessThan(2);
  expect(edges[side === "left" ? "right" : "left"]).toBeGreaterThan(2);
}

test("@ketju shared question threads show delivered exchanges without answer controls", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(90000);
  const bob = await bobPage(browser);
  await aliceConversation(alice);
  await inviteAndJoin(alice, bob);
  await alice
    .getByTestId("message-input")
    .fill("Fixture: open backup clarification");
  await alice.getByTestId("send").click();
  await alice.getByTestId("open-questions-notice").click();
  await alice.getByTestId("open-question-details").click();
  await alice.getByTestId("open-question-ask").click();
  await alice
    .getByTestId("open-question-clarification-input")
    .fill("What is in the backups?");
  await alice.getByTestId("open-question-send-clarification").click();
  const reply =
    "They contain two versions of the sample catalog. One has the only copy of the index.";
  await expect(bob.getByTestId("shared-feed")).toContainText(reply);
  await bob.getByTestId("open-questions-notice").click();
  await expect(bob.getByTestId("open-question-read-choice")).toHaveCount(2);
  await expect(bob.getByTestId("open-question-inline-answer")).toHaveCount(0);
  await bob.getByTestId("open-question-details").click();
  const page = bob.getByTestId("open-question-page");
  await expect(page.getByTestId("open-question-thread")).toContainText(reply);
  for (const control of [
    "open-question-choice",
    "open-question-ask",
    "open-question-own",
    "open-question-send-answer",
    "open-question-send-clarification",
  ])
    await expect(page.getByTestId(control)).toHaveCount(0);
  await expect(page.getByTestId("open-question-read-choice")).toHaveCount(2);
  for (const row of await page.getByTestId("open-question-read-choice").all()) {
    await expect(row).not.toHaveRole("button");
    await expect(row.locator("svg")).toHaveCount(0);
  }
  await alice.getByTestId("open-question-choice").first().click();
  await expect(bob.getByTestId("shared-feed")).toBeVisible({ timeout: 20000 });
  await expect(bob.getByTestId("open-questions-notice")).toHaveCount(0);
  await bob.context().close();
});

test("@multiplayer an invitation opens, joins and reloads before anybody has written", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(120000);
  const bob = await bobPage(browser);
  await signIn(alice, "42");
  const outages: string[] = [];
  alice.on("response", (response) => {
    if (response.status() >= 500 && response.url().endsWith("/shared"))
      outages.push(response.url());
  });
  const snapshot = await (await alice.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  );
  await alice.goto(`/workspaces/${workspace.workspace_id}`);
  await openWorkspaceSettings(alice);
  // Pi takes its time to start, and has not said what model it runs.
  expect(
    (await alice.request.get("/fixture/scenario?value=pi-slow-start")).status(),
  ).toBe(204);
  await alice.getByTestId("start-multiplayer").click();
  const dialog = alice.getByTestId("invite-dialog");
  await dialog
    .getByTestId("invite-person")
    .filter({ hasText: "Bob Example" })
    .getByTestId("invite-person-add")
    .click();
  await expect(dialog.getByTestId("invite-person-add")).toHaveCount(0);
  await dialog.getByTestId("invite-dialog-close").click();
  await expect(
    alice.locator('.ah-agent-header [data-model="openai/gpt-example"]').first(),
  ).toBeVisible({ timeout: 4000 });
  expect(
    (await alice.request.get("/fixture/scenario?value=ready")).status(),
  ).toBe(204);

  const share = (await (await bob.request.get("/api/v1/shared")).json())
    .shares[0].share_id;
  // Bob follows the address signed out, and comes back to it.
  await bob.context().clearCookies();
  await bob.goto(`/shared/${share}`);
  await bob.getByTestId("github-sign-in").click();
  await bob.getByRole("link").and(bob.locator('a[href*="code=43"]')).click();
  await expect(bob).toHaveURL(new RegExp(`/shared/${share}$`));
  await expect(bob.getByTestId("shared-invite")).toContainText("Alice Example");
  expect((await bob.reload())?.status()).toBe(200);
  await bob.getByTestId("shared-join").click();
  await expect(bob.getByTestId("shared-conversation")).toBeVisible();
  expect((await bob.reload())?.status()).toBe(200);
  await expect(bob.getByTestId("shared-conversation")).toBeVisible();
  // At most Habitat's own line of his joining.
  await expect(bob.getByTestId("message")).toHaveCount(0);

  // The owner's first message arrives in the page Bob already has open.
  await alice.getByTestId("message-input").fill("Mitä täällä on?");
  await alice.getByTestId("send").click();
  await expect(bob.getByTestId("shared-feed")).toContainText(
    "Mitä täällä on?",
    { timeout: 20000 },
  );
  expect(outages).toEqual([]);
  await bob.context().close();
});

test("@multiplayer other humans have left-aligned bubbles in live and reopened history", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(120000);
  const bob = await bobPage(browser);
  await aliceConversation(alice);
  await inviteAndJoin(alice, bob);

  // Both pages are open when each new message arrives.
  const ownerText = "Hei Bob!";
  const guestText = "Hei Alice!";
  await alice.getByTestId("message-input").fill(ownerText);
  await alice.getByTestId("send").click();
  const ownerMessage = (page: Page) =>
    page.getByTestId("message").filter({
      has: page
        .getByTestId("user-content")
        .getByText(ownerText, { exact: true }),
    });
  const ownerOnBob = ownerMessage(bob);
  await expect(ownerOnBob).toBeVisible({ timeout: 20000 });
  await expect(
    alice.locator('.ah-turn-reply [data-reply-complete="true"]'),
  ).toHaveCount(2, { timeout: 20000 });
  await bob.getByTestId("message-input").fill(guestText);
  await bob.getByTestId("send").click();

  async function checkBubbles() {
    await expectBubble(ownerMessage(alice), undefined, "right");
    await expectBubble(ownerOnBob, "Alice Example", "left", "AE");
    await expectBubble(
      alice.getByTestId("participant-message").filter({ hasText: guestText }),
      "Bob Example",
      "left",
      "BE",
    );
    await expectBubble(
      bob.getByTestId("participant-message").filter({ hasText: guestText }),
      "Bob Example",
      "right",
    );
    for (const page of [alice, bob]) {
      const reply = page.locator(".ah-turn-reply .ah-message").last();
      await expect(reply).toBeVisible();
      await expect(reply.locator(".ah-mp-avatar")).toHaveCount(0);
    }
  }

  await checkBubbles();
  for (const width of [390, 1280]) {
    await Promise.all(
      [alice, bob].map((page) => page.setViewportSize({ width, height: 900 })),
    );
    await checkBubbles();
    await Promise.all([alice.reload(), bob.reload()]);
    await checkBubbles();
  }
  for (const [page, ownText] of [
    [alice, ownerText],
    [bob, guestText],
  ] as const) {
    const field = page.getByTestId("message-input");
    await expect(field).toHaveValue("");
    await field.press("ArrowUp");
    await expect(field).toHaveValue(ownText);
    // The guest must not reach an older prompt written by the owner.
    if (page === bob) {
      await field.press("ArrowUp");
      await expect(field).toHaveValue(ownText);
    }
    await field.press("ArrowDown");
    await expect(field).toHaveValue("");
  }
  await bob.context().close();
});

for (const width of [1440, 390]) {
  test(`@multiplayer participant images use the ordinary composer and shared history at ${width}px`, async ({
    page: alice,
    browser,
  }) => {
    test.setTimeout(120000);
    const bob = await bobPage(browser);
    const png =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=";
    await aliceConversation(alice);
    await inviteAndJoin(alice, bob);
    await Promise.all(
      [alice, bob].map((page) => page.setViewportSize({ width, height: 844 })),
    );

    const file = (name: string) => ({
      name,
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
    // Alice's real attachment record is not a shared attachment address.
    await alice
      .locator('input[type="file"][multiple]')
      .setInputFiles(file("owner-only.png"));
    const ownChip = alice.getByTestId("attachment-chip");
    await expect(ownChip).toHaveAttribute(
      "data-attachment-url",
      /^\/api\/v1\/attachments\//,
    );
    const ownURL = (await ownChip.getAttribute("data-attachment-url")) ?? "";
    expect((await alice.request.get(ownURL)).status()).toBe(200);
    expect((await bob.request.get(ownURL)).status()).toBe(404);
    const session = await (await bob.request.get("/auth/session")).json();
    const share = (await (await bob.request.get("/api/v1/shared")).json())
      .shares[0].share_id;
    expect(
      (
        await bob.request.post(`/api/v1/shared/${share}/send`, {
          headers: {
            Origin: new URL(bob.url()).origin,
            "X-Agent-Host-CSRF": session.csrf,
          },
          data: {
            text: "caption",
            image: { attachment_id: ownURL.split("/").at(-1) },
          },
        })
      ).status(),
    ).toBe(404);
    await ownChip.getByTestId("attachment-remove").click();

    const attachmentTraffic: string[] = [];
    const sharedSends: string[] = [];
    bob.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/v1/attachments")) attachmentTraffic.push(path);
      if (request.method() === "POST" && path.endsWith("/send"))
        sharedSends.push(path);
    });
    const field = bob.getByTestId("message-input");
    const chip = bob.getByTestId("attachment-chip");
    const dragOrPaste = (kind: "paste" | "drop") =>
      field.evaluate(
        (target, { kind, png }) => {
          const transfer = new DataTransfer();
          transfer.items.add(
            new File(
              [Uint8Array.from(atob(png), (c) => c.charCodeAt(0))],
              `${kind}.png`,
              { type: "image/png" },
            ),
          );
          target.dispatchEvent(
            kind === "paste"
              ? new ClipboardEvent("paste", {
                  bubbles: true,
                  cancelable: true,
                  clipboardData: transfer,
                })
              : new DragEvent("drop", {
                  bubbles: true,
                  cancelable: true,
                  dataTransfer: transfer,
                }),
          );
        },
        { kind, png },
      );

    // The ordinary chip can open its preview or be removed without sending.
    await dragOrPaste("paste");
    await expect(chip).toContainText("paste.png");
    await chip.getByTestId("attachment-open").click();
    await expect(bob.getByTestId("image-viewer")).toBeVisible();
    await bob.getByTestId("attachment-preview-close").click();
    await chip.getByTestId("attachment-remove").click();
    await expect(chip).toHaveCount(0);
    expect(sharedSends).toHaveLength(0);

    for (const [index, kind] of (
      ["picker", "paste", "drop"] as const
    ).entries()) {
      if (kind === "picker") {
        expect(
          (
            await alice.request.get("/fixture/scenario?value=pi-visual-hold")
          ).status(),
        ).toBe(204);
        await alice
          .getByTestId("message-input")
          .fill("synthetic direct replies");
        await alice.getByTestId("send").click();
        // Bob is just watching: the owner’s turn must arrive through the
        // share stream, not the slower fallback poll.
        await expect(bob.getByTestId("shared-stop")).toBeVisible({
          timeout: 8000,
        });
        const picker = bob.waitForEvent("filechooser");
        await bob.getByTestId("attach-file").click();
        await (await picker).setFiles(file("picker.png"));
      } else await dragOrPaste(kind);
      await expect(chip).toHaveAttribute("data-attachment-kind", "image");
      await expect(chip).toContainText(`${kind}.png`);
      const caption = kind === "drop" ? "" : `Screenshot by ${kind}`;
      if (caption) await field.fill(caption);
      expect(sharedSends).toHaveLength(index);
      const sending = bob.waitForRequest(
        (request) =>
          request.method() === "POST" &&
          request.url().endsWith(`/shared/${share}/send`),
      );
      await bob.getByTestId("send").click();
      expect((await sending).postDataJSON()).toEqual({
        text: caption,
        image: { media_type: "image/png", data: png },
      });
      await expect(chip).toHaveCount(0);
      if (kind === "picker") {
        for (const viewer of [alice, bob]) {
          const held = viewer
            .getByTestId("shared-held")
            .filter({ hasText: caption });
          await expect(held.locator("img")).toHaveAttribute(
            "src",
            `data:image/png;base64,${png}`,
          );
          await expect(held.getByTestId("shared-held-cancel")).toHaveCount(
            viewer === bob ? 1 : 0,
          );
        }
        expect(
          (await alice.request.get("/fixture/scenario?value=ready")).status(),
        ).toBe(204);
      }
      for (const viewer of [alice, bob]) {
        const row = viewer.getByTestId("participant-message").nth(index);
        await expect(row).toContainText("Bob Example", { timeout: 20000 });
        if (caption) await expect(row).toContainText(caption);
        // History loads sent pictures when they enter view, not when the
        // row first exists in the DOM. Neither viewer needs to press Load.
        await row.scrollIntoViewIfNeeded();
        const picture = row.locator("img.ah-history-image");
        await expect(picture).toHaveAttribute(
          "src",
          `data:image/png;base64,${png}`,
          { timeout: 20000 },
        );
        await expect(picture).toBeInViewport();
        await expect
          .poll(() =>
            picture.evaluate((img: HTMLImageElement) => img.naturalWidth),
          )
          .toBeGreaterThan(0);
        await expect(row.getByTestId("history-block-load")).toHaveCount(0);
      }
    }
    expect(attachmentTraffic).toEqual([]);
    await bob.context().close();
  });
}

test("@multiplayer a silent turn keeps the message without a reply, rail raise or sound", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(120000);
  const bob = await bobPage(browser);
  await aliceConversation(alice);
  await inviteAndJoin(alice, bob);
  const session = await (await alice.request.get("/auth/session")).json();
  for (const sound of [{ enabled: true }, { night: false }]) {
    const response = await alice.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(alice.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: { sound },
    });
    expect(response.ok()).toBe(true);
  }
  const agent = decodeURIComponent(
    new URL(alice.url()).searchParams.get("conversation") ??
      new URL(alice.url()).pathname.split("/").at(-1) ??
      "",
  );
  await expect(
    alice.locator('.ah-turn-reply [data-reply-complete="true"]'),
  ).toHaveCount(1);
  // The opening turn's reply rows, interim ones included: the silent turn
  // must add none.
  const replies = await alice.locator(".ah-turn-reply").count();
  // The rail section the conversation rests in before the guest writes: the
  // silent turn neither raises it nor clears the opening reply's place.
  const row = `agent-item-${agent}`;
  const section = async () => {
    for (const name of ["rail-running", "rail-yours", "rail-quiet"])
      if (await alice.getByTestId(name).getByTestId(row).count()) return name;
    return "";
  };
  await expect.poll(section).toMatch(/^rail-(yours|quiet)$/);
  const resting = await section();
  await alice.getByTestId("account-menu-trigger").click();
  await alice.keyboard.press("Escape");
  const plays = () =>
    alice.evaluate(() => (window.__ohSoundPlays ?? []).length);
  const before = await plays();
  expect(
    (await alice.request.get("/fixture/scenario?value=pi-no-reply")).status(),
  ).toBe(204);
  const words = "Kiitos, Alice!";
  await bob.getByTestId("message-input").fill(words);
  await bob.getByTestId("send").click();
  const guestMessage = alice
    .getByTestId("participant-message")
    .filter({ hasText: words });
  await expect(guestMessage).toBeVisible();
  await expect
    .poll(
      async () => {
        const response = await alice.request.get(
          `/api/v1/conversations/${agent.replace(/^pi:/, "")}/status`,
        );
        if (!response.ok()) return undefined;
        return (await response.json()).turn_settled?.state;
      },
      { timeout: 20000 },
    )
    .toBe("no_reply");
  await expect.poll(section).toBe(resting);
  await expect(alice.locator(".ah-turn-reply")).toHaveCount(replies);
  // Nothing waits for the owner, and the guest is not told it does. The
  // facts are read directly too: an absent card proves nothing until the
  // view has read them.
  const shared = await alice.request.get(
    `/api/v1/conversations/${agent.replace(/^pi:/, "")}/shared`,
  );
  expect(shared.ok()).toBe(true);
  expect((await shared.json()).waiting_requests).toEqual([]);
  await expect(alice.getByTestId("waiting-card")).toHaveCount(0);
  await expect(bob.getByTestId("shared-strip-waiting")).toHaveCount(0);
  expect(await plays()).toBe(before);
  await alice.reload();
  await expect(guestMessage).toBeVisible();
  await expect(alice.locator(".ah-turn-reply")).toHaveCount(replies);
  await expect(alice.getByTestId("waiting-card")).toHaveCount(0);
  await bob.context().close();
});

test("@multiplayer a participant's request waits for the owner, who approves each call with its full arguments", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(120000);
  const bob = await bobPage(browser);
  await aliceConversation(alice);
  await inviteAndJoin(alice, bob);

  // Bob writes; the agent answers him with text only.
  await bob.getByTestId("message-input").fill("Listaatko tiedostot?");
  await bob.getByTestId("send").click();
  const bobMessage = bob.getByTestId("participant-message").last();
  await expect(bobMessage).toContainText("Listaatko tiedostot?", {
    timeout: 20000,
  });
  await expect(bobMessage).toContainText("Bob Example");
  await expect(bob.getByTestId("shared-feed")).toContainText(
    "Vastaan vain tekstillä",
    { timeout: 20000 },
  );
  await expect(bob.getByTestId("shared-strip-waiting")).toBeVisible();

  // Alice sees his message attributed and the card where the agent stopped.
  await expect(alice.getByTestId("participant-message").last()).toContainText(
    "Bob Example",
    { timeout: 20000 },
  );
  const card = alice.getByTestId("waiting-card");
  await expect(card).toContainText("Bob Example", { timeout: 20000 });
  await card.getByTestId("waiting-approve-each").click();

  // One call at a time, with the whole multi-line command.
  const approval = alice.getByTestId("approval-card");
  await expect(approval).toBeVisible({ timeout: 20000 });
  await expect(approval.getByTestId("approval-arguments")).toContainText(
    "ls -la\nwc -l README.md",
  );
  await expect(bob.getByTestId("shared-strip-asked")).toBeVisible({
    timeout: 20000,
  });
  // Participants never get the approval's buttons.
  await expect(bob.getByTestId("approval-card")).toHaveCount(0);
  await approval.getByTestId("approval-allow").click();
  await expect(alice.getByTestId("approval-card")).toHaveCount(0, {
    timeout: 20000,
  });
  await expect(
    alice.locator('[data-testid="habitat-line"][data-kind="continue"]'),
  ).toBeVisible({ timeout: 20000 });
  await expect(alice.getByTestId("waiting-card")).toHaveCount(0);
  // Bob reads the same outcome: the line, the tool row and the answer.
  await expect(bob.getByTestId("shared-feed")).toContainText(
    "Jatkoin pyyntöä.",
    { timeout: 20000 },
  );
  await expect(bob.getByTestId("shared-strip-waiting")).toHaveCount(0);
  await bob.context().close();
});

test("@multiplayer a removed participant's waiting request stays with the owner, who can still decline it", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(120000);
  const bob = await bobPage(browser);
  await aliceConversation(alice);
  await inviteAndJoin(alice, bob);

  await bob.getByTestId("message-input").fill("Listaatko tiedostot?");
  await bob.getByTestId("send").click();
  await expect(bob.getByTestId("shared-strip-waiting")).toBeVisible({
    timeout: 20000,
  });
  await expect(alice.getByTestId("waiting-card")).toBeVisible({
    timeout: 20000,
  });

  // Bob is removed, his last membership with him; his request still waits
  // in the conversation, so the owner's card stays, after a reload too.
  await alice.getByTestId("people-band-open").click();
  await alice
    .getByTestId("people-member")
    .filter({ hasText: "Bob Example" })
    .getByTestId("people-remove")
    .click();
  await expect(
    alice.locator('[data-testid="habitat-line"][data-event="removed"]'),
  ).toBeVisible({ timeout: 20000 });
  await expect(bob.getByTestId("shared-unavailable")).toBeVisible({
    timeout: 30000,
  });
  await bob.context().close();
  await alice.reload();
  const card = alice.getByTestId("waiting-card");
  await expect(card).toBeVisible({ timeout: 20000 });
  // The card names him as his request did, not by his account ID.
  await expect(card).toContainText("Bob Example");

  await card.getByTestId("waiting-decline").click();
  const declined = alice.locator(
    '[data-testid="habitat-line"][data-kind="declined"]',
  );
  await expect(declined).toBeVisible({ timeout: 20000 });
  await expect(declined).toContainText("Bob Example");
  await expect(alice.getByTestId("waiting-card")).toHaveCount(0);
});

test("@multiplayer full rights require confirmation, are taken back at once, and removal ends the participant's view", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(120000);
  const bob = await bobPage(browser);
  await aliceConversation(alice);
  await inviteAndJoin(alice, bob);

  await alice.getByTestId("people-band-open").click();
  const panel = alice.getByTestId("people-panel");
  const member = panel
    .getByTestId("people-member")
    .filter({ hasText: "Bob Example" });
  await member.getByTestId("people-full-rights").click();
  const confirm = alice.getByTestId("full-rights-confirm");
  await expect(confirm).toContainText("Bob Example");
  await confirm.getByTestId("full-rights-confirm-give").click();
  await expect(confirm).toHaveCount(0);
  await expect(
    alice.locator(
      '[data-testid="habitat-line"][data-event="full_rights_given"]',
    ),
  ).toBeVisible({ timeout: 20000 });
  await expect(bob.getByTestId("shared-strip")).toHaveAttribute(
    "data-mode",
    "tools",
    { timeout: 20000 },
  );

  // With full rights, Bob's message has the agent start two background
  // processes as Alice's user (the fake Pi's process tool and registry).
  await bob.getByTestId("message-input").fill("Käynnistä esikatselu");
  await bob.getByTestId("send").click();
  await expect(bob.getByTestId("shared-feed")).toContainText(
    "Käynnistin esikatselun",
    { timeout: 20000 },
  );

  // Taking the rights back is one press. The card lists the processes his
  // turn started, each identified by its command and his message; nothing
  // is stopped by itself.
  await alice.getByTestId("people-band-open").click();
  await panel
    .getByTestId("people-member")
    .filter({ hasText: "Bob Example" })
    .getByTestId("people-take-back")
    .click();
  const takeBack = alice.getByTestId("take-back-card");
  await expect(takeBack).toHaveAttribute("data-state", "open");
  const rows = takeBack.getByTestId("take-back-process");
  await expect(rows).toHaveCount(2, { timeout: 20000 });
  const preview = rows.filter({ hasText: "npm run preview" });
  const watcher = rows.filter({ hasText: "npm test -- --watch" });
  // His own words are quoted as the turn's origin.
  await expect(preview.locator("q")).toHaveText("Käynnistä esikatselu");
  await expect(preview.getByTestId("take-back-output")).toHaveAttribute(
    "data-printing",
    "true",
  );
  await expect(bob.getByTestId("shared-strip")).toHaveAttribute(
    "data-mode",
    "text_only",
    { timeout: 20000 },
  );
  // Participants never see the offer.
  await expect(bob.getByTestId("take-back-card")).toHaveCount(0);

  // Stop one: the row stays struck through, and everybody reads the line.
  await preview.getByTestId("take-back-process-stop").click();
  await expect(preview).toHaveAttribute("data-state", "stopped", {
    timeout: 20000,
  });
  await expect(watcher).toHaveAttribute("data-state", "live");
  const stopLine = '[data-testid="habitat-line"][data-kind="process_stopped"]';
  await expect(alice.locator(stopLine)).toContainText("npm run preview", {
    timeout: 20000,
  });
  await expect(bob.locator(stopLine)).toContainText("npm run preview", {
    timeout: 20000,
  });

  // Leaving the rest running folds the card; the band keeps reminding and
  // brings the card back.
  const reminder = alice.getByTestId("take-back-reminder");
  await expect(reminder).toBeVisible();
  await takeBack.getByTestId("take-back-leave").click();
  await expect(takeBack).toHaveAttribute("data-state", "left");
  await expect(takeBack).toContainText("npm test -- --watch");
  await expect(reminder).toBeVisible();
  await reminder.click();
  await expect(takeBack).toHaveAttribute("data-state", "open");
  await watcher.getByTestId("take-back-process-stop").click();
  await expect(takeBack).toHaveAttribute("data-state", "resolved", {
    timeout: 20000,
  });
  await expect(reminder).toHaveCount(0);
  await takeBack.getByTestId("take-back-close").click();
  await expect(alice.getByTestId("take-back-card")).toHaveCount(0);

  // Removal: Bob's open view ends and the share leaves his rail.
  await alice.getByTestId("people-band-open").click();
  await panel
    .getByTestId("people-member")
    .filter({ hasText: "Bob Example" })
    .getByTestId("people-remove")
    .click();
  await expect(alice.getByTestId("take-back-card")).toHaveAttribute(
    "data-subject",
    "github:43",
  );
  await expect(bob.getByTestId("shared-unavailable")).toBeVisible({
    timeout: 30000,
  });
  await bob.goto("/workspaces");
  await expect(bob.getByTestId("account-menu-trigger")).toBeAttached();
  await expect(bob.getByTestId("shared-with-you")).toHaveCount(0);
  await bob.context().close();
});

test("@multiplayer @rail-faces a shared conversation's row shows its people as faces on its one line, wide, narrow and on the phone", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(120000);
  const bob = await bobPage(browser);
  await aliceConversation(alice);
  const id = decodeURIComponent(
    /pi(?:%3A|:)[^&/?#]+/.exec(alice.url())?.[0] ?? "",
  );
  const item = alice.getByTestId(`agent-item-${id}`);
  const link = item.getByTestId("agent-link");
  await expect(link).toBeVisible();
  // Nobody else yet: the row is an ordinary one-line row.
  await expect(item.getByTestId("row-faces")).toHaveCount(0);
  const before = await link.boundingBox();

  await inviteAndJoin(alice, bob);
  // Bob is in the conversation and here: his face, with the green dot, and
  // the row says it in words. The row gains no line.
  const face = item.getByTestId("row-faces").locator(".ah-rowface");
  await expect(face).toHaveCount(1, { timeout: 20000 });
  await expect(face).toHaveText("B");
  await expect(face).toHaveAttribute("data-kind", "present");
  await expect(item).toHaveAttribute(
    "title",
    /Moninpeli · Bob Example paikalla/,
  );
  const wide = await link.boundingBox();
  expect(wide?.height).toBe(before?.height);
  // The face stands at the row's end, inside the row's box.
  const faceBox = await face.boundingBox();
  expect(
    faceBox && wide && faceBox.x + faceBox.width <= wide.x + wide.width,
  ).toBe(true);

  // A conversation that is not open: Alice leaves it and the row keeps its
  // people, and follows them (Bob typing) with nothing read per row; the
  // owner's snapshot and event stream carry it.
  await alice.goto("/workspaces");
  const closed = alice
    .getByTestId(`agent-item-${id}`)
    .getByTestId("row-faces")
    .locator(".ah-rowface");
  await expect(closed).toHaveText("B", { timeout: 20000 });
  await expect(closed).toHaveAttribute("data-kind", "present");
  await bob.getByTestId("message-input").fill("Kirjoitan jotain");
  await expect(closed).toHaveAttribute("data-kind", "writing", {
    timeout: 20000,
  });
  // Typing ends by itself: the face is Bob's initial again.
  await expect(closed).toHaveAttribute("data-kind", "present", {
    timeout: 30000,
  });
  await alice.goBack();
  await expect(item.getByTestId("row-faces").locator(".ah-rowface")).toHaveText(
    "B",
  );

  // Narrow rail: one face on the cell's corner.
  await alice
    .getByRole("button")
    .and(alice.getByTestId("close-navigation"))
    .click();
  const dot = item.locator("a.ah-now-dot");
  await expect(dot.locator(".ah-rowface")).toHaveText("B");
  const cell = await dot.boundingBox();
  expect(cell?.width).toBe(40);
  expect(cell?.height).toBe(40);
  await alice
    .getByRole("button")
    .and(alice.getByTestId("navigation-open"))
    .click();

  // Phone: the same row in the drawer, a thumb's height, still one line.
  await alice.setViewportSize({ width: 390, height: 844 });
  await alice.getByTestId("navigation-open").click();
  await expect(item.getByTestId("row-faces").locator(".ah-rowface")).toHaveText(
    "B",
  );
  const phone = await link.boundingBox();
  expect(phone?.height).toBeGreaterThanOrEqual(40);
  expect(phone?.height).toBeLessThan(56);
  const phoneFace = await item.getByTestId("row-faces").boundingBox();
  expect(
    phoneFace &&
      phone &&
      phoneFace.x + phoneFace.width <= phone.x + phone.width,
  ).toBe(true);
  await bob.context().close();
});

test("@multiplayer a rule that pauses the shared model is named to everyone, and nothing they wrote is lost", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(120_000);
  await aliceConversation(alice);
  const bob = await bobPage(browser);
  try {
    await inviteAndJoin(alice, bob);
    const session = await (await alice.request.get("/auth/session")).json();
    const headers = {
      Origin: hostOrigin,
      "X-Agent-Host-CSRF": session.csrf,
    };
    const rules = "/api/v1/server/site-rules";
    const { revision } = await (await alice.request.get(rules)).json();
    const saved = await alice.request.put(rules, {
      headers,
      data: {
        revision,
        for: "everyone",
        id: "ai.providers",
        value: ["openai-codex"],
      },
    });
    expect(saved.ok(), await saved.text()).toBe(true);

    const field = alice.getByTestId("message-input");
    await field.fill("Owner's question");
    const refused = alice.waitForResponse(
      (r) => r.request().method() === "POST" && r.status() === 409,
    );
    await alice.getByTestId("send").click();
    expect((await (await refused).json()).error).toMatchObject({
      code: "capability_off",
      details: { shared: true, reason: "provider" },
    });
    // It was not sent, so it is back in the field and no receipt is owed.
    await expect(field).toHaveValue("Owner's question");
    await expect(alice.locator('[data-receipt="uncertain"]')).toHaveCount(0);

    const strip = bob.getByTestId("shared-strip");
    await bob.getByTestId("message-input").fill("Guest's question");
    await bob.getByTestId("send").click();
    await expect(strip.getByTestId("shared-send-rule")).toBeVisible();
    await expect(bob.getByTestId("message-input")).toHaveValue(
      "Guest's question",
    );

    // A new one is refused by the same name.
    await alice.goto(new URL(alice.url()).pathname);
    await openWorkspaceSettings(alice);
    await alice.getByTestId("start-multiplayer").click();
    await expect(
      alice.getByTestId("start-multiplayer-problem"),
    ).toHaveAttribute("data-reason", "rule");
  } finally {
    await bob.context().close();
  }
});

test("@multiplayer an open participant page names the server restart that cut a turn", async ({
  page: alice,
  browser,
}) => {
  test.setTimeout(120_000);
  await aliceConversation(alice);
  const bob = await bobPage(browser);
  try {
    await inviteAndJoin(alice, bob);
    await alice.getByTestId("message-input").fill("hidas työ");
    await alice.getByTestId("send").click();
    await expect(bob.getByTestId("shared-stop")).toBeVisible({
      timeout: 20000,
    });
    expect((await alice.request.get("/fixture/daemon-restart")).status()).toBe(
      204,
    );
    // The page that stayed open says the server restarted, not the reader.
    const stopped = bob.getByTestId("turn-stopped");
    await expect(stopped).toHaveAttribute("data-by", "restart", {
      timeout: 20000,
    });
    await expect(stopped).toContainText("palvelimen uudelleenkäynnistyksessä");
    // A reload agrees with the open page.
    await bob.reload();
    await expect(bob.getByTestId("turn-stopped")).toHaveAttribute(
      "data-by",
      "restart",
      { timeout: 20000 },
    );
  } finally {
    await bob.context().close();
  }
});

for (const width of [1440, 390]) {
  test(`@invitation-first a participant without an AI account joins from onboarding (${width}px)`, async ({
    page: alice,
    browser,
  }) => {
    test.setTimeout(120000);
    const bob = await bobPage(browser, width);
    await aliceConversation(alice);
    await alice.request.get("/fixture/ai-missing?user=bob");
    await alice.getByTestId("people-invite").click();
    const dialog = alice.getByTestId("invite-dialog");
    await dialog
      .getByTestId("invite-person")
      .filter({ hasText: "Bob Example" })
      .getByTestId("invite-person-add")
      .click();
    await expect(
      alice.locator('.ah-mp-band [data-presence="invited"]'),
    ).toHaveCount(1);
    await bob.goto("/workspaces");
    const item = bob.getByTestId("shared-with-you-item");
    // A conversation invitation is not a shared output.
    await expect(bob.getByTestId("shared-before-onboarding")).toHaveCount(0);
    await expect(item).toHaveAttribute("data-state", "invited");
    await expect(item).toContainText("Alice Example");
    const invitation = await item.getAttribute("href");
    if (!invitation) throw new Error("Missing shared conversation address");
    // Arrival can already have opened the invitation on the phone, where
    // its rail row is otherwise behind the drawer.
    if (new URL(bob.url()).pathname !== invitation) {
      if (width === 390) await bob.getByTestId("navigation-open").click();
      await item.click();
    }
    await expect(bob).toHaveURL(new URL(invitation, hostOrigin).href);
    await expect(bob.getByTestId("shared-feed")).toHaveCount(0);
    await bob.getByTestId("shared-join").click();
    const feed = bob.getByTestId("shared-feed");
    await expect(feed).toContainText("Mitä täällä on?");
    await bob.reload();
    await expect(feed).toContainText("Mitä täällä on?");
    // The turn runs on Alice's side; Bob's own account is not asked for.
    await bob.getByTestId("message-input").fill("Terveisiä Bobilta");
    await bob.getByTestId("send").click();
    await expect(feed).toContainText("Terveisiä Bobilta", { timeout: 20000 });
    await expect(bob.getByTestId("onboarding-abort")).toHaveCount(0);
    const preferences = await (
      await bob.request.get("/api/v1/account/preferences")
    ).json();
    expect(preferences.experimental?.multiplayer).not.toBe(true);
    await bob.context().close();
  });
}

test("@side-answer-participant a participant gets no side answer controls", async ({
  page: alice,
  browser,
}) => {
  test.skip(
    !experimentLanded("side-answer"),
    "@proto-conversation-branch: side answers are withheld until sign-in is safe",
  );
  test.setTimeout(120000);
  await aliceConversation(alice);
  const setSideAnswer = async (page: Page) => {
    const session = await (await page.request.get("/auth/session")).json();
    const response = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: hostOrigin,
        "X-Agent-Host-CSRF": session.csrf as string,
      },
      data: { experimental: { "side-answer": true } },
    });
    expect(response.ok()).toBe(true);
  };
  await setSideAnswer(alice);
  await alice.reload();
  const bob = await bobPage(browser);
  try {
    await setSideAnswer(bob);
    await bob.reload();
    await inviteAndJoin(alice, bob);
    await expect(bob.getByTestId("shared-conversation")).toBeVisible();
    await expect(bob.getByTestId("side-ask")).toHaveCount(0);
    const id = new URL(alice.url()).searchParams.get("conversation");
    expect(id).toBeTruthy();
    const session = await (await bob.request.get("/auth/session")).json();
    const refused = await bob.request.post(
      `/api/v1/conversations/${String(id).slice(3)}/side-answer`,
      {
        headers: {
          Origin: hostOrigin,
          "X-Agent-Host-CSRF": session.csrf as string,
        },
        data: { question: "Should not be seen" },
      },
    );
    expect(refused.ok()).toBe(false);
  } finally {
    await bob.context().close();
  }
});
