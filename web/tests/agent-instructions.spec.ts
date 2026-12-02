import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { confirmGitIdentity } from "./git-identity-helper";
import { expect, type Page, test } from "./worker-host";

// The person's own agent instructions: Settings › Tili › Ohjeet agentille
// writes ~/.pi/agent/AGENTS.md through the person's daemon,
// compare-and-swap, with the real daemon handler in the synthetic host's
// disposable home. The note conversation (issue
// admin-onboarding-note-questions) writes nothing itself: it shows the
// instruction, Habitat's and the site's, and leaves it unsent in a new
// conversation's field, where the person's own agent takes over.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
  locale: "fi-FI",
  timezoneId: "Europe/Helsinki",
  reducedMotion: "reduce",
});

const api = "/api/v1/account/agent-instructions";
type File = {
  exists: boolean;
  version: string | null;
  content: string;
  claude: string;
};

async function session(page: Page) {
  return (await (await page.request.get("/auth/session")).json()) as {
    csrf: string;
  };
}
async function headers(page: Page) {
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": (await session(page)).csrf,
  };
}
async function file(page: Page): Promise<File> {
  const r = await page.request.get(api);
  expect(r.status()).toBe(200);
  return r.json();
}
const button = (page: Page, id: string) =>
  page.getByRole("button").and(page.getByTestId(id));
const field = (page: Page) => page.getByTestId("message-input");
// The site's instruction is the administrator's own text: shown and sent
// exactly as written.
const SITE =
  "Kysy, missä tiimissä henkilö on.\nMuutokset kulkevat aina katselmoinnin kautta.";
const siteFixture = (page: Page) =>
  page.request.get(
    `/fixture/onboarding?note=${encodeURIComponent(SITE)}&hidden=style`,
  );

/** Every request the page makes, so a test can say a text stayed in the
 * browser. */
function watchRequests(page: Page) {
  const seen: string[] = [];
  const record = (r: { url(): string; postData(): string | null }) =>
    seen.push(`${r.url()}\n${r.postData() ?? ""}`);
  page.on("request", record);
  return {
    carries: (text: string) =>
      seen.some(
        (s) =>
          s.includes(text) ||
          s.includes(JSON.stringify(text).slice(1, -1)) ||
          s.includes(encodeURIComponent(text)),
      ),
    stop: () => page.off("request", record),
  };
}

test("@agent-instructions onboarding's last step shows the site's instruction and opens it unsent in a new conversation", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=pi-onboarding");
  await page.request.get("/fixture/pi-state?value=missing");
  try {
    expect((await siteFixture(page)).status()).toBe(204);
    await page.goto("/workspaces");
    await button(page, "github-sign-in").click();
    await page.getByRole("link").nth(0).click();
    await expect(page.getByTestId("git-identity")).toBeVisible();
    await confirmGitIdentity(page);
    await expect(button(page, "repository-proceed")).toBeVisible();
    await expect(
      page.getByTestId("onboarding-step-instructions"),
    ).toHaveAttribute("data-state", "next");
    // Pi turns usable: the AI step ends and the note follows it.
    await page.request.get("/fixture/pi-state?value=usable");
    await button(page, "repository-proceed").click();
    const step = page
      .getByRole("region")
      .and(page.getByTestId("instructions-step"));
    await expect(step).toBeVisible();
    await expect(step).toHaveAttribute("data-from-site", "true");
    const shown = page.getByTestId("note-instruction");
    await expect(shown).toContainText(SITE);
    const instruction = (await shown.textContent()) ?? "";
    const a11y = await new AxeBuilder({ page })
      .include('[data-testid="instructions-step"]')
      .analyze();
    expect(a11y.violations).toEqual([]);
    const requests = watchRequests(page);
    await button(page, "note-start").click();
    // The conversation opens with the whole instruction in its field; it
    // reaches no agent and no file until the person sends it.
    await expect(page).toHaveURL(/\/workspaces\/ws_[^?]+\?conversation=/);
    await expect(field(page)).toHaveValue(instruction);
    expect(requests.carries(SITE)).toBe(false);
    requests.stop();
    expect((await file(page)).exists).toBe(false);
  } finally {
    await page.request.get("/fixture/pi-state?value=missing");
    await page.request.get("/fixture/scenario?value=ready");
  }
});

test("@agent-instructions onboarding's last step can be left for later and writes nothing", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=pi-onboarding");
  await page.request.get("/fixture/pi-state?value=missing");
  try {
    await page.goto("/workspaces");
    await button(page, "github-sign-in").click();
    await page.getByRole("link").nth(0).click();
    await confirmGitIdentity(page);
    await page.request.get("/fixture/pi-state?value=usable");
    await button(page, "repository-proceed").click();
    const step = page.getByTestId("instructions-step");
    await expect(step).toHaveAttribute("data-from-site", "false");
    await button(page, "step-later").click();
    await expect(page.getByTestId("route-done")).toHaveAttribute(
      "data-outcome",
      "later",
    );
    await button(page, "enter-habitat").click();
    await expect(
      page.getByRole("heading").and(page.getByTestId("workspaces-title")),
    ).toBeVisible();
    await expect(page).not.toHaveURL(/conversation=/);
    expect((await file(page)).exists).toBe(false);
  } finally {
    await page.request.get("/fixture/pi-state?value=missing");
    await page.request.get("/fixture/scenario?value=ready");
  }
});

test("@agent-instructions Settings saves compare-and-swap, merges a change made meanwhile and opens the note conversation", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await button(page, "github-sign-in").click();
  await page.getByRole("link").nth(0).click();
  await expect(button(page, "account-menu-trigger")).toBeAttached();
  await page.goto("/settings/tili");
  const block = page.getByTestId("agent-instructions-settings");
  await expect(block.getByTestId("editor-empty")).toBeVisible();
  const editorTab = block.getByRole("tab").nth(1);
  const text = block.getByRole("textbox").and(block.getByTestId("editor-text"));

  // The first save creates the file and Claude's import line.
  await editorTab.click();
  await text.fill("# Mine\n\nfirst\n\nsecond\n");
  await button(page, "editor-save").click();
  await expect(block.getByTestId("editor-saved")).toBeVisible();
  const first = await file(page);
  expect(first.content).toBe("# Mine\n\nfirst\n\nsecond\n");
  expect(first.claude).toBe("imports");
  await expect(block.getByTestId("instructions-source")).toHaveAttribute(
    "data-claude",
    "imports",
  );

  // Another writer (another tab, an agent) changes the file meanwhile.
  const other = "# Mine\n\nfirst\n\nsecond\n\nthird from elsewhere\n";
  expect(
    (
      await page.request.put(api, {
        headers: await headers(page),
        data: { base_version: first.version, content: other },
      })
    ).status(),
  ).toBe(200);
  await editorTab.click();
  await text.fill("# Mine\n\nfirst edited\n\nsecond\n");
  await button(page, "editor-save").click();
  await expect(block.getByTestId("editor-merged")).toBeVisible();
  expect((await file(page)).content).toBe(other);
  await editorTab.click();
  await expect(text).toHaveValue(
    "# Mine\n\nfirst edited\n\nsecond\n\nthird from elsewhere\n",
  );
  await button(page, "editor-save").click();
  await expect(block.getByTestId("editor-saved")).toBeVisible();
  const merged = await file(page);
  expect(merged.content).toBe(
    "# Mine\n\nfirst edited\n\nsecond\n\nthird from elsewhere\n",
  );
  const a11y = await new AxeBuilder({ page })
    .include('[data-testid="agent-instructions-settings"]')
    .analyze();
  expect(a11y.violations).toEqual([]);

  // With the agent: the site's instruction as it is now, opened unsent in
  // a new conversation; the file stays as it was until the agent writes it.
  expect((await siteFixture(page)).status()).toBe(204);
  await button(page, "instructions-with-agent").click();
  await expect(block.getByTestId("instructions-step")).toBeVisible();
  const shown = block.getByTestId("note-instruction");
  await expect(shown).toContainText(SITE);
  await expect(button(page, "note-start")).toBeEnabled();
  const instruction = (await shown.textContent()) ?? "";
  const requests = watchRequests(page);
  await button(page, "note-start").click();
  await expect(page).toHaveURL(/\/workspaces\/ws_[^?]+\?conversation=/);
  await expect(field(page)).toHaveValue(instruction);
  expect(requests.carries(SITE)).toBe(false);
  requests.stop();
  expect((await file(page)).content).toBe(merged.content);
});
