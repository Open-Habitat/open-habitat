import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import type { Spinoffs } from "../src/app/spinoffs";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest();
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

const capture = process.env.OH_WORKER_CHAIN_CAPTURE;
async function shot(page: Page, name: string) {
  if (!capture) return;
  mkdirSync(capture, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(capture, `${name}.png`) });
}

const first = "01k00000000000000000000201";
const second = "01k00000000000000000000202";
const runs: Spinoffs["runs"] = [
  {
    run_id: second,
    title: "Fixture chain",
    created_at: new Date(Date.now() - 5 * 60000).toISOString(),
    state: "working",
    status: "running",
    summary: "",
    preserved: false,
    branch: "",
    worktree: "",
    source_branch: "main",
    harness: "pi",
    awaiting_input: false,
    predecessor_run_id: first,
  },
  {
    run_id: first,
    title: "Fixture chain",
    created_at: new Date(Date.now() - 20 * 60000).toISOString(),
    ended_at: new Date(Date.now() - 6 * 60000).toISOString(),
    state: "handed_over",
    status: "handed-over",
    summary: "layout done",
    handoff_message: "Done: the layout. Next: add the tests.",
    preserved: true,
    branch: "wt/chain-fixture",
    worktree: "/invented/worktrees/run-one",
    source_branch: "main",
    harness: "pi",
    awaiting_input: false,
    successor_run_id: second,
  },
];

async function journey(page: Page, lang: "fi" | "en") {
  test.setTimeout(90000);
  await page.route("**/api/v1/agents/pi:*/spinoffs**", (route) => {
    const url = new URL(route.request().url());
    return route.fulfill({
      json: {
        schema_version: 1,
        parent_id: url.pathname.split("/agents/")[1].split("/spinoffs")[0],
        availability: "available",
        runs,
        transcripts: url.searchParams.has("run")
          ? [
              {
                node_id: "n-0001",
                harness: "pi",
                availability: "available",
                truncated: false,
                entries: [
                  {
                    entry_key: "chain-worker-two",
                    kind: "assistant",
                    content: {
                      media_type: "text/plain",
                      text: "Working on the tests.",
                      complete: true,
                    },
                    blocks: [{ type: "text", text: "Working on the tests." }],
                  },
                ],
              },
            ]
          : [],
      },
    });
  });
  await page.route("**/api/v1/conversations/*/processes**", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        owner_generation: "og_example",
        availability: "available",
        unavailable_reason: null,
        interrupted: [],
        processes: [],
      },
    }),
  );
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByRole("link")
    .and(page.getByTestId("workspace-ordinary-dir"))
    .click();
  await page
    .getByRole("button")
    .and(page.getByTestId("conversation-start"))
    .click();
  const strip = page
    .getByRole("region")
    .and(page.getByTestId("background-work"));
  const pill = strip
    .getByRole("button")
    .and(page.getByTestId("background-spinoffs"));
  await expect(pill).toHaveAttribute("data-count", "1");
  await pill.click();
  const panel = strip.getByRole("tabpanel");
  const row = panel
    .locator('[data-kind="spin"]')
    .filter({ has: page.getByTestId("spinoff-Fixture chain") });
  await expect(row).toHaveCount(1);
  await expect(row).toHaveAttribute("data-worker", "2");
  await expect(row).toHaveAttribute("data-workers", "2");
  await expect(row).toContainText(lang === "fi" ? "2. workeri" : "worker 2");
  await expect(row).toHaveAttribute("data-state", "working");
  for (const width of [1440, 390] as const) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expect(row).toBeVisible();
    await shot(page, `closed-row-${lang}-${width}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await row.getByTestId("spinoff-Fixture chain").click();
  await expect(page.getByTestId("worker-band")).toBeVisible();
  const chain = page.getByTestId("worker-chain");
  await expect(chain).toBeVisible();
  await expect(chain.getByTestId("worker-chain-row")).toHaveCount(1);
  await expect(chain).toContainText("Done: the layout. Next: add the tests.");
  await expect(chain).toContainText(lang === "fi" ? "1. workeri" : "worker 1");
  await expect(chain).not.toContainText(
    lang === "fi" ? "2. workeri" : "worker 2",
  );
  await expect(page.getByText("Working on the tests.")).toBeVisible();
  for (const width of [1440, 390] as const) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await expect(chain).toBeVisible();
    await shot(page, `opened-row-${lang}-${width}`);
  }
}

test("@spinoffs worker chain shows one row and lists its workers and messages when opened", async ({
  page,
}) => {
  await journey(page, "fi");
});

test.describe("in English", () => {
  test.use({ locale: "en-GB" });
  test("@spinoffs @ui-language worker chain in English", async ({ page }) => {
    await journey(page, "en");
  });
});
