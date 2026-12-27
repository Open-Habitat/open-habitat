import AxeBuilder from "@axe-core/playwright";
import type { Spinoffs, WorkerModelRefusal } from "../src/app/spinoffs";
import { hostOrigin } from "../test-ports.mjs";
import { pressHeaderRow } from "./conversation-view";
import { expect, test } from "./worker-host";

const worker = "01m6r1q934veb852ke10x2r3aa";
const helper = "01m6r1q934veb852ke10x2r3ab";
const refused: WorkerModelRefusal = {
  code: "model_interactive_only",
  message:
    "kimi-coding/example is for interactive chat only; choose a model that supports delegated work.",
  detail: {
    provider: "kimi-coding",
    model: "example",
    reason: "chat_only",
    source: "workspace_default",
    alternatives: ["anthropic/example"],
  },
  selection: { harness: "pi", profile: "default", profile_source: "builtin" },
  launch: { kind: "create" },
  at: "2026-12-24T10:01:00Z",
};

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

test("a chat-only worker refusal belongs to one conversation and offers only task-scoped replies", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  let owner: string | undefined;
  let attempted = false;
  let otherRead = false;
  let roundAt = "2026-12-24T10:02:00Z";
  let retryObserved = false;
  await page.context().route("**/api/v1/agents/pi:*/spinoffs**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const parent = path.split("/").at(-2) ?? "";
    owner ??= parent;
    const owns = parent === owner && attempted;
    if (parent !== owner) otherRead = true;
    if (owns && roundAt.endsWith(":03:00Z")) retryObserved = true;
    const round: WorkerModelRefusal = {
      ...refused,
      at: roundAt,
      launch: { kind: "resume", round: 2 },
    };
    const reply: Spinoffs = {
      schema_version: 1,
      parent_id: parent,
      availability: "available",
      runs: owns
        ? [
            {
              run_id: helper,
              title: "Check the index",
              created_at: "2026-12-24T10:00:00Z",
              state: "waiting_parent",
              harness: "pi",
              preserved: false,
              branch: "index-check",
              worktree: "",
              source_branch: "main",
              summary: "",
              resident: {
                name: "index-checker",
                rounds: 1,
                round_state: "refused",
                report: "Found two stale entries.",
              },
            },
          ]
        : [],
      transcripts: [],
      model_refusals: owns
        ? [
            {
              run_id: worker,
              title: "Fix the search filter",
              model_refusal: refused,
            },
            {
              run_id: helper,
              title: "Check the index",
              model_refusal: round,
              model_refusal_history: [round],
            },
          ]
        : [],
    };
    return route.fulfill({ json: reply });
  });
  let noEligibleModels = false;
  await page.context().route("**/api/v1/pi/models", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const catalog = await response.json();
    const recency = [
      "gpt-6-astra",
      "gpt-6.1-sol",
      "gpt-6-luna",
      "gpt-5.6-terra",
    ];
    for (const model of catalog.models) {
      const rank = recency.indexOf(model.id);
      if (rank < 0) continue;
      model.outcome = "answered";
      model.observed_at = new Date(
        Date.now() - (rank + 1) * 60_000,
      ).toISOString();
    }
    if (noEligibleModels) catalog.models = [];
    return route.fulfill({ response, json: catalog });
  });
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByRole("link")
    .and(page.getByTestId("workspace-ordinary-dir"))
    .click();
  await page.getByTestId("conversation-start").click();
  const draft = page.getByTestId("message-input");
  await draft.fill("Fix the search filter in a worker.");
  await page.getByTestId("send").click();
  attempted = true;
  const rows = page.getByTestId("worker-model-refusal");
  const create = rows.filter({ hasText: "Fix the search filter" });
  const blocked = rows.filter({ hasText: "index-checker" });
  await expect(create).toHaveCount(1);
  await expect(blocked).toHaveCount(1);
  await expect(blocked).toContainText(
    "Tämä avustaja ei voi jatkaa tällä tilauksella",
  );
  await expect(page.getByTestId("background-spinoffs")).toHaveCount(0);
  const helpers = page.getByTestId("background-helpers");
  await expect(helpers.locator('[data-kind="refused"]')).toHaveCount(1);
  await helpers.click();
  await expect(page.getByTestId("helper-report")).toContainText(
    "Found two stale entries.",
  );
  const seeWhy = page.getByTestId("helper-refusal-link");
  await pressHeaderRow(page, "explain");
  await seeWhy.hover();
  await expect(page.getByTestId("explain-card")).toHaveAttribute(
    "data-card",
    "V60",
  );
  await page.screenshot({
    path: testInfo.outputPath("blocked-helper-explain-fi.png"),
  });
  await seeWhy.click();
  await expect(blocked.locator("..")).toBeFocused();
  await page.keyboard.press("Escape");

  roundAt = "2026-12-24T10:03:00Z";
  await expect.poll(() => retryObserved).toBe(true);
  await expect(blocked).toHaveCount(1);
  const conversation = page.url();
  await page.reload();
  await expect(rows).toHaveCount(2);
  const other = await page.context().newPage();
  await other.goto(conversation);
  await expect(other.getByTestId("worker-model-refusal")).toHaveCount(2);
  await other
    .getByRole("navigation")
    .getByTestId("workspace-start-ordinary-dir")
    .click();
  await expect(other).not.toHaveURL(conversation);
  await expect.poll(() => otherRead).toBe(true);
  await expect(other.getByTestId("worker-model-refusal")).toHaveCount(0);
  await other.goto(conversation);

  const alternative = create.getByRole("button", { name: "GPT-6 Astra" });
  const replacement = blocked.getByRole("button", { name: "GPT-6 Astra" });
  await expect(alternative).toBeVisible();
  await expect(replacement).toBeVisible();
  await expect(create.getByTestId("worker-refusal-reply")).toHaveText([
    "GPT-6 Astra",
    "GPT-6.1 Sol",
    "GPT-6 Luna",
  ]);
  const more = create.getByRole("button", { name: "Valitse muu malli" });
  await more.click();
  const picker = page.getByRole("dialog", { name: "Valitse muu malli" });
  await picker.getByTestId("quick-all").click();
  await expect(
    picker.getByTestId("quick-pick-openai-codex-gpt-5.6-terra"),
  ).toBeEnabled();
  await picker.getByTestId("quick-older-openai-codex").click();
  await expect(
    picker.getByTestId("quick-pick-openai-codex-gpt-5.5"),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  const axe = await new AxeBuilder({ page })
    .include('[data-testid="worker-model-refusal"]')
    .analyze();
  expect(axe.violations).toEqual([]);
  await pressHeaderRow(page, "explain");
  // The situation card can cover this row when Explain mode opens. Use the
  // supported keyboard path to point at the picker, then at a lasting action.
  await page.keyboard.press("Tab");
  await more.focus();
  await expect(page.getByTestId("explain-card")).toHaveAttribute(
    "data-card",
    "V63",
  );
  await page.screenshot({
    path: testInfo.outputPath("refusal-other-explain-fi.png"),
  });
  await alternative.focus();
  await expect(page.getByTestId("explain-card")).toHaveAttribute(
    "data-card",
    "V59",
  );
  const replies: string[] = [];
  page.on("request", (req) => {
    if (
      req.method() === "POST" &&
      new URL(req.url()).pathname.endsWith("/send")
    )
      replies.push(req.postDataJSON().message);
  });
  await alternative.press("Enter");
  await expect(
    page.getByText(/Selitystilassa tämä ei tee mitään/),
  ).toBeVisible();
  expect(replies).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath("refusal-explain-fi.png"),
  });
  await page.keyboard.press("Escape");
  const outgoing = page.waitForRequest(
    (req) =>
      req.method() === "POST" && new URL(req.url()).pathname.endsWith("/send"),
  );
  await draft.fill("My unfinished draft");
  await alternative.click();
  const sent = (await outgoing).postDataJSON().message;
  expect(sent).toContain(
    `Käytä mallia openai-codex/gpt-6-astra vain työagentin ${worker}`,
  );
  expect(sent).toContain("uutta idempotenssiavainta");
  expect(sent).toContain(
    `--idempotency-key choice-worker-refusal-${worker}-create-0`,
  );
  expect(sent).toContain("--model-fallback openai-codex/gpt-6-astra");
  await expect(draft).toHaveValue("My unfinished draft");
  await expect(create).toContainText("Valitsit mallin GPT-6 Astra");
  await expect(create.getByRole("button")).toHaveCount(0);
  const otherCreate = other
    .getByTestId("worker-model-refusal")
    .filter({ hasText: "Fix the search filter" });
  await expect(otherCreate).toContainText("Valitsit mallin GPT-6 Astra");
  await expect(otherCreate.getByRole("button")).toHaveCount(0);
  await other.reload();
  await expect(otherCreate).toContainText("Valitsit mallin GPT-6 Astra");
  await expect(otherCreate.getByRole("button")).toHaveCount(0);
  await other.close();

  await page.goto("/settings/appearance");
  await page.getByTestId("language-choice").click();
  await page.getByTestId("choice-en-GB").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(conversation);
  await expect(create).toContainText("Worker didn't start");
  await expect(blocked).toContainText(
    "This helper can't continue on this plan",
  );
  await pressHeaderRow(page, "explain");
  await page.keyboard.press("Tab");
  await replacement.focus();
  const card = page.getByTestId("explain-card");
  await expect(card).toHaveAttribute("data-card", "V59");
  await expect(card).toBeInViewport({ ratio: 1 });
  await page.screenshot({
    path: testInfo.outputPath("refusal-explain-en-gb.png"),
  });
  noEligibleModels = true;
  await page.reload();
  await expect(blocked.getByRole("button")).toHaveCount(0);
  await expect(
    blocked.getByRole("link", { name: "AI settings" }),
  ).toBeVisible();
});
