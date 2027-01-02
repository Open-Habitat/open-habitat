import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

const test = createHostTest(false, { BROWSER_HOST_VIEWS: "1" });
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
const hostOrigin = `https://app.oh.localhost:${port}`;
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
});
const prompt = "Tarkista Kalliojärven puhelinnäkymä.";
const draft = "Tämä luonnos ei lähde agentille.";
const capture = process.env.OH_HANDOFF_EVIDENCE;
const input = (page: Page) => page.getByTestId("message-input");
const card = (page: Page) => page.getByTestId("handoff-card");
const start = (page: Page) => page.getByTestId("handoff-start");
const idOf = (page: Page) =>
  new URL(page.url()).searchParams.get("conversation") ?? "";
const endpoint = (id: string) => `/api/v1/conversations/${id.slice(3)}/handoff`;

async function headers(page: Page) {
  const session = await (await page.request.get("/auth/session")).json();
  return { Origin: hostOrigin, "X-Agent-Host-CSRF": session.csrf as string };
}
async function setup(page: Page) {
  expect((await page.request.get("/fixture/taskfleet?status=empty")).ok()).toBe(
    true,
  );
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  const model = await page.request.post("/api/v1/pi/models", {
    headers: await headers(page),
    data: { provider: "openai-codex", model: "gpt-6.1-sol", thinking: "high" },
  });
  expect(model.ok()).toBe(true);
  await page.goto("/workspaces");
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi:/);
  return idOf(page);
}
async function send(page: Page, message: string) {
  await input(page).fill(message);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.locator("main")).toContainText(`Kysyit: "${message}"`);
}
async function state(page: Page, id: string) {
  const response = await page.request.get(endpoint(id));
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}
async function shot(page: Page, name: string) {
  if (!capture) return;
  mkdirSync(capture, { recursive: true, mode: 0o700 });
  await page.screenshot({ path: `${capture}/${name}.png` });
}

for (const width of [1440, 390]) {
  test(`@handoff agent offer starts one fresh conversation and keeps origin material (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    const source = await setup(page);
    const workspace = new URL(page.url()).pathname;
    await send(page, "fixture jatkumo");
    await expect(start(page)).toBeEnabled();
    const inspect = page.getByTestId("handoff-inspect");
    await expect(inspect).not.toBeFocused();
    await expect(inspect).toHaveCSS("outline-style", "none");
    await input(page).fill(draft);
    const offered = (await state(page, source)).offer;
    expect(offered.prompt).toContain(prompt);
    expect(offered.model_choice).toBeUndefined();
    await expect(card(page)).not.toContainText("Jatkuu mallilla");
    await expect(card(page)).not.toContainText(prompt, { useInnerText: true });
    await inspect.click();
    await expect(inspect).toHaveCSS("outline-style", "none");
    await expect(card(page)).toContainText(prompt, { useInnerText: true });
    const view = await (
      await page.request.get(
        `/fixture/view?target=${encodeURIComponent(source)}&page=large`,
      )
    ).json();
    const files = await (
      await page.request.get(
        `/fixture/files?target=${encodeURIComponent(source)}&set=types`,
      )
    ).json();
    expect(files.offer_ids.length).toBeGreaterThan(0);
    await page
      .getByTestId("view-offer")
      .and(page.locator(`[data-view-id="${view.view_id}"]`))
      .getByTestId("offer-open")
      .click();
    await expect(page.getByTestId("view-panel")).toBeVisible();
    await page.getByTestId("view-frame").evaluate((frame) => {
      frame.dataset.handoffMounted = "yes";
    });
    if (width < 400) await page.getByTestId("slot-conversation").click();
    await shot(page, `offer-${width}`);
    // Another tab can retry the same offer while the first opening is still
    // unconfirmed. Keep the fixture there so the requests cannot swap roles.
    expect((await page.request.get("/fixture/handoff-hold?on=1")).ok()).toBe(
      true,
    );
    const post = page.waitForResponse(
      (response) =>
        response.url().endsWith(endpoint(source)) &&
        response.request().method() === "POST",
    );
    await start(page).click();
    expect((await post).status()).toBe(200);
    const racing = page.request.post(endpoint(source), {
      headers: await headers(page),
      data: { action: "start", offer_id: offered.idempotency_key },
    });
    await expect.poll(() => idOf(page)).not.toBe(source);
    const dest = idOf(page);
    expect(dest).toMatch(/^pi:/);
    expect(new URL(page.url()).pathname).toBe(workspace);
    const collision = await racing;
    expect(collision.status()).toBe(409);
    expect((await collision.json()).error.code).toBe("handoff_in_progress");
    const checking = page.getByText(
      /^Tarkistetaan, että aloitusviesti tallentui/,
    );
    // Before Pi has stored it, the successor already shows its opening, not
    // a check the person has nothing to do about.
    const opening = page.getByTestId("handoff-opening");
    await expect(opening).toContainText(prompt);
    await expect(checking).toHaveCount(0);
    expect((await page.request.get("/fixture/handoff-hold?on=0")).ok()).toBe(
      true,
    );
    await expect(
      page.getByText("Sain jatkoehdotuksen. En julkaise mitään."),
    ).toBeVisible();
    await expect(opening).toContainText(prompt);
    await expect(opening).toContainText(
      "Edellisen keskustelun agentin aloitusviesti",
    );
    await expect(
      opening.getByRole("link", { name: "Edellinen keskustelu" }),
    ).toHaveAttribute("href", new RegExp(source));
    await expect(page.locator("main")).not.toContainText(
      "The person chose to open a fresh conversation",
    );
    await expect(checking).toHaveCount(0);
    await expect(input(page)).toHaveValue(draft);
    await expect
      .poll(async () => (await state(page, source)).transition_state)
      .toBe("archived");
    await expect(page.getByTestId("view-frame")).toHaveAttribute(
      "data-handoff-mounted",
      "yes",
    );
    if (width < 400) await expect(page.getByTestId("view-panel")).toBeHidden();
    await shot(page, `after-${width}`);
    const again = await page.request.post(endpoint(source), {
      headers: await headers(page),
      data: { action: "start", offer_id: offered.idempotency_key },
    });
    expect((await again.json()).transition.to).toBe(dest.slice(3));
    const history = await (
      await page.request.get(`/api/v1/agents/${dest}/history`)
    ).text();
    expect(history.split(prompt)).toHaveLength(2);
    expect(history).not.toContain(draft);
    expect(history).not.toContain("Kysyit");
    await page.reload();
    await expect(page.getByTestId("view-frame")).toBeAttached();
    if (width < 400) await expect(page.getByTestId("view-panel")).toBeHidden();
    await expect(opening.getByTestId("handoff-previous")).toHaveAttribute(
      "href",
      new RegExp(source),
    );
    const newView = await page.request.get(
      `/fixture/view?target=${encodeURIComponent(dest)}&native=1`,
    );
    expect(newView.ok()).toBe(true);
    await expect(page.getByTestId("assets-chip")).toHaveAttribute(
      "data-views",
      "2",
    );
    await page.getByTestId("assets-chip").click();
    const group = page.getByTestId("asset-origin");
    await expect(group).toBeVisible();
    await expect(group).not.toHaveAttribute("open", "");
    await group.locator("summary").click();
    const earlierRow = group.getByTestId("asset-open").first();
    const ownRow = page.getByTestId("assets-rows").getByTestId("asset-open");
    const positions = async (row: typeof earlierRow) => {
      await row.focus();
      await expect(row).toHaveCSS("display", /^(flex|grid)$/);
      await expect(row.locator("time")).toHaveCount(1);
      const x = async (el: typeof row) => {
        await expect(el).toBeVisible();
        const box = await el.boundingBox();
        if (!box) throw new Error("Asset has no layout");
        return box.x;
      };
      return {
        icon: await x(row.locator(".ah-offer-mark-s")),
        title: await x(row.locator(".ah-asset-title")),
        download: await x(row.locator("..").getByTestId("offer-download")),
      };
    };
    const own = await positions(ownRow);
    await expect(ownRow.locator("..").getByTestId("offer-reply")).toBeVisible();
    expect(await positions(earlierRow)).toEqual(own);
    await expect(group.getByTestId("offer-reply")).toHaveCount(0);
    await group
      .getByRole("link", { name: "Avaa keskustelu", exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(source));
    await expect(page.getByTestId("archived-foot")).toBeVisible();
    await expect(page.getByTestId("archived-foot-successor")).toHaveAttribute(
      "href",
      new RegExp(dest),
    );
    const forward = page.getByTestId("handoff-links").getByRole("link");
    await expect(forward).toHaveAttribute("href", new RegExp(dest));
    if (width > 400) {
      await forward.click();
      await page.request.get(
        `/fixture/view?target=${encodeURIComponent(dest)}`,
      );
      await send(page, "fixture jatkumo seuraava vaihe");
      await start(page).click();
      await expect.poll(() => idOf(page)).not.toBe(dest);
      const third = idOf(page);
      await expect
        .poll(async () => (await state(page, third)).ancestors)
        .toEqual([dest, source]);
      await page.reload();
      await page.getByTestId("assets-chip").click();
      const earlier = page.getByTestId("asset-origin");
      await expect(earlier).toHaveCount(2);
      await expect(
        page.locator('[data-testid="asset-origin"][open]'),
      ).toHaveCount(0);
    }
  });
}

test("@handoff names the chosen model and never substitutes after it becomes unavailable", async ({
  page,
}) => {
  test.setTimeout(60000);
  const source = await setup(page);
  await send(page, "fixture jatkumo model");
  await expect(start(page)).toBeEnabled();
  await expect(card(page)).toContainText("Jatkuu mallilla GPT-6 Astra");
  const offered = (await state(page, source)).offer;
  const choice = {
    provider: "openai-codex",
    model: "gpt-6-astra",
    thinking: "xhigh",
  };
  expect(offered.model_choice).toEqual(choice);

  const scenario = async (value: string) => {
    expect(
      (await page.request.get(`/fixture/scenario?value=${value}`)).ok(),
    ).toBe(true);
  };
  await scenario("handoff-model-removed");
  try {
    await start(page).click();
    await expect(card(page).getByRole("status")).toContainText(
      "Jatkon malli tai päättelytaso ei ole käytettävissä",
    );
    expect(idOf(page)).toBe(source);
    expect((await state(page, source)).transition).toBeUndefined();
  } finally {
    await scenario("ready");
  }
  // Read the same durable offer from a newly observed conversation state.
  await page.reload();
  await expect(card(page)).toHaveAttribute(
    "data-offer-id",
    offered.idempotency_key,
  );
  await start(page).click();
  await expect(page.getByTestId("handoff-opening")).toContainText(prompt);
  const successor = idOf(page);
  expect(successor).not.toBe(source);
  const status = await page.request.get(
    `/api/v1/conversations/${successor.slice(3)}/status`,
  );
  expect(status.ok()).toBe(true);
  expect((await status.json()).startup_choice).toMatchObject(choice);
});

test("@handoff a stopped source still offers and starts the same continuation", async ({
  page,
}) => {
  const source = await setup(page);
  await send(page, "fixture jatkumo");
  await expect(start(page)).toBeEnabled();
  const offered = (await state(page, source)).offer;
  expect((await page.request.get("/fixture/idle-stop")).ok()).toBe(true);
  await expect
    .poll(async () => {
      const response = await page.request.get(
        `/api/v1/conversations/${source.slice(3)}/status`,
      );
      return (await response.json()).state;
    })
    .toBe("stopped");
  expect((await state(page, source)).offer).toEqual(offered);
  await page.reload();
  await expect(card(page)).toHaveAttribute(
    "data-offer-id",
    offered.idempotency_key,
  );
  await start(page).click();
  await expect.poll(() => idOf(page)).not.toBe(source);
  await expect(page.getByTestId("handoff-opening")).toContainText(prompt);
  await expect
    .poll(async () => (await state(page, source)).transition_state)
    .toBe("archived");
});

test("@handoff stale actions are refused and a failed native start can be retried", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const source = await setup(page);
  await send(page, "fixture jatkumo");
  await expect(start(page)).toBeEnabled();
  const first = (await state(page, source)).offer.idempotency_key;
  await send(page, "Muutos seuraavaan vaiheeseen");
  await expect(start(page)).toHaveCount(0);
  const post = async (offer_id: string) =>
    page.request.post(endpoint(source), {
      headers: await headers(page),
      data: { action: "start", offer_id },
    });
  expect((await (await post(first)).json()).error.code).toBe("handoff_stale");
  await send(page, "fixture jatkumo toisella vuorolla");
  await expect(start(page)).toBeEnabled();
  const second = (await state(page, source)).offer.idempotency_key;
  expect(second).toBeTruthy();
  await send(page, "fixture jatkumo kolmannella vuorolla");
  await expect(start(page)).toBeEnabled();
  await input(page).fill(draft);
  const third = (await state(page, source)).offer.idempotency_key;
  await expect(card(page)).toHaveAttribute("data-offer-id", third);
  expect((await page.request.get("/fixture/pi-start-fail?on=1")).ok()).toBe(
    true,
  );
  await start(page).click();
  await expect(card(page)).toContainText("Jatko ei käynnistynyt");
  await expect(input(page)).toHaveValue(draft);
  expect(idOf(page)).toBe(source);
  expect((await state(page, source)).transition).toBeUndefined();
  await page.request.get("/fixture/pi-start-fail?on=0");
  await expect(start(page)).toBeEnabled();
  await start(page).click();
  await expect.poll(() => idOf(page)).not.toBe(source);
  await expect
    .poll(async () => (await state(page, source)).transition_state)
    .toBe("archived");
});

for (const width of [1440, 390]) {
  test(`@handoff late confirmation settles the successor after a timeout (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(110000);
    await page.setViewportSize({ width, height: 900 });
    const source = await setup(page);
    await send(page, "fixture jatkumo");
    await expect(start(page)).toBeEnabled();
    expect((await page.request.get("/fixture/handoff-hold?on=1")).ok()).toBe(
      true,
    );
    await start(page).click();
    await expect.poll(() => idOf(page)).not.toBe(source);
    const dest = idOf(page);
    const checking = page.getByText(
      /^Tarkistetaan, että aloitusviesti tallentui/,
    );
    const kept = page.getByText(/^Edellinen keskustelu on avoinna/);
    const opening = page.getByTestId("handoff-opening");
    await expect(opening).toContainText(prompt);
    await expect(checking).toHaveCount(0);
    await expect
      .poll(async () => (await state(page, source)).transition_state, {
        timeout: 55000,
      })
      .toBe("source_kept");
    await expect(checking).toHaveCount(0);
    await expect(kept).toBeInViewport({ ratio: 1 });
    // The opening, still unsaved, carries the way back.
    await expect(opening.getByTestId("handoff-previous")).toHaveAttribute(
      "href",
      new RegExp(source),
    );
    expect((await state(page, source)).next_available).toBe(true);
    await expect(
      page.getByTestId("handoff-links").getByRole("link"),
    ).toHaveCount(0);
    await expect(page.getByTestId("handoff-links")).toBeInViewport({
      ratio: 1,
    });
    // Releasing confirmation can update the browser immediately. Check the
    // source-kept controls while that state is still held.
    expect((await page.request.get("/fixture/handoff-hold?on=0")).ok()).toBe(
      true,
    );
    await expect
      .poll(async () => (await state(page, source)).transition_state, {
        timeout: 15000,
      })
      .toBe("archived");
    expect((await state(page, dest)).previous_state).toBe("archived");
    await expect(kept).toHaveCount(0);
    await expect(page.getByTestId("handoff-links")).toHaveCount(0);
    await expect(opening.getByTestId("handoff-previous")).toBeVisible();
  });
}

for (const width of [1440, 390]) {
  test(`@handoff a wake refusal stays readable until the person acts (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    const source = await setup(page);
    await send(page, "fixture jatkumo");
    await expect(start(page)).toBeEnabled();
    const wake = new URLSearchParams({
      id: source,
      note: "Synthetic wake already in flight",
    });
    expect(
      (await page.request.get(`/fixture/wake-attempted?${wake}`)).ok(),
    ).toBe(true);
    const chip = page.getByTestId("wake-chip");
    await expect(chip).toBeVisible();
    await start(page).click();
    const problem = card(page).getByTestId("handoff-problem");
    await expect(problem).toBeVisible();
    await expect(problem).toBeInViewport();
    await expect(start(page)).toBeEnabled();
    expect(idOf(page)).toBe(source);
    // Cancelling the wake re-observes the offer; the refusal stays until the
    // person acts on the card.
    await chip.click();
    await page.getByTestId("wake-bar").getByTestId("wake-cancel").click();
    await expect(chip).toHaveCount(0);
    await expect(problem).toBeVisible();
    await expect(problem).toBeInViewport();
    await start(page).click();
    await expect.poll(() => idOf(page)).not.toBe(source);
    await expect(page.getByTestId("handoff-opening")).toBeVisible();
  });
}

test("@handoff holds a due wake through the switch, then delivers it once to the successor", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const source = await setup(page);
  await send(page, "fixture jatkumo");
  await expect(start(page)).toBeEnabled();
  const note = "Kertaherätys toisessa vaiheessa";
  const due = Date.now() + 4500;
  const at = new Date(due).toISOString();
  const wake = new URLSearchParams({ id: source, at, note });
  expect((await page.request.get(`/fixture/wake?${wake}`)).ok()).toBe(true);
  expect((await page.request.get("/fixture/handoff-hold?on=1")).ok()).toBe(
    true,
  );
  await start(page).click();
  await expect.poll(() => idOf(page)).not.toBe(source);
  const dest = idOf(page);
  await expect.poll(() => Date.now()).toBeGreaterThan(due);
  const fire = async () =>
    (await (await page.request.get("/fixture/due-wakes")).json()).fired;
  expect(await fire()).toBe(0);
  expect((await state(page, source)).transition_state).toBe("opening");
  expect((await page.request.get("/fixture/handoff-hold?on=0")).ok()).toBe(
    true,
  );
  await expect
    .poll(async () => (await state(page, source)).transition_state)
    .toBe("archived");
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const successor = snapshot.agents.find(
    (row: { agent_id: string }) => row.agent_id === dest,
  );
  expect(successor.wakes).toHaveLength(1);
  expect(Date.parse(successor.wakes[0].at)).toBe(due);
  expect(await fire()).toBe(1);
  expect(await fire()).toBe(0);
  const history = async (id: string) =>
    (await page.request.get(`/api/v1/agents/${id}/history`)).text();
  await expect
    .poll(async () => (await history(dest)).split(note).length)
    .toBe(2);
  expect(await history(source)).not.toContain(note);
});

for (const width of [1440, 390]) {
  test(`@handoff moves an active worker to the successor (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    const source = await setup(page);
    const run = "01m53wnktnxb4w2xgdd79a66de";
    const worker = async (ask = "") => {
      expect(
        (
          await page.request.get(
            `/fixture/taskfleet?parent=${source.slice(3)}&workspace=git-project&status=running&ask=${ask}`,
          )
        ).ok(),
      ).toBe(true);
    };
    await worker(width === 390 ? "open" : "");
    if (width === 1440) {
      await input(page).fill("fixture taskfleet wait");
      await page.getByTestId("send").click();
      await expect(page.getByText("Fixture progress reply")).toBeVisible();
      // A Taskfleet wait belongs to its worker row, not the process pill.
      await page.getByTestId("background-spinoffs").click();
      await page.getByTestId("stop-wait").click();
      await expect(page.getByText("Fixture wake reply")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("ended-runs")).toHaveCount(0);
    }
    await send(page, "fixture jatkumo");
    const list = async (id: string) => {
      const response = await page.request.get(`/api/v1/agents/${id}/spinoffs`);
      expect(response.ok(), await response.text()).toBe(true);
      return (await response.json()).runs as {
        run_id: string;
        state: string;
      }[];
    };
    await expect
      .poll(() => list(source))
      .toEqual([
        expect.objectContaining({
          run_id: run,
          other_repository: "git-project",
        }),
      ]);
    await expect(start(page)).toBeEnabled();
    const pill = page.getByTestId("background-spinoffs");
    await expect(pill).toHaveAttribute("data-count", "1");
    if (width === 1440) {
      const refuse = async (on: boolean) =>
        expect(
          (await page.request.get(`/fixture/handoff-refuse?on=${+on}`)).ok(),
        ).toBe(true);
      await refuse(true);
      await start(page).click();
      await expect(card(page)).toContainText("Jatko ei käynnistynyt");
      expect((await state(page, source)).transition).toBeUndefined();
      expect(await list(source)).toEqual([
        expect.objectContaining({ run_id: run }),
      ]);
      await refuse(false);
    }
    const hold = async (on: boolean) =>
      expect(
        (await page.request.get(`/fixture/handoff-hold?on=${+on}`)).ok(),
      ).toBe(true);
    await hold(true);
    await start(page).click();
    await expect(page.getByTestId("handoff-opening")).toBeVisible({
      timeout: 10000,
    });
    const dest = idOf(page);
    expect(dest).not.toBe(source);
    // The last known source row stays visible even though the successor
    // has not yet become the worker's owner.
    await expect(pill).toHaveAttribute("data-count", "1");
    // A reply from the bridge is not a durable successor. A crash here
    // must not orphan the run in a conversation with no native history.
    expect(await list(source)).toEqual([
      expect.objectContaining({ run_id: run }),
    ]);
    await hold(false);
    await expect(page.locator("main")).toContainText(
      `Fixture worker IDs: ${run}`,
    );
    await expect.poll(() => list(source)).toEqual([]);
    await expect
      .poll(async () => (await state(page, source)).transition_state)
      .toBe("archived");

    await expect(pill).toHaveAttribute("data-count", "1");
    if (width === 1440) {
      await expect(pill).toHaveAttribute("data-working", "1");
      const rail = page.getByRole("navigation");
      await expect(rail.getByTestId(`agent-item-${dest}`)).toHaveClass(
        /ah-waiting-spinoff/,
      );
      await expect(rail.getByTestId(`agent-item-${source}`)).toHaveCount(0);
      // Even though Taskfleet still names the source as creator, a new
      // question now belongs to the successor. On phone the ask was open
      // already at the point of handoff, and is not reset by the move.
      await worker("open");
    }
    await expect
      .poll(() => list(dest))
      .toEqual([
        expect.objectContaining({ run_id: run, state: "waiting_parent" }),
      ]);
    expect((await list(dest))[0]).not.toHaveProperty("parent_ask");
    await pill.click();
    await page.getByTestId("spinoff-ui-test-ok").click();
    await expect(page).toHaveURL(new RegExp(`spinoff=${run}`));
    await expect(page.getByTestId("worker-parent-ask")).toHaveCount(0);
  });
}

async function offerWithQuestions(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  const source = await setup(page);
  await send(page, "Fixture: open two questions");
  await send(page, "fixture jatkumo");
  const item = `agent-item-${source}`;
  await expect(page.getByTestId("rail-yours").getByTestId(item)).toBeVisible();
  return source;
}

test("@handoff keeps predecessor questions readable while their move is held", async ({
  page,
}) => {
  const source = await offerWithQuestions(page);
  expect((await page.request.get("/fixture/handoff-hold?on=1")).ok()).toBe(
    true,
  );
  await start(page).click();
  await expect(page.getByTestId("handoff-opening")).toBeVisible();
  expect(idOf(page)).not.toBe(source);
  // Wait for the successor's controls: loading already suppresses Reply.
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  expect((await state(page, source)).transition_state).toBe("opening");
  const questions = page.getByTestId("open-questions-notice");
  await expect(questions).toContainText(/2 (avointa|open)/);
  await questions.click();
  const pendingPanel = page.getByTestId("open-questions-panel");
  await expect(pendingPanel).toContainText("Which day should we meet?");
  await expect(pendingPanel.getByTestId("open-question-reply")).toHaveCount(0);
  await expect(
    pendingPanel.getByTestId("open-question-inline-answer"),
  ).toHaveCount(0);
});

test("@handoff moves open questions to the successor and archives the source", async ({
  page,
}) => {
  const source = await offerWithQuestions(page);
  await start(page).click();
  await expect(page.getByTestId("handoff-opening")).toBeVisible();
  const dest = idOf(page);
  expect(dest).not.toBe(source);
  await expect
    .poll(async () => (await state(page, source)).transition_state, {
      timeout: 15000,
    })
    .toBe("archived");
  expect((await state(page, dest)).previous_state).toBe("archived");
  await expect(page.getByTestId("open-questions-notice")).toContainText(
    /2 (avointa|open)/,
  );
  await page.getByTestId("open-questions-notice").click();
  await expect(page.getByTestId("open-questions-panel")).toContainText(
    "Which day should we meet?",
  );
  await expect(page.getByTestId("open-questions-panel")).toContainText(
    "What budget should we use?",
  );
  // A stale tab can still address the moved question to the source ID.
  // The host queues it in the successor, whose count must follow that queue.
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const { entry_key } = snapshot.agents.find(
    (agent: { agent_id: string }) => agent.agent_id === dest,
  ).open_questions[0];
  await expect(page.getByTestId("composer-stop")).toHaveCount(0);
  await page.request.get("/fixture/scenario?value=pi-visual-hold");
  await input(page).fill("Hold before the moved answer");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("composer-stop")).toBeVisible();
  const answer = await page.request.post(
    `/api/v1/conversations/${source.slice(3)}/send`,
    {
      headers: await headers(page),
      data: {
        message: "Tuesday",
        command_id: crypto.randomUUID(),
        reply_to: { entry_key },
      },
    },
  );
  expect(answer.ok(), await answer.text()).toBe(true);
  const notice = page.getByTestId("open-questions-notice");
  await expect(notice).toContainText(/1 (avoin|open)/);
  await page.getByTestId("composer-restore-queue").click();
  await expect(notice).toContainText(/2 (avointa|open)/);
  await expect(page.getByTestId("composer-quote")).toContainText(
    "Which day should we meet?",
  );
  await expect(
    page.getByTestId("rail-yours").getByTestId(`agent-item-${dest}`),
  ).toBeVisible();
  const questionPanel = page.getByTestId("open-questions-panel");
  const restored = questionPanel.locator(".ah-question-item").filter({
    hasText: "Which day should we meet?",
  });
  await restored
    .getByTestId("open-question-inline-answer")
    .fill("Tuesday works.");
  await expect(restored.getByTestId("open-question-send-answer")).toBeEnabled();
  // The archived source's own transcript shows that the questions moved.
  const workspace = new URL(page.url()).pathname;
  await page.goto(`${workspace}?conversation=${source}`);
  await expect(page.getByTestId("question-moved")).toHaveCount(2);
});

test("@handoff keeps an offer link on a moved question", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const source = await setup(page);
  const target = encodeURIComponent(source);
  const viewResponse = await page.request.get(`/fixture/view?target=${target}`);
  expect(viewResponse.ok()).toBe(true);
  const view = (await viewResponse.json()).view_id;
  const filesResponse = await page.request.get(
    `/fixture/files?target=${target}&set=single`,
  );
  expect(filesResponse.ok()).toBe(true);
  const file = (await filesResponse.json()).offer_ids[0];
  await send(page, `Fixture: ask about backups ${view} ${file}`);
  await send(page, "fixture jatkumo");
  await start(page).click();
  await expect(page.getByTestId("handoff-opening")).toBeVisible();
  const dest = idOf(page);
  expect(dest).not.toBe(source);
  await expect
    .poll(async () => (await state(page, source)).transition_state, {
      timeout: 15000,
    })
    .toBe("archived");
  await expect(page.getByTestId("open-questions-notice")).toBeVisible();
  await page.getByTestId("open-questions-notice").click();
  const panel = page.getByTestId("open-questions-panel");
  await panel.getByTestId("open-question-details").click();
  await expect(panel.getByTestId("open-question-offer")).toHaveCount(2);
  await expect(panel.getByTestId("open-question-offer-status")).toHaveCount(0);
  await expect(
    panel.getByTestId("open-question-offer-tab").first(),
  ).toBeVisible();
});

const handoffProcessCopy = {
  fi: {
    locale: "fi-FI",
    heading: "Jatketaanko uudessa keskustelussa?",
    confirm: "Jatka ja pysäytä",
    startFailed: "Jatko ei käynnistynyt",
    commandNote: "Prosessien keskeneräinen työ ja lokit voivat kadota.",
    restoreNote: "Palautus ei käynnistä pysäytettyjä prosesseja uudelleen.",
    runsMove:
      "Tämän keskustelun Taskfleet-ajot siirtyvät uuteen keskusteluun itsestään.",
  },
  en: {
    locale: "en-US",
    heading: "Continue in a new conversation?",
    confirm: "Continue and stop",
    startFailed: "The continuation didn't start",
    commandNote:
      "Stopping background processes can lose unfinished work and logs.",
    restoreNote: "Restore does not start stopped processes again.",
    runsMove:
      "This conversation’s Taskfleet runs move to the new conversation on their own.",
  },
} as const;

async function openProcessesWithHandoffOffer(page: Page) {
  const source = await setup(page);
  await input(page).fill("fixture archive processes");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(
    page.locator('[data-testid="stage-reply"][data-reply-role="final"]').last(),
  ).toContainText("Käynnistin esikatselun ja testit.");
  await send(page, "fixture jatkumo prosessin aikana");
  await expect(start(page)).toBeEnabled();
  const offered = (await state(page, source)).offer;
  expect(offered).toBeTruthy();
  const processes = await (
    await page.request.get(`/api/v1/conversations/${source.slice(3)}/processes`)
  ).json();
  expect(
    processes.processes
      .filter((p: { status: string }) => p.status === "running")
      .map((p: { id: string }) => p.id)
      .sort(),
  ).toEqual(["proc_a11a", "proc_b22b"]);
  return { source, offered };
}

for (const width of [1440, 390]) {
  for (const lang of ["fi", "en"] as const) {
    const text = handoffProcessCopy[lang];
    test.describe(`@handoff processes ${width} ${lang}`, () => {
      test.use({ locale: text.locale });

      test(`asks once, cancels without change, and names stopped processes to the successor (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(120000);
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        const { source, offered } = await openProcessesWithHandoffOffer(page);
        const sourceURL = page.url();
        await start(page).click();
        const dialog = page.getByTestId("archive-confirmation");
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole("heading")).toHaveText(text.heading);
        const rows = dialog.getByTestId("archive-process-row");
        await expect(rows).toHaveCount(2);
        await expect(rows.nth(0)).toContainText("preview");
        await expect(rows.nth(0)).not.toContainText("npm run dev");
        await expect(rows.nth(1)).toContainText("tests");
        await expect(rows.nth(1)).not.toContainText("npm test -- --watch");
        await rows.nth(0).getByTestId("archive-process-command").click();
        await expect(rows.nth(0)).toContainText("npm run dev");
        await rows.nth(1).getByTestId("archive-process-command").click();
        await expect(rows.nth(1)).toContainText("npm test -- --watch");
        await expect(dialog).toContainText(text.commandNote);
        await expect(dialog).toContainText(text.runsMove);
        await expect(dialog).not.toContainText(text.restoreNote);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        const axe = await new AxeBuilder({ page })
          .include('[data-testid="archive-confirmation"]')
          .analyze();
        expect(axe.violations).toEqual([]);
        await shot(page, `handoff-question-${width}-${lang}`);

        await dialog.getByTestId("archive-process-cancel").click();
        await expect(dialog).toHaveCount(0);
        await expect(page).toHaveURL(sourceURL);
        await expect(start(page)).toBeEnabled();
        expect((await state(page, source)).offer.idempotency_key).toBe(
          offered.idempotency_key,
        );
        const still = await (
          await page.request.get(
            `/api/v1/conversations/${source.slice(3)}/processes`,
          )
        ).json();
        expect(
          still.processes.filter(
            (p: { status: string }) => p.status === "running",
          ),
        ).toHaveLength(2);

        await start(page).click();
        await expect(dialog).toBeVisible();
        await expect(dialog.getByTestId("archive-process-confirm")).toHaveText(
          text.confirm,
        );
        const replied = page.waitForResponse(
          (response) =>
            response.url().endsWith(endpoint(source)) &&
            response.request().method() === "POST",
        );
        await dialog.getByTestId("archive-process-confirm").click();
        expect((await replied).status()).toBe(200);
        await expect.poll(() => idOf(page)).not.toBe(source);
        await expect(page.getByTestId("handoff-opening")).toBeVisible();
        await expect(page.locator("main")).toContainText(
          "Fixture stopped processes:",
        );
        await expect(page.locator("main")).toContainText(
          "preview: npm run dev",
        );
        await expect(page.locator("main")).toContainText(/src\/ordinary-dir/);
        await expect
          .poll(async () => (await state(page, source)).transition_state)
          .toBe("archived");
        const stopped = await (
          await page.request.get(
            `/api/v1/conversations/${source.slice(3)}/processes`,
          )
        ).json();
        expect(
          stopped.processes.filter(
            (p: { status: string }) => p.status === "running",
          ),
        ).toHaveLength(0);
        const sourceHistory = await (
          await page.request.get(`/api/v1/agents/${source}/history`)
        ).text();
        // The stopped list is in the handoff card; the agent-only record adds
        // no English extension card to the person's history.
        expect(sourceHistory).not.toContain("stopped for the handoff");
        expect(sourceHistory).not.toContain("Extension message");
        await shot(page, `handoff-after-${width}-${lang}`);
      });

      test(`a failed opening keeps the source and names what stopped (${width}, ${lang})`, async ({
        page,
      }) => {
        test.setTimeout(120000);
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        const { source } = await openProcessesWithHandoffOffer(page);
        expect(
          (await page.request.get("/fixture/handoff-refuse?on=1")).ok(),
        ).toBe(true);
        try {
          await start(page).click();
          const dialog = page.getByTestId("archive-confirmation");
          await expect(dialog).toBeVisible();
          await dialog.getByTestId("archive-process-confirm").click();
          await expect(card(page)).toContainText(text.startFailed);
          await expect(card(page).getByTestId("handoff-stopped")).toContainText(
            "preview (npm run dev)",
          );
          expect(idOf(page)).toBe(source);
          expect((await state(page, source)).transition).toBeUndefined();
          expect((await state(page, source)).offer).toBeTruthy();
          await expect(start(page)).toBeEnabled();
          const stopped = await (
            await page.request.get(
              `/api/v1/conversations/${source.slice(3)}/processes`,
            )
          ).json();
          expect(
            stopped.processes.filter(
              (p: { status: string }) => p.status === "running",
            ),
          ).toHaveLength(0);
          const history = await (
            await page.request.get(`/api/v1/agents/${source}/history`)
          ).text();
          expect(history).not.toContain("stopped for the handoff");
          expect(history).not.toContain("Extension message");
          await shot(page, `handoff-failed-${width}-${lang}`);
        } finally {
          await page.request.get("/fixture/handoff-refuse?on=0");
        }
      });
    });
  }
}

// Records every visible state change from the press until well after the
// opening, so a passing end state cannot hide a start page, a generic title,
// a warning or a jump that only lasted a moment on the way there.
type Sample = {
  id: string;
  startPage: boolean;
  loading: boolean;
  gap: boolean;
  title: string;
  arrival: string;
  card: string | null;
  cardHeight: number | null;
  opening: string | null;
  back: boolean;
  openingTop: number | null;
  yours: string[];
  running: string[];
  replied: boolean;
};
async function recordSequence(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __handoffSeq: unknown[] };
    w.__handoffSeq = [];
    const q = (s: string) => document.querySelector(s);
    let last = "";
    const sample = () => {
      const card = q('[data-testid="handoff-card"]');
      const opening = q('[data-testid="handoff-opening"]');
      const state = {
        id: new URL(location.href).searchParams.get("conversation") ?? "",
        startPage: !!q('[data-testid="start-here"]'),
        loading: !!q('[data-testid="conversation-loading"]'),
        gap: !!q('[data-testid="event-gap"]'),
        title:
          q('[data-testid="conversation-title"]')?.textContent?.trim() ?? "",
        arrival: q('[data-testid="handoff-arrival"]')?.textContent ?? "",
        card: card ? (card.getAttribute("data-state") ?? "offer") : null,
        cardHeight: card
          ? Math.round(card.getBoundingClientRect().height)
          : null,
        opening: opening?.querySelector("p")?.textContent ?? null,
        back: !!opening?.querySelector('[data-testid="handoff-previous"]'),
        openingTop: opening
          ? Math.round(opening.getBoundingClientRect().top)
          : null,
        yours: [
          ...document.querySelectorAll(
            '[data-testid="rail-yours"] [data-testid^="agent-item-"]',
          ),
        ].map((row) => row.getAttribute("data-testid")?.slice(11) ?? ""),
        running: [
          ...document.querySelectorAll(
            '[data-testid="rail-running"] [data-testid^="agent-item-"]',
          ),
        ].map((row) => row.getAttribute("data-testid")?.slice(11) ?? ""),
        replied: (q("main")?.textContent ?? "").includes(
          "Sain jatkoehdotuksen",
        ),
      };
      const key = JSON.stringify(state);
      if (key !== last) {
        last = key;
        w.__handoffSeq.push(state);
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
}

for (const width of [1440, 390]) {
  test(`@handoff opening goes straight from the card to the named successor (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    const source = await setup(page);
    await send(page, "fixture jatkumo");
    await expect(start(page)).toBeEnabled();
    const offered = (await state(page, source)).offer;
    // A slow Pi start, a slow first history read and a slow opening turn,
    // as on a loaded host.
    await page.route("**/api/v1/agents/*/history*", async (route) => {
      if (!route.request().url().includes(source.slice(3)))
        await new Promise((r) => setTimeout(r, 1200));
      await route.continue();
    });
    for (const hold of ["pi-start-hold", "handoff-hold"])
      expect((await page.request.get(`/fixture/${hold}?on=1`)).ok()).toBe(true);
    const before = await card(page).boundingBox();
    await recordSequence(page);
    await start(page).click();
    await expect(card(page)).toHaveAttribute("data-state", "opening");
    await expect(input(page)).toBeFocused();
    await page.keyboard.type(draft);
    await input(page).evaluate((field: HTMLTextAreaElement) =>
      field.setSelectionRange(2, 5),
    );
    // Observe the actual rail update before releasing the held Pi. A fixed
    // sleep can let the route change before a loaded browser sees the row.
    await expect(
      page
        .getByTestId("rail-running")
        .getByTestId(/^agent-item-pi:/)
        .filter({ hasText: offered.title }),
    ).toBeAttached({ timeout: 15000 });
    expect((await page.request.get("/fixture/pi-start-hold?on=0")).ok()).toBe(
      true,
    );
    await expect.poll(() => idOf(page), { timeout: 20000 }).not.toBe(source);
    const dest = idOf(page);
    await expect(input(page)).toHaveValue(draft);
    await expect(input(page)).toBeFocused();
    expect(
      await input(page).evaluate((field: HTMLTextAreaElement) => [
        field.selectionStart,
        field.selectionEnd,
      ]),
    ).toEqual([2, 5]);
    await expect(page.getByTestId("handoff-arrival")).toContainText(
      offered.title,
    );
    await page.waitForTimeout(2000);
    expect((await page.request.get("/fixture/handoff-hold?on=0")).ok()).toBe(
      true,
    );
    await expect(page.getByText("Sain jatkoehdotuksen.")).toBeVisible();
    await expect
      .poll(async () => (await state(page, source)).transition_state)
      .toBe("archived");
    await expect(
      page.getByTestId(`agent-item-${source}`).filter({ visible: true }),
    ).toHaveCount(0);
    await page.waitForTimeout(1000);
    const seq = (await page.evaluate(
      () => (window as unknown as { __handoffSeq: unknown[] }).__handoffSeq,
    )) as Sample[];
    const at = (i: number) => JSON.stringify(seq[i]);
    let openingTop: number | null = null;
    const pressed = seq.findIndex((sample) => sample.card === "opening");
    expect(pressed).toBeGreaterThan(-1);
    for (const [i, sample] of seq.entries()) {
      if (i < pressed) continue;
      expect(sample.startPage, at(i)).toBe(false);
      expect(sample.loading, at(i)).toBe(false);
      expect(sample.gap, at(i)).toBe(false);
      if (!sample.replied) expect(sample.yours, at(i)).not.toContain(dest);
      // Until the successor's view replaces it, the pressed card stays one
      // state at its own size.
      if (sample.id === source || sample.card) {
        expect(sample.card, at(i)).not.toBe("offer");
        if (sample.card)
          expect(
            Math.abs((sample.cardHeight ?? 0) - (before?.height ?? 0)),
            at(i),
          ).toBeLessThanOrEqual(1);
      }
      if (sample.id !== dest || sample.card) continue;
      expect(sample.title.startsWith(offered.title), at(i)).toBe(true);
      expect(sample.opening?.startsWith(prompt), at(i)).toBe(true);
      expect(sample.back, at(i)).toBe(true);
      openingTop ??= sample.openingTop;
      expect(sample.openingTop, at(i)).toBe(openingTop);
    }
    expect(openingTop).not.toBeNull();
    const announcements = seq.filter(
      (sample, index) =>
        sample.arrival && sample.arrival !== seq[index - 1]?.arrival,
    );
    expect(announcements).toHaveLength(1);
    expect(announcements[0].arrival).toContain(offered.title);
    // The slow start was observed: the successor was listed while the person
    // still saw the pressed card, and as working.
    expect(
      seq.some(
        (sample) => sample.id === source && sample.running.includes(dest),
      ),
    ).toBe(true);
    expect(seq.at(-1)?.id).toBe(dest);
  });
}

test("@handoff keeps the offered title when history beats the named snapshot", async ({
  page,
}) => {
  const source = await setup(page);
  await send(page, "fixture jatkumo");
  await expect(start(page)).toBeEnabled();
  const offer = (await state(page, source)).offer;
  let placeholderRead = false;
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    for (const agent of json.agents ?? []) {
      if (agent.agent_id === source || agent.title.display !== offer.title)
        continue;
      placeholderRead = true;
      agent.title = { display: "Conversation", source: "new_conversation" };
    }
    await route.fulfill({ response, json });
  });
  await recordSequence(page);
  await start(page).click();
  await expect(page.getByTestId("handoff-opening")).toContainText(prompt);
  await expect(page.getByText("Sain jatkoehdotuksen.")).toBeVisible();
  await expect.poll(() => placeholderRead).toBe(true);
  await expect(page.getByTestId("conversation-title")).toContainText(
    offer.title,
  );
  const seq = (await page.evaluate(
    () => (window as unknown as { __handoffSeq: unknown[] }).__handoffSeq,
  )) as Sample[];
  const successor = seq.filter(
    (sample) => sample.id === idOf(page) && !sample.card,
  );
  expect(successor.length).toBeGreaterThan(0);
  for (const sample of successor) expect(sample.title).toContain(offer.title);
});

test("@handoff names the rule that excludes the continuation's model", async ({
  page,
}) => {
  test.setTimeout(60000);
  const source = await setup(page);
  await send(page, "fixture jatkumo model");
  await expect(start(page)).toBeEnabled();
  const rules = "/api/v1/server/site-rules";
  const { revision } = await (await page.request.get(rules)).json();
  const saved = await page.request.put(rules, {
    headers: await headers(page),
    data: {
      revision,
      for: "everyone",
      id: "ai.providers",
      value: ["anthropic"],
    },
  });
  expect(saved.ok(), await saved.text()).toBe(true);
  await start(page).click();
  // The model is the host's data, not wording.
  await expect(card(page).getByTestId("handoff-rule")).toContainText(
    "openai-codex/gpt-6-astra",
  );
  expect(idOf(page)).toBe(source);
  expect((await state(page, source)).transition).toBeUndefined();
});
