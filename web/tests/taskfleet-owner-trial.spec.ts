import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

const api = "/api/v1/conversations/taskfleet-pi";
const feature = "taskfleet-owner-pi";
const unavailable = {
  pi: "unavailable",
  claude: "unavailable",
  codex: "unavailable",
  agy: "unavailable",
};

async function signIn(page: Page, code = 42) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page
    .getByRole("link")
    .and(page.locator(`a[href*="code=${code}"]`))
    .click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function choice(page: Page) {
  await page.goto("/settings/experimental");
  return page.getByTestId(`experimental-${feature}-choice`);
}

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true, locale: "en-US" });

test("the installed readiness gate leaves the trial off and unavailable to two people", async ({
  page,
  browser,
}) => {
  await signIn(page);
  const owner = await choice(page);
  await expect(owner.getByTestId("segment-off")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const other = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
  });
  try {
    const bob = await other.newPage();
    await signIn(bob, 43);
    const theirs = await choice(bob);
    await expect(theirs.getByTestId("segment-off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await owner.getByTestId("segment-on").click();
    await expect(page.getByTestId("taskfleet-pi-status")).toContainText(
      "not yet available",
    );
    await expect(theirs.getByTestId("segment-on")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    const route = "tfpi_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    for (const actor of [page, bob]) {
      expect((await actor.request.get(api)).status()).toBe(200);
      expect((await actor.request.get(`${api}/${route}/open`)).status()).toBe(
        404,
      );
      expect(
        (await actor.request.get(`${api}/${route}/processes`)).status(),
      ).toBe(404);
    }
  } finally {
    await other.close();
  }
});

test("qualified presentation fixture replaces history and reopens the original operation in a second tab", async ({
  page,
  context,
}) => {
  await signIn(page);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  ).workspace_id as string;
  const card = await choice(page);
  await card.getByTestId("segment-on").click();
  await expect(card.getByTestId("segment-on")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  let id = "";
  let createCount = 0;
  let revision = "a".repeat(64);
  let state = "unavailable";
  let question: string | undefined;
  let last: { id: string; verb: string; state: string } | undefined;
  const decisions: boolean[] = [];
  const fixture = () => ({
    schema_version: 1,
    id,
    workspace_id: workspace,
    state,
    ...(state !== "ended" && { target: revision, can_end: state !== "ending" }),
    history: "available",
    messages:
      state === "ended"
        ? [
            {
              key: "trialmsg_aaaaaaaaaaaaaaaaaaaaaaaa",
              role: "assistant",
              text: "Synthetic final reply",
            },
          ]
        : [],
    ...(last && { operation: last }),
    ...(question && {
      approval: {
        id: question,
        permission: {
          action: "Use the synthetic tool",
          consequence: "Writes a fixture marker",
          preview: { text: "Synthetic preview body", warnings: [] },
          call: { area: "fixture", tool: "write", arguments: "example.txt" },
        },
      },
    }),
  });
  await context.route(
    /\/api\/v1\/conversations\/taskfleet-pi(?:\/.*)?$/,
    async (route) => {
      const request = route.request();
      const suffix = new URL(request.url()).pathname.slice(api.length);
      if (!suffix && request.method() === "GET") {
        await route.fulfill({
          json: {
            schema_version: 1,
            harnesses: { ...unavailable, pi: "available" },
          },
        });
        return;
      }
      if (!suffix) {
        const input = request.postDataJSON();
        expect(input.workspace_id).toBe(workspace);
        id = input.id;
        createCount++;
        await route.fulfill({ json: fixture() });
        return;
      }
      const [, routeID, verb] = suffix.split("/");
      expect(routeID).toBe(id);
      if (verb === "open") {
        await route.fulfill({ json: fixture() });
        return;
      }
      const input = request.postDataJSON();
      if (verb === "reconcile") {
        expect(input).toEqual({ id: last?.id });
        if (last?.verb === "end") {
          last = { ...last, state: "settled" };
          state = "ended";
        }
        await route.fulfill({
          json: { schema_version: 1, state: last?.state },
        });
        return;
      }
      expect(input.target).toBe(revision);
      if (verb === "send") {
        question = (decisions.length ? "d" : "b").repeat(64);
        revision = question;
        state = "busy";
      } else if (verb === "reply") {
        expect(input.approval).toBe(question);
        decisions.push(input.allow);
        question = undefined;
        state = "ready";
        revision = "c".repeat(64);
      } else if (verb === "end") {
        state = "ending";
      }
      last = {
        id: input.id,
        verb,
        state: verb === "reply" ? "written_unconfirmed" : "acknowledged",
      };
      await route.fulfill({ json: { schema_version: 1, state: last.state } });
    },
  );

  await page.goto(`/workspaces/${workspace}`);
  await page.getByTestId(`fold-own:${workspace}:open`).click();
  await page.getByTestId("taskfleet-pi-start").click();
  const body = page.getByTestId("taskfleet-pi-conversation");
  await expect(body).toContainText("The trial conversation is unavailable.");
  await expect(body.getByRole("button", { name: "Send" })).toHaveCount(0);
  state = "ready";
  for (const grant of [false, true]) {
    await body.getByLabel("Message to Pi").fill("Synthetic prompt");
    await body.getByRole("button", { name: "Send" }).click();
    const question = body.getByTestId("permission-question");
    await expect(question).toContainText("Use the synthetic tool");
    await expect(question).toContainText("Synthetic preview body");
    await question
      .getByTestId(grant ? "permission-allow" : "permission-deny")
      .click();
    await expect(question).toHaveCount(0);
  }
  await expect.poll(() => decisions).toEqual([false, true]);
  await body.getByRole("button", { name: "End conversation" }).click();
  await expect(body.getByTestId("taskfleet-pi-action-state")).toContainText(
    "acknowledged",
  );
  const tab = await context.newPage();
  await tab.goto(page.url());
  await tab.getByRole("button", { name: "Check action status" }).click();
  await expect(tab.getByTestId("taskfleet-pi-conversation")).toContainText(
    "Synthetic final reply",
  );
  await expect(tab.getByTestId("taskfleet-pi-action-state")).toContainText(
    "has finished",
  );
  expect(createCount).toBe(1);
});
