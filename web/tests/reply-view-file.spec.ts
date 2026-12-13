import AxeBuilder from "@axe-core/playwright";
import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Locator, type Page } from "./worker-host";

// Replying to a view or file offer card through the real gateway and daemon.
// The fixture freezes synthetic offers through the real export and writes
// their notices into the native session through the conversation's bridge,
// as an agent's offer is written. The synthetic Pi answers with the exact
// text it received, so its answer shows the block the daemon prepended; the
// person's message then carries the offer's title back as its quote. Views
// need the app's own name beside the per-view hosts, as agent-views does.
const test = createHostTest(false, { BROWSER_HOST_VIEWS: "1" });
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
test.use({
  baseURL: `https://app.oh.localhost:${port}`,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
  locale: "fi-FI",
  timezoneId: "Europe/Helsinki",
  reducedMotion: "reduce",
});

async function prefer(page: Page, on: boolean) {
  const s = await (await page.request.get("/auth/session")).json();
  const put = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": s.csrf,
    },
    data: { experimental: { "reply-to-message": on } },
  });
  expect(put.status()).toBe(200);
}

async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
}

const answer = (page: Page, asked: string | RegExp) =>
  page.getByTestId("stage-reply").filter({
    hasText: typeof asked === "string" ? `Kysyit: "${asked}` : asked,
  });

/** The person's own message with an offer's quote. */
const mine = (page: Page, text: string) =>
  page
    .getByTestId("message")
    .filter({ has: page.getByTestId("sent-quote") })
    .filter({ hasText: text });

async function startConversation(page: Page, width: number) {
  await page.setViewportSize({ width, height: 760 });
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-navigation")).toBeAttached();
  await page.reload();
  if (width < 800) await page.getByTestId("navigation-open").click();
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await send(page, "Tee raportti");
  await expect(answer(page, "Tee raportti")).toBeVisible({ timeout: 20000 });
  const id = new URL(page.url()).searchParams.get("conversation");
  if (!id) throw new Error("conversation did not start");
  return encodeURIComponent(id);
}

async function offers(page: Page, width: number) {
  return offerCards(page, await startConversation(page, width));
}

async function offerCards(page: Page, target: string) {
  const view = await page.request.get(
    `/fixture/view?target=${target}&native=1`,
  );
  expect(view.status()).toBe(200);
  const single = await page.request.get(
    `/fixture/files?target=${target}&set=single&native=1`,
  );
  expect(single.status()).toBe(200);
  const folder = await page.request.get(
    `/fixture/files?target=${target}&set=folder&native=1`,
  );
  expect(folder.status()).toBe(200);
  return {
    view: page.locator(
      `[data-testid="view-offer"][data-view-id="${(await view.json()).view_id}"]`,
    ),
    file: page.locator(
      `[data-testid="file-offer"][data-offer-id="${(await single.json()).offer_ids[0]}"]`,
    ),
    folder: page.locator(
      `[data-testid="file-offer"][data-offer-id="${(await folder.json()).offer_ids[0]}"]`,
    ),
  };
}

test("@browser-conversation a successful settlement read repairs a sparse live history", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const target = await startConversation(page, 1440);
  const id = decodeURIComponent(target);
  await send(page, "pitkä ajo");
  await expect(
    page.getByTestId("stage-reply").filter({ hasText: "Pitkä ajo valmis." }),
  ).toBeVisible({ timeout: 25_000 });
  const { view, file } = await offerCards(page, target);
  // Settle once so the fixture rows have already been published. The next
  // turn won't replay them. On the following open, model a held range with
  // one row absent, as can happen when the stream carries the rows around
  // an invalidation but not the entry that caused it.
  await send(page, "Warm up the long history");
  await expect(answer(page, "Warm up the long history")).toBeVisible();
  const history = `**/api/v1/agents/${id}/history?*`;
  const fileId = await file.getAttribute("data-offer-id");
  type Entry = {
    entry_key: string;
    notice?: { file_offer?: { offer_id: string } };
  };
  let sparse = true;
  let omittedKey: string | undefined;
  let repairedResponse = false;
  await page.route(history, async (route) => {
    const response = await route.fetch();
    if (response.status() !== 200) return route.fulfill({ response });
    const body = await response.json();
    const entries = body.entries as Entry[];
    if (sparse) {
      const index = entries.findIndex(
        (entry) => entry.notice?.file_offer?.offer_id === fileId,
      );
      if (index > 0 && index < entries.length - 1) {
        omittedKey = entries[index].entry_key;
        entries.splice(index, 1);
        expect(entries.length).toBeGreaterThan(200);
        return route.fulfill({ response, json: body });
      }
    } else if (entries.some((entry) => entry.entry_key === omittedKey)) {
      repairedResponse = true;
    }
    return route.fulfill({ response });
  });
  await page.reload();
  await expect(view).toBeAttached();
  await expect(file).toHaveCount(0);
  expect(omittedKey).toBeTruthy();
  sparse = false;
  await send(page, "Settle across the missing history row");
  await expect(
    answer(page, "Settle across the missing history row"),
  ).toBeVisible();
  await expect.poll(() => repairedResponse).toBe(true);
  await expect(file).toBeAttached({ timeout: 7_000 });
  await expect(page.getByTestId("history-unavailable")).toHaveCount(0);
});

test("@loading-title the known title survives a reload while status is pending", async ({
  page,
}) => {
  const target = await startConversation(page, 1440);
  const id = decodeURIComponent(target);
  const title = "Synthetic conversation title";
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const agent = body.agents.find(
      (a: { agent_id: string }) => a.agent_id === id,
    );
    expect(agent).toBeTruthy();
    agent.title = {
      display: title,
      source: "native_session",
      generation_state: "not_requested",
      replaceable: true,
    };
    await route.fulfill({ response, json: body });
  });
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const status = `**/api/v1/conversations/${id.slice(3)}/status*`;
  await page.route(status, async (route) => {
    await held;
    await route.continue();
  });
  try {
    await page.reload();
    await expect(page.getByTestId("conversation-loading")).toBeVisible();
    await expect(page.getByTestId("workspace-title")).toHaveText(title);
    release();
    await expect(page.getByTestId("conversation-loading")).toHaveCount(0);
    await expect(page.getByTestId("workspace-title")).toHaveText(title);
  } finally {
    release();
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});

test("@since-away a view offered while away starts the unread batch", async ({
  page,
}) => {
  const target = await startConversation(page, 1440);
  // Preserve the last visible checkpoint across the new offer and reload.
  const id = decodeURIComponent(target);
  const native = await (
    await page.request.get(`/api/v1/agents/${id}/history`)
  ).json();
  const checkpoint = native.entries.at(-1).entry_key as string;
  const response = await page.request.get(
    `/fixture/view?target=${target}&native=1`,
  );
  expect(response.status()).toBe(200);
  const { view_id } = await response.json();
  await page.addInitScript(
    ({ id, checkpoint }) => {
      for (const key of Object.keys(sessionStorage)) {
        if (
          key.startsWith("nah:since-away:") &&
          key.endsWith(`${JSON.stringify(id)}]`)
        )
          sessionStorage.setItem(key, checkpoint);
      }
      let jumpAtEnd = false;
      const sample = () => {
        const stream = document.querySelector(".ah-conversation-stream");
        if (
          stream &&
          stream.scrollHeight - stream.scrollTop - stream.clientHeight < 2 &&
          document.querySelector('[data-testid="jump-new-since-away"]')
        )
          jumpAtEnd = true;
      };
      new MutationObserver(sample).observe(document, {
        childList: true,
        subtree: true,
      });
      Object.assign(window, { jumpAtEnd: () => jumpAtEnd });
    },
    { id, checkpoint },
  );
  await page.reload();
  const card = page
    .getByTestId("view-offer")
    .and(page.locator(`[data-view-id="${view_id}"]`));
  const row = page.locator(".ah-feed > li").filter({ has: card });
  await expect(row).toBeVisible();
  const divider = page.getByTestId("new-since-away-divider");
  await expect(divider).toBeInViewport();
  await expect
    .poll(() =>
      row.evaluate((el) =>
        el.previousElementSibling?.getAttribute("data-testid"),
      ),
    )
    .toBe("new-since-away-divider");
  await expect
    .poll(() =>
      page
        .locator(".ah-conversation-stream")
        .evaluate(
          (stream) =>
            stream.scrollHeight - stream.scrollTop - stream.clientHeight,
        ),
    )
    .toBeLessThan(2);
  await expect(page.getByTestId("jump-new-since-away")).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      (window as unknown as { jumpAtEnd: () => boolean }).jumpAtEnd(),
    ),
  ).toBe(false);
});

/** The corner control is always shown in the card's top-right corner and
 * the title keeps clear of it. */
async function expectCorner(card: Locator) {
  const reply = card.getByTestId("offer-reply");
  await expect(reply).toBeVisible();
  await expect(reply).toHaveAttribute("aria-pressed", "false");
  const c = await card.boundingBox();
  const r = await reply.boundingBox();
  const t = await card.getByTestId("offer-title").boundingBox();
  if (!c || !r || !t) throw new Error("no layout");
  expect(c.x + c.width - (r.x + r.width)).toBeLessThan(12);
  expect(r.y - c.y).toBeLessThan(12);
  expect(t.x + t.width).toBeLessThanOrEqual(r.x + 1);
}

const quote = (page: Page) =>
  page.locator('.ah-cbox [data-testid="composer-quote"]');

for (const width of [1440, 390]) {
  test(`a reply to a view card, a file card and one file of several reaches Pi with the offer's facts ${width}`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    const card = await offers(page, width);
    await expect(card.view).toBeVisible({ timeout: 20000 });
    await expect(card.file).toHaveAttribute("data-state", "ready");
    await expect(card.folder).toHaveAttribute("data-state", "ready");
    // The cards come from native history, so each has its control.
    await expect(card.folder.getByTestId("offer-reply")).toBeVisible({
      timeout: 20000,
    });
    for (const c of [card.view, card.file, card.folder]) await expectCorner(c);

    // The view: the field's quote is the title only; ✕ keeps the draft.
    await page.getByTestId("message-input").fill("luonnos");
    await card.view.getByTestId("offer-reply").click();
    await expect(card.view.getByTestId("offer-reply")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(quote(page)).toHaveAttribute("data-offer", "view");
    await expect(quote(page)).toContainText("Vastaat näkymään");
    await expect(quote(page).getByTestId("quote-jump")).toHaveText(
      "Synteettinen näkymä",
    );
    await expect(page.getByTestId("message-input")).toBeFocused();
    // Two lines at most; the clamp ends a cut title in "…".
    await expect(quote(page).locator(".ah-reply-body")).toHaveCSS(
      "-webkit-line-clamp",
      "2",
    );
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-testid="composer-quote"]')
          .analyze()
      ).violations,
    ).toEqual([]);
    await quote(page).getByTestId("quote-remove").click();
    await expect(quote(page)).toHaveCount(0);
    await expect(page.getByTestId("message-input")).toHaveValue("luonnos");
    await card.view.getByTestId("offer-reply").click();
    await send(page, "Vastaan näkymään");
    await expect(quote(page)).toHaveCount(0);
    await expect(
      answer(
        page,
        /View you offered: "Synteettinen näkymä" \(view_id v[a-z2-7]{26}\)\\nSource: site · opens index\.html · \d+ files · [\d.]+ (?:bytes|KB)\\n.*Vastaan näkymään/,
      ),
    ).toBeVisible({ timeout: 20000 });
    const viewReply = mine(page, "Vastaan näkymään");
    await expect(viewReply.getByTestId("user-content")).toHaveText(
      "Vastaan näkymään",
    );
    await expect(viewReply.getByTestId("sent-quote")).toHaveAttribute(
      "data-offer",
      "view",
    );
    await expect(viewReply.getByTestId("sent-quote")).toHaveText(
      /Agentin näkymä\s*Synteettinen näkymä/,
    );

    // One file.
    await card.file.getByTestId("offer-reply").click();
    await expect(quote(page)).toContainText("Vastaat tiedostoon");
    await expect(quote(page).getByTestId("quote-jump")).toHaveText(
      "kaavio.png",
    );
    await send(page, "Kaavio on väärin päin");
    await expect(
      answer(
        page,
        /File you offered: "kaavio\.png" \(offer_id f[a-z2-7]{26}\)\\nSource: kaavio\.png · image · [\d.]+ (?:bytes|KB)\\n.*Kaavio on väärin päin/,
      ),
    ).toBeVisible({ timeout: 20000 });
    await expect(
      mine(page, "Kaavio on väärin päin").getByTestId("sent-quote"),
    ).toHaveText(/Agentin tiedosto\s*kaavio\.png/);

    // One file of several, from its row in the file list beside (on a
    // phone over) the conversation.
    await card.folder.getByTestId("offer-open").click();
    const panel = page.getByTestId("offer-panel");
    await expect(panel).toBeVisible();
    const row = panel
      .locator(".ah-offer-folder-row")
      .filter({ has: page.locator('[data-path="etappi-2/c.png"]') });
    await row.hover();
    const rowReply = row.getByTestId("offer-row-reply");
    await expect(rowReply).toBeVisible();
    await expect(panel.getByTestId("offer-row-reply")).toHaveCount(5);
    await rowReply.click();
    if (width < 800) {
      // The panel covered the conversation; the reply goes back to the field.
      await expect(panel).toHaveCount(0);
    } else {
      await expect(rowReply).toHaveAttribute("aria-pressed", "true");
      // The whole offer's control is not the one pressed.
      await expect(card.folder.getByTestId("offer-reply")).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    }
    await expect(page.getByTestId("message-input")).toBeFocused();
    await expect(quote(page)).toContainText("Vastaat tiedostoon");
    await expect(quote(page).getByTestId("quote-jump")).toHaveText(
      "etappi-2/c.png",
    );
    await send(page, "Tämä kuva on sumea");
    await expect(
      answer(
        page,
        /File "etappi-2\/c\.png" in the files you offered as "Kumppanipaketti" \(offer_id f[a-z2-7]{26}\)\\nSource: paketti\/etappi-2\/c\.png · image · [\d.]+ (?:bytes|KB)\\n.*Tämä kuva on sumea/,
      ),
    ).toBeVisible({ timeout: 20000 });
    const fileReply = mine(page, "Tämä kuva on sumea").getByTestId(
      "sent-quote",
    );
    await expect(fileReply).toHaveText(/Agentin tiedosto\s*etappi-2\/c\.png/);

    // The sent quote leads back to the card it answered.
    await fileReply.click();
    const located = page.locator(".ah-search-target");
    await expect(located).toHaveCount(1);
    await expect(located).toContainText("Kumppanipaketti");
    await expect(located).toBeInViewport();
  });
}

test("a retired off choice leaves the cards' reply controls available", async ({
  page,
}) => {
  test.setTimeout(90000);
  const card = await offers(page, 1440);
  await expect(card.view.getByTestId("offer-reply")).toBeVisible({
    timeout: 20000,
  });
  await prefer(page, false);
  await page.reload();
  await expect(card.view).toBeVisible({ timeout: 20000 });
  await expect(card.file).toHaveAttribute("data-state", "ready");
  await expect(card.view.getByTestId("offer-reply")).toBeVisible();
  await card.view.getByTestId("offer-reply").click();
  await expect(quote(page)).toBeVisible();
});
