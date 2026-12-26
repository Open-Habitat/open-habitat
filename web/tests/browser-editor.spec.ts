import {
  mkdir,
  readFile,
  readlink,
  rename,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { snapshot as captureSnapshot } from "../lab/session.mjs";
import { hostOrigin, workerHostPort } from "../test-ports.mjs";
import { openHeaderPanel } from "./conversation-view";
import {
  browseEditorFolder,
  editorEntry,
  editorFile,
  editorSegment,
  openEditorEntry,
} from "./editor-path";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest(false, {
  BROWSER_HOST_LAB: process.env.OH_VISUAL_CAPTURE === "1" ? "1" : "0",
});
const withEditor = createHostTest(false, {
  BROWSER_HOST_EDITOR: "1",
  BROWSER_HOST_CODE_SERVER: "",
});
const editorApp = `https://app.oh.localhost:${workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0))}`;

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1366, height: 844 },
});
async function login(page: Page) {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(
    page.getByTestId("workspace-git-project").filter({ visible: true }).first(),
  ).toBeVisible();
}
async function startConversation(page: Page, phone: boolean) {
  await login(page);
  expect(
    await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((entry) => /CodeMirrorEditor/.test(entry.name)),
    ),
  ).toBe(false);
  await page
    .getByRole(phone ? "region" : "navigation")
    .filter(phone ? { has: page.getByTestId("workspace-git-project") } : {})
    .getByRole("link")
    .and(page.getByTestId("workspace-git-project"))
    .click();
  await page
    .getByRole("button")
    .and(page.getByTestId("conversation-start"))
    .click();
  // Creation exposes an optimistic composer too. Wait for the native route
  // before typing so its replacement cannot race this editor-only setup.
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  await expect(page.getByTestId("message-input")).toBeEnabled();
}
async function openFile(page: Page, phone: boolean) {
  await startConversation(page, phone);
  await page.getByTestId("message-input").fill("Näytä tiedosto");
  await page.getByTestId("send").click();
  const link = page
    .getByRole("link")
    .and(page.locator('a[href="#cmd%2Fmain.go%3A3-4"]'));
  await expect(link).toBeVisible({ timeout: 20000 });
  await link.click();
  await expect(page.getByTestId("editor-document")).toBeVisible();
  await expect(page.getByTestId("editor-document")).toContainText(
    'println("hei")',
  );
  const resources = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((entry) => entry.name),
  );
  expect(resources.some((name) => name.includes("CodeMirrorEditor"))).toBe(
    true,
  );
}
test("@browser-editor @cross-workspace-link @file-view a read-only Markdown preview resolves relative files and wraps source at a line", async ({
  page,
}) => {
  await openFile(page, false);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const other = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  ).path;
  const home = dirname(dirname(other));
  const folder = join(home, "attachments");
  await mkdir(folder, { recursive: true });
  const longLine =
    "Synteettinen pitkä rivi, joka kiertyy näkymän leveyden yli. ".repeat(8);
  await writeFile(
    join(folder, "notes.md"),
    [
      "# Otsikko",
      "",
      longLine,
      "",
      "- [x] done",
      "",
      "See [sibling](./sibling.md) and ![dot](dot.png).",
    ].join("\n"),
  );
  await writeFile(join(folder, "sibling.md"), "Sisältö\n");
  await writeFile(
    join(folder, "dot.png"),
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/l8fJ1wAAAABJRU5ErkJggg==",
      "base64",
    ),
  );
  await page
    .getByTestId("message-input")
    .fill("See `~/attachments/notes.md` and `~/attachments/notes.md:3`.");
  await page.getByTestId("send").click();
  const reply = page.locator('li[data-kind="assistant"]').last();
  const linkTo = (text: string) =>
    reply
      .getByRole("link")
      .and(page.locator(`a[href="#${encodeURIComponent(text)}"]`));
  const viewer = page.getByTestId("editor-pane").getByTestId("file-viewer");
  await expect(linkTo("~/attachments/notes.md")).toBeVisible({
    timeout: 20000,
  });
  await linkTo("~/attachments/notes.md").click();
  await expect(viewer).toHaveAttribute("data-path", "~/attachments/notes.md");
  const preview = viewer.getByTestId("file-viewer-preview");
  await expect(preview).toHaveAttribute("data-kind", "markdown");
  await expect(preview.getByRole("heading", { name: "Otsikko" })).toBeVisible();
  await expect(viewer.getByTestId("editor-preview-toggle")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const task = preview.getByRole("checkbox");
  await expect(task).toBeChecked();
  await expect(task).toBeDisabled();
  await expect(preview.getByRole("img", { name: "dot" })).toBeVisible();

  await preview.getByRole("link", { name: "sibling" }).click();
  await expect(viewer).toHaveAttribute("data-path", "~/attachments/sibling.md");
  await expect(viewer.getByTestId("file-viewer-preview")).toContainText(
    "Sisältö",
  );

  await linkTo("~/attachments/notes.md:3").click();
  await expect(viewer).toHaveAttribute("data-path", "~/attachments/notes.md");
  const source = viewer.getByTestId("file-viewer-text");
  await expect(source).toBeVisible();
  await expect(viewer.getByTestId("file-viewer-preview")).toHaveCount(0);
  const mark = source.locator("[data-marked]");
  await expect(mark).toHaveAttribute("data-line", "3");
  await expect(mark).toContainText("Synteettinen pitkä rivi");
  const wrapped = await source.evaluate((el) => {
    const marked = el.querySelector("[data-marked]") as HTMLElement;
    const number = el.querySelectorAll(".ah-file-viewer-line-number")[2];
    const lineHeight = Number.parseFloat(getComputedStyle(marked).lineHeight);
    const markedBox = marked.getBoundingClientRect();
    return {
      height: markedBox.height,
      lineHeight,
      topDiff: Math.abs(
        markedBox.top - (number?.getBoundingClientRect().top ?? 0),
      ),
      overflow: marked.scrollWidth - marked.clientWidth,
    };
  });
  expect(wrapped.height).toBeGreaterThan(wrapped.lineHeight * 1.5);
  expect(wrapped.topDiff).toBeLessThan(2);
  expect(wrapped.overflow).toBeLessThanOrEqual(1);

  await source.focus();
  await page.keyboard.press("Control+Alt+KeyP");
  const opened = viewer.getByTestId("file-viewer-preview");
  await expect(opened).toBeVisible();
  await expect(opened).toBeFocused();
  await opened.press("Escape");
  await expect(source).toBeVisible();
  await expect(source).toBeFocused();
});

test("@browser-editor @dot-file-link hidden reply paths open existing files and remain browsable", async ({
  page,
}) => {
  await openFile(page, false);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const root = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "git-project",
  ).path;
  const path = ".agents/skills/create-presentation/SKILL.md";
  await mkdir(join(root, ".agents/skills/create-presentation"), {
    recursive: true,
  });
  await writeFile(
    join(root, path),
    "# Presentation skill\n\nHidden workspace file\n",
  );
  // Synthetic Pi echoes the prompt in its reply through native history.
  await page
    .getByTestId("message-input")
    .fill(`Open \`${path}:3\` and \`.agents/missing.md\`.`);
  await page.getByTestId("send").click();
  const reply = page.locator('li[data-kind="assistant"]').last();
  const link = reply
    .getByRole("link")
    .and(page.locator(`a[href="#${encodeURIComponent(`${path}:3`)}"]`));
  await expect(link).toBeVisible({ timeout: 20000 });
  await link.click();
  await expect(page.getByTestId("editor-document")).toContainText(
    "Hidden workspace file",
  );
  await expect(link).toHaveClass(/ah-file-link-opened/);
  await editorSegment(page, path).click();
  await expect(editorEntry(page, path)).toBeVisible();
  await page.keyboard.press("Escape");
  await reply
    .getByRole("link")
    .and(page.locator('a[href="#.agents%2Fmissing.md"]'))
    .click();
  await expect(page.getByTestId("editor-problem")).toBeVisible();
  await expect(page.getByTestId("editor-document")).toContainText(
    "Hidden workspace file",
  );
});

test("@browser-editor @cross-workspace-link @file-view a link into another workspace opens its lines there, and a file in none opens read-only", async ({
  page,
}) => {
  await openFile(page, false);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const other = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  ).path;
  await mkdir(join(other, "notes"), { recursive: true });
  await writeFile(
    join(other, "notes/plan.md"),
    "first line\nsecond line\nthird line\nfourth line\n",
  );
  // The invented home holds the workspaces under src/; beside it, outside
  // the home, lies a file the same Unix user may read.
  const home = dirname(dirname(other));
  await mkdir(join(home, "attachments"), { recursive: true });
  await writeFile(
    join(home, "attachments/report.txt"),
    "summary\nfindings\nnext steps\n",
  );
  const outside = join(dirname(home), `shared-${Date.now()}.log`);
  await writeFile(outside, "alpha\nbeta\ngamma\n");
  const closed = join(home, "attachments/closed.txt");
  await writeFile(closed, "kept away\n", { mode: 0 });
  await mkdir(join(home, "attachments/private"), { mode: 0 });
  // Synthetic Pi echoes the prompt in its reply through native history.
  await page
    .getByTestId("message-input")
    .fill(
      `See \`~/src/ordinary-dir/notes/plan.md:2-3\`, \`~/attachments/report.txt:2\`, \`${outside}:3\` and \`~/attachments/closed.txt\`. See \`~/attachments/\`, \`~/attachments/missing/\` and \`~/attachments/private/\`.`,
    );
  await page.getByTestId("send").click();
  const reply = page.locator('li[data-kind="assistant"]').last();
  const linkTo = (text: string) =>
    reply
      .getByRole("link")
      .and(page.locator(`a[href="#${encodeURIComponent(text)}"]`));
  const pane = page.getByTestId("editor-pane");
  const viewer = pane.getByTestId("file-viewer");
  const back = viewer.getByTestId("file-viewer-back");

  await expect(linkTo("~/attachments/report.txt:2")).toBeVisible({
    timeout: 20000,
  });
  await linkTo("~/attachments/report.txt:2").click();
  await expect(viewer).toHaveAttribute("data-path", "~/attachments/report.txt");
  await expect(page.getByTestId("file-viewer-text")).toContainText("findings");
  await expect(
    page.getByTestId("file-viewer-text").locator("[data-marked]"),
  ).toHaveAttribute("data-line", "2");
  // Read only: nothing in the viewer can be typed into.
  await expect(viewer.locator("textarea, [contenteditable=true]")).toHaveCount(
    0,
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("editor-document")).toBeHidden();
  await back.click();
  await expect(viewer).toBeHidden();
  // Returning reveals the document that was open.
  await expect(page.getByTestId("editor-document")).toBeVisible();
  await expect(page.getByTestId("editor-document")).toContainText(
    'println("hei")',
  );

  await linkTo(`${outside}:3`).click();
  await expect(viewer).toHaveAttribute("data-path", outside);
  await expect(page.getByTestId("file-viewer-text")).toContainText("gamma");
  await expect(viewer.locator("[data-marked]")).toHaveAttribute(
    "data-line",
    "3",
  );

  // A file the person may not read says so, calmly, without its content.
  await linkTo("~/attachments/closed.txt").click();
  await expect(page.getByTestId("file-viewer-problem")).toHaveAttribute(
    "data-problem",
    "not_readable",
  );
  await expect(viewer).not.toContainText("kept away");

  await linkTo("~/attachments/").click();
  await expect(viewer).toHaveAttribute("data-path", "~/attachments/");
  const folder = viewer.getByTestId("file-viewer-folder");
  await expect(folder.getByRole("listitem")).toHaveText([
    "closed.txt",
    "private",
    "report.txt",
  ]);
  await expect(folder.getByRole("button")).toHaveCount(0);

  for (const [path, problem] of [
    ["~/attachments/missing/", "missing"],
    ["~/attachments/private/", "not_readable"],
  ]) {
    await linkTo(path).click();
    await expect(viewer.getByTestId("file-viewer-problem")).toHaveAttribute(
      "data-problem",
      problem,
    );
    await expect(folder).toHaveCount(0);
  }

  await reply
    .getByRole("link")
    .and(
      page.locator(
        `a[href="#${encodeURIComponent("~/src/ordinary-dir/notes/plan.md:2-3")}"]`,
      ),
    )
    .click();
  const doc = page.getByTestId("editor-document");
  await expect(viewer).toBeHidden();
  await expect(doc).toBeVisible();
  await expect(doc).toContainText("second line");
  await expect(page.getByTestId("editor-linked-workspace")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.getSelection()?.toString()))
    .toBe("second line\nthird line");

  // A link of the conversation's own workspace brings its files back.
  await page
    .getByRole("link")
    .and(page.locator('a[href="#cmd%2Fmain.go%3A3-4"]'))
    .first()
    .click();
  await expect(doc).toContainText('println("hei")');
  await expect(page.getByTestId("editor-linked-workspace")).toHaveCount(0);
});

test("@browser-editor @file-link-names links to names with spaces and non-ASCII letters open those files, here and in another workspace", async ({
  page,
}) => {
  await openFile(page, false);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const root = (name: string) =>
    snapshot.workspaces.find((w: { name: string }) => w.name === name).path;
  await mkdir(join(root("git-project"), "docs"), { recursive: true });
  await writeFile(
    join(root("git-project"), "docs/Kokous muistio.md"),
    "alku\nkokouksen toinen rivi\nloppu\n",
  );
  await mkdir(join(root("ordinary-dir"), "Kevät 2026"), { recursive: true });
  await writeFile(
    join(root("ordinary-dir"), "Kevät 2026/Pöytäkirja.md"),
    "otsikko\npäätös yksi\npäätös kaksi\n",
  );
  // Synthetic Pi echoes the prompt in its reply through native history.
  await page
    .getByTestId("message-input")
    .fill(
      "See `docs/Kokous muistio.md:2`, [the minutes](<~/src/ordinary-dir/Kevät 2026/Pöytäkirja.md:2-3>) and `git add cmd/main.go`.",
    );
  await page.getByTestId("send").click();
  const reply = page.locator('li[data-kind="assistant"]').last();
  const link = (text: string) =>
    reply
      .getByRole("link")
      .and(page.locator(`a[href="#${encodeURIComponent(text)}"]`));
  await expect(link("docs/Kokous muistio.md:2")).toBeVisible({
    timeout: 20000,
  });
  // A command with a path in it is still code, not one long file name.
  await expect(reply.getByRole("link")).toHaveCount(2);

  await link("docs/Kokous muistio.md:2").click();
  const doc = page.getByTestId("editor-document");
  await expect(doc.locator(".cm-activeLine")).toHaveText(
    "kokouksen toinen rivi",
  );

  await link("~/src/ordinary-dir/Kevät 2026/Pöytäkirja.md:2-3").click();
  await expect(doc).toContainText("päätös yksi");
  await expect(page.getByTestId("editor-linked-workspace")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.getSelection()?.toString()))
    .toBe("päätös yksi\npäätös kaksi");
});

test("@browser-editor external file creation, rename and removal are visible on the next folder visit without losing edits", async ({
  page,
}) => {
  await openFile(page, false);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "git-project",
  );
  const root = workspace.path;
  await edit(page, "unsaved personal text");
  await browseEditorFolder(page);
  await writeFile(join(root, "agent-created.txt"), "from outside the editor\n");
  await writeFile(join(root, "cmd", "agent-nested.txt"), "nested\n");
  await browseEditorFolder(page);
  await expect(editorEntry(page, "agent-created.txt")).toBeVisible();
  await editorEntry(page, "cmd").click();
  await expect(editorEntry(page, "cmd/agent-nested.txt")).toBeVisible();
  await rename(
    join(root, "agent-created.txt"),
    join(root, "agent-renamed.txt"),
  );
  await unlink(join(root, "cmd", "agent-nested.txt"));
  await mkdir(join(root, "agent-folder"));
  await page.getByTestId("editor-path-up").click();
  await expect(editorEntry(page, "agent-renamed.txt")).toBeVisible();
  await expect(editorEntry(page, "agent-created.txt")).toHaveCount(0);
  await expect(editorEntry(page, "agent-folder")).toBeVisible();
  await editorEntry(page, "cmd").click();
  await expect(editorEntry(page, "cmd/main.go")).toBeVisible();
  await expect(editorEntry(page, "cmd/agent-nested.txt")).toHaveCount(0);
  await expect(page.getByTestId("editor-document")).toContainText(
    "unsaved personal text",
  );
});

test("@browser-editor symlinks show their targets, browse and save without replacing the link", async ({
  page,
}) => {
  await openFile(page, false);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const root = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "git-project",
  ).path;
  await symlink("cmd/main.go", join(root, "main-link.go"));
  await symlink("cmd", join(root, "folder-link"));
  await symlink("absent", join(root, "broken-link"));
  await symlink("/etc/passwd", join(root, "outside-link"));
  await browseEditorFolder(page);
  const entry = (path: string) =>
    page
      .getByTestId("editor-file-entry")
      .and(page.locator(`[data-path="${path}"]`));
  await expect(entry("main-link.go").getByTestId("editor-symlink")).toHaveText(
    "↗ cmd/main.go",
  );
  await expect(entry("broken-link")).toBeDisabled();
  await expect(entry("broken-link")).toContainText("Linkin kohdetta ei löydy.");
  await expect(entry("outside-link")).toBeDisabled();
  await expect(entry("outside-link")).toContainText(
    "Kohde on työtilan ulkopuolella tai eri levyllä.",
  );
  await entry("main-link.go").click();
  await expect(page.getByTestId("editor-document")).toContainText(
    'println("hei")',
  );
  await edit(page, "saved through the link\n");
  const saved = page.waitForResponse(
    (response) =>
      response.url().includes("/workspaces/editor/file") &&
      response.request().method() === "PUT",
  );
  await page.getByTestId("editor-save").click();
  expect((await saved).status()).toBe(200);
  await expect(page.getByTestId("editor-save")).toBeDisabled();
  expect(await readlink(join(root, "main-link.go"))).toBe("cmd/main.go");
  expect(await readFile(join(root, "cmd/main.go"), "utf8")).toBe(
    "saved through the link\n",
  );
  await browseEditorFolder(page);
  await entry("folder-link").click();
  await expect(entry("folder-link/main.go")).toBeVisible();
  await entry("folder-link/main.go").click();
  await expect(page.getByTestId("editor-document")).toContainText(
    "saved through the link",
  );
});

async function edit(page: Page, content: string) {
  const input = page.getByTestId("editor-document");
  await input.fill(content);
}
for (const engine of ["codemirror6"])
  for (const width of [1366, 390])
    for (const theme of ["light", "dark"]) {
      test(`@browser-editor @a11y default text editor ${engine}, explicit save and dirty transitions ${width} ${theme}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 844 });
        const grants: string[] = [];
        page.on("request", (r) => {
          if (
            r.url().includes("/auth/editor") ||
            r.url().includes("/api/v1/editor")
          )
            grants.push(r.url());
        });
        await openFile(page, width === 390);
        await page.locator("html").evaluate((el, value) => {
          el.dataset.theme = value;
        }, theme);
        await expect(page.locator("iframe")).toHaveCount(0);
        expect(grants).toEqual([]);
        const doc = page.getByTestId("editor-document");
        await edit(page, "synthetic edit\nsecond line\n");
        await expect(page.getByTestId("editor-save")).toBeEnabled();
        const picker = page.getByTestId("editor-file-picker");
        const segment = editorSegment(page, "cmd/main.go");
        await expect(picker).toBeHidden();
        await segment.press("Enter");
        await expect(editorEntry(page, "cmd/main.go")).toHaveAttribute(
          "aria-current",
          "page",
        );
        await page.getByTestId("editor-path-up").click();
        await expect(editorEntry(page, "cmd")).toBeVisible();
        await editorEntry(page, "cmd").click();
        await expect(editorEntry(page, "cmd/main.go")).toBeVisible();
        await expect(doc).toContainText("synthetic edit");
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
          [],
        );
        await page.keyboard.press("Escape");
        await expect(picker).toBeHidden();
        await page.getByTestId("editor-save").click();
        await expect(page.getByTestId("editor-dirty")).toBeEmpty();
        // A native change through the same confined API makes the local token stale.
        const session = await (await page.request.get("/auth/session")).json();
        const snapshot = await (
          await page.request.get("/api/v1/snapshot")
        ).json();
        const workspace = snapshot.workspaces.find(
          (w: { name: string }) => w.name === "git-project",
        ).workspace_id;
        const url = `/api/v1/workspaces/editor/file?${new URLSearchParams({ workspace_id: workspace, path: "cmd/main.go" })}`;
        const remote = await (await page.request.get(url)).json();
        expect(remote.content).toBe("synthetic edit\nsecond line\n");
        const saved = await page.request.put("/api/v1/workspaces/editor/file", {
          headers: { Origin: hostOrigin, "X-Agent-Host-CSRF": session.csrf },
          data: {
            workspace_id: workspace,
            path: "cmd/main.go",
            base_version: remote.version,
            content: "external\n",
            bom: remote.bom,
            newline: remote.newline,
          },
        });
        expect(saved.status()).toBe(200);
        await edit(page, "reconciled local\n");
        let writes = 0;
        page.on("request", (request) => {
          if (
            request.method() === "PUT" &&
            request.url().includes("/editor/file")
          )
            writes++;
        });
        // Save reads the file first: a change that is not the agent's is
        // brought in neutrally, and lines both changed wait for a choice.
        await page.getByTestId("editor-save").click();
        await expect(page.getByTestId("conflict")).toHaveCount(1);
        await expect(page.getByTestId("editor-changes")).toHaveAttribute(
          "data-source",
          "disk",
        );
        await expect(page.getByTestId("editor-save")).toBeDisabled();
        await expect(page.getByTestId("editor-save-reason")).toBeVisible();
        await doc.press("ControlOrMeta+s");
        expect(writes).toBe(0);
        expect((await (await page.request.get(url)).json()).content).toBe(
          "external\n",
        );
        await page.getByTestId("pick-mine").click();
        await expect(page.getByTestId("conflict")).toHaveCount(0);
        await expect(doc).toContainText("reconciled local");
        await page.getByTestId("editor-save").click();
        await expect(page.getByTestId("editor-dirty")).toBeEmpty();
        expect(writes).toBe(1);
        expect((await (await page.request.get(url)).json()).content).toBe(
          "reconciled local\n",
        );
        await expect(page.getByTestId("replace-note")).toHaveCount(0);
        if (width !== 390) await page.getByTestId("hide-conversation").click();
        await expect(page.locator(".ah-view-conversation")).toBeHidden();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
          [],
        );
        await page
          .getByTestId(
            width === 390 ? "slot-conversation" : "view-show-conversation",
          )
          .click();
        await expect(page.getByTestId("message-input")).toBeFocused();
        if (width === 390) await openHeaderPanel(page, "toggle-editor");
        await page.getByTestId("close-editor").click();
        await expect(page.getByTestId("browser-editor")).toHaveCount(0);
        expect(grants).toEqual([]);
      });
    }

withEditor.describe("managed editor preference", () => {
  withEditor.use({ baseURL: editorApp });
  withEditor(
    "@browser-editor @a11y editor preference follows a person across browsers and compact settings edit desktop without loading an engine",
    async ({ page, browser }) => {
      await login(page);
      await page.goto("/settings/editor");
      await expect(page.getByTestId("segment-codemirror6")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(page.getByTestId("segment-vscode")).toBeEnabled();
      await page.getByTestId("segment-vscode").focus();
      await page.keyboard.press("Space");
      await expect(page.getByTestId("segment-vscode")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      const other = await browser.newContext({
        baseURL: editorApp,
        ignoreHTTPSErrors: true,
      });
      try {
        const second = await other.newPage();
        await login(second);
        await second.goto("/settings/editor");
        await expect(second.getByTestId("segment-vscode")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        expect(
          await second.evaluate(() =>
            Object.keys(localStorage).filter((key) =>
              key.startsWith("nah:editor:"),
            ),
          ),
        ).toEqual([]);
      } finally {
        await other.close();
      }
      expect(
        await page.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .some((entry) => /CodeMirrorEditor|VSCodeEditor/i.test(entry.name)),
        ),
      ).toBe(false);
      await expect(page.getByTestId("workspace-editor")).toHaveCount(0);
      await page.reload();
      await expect(page.getByTestId("segment-vscode")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.getByTestId("segment-vscode")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(page.getByTestId("segment-vscode")).toBeEnabled();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.getByTestId("segment-codemirror6").focus();
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("segment-codemirror6")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.getByTestId("segment-vscode").click();
      await expect(page.getByTestId("segment-vscode")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.setViewportSize({ width: 1366, height: 844 });
      await expect(page.getByTestId("segment-vscode")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      const session = await (await page.request.get("/auth/session")).json();
      await page.request.post("/auth/logout", {
        headers: { Origin: editorApp, "X-Agent-Host-CSRF": session.csrf },
      });
      await page.goto("/");
      await page.getByTestId("github-sign-in").click();
      await page.locator('a[href*="code=43"]').click();
      await page.goto("/settings/editor");
      await expect(page.getByTestId("segment-codemirror6")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    },
  );
});

for (const engine of ["codemirror6"])
  test(`@browser-editor ${engine} identity replacement drops dirty buffers and ignores delayed old-user reads`, async ({
    page,
    context,
    browser,
  }) => {
    await openFile(page, false);
    await edit(page, "old identity private buffer");
    const other = await browser.newContext({
      baseURL: hostOrigin,
      ignoreHTTPSErrors: true,
    });
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let observed!: () => void;
    const seen = new Promise<void>((resolve) => {
      observed = resolve;
    });
    try {
      const bob = await other.newPage();
      await bob.goto("/workspaces");
      await bob.getByTestId("github-sign-in").click();
      await bob.locator('a[href*="code=43"]').click();
      await expect(bob.getByTestId("account-menu-trigger")).toBeVisible();
      await page.route("**/api/v1/workspaces/editor/file?**", async (route) => {
        const response = await route.fetch();
        observed();
        await held;
        await route.fulfill({ response }).catch(() => {});
      });
      // Opening reads the file before it saves the buffer; the held read
      // keeps the buffer unsaved while the identity changes.
      await page.locator('a[href="#cmd%2Fmain.go%3A3-4"]').click();
      await seen;
      await context.addCookies(await other.cookies());
      await page
        .getByTestId("workspace-navigation")
        .getByTestId("navigation-open")
        .click();
      await page.getByTestId("snapshot-refresh").click();
      await expect(page.getByTestId("editor-document")).toHaveCount(0);
      release();
      await expect(page.getByTestId("editor-document")).toHaveCount(0);
      await expect(page.locator("body")).not.toContainText(
        "old identity private buffer",
      );
    } finally {
      release();
      await other.close();
    }
  });

test("@browser-editor the account menu stays reachable beside an open editor", async ({
  page,
}) => {
  await openFile(page, false);
  // The rail narrows to its strip instead of stepping aside: the account
  // menu was unreachable while the editor was open.
  const account = page
    .getByRole("button")
    .and(page.getByTestId("account-menu-trigger"));
  await expect(account).toBeInViewport();
  await account.click();
  await page
    .getByRole("menuitem")
    .and(page.getByTestId("menu-settings"))
    .click();
  await expect(page).toHaveURL(/\/settings/);
  await page
    .getByRole("button")
    .and(page.getByTestId("settings-close"))
    .click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  await expect(account).toBeFocused();
  const doc = page.getByTestId("editor-document");
  await doc.fill("Unsent editor buffer during a place visit");
  await doc.evaluate((el) => el.setAttribute("data-kept", "yes"));
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().includes("/editor/file"))
      writes.push(request.url());
  });
  for (const place of ["rail-shares", "rail-resources"]) {
    await page.getByTestId(place).click();
    await expect(page.locator(".ah-place-layer")).toBeVisible();
    await expect(doc).toBeHidden();
    await page.getByTestId("skip-content").focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".ah-place-layer")).toBeVisible();
    expect(
      await page.evaluate(() => !!history.state?.usr?.placeBackground),
    ).toBe(true);
    if (place === "rail-resources") {
      await page.setViewportSize({ width: 390, height: 844 });
      // The phone toolbar's opener. The rail's own collapsed toggle shares
      // the test id and stays mounted, off-canvas, behind the drawer.
      const opener = page.locator("#main").getByTestId("navigation-open");
      await expect(opener).toBeVisible();
      await opener.click();
    }
    await page.getByTestId(place).click();
    await expect(doc).toBeVisible();
    await expect(doc).toHaveAttribute("data-kept", "yes");
    await expect(doc).toContainText(
      "Unsent editor buffer during a place visit",
    );
  }
  expect(writes).toEqual([]);
});

test("@browser-editor a transient failed refresh preserves the live dirty document", async ({
  page,
}) => {
  await openFile(page, false);
  const doc = page.getByTestId("editor-document");
  await doc.fill("buffer survives connection loss");
  await page.route("**/api/v1/snapshot", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: '{"schema_version":1,"error":{"code":"daemon_unavailable"}}',
    }),
  );
  const failed = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/snapshot") && response.status() === 503,
  );
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("navigation-open")
    .click();
  await page.getByTestId("snapshot-refresh").click();
  await failed;
  await expect(doc).toContainText("buffer survives connection loss");
  await expect(page.getByTestId("editor-save")).toBeEnabled();
  await page.unroute("**/api/v1/snapshot");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(doc).toContainText("buffer survives connection loss");
});

test("@browser-editor a vanished workspace observation cannot discard a dirty document", async ({
  page,
}) => {
  await openFile(page, false);
  const doc = page.getByTestId("editor-document");
  await doc.fill("retain this unsaved resource");
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const value = await response.json();
    const workspace = value.workspaces.find(
      (w: { name: string }) => w.name === "git-project",
    );
    workspace.presence = "absent";
    await route.fulfill({ response, json: value });
  });
  let dialogs = 0;
  page.on("dialog", (dialog) => {
    dialogs++;
    void dialog.dismiss();
  });
  await page
    .getByTestId("workspace-navigation")
    .getByTestId("navigation-open")
    .click();
  await page.getByTestId("snapshot-refresh").click();
  await expect(page.getByTestId("editor-workspace-changed")).toBeVisible();
  expect(dialogs).toBe(0);
  await expect(doc).toContainText("retain this unsaved resource");
  await expect(page.getByTestId("editor-save")).toBeEnabled();
});

test("@browser-editor observed worktree history opens files under its place, not the parent checkout", async ({
  page,
}) => {
  await openFile(page, false);
  const agentId = new URL(page.url()).searchParams.get("conversation");
  const workspaceId = new URL(page.url()).pathname.split("/").at(-1);
  const base = await (
    await page.request.get(
      `/api/v1/workspaces/editor/file?workspace_id=${workspaceId}&path=cmd%2Fmain.go`,
    )
  ).json();
  const placeId = "ws_observed_place_12345678";
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const value = await response.json();
    const agent = value.agents.find(
      (a: { agent_id: string }) => a.agent_id === agentId,
    );
    agent.worktree_id = placeId;
    agent.archive = "archived";
    await route.fulfill({ response, json: value });
  });
  let openedWorkspace = "";
  await page.route("**/api/v1/workspaces/editor/file?**", async (route) => {
    openedWorkspace =
      new URL(route.request().url()).searchParams.get("workspace_id") ?? "";
    // UI binding proof only. Actual place admission is covered in Go/UID tests.
    await route.fulfill({ json: { ...base, workspace_id: openedWorkspace } });
  });
  await page.goto(`/agents/${agentId}`);
  const link = page
    .getByRole("link")
    .and(page.locator('a[href="#cmd%2Fmain.go%3A3-4"]'));
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByTestId("editor-document")).toContainText(
    'println("hei")',
  );
  expect(openedWorkspace).toBe(placeId);
});

withEditor.describe("managed editor preference refresh", () => {
  withEditor.use({ baseURL: editorApp });
  withEditor(
    "@browser-editor a refreshed host preference never interrupts dirty typing",
    async ({ page, context }) => {
      await openFile(page, false);
      await edit(page, "retained across preference refresh");
      let dialogs = 0;
      page.on("dialog", async (dialog) => {
        dialogs++;
        await dialog.dismiss();
      });
      const settings = await context.newPage();
      try {
        await settings.goto("/settings/editor");
        await settings.getByTestId("segment-vscode").click();
        await expect(settings.getByTestId("segment-vscode")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        const read = page.waitForResponse(
          (response) =>
            response.url().endsWith("/api/v1/account/preferences") &&
            response.request().method() === "GET",
        );
        await page.evaluate(() => window.dispatchEvent(new Event("focus")));
        await read;
        await expect(page.getByTestId("codemirror-editor")).toBeVisible();
        await expect(page.getByTestId("editor-document")).toContainText(
          "retained across preference refresh",
        );
        await expect(page.getByTestId("editor-save")).toBeEnabled();
        expect(dialogs).toBe(0);
      } finally {
        await settings.close();
      }
    },
  );
});

for (const width of [1440, 390])
  test(`@browser-editor @blank-editor-picker a blank header launch opens Polku at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await startConversation(page, width === 390);
    await page.route(
      "**/api/v1/workspaces/editor/list?**",
      (route) => route.fulfill({ status: 503, body: "" }),
      { times: 1 },
    );
    const picker = page
      .getByRole("dialog")
      .and(page.getByTestId("editor-file-picker"));
    const files = page
      .getByRole("button")
      .and(page.getByTestId("editor-picker"));
    const doc = page.getByTestId("editor-document");
    await openHeaderPanel(page, "toggle-editor");
    await expect(picker).toBeVisible();
    await picker.getByTestId("editor-directory-retry").click();
    await expect(editorEntry(page, "cmd")).toBeVisible();
    await expect(doc).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await expect(files).toHaveAttribute("aria-expanded", "false");
    await files.click();
    await expect(picker).toBeVisible();
    await files.click();
    await expect(picker).toBeHidden();
    await files.click();
    await editorEntry(page, "cmd").click();
    await editorEntry(page, "cmd/main.go").click();
    await expect(picker).toBeHidden();
    await expect(doc).toContainText('println("hei")');

    await edit(page, "keep this dirty buffer");
    if (width === 390) {
      await page.getByTestId("slot-conversation").click();
      await expect(doc).toBeHidden();
      await openHeaderPanel(page, "toggle-editor");
      await expect(doc).toBeVisible();
      await expect(picker).toBeHidden();
    }
    await files.click();
    await expect(editorEntry(page, "cmd")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await expect(doc).toContainText("keep this dirty buffer");
    await expect(page.getByTestId("editor-save")).toBeEnabled();
  });

test("@browser-editor @a11y folder traversal retries failed listings without scanning or replacing a dirty buffer", async ({
  page,
}) => {
  const reads: string[] = [];
  let fail = true;
  await page.route("**/api/v1/workspaces/editor/list?**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.searchParams.get("path") ?? "";
    reads.push(path);
    if (path === "chain/deep" && fail) {
      fail = false;
      await route.fulfill({ status: 503, body: "" });
      return;
    }
    if (path.startsWith("chain")) {
      await route.fulfill({
        json: {
          schema_version: 1,
          workspace_id: url.searchParams.get("workspace_id"),
          path,
          truncated: false,
          entries:
            path === "chain"
              ? [{ name: "deep", kind: "directory" }]
              : [{ name: "loaded.ts", kind: "file" }],
        },
      });
      return;
    }
    const response = await route.fetch();
    const json = await response.json();
    if (!path) json.entries.push({ name: "chain", kind: "directory" });
    await route.fulfill({ response, json });
  });
  await openFile(page, false);
  await edit(page, "keep this dirty buffer");
  const row = (path: string) =>
    page
      .getByTestId("editor-file-entry")
      .and(page.locator(`[data-path="${path}"]`));
  expect(reads).toEqual([]);
  await page.getByTestId("editor-picker").click();
  await row("chain").click();
  await expect(row("chain/deep")).toBeVisible();
  expect(reads).not.toContain("chain/deep");
  await row("chain/deep").click();
  await expect(page.getByTestId("editor-directory-retry")).toBeVisible();
  await page.getByTestId("editor-directory-retry").click();
  await expect(row("chain/deep/loaded.ts")).toBeVisible();
  await page.getByTestId("editor-path-up").click();
  await expect(row("chain/deep")).toBeVisible();
  await expect(page.getByTestId("editor-document")).toContainText(
    "keep this dirty buffer",
  );
  expect(reads.filter((path) => path === "chain/deep")).toHaveLength(2);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

for (const width of [1366, 390])
  for (const theme of ["light", "dark"]) {
    test(`@browser-editor @a11y long file scroll reaches the last line ${width} ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await openFile(page, width === 390);
      await page.locator("html").evaluate((el, value) => {
        el.dataset.theme = value;
      }, theme);
      const doc = page.getByTestId("editor-document");
      await doc.fill(
        Array.from(
          { length: 250 },
          (_, i) => `// synthetic line ${i + 1}`,
        ).join("\n"),
      );
      const last = doc
        .locator(".cm-line")
        .filter({ hasText: /^\/\/ synthetic line 250$/ });
      for (const maximized of width === 390 ? [false] : [false, true]) {
        if (maximized) await page.getByTestId("hide-conversation").click();
        await doc.press("Control+Home");
        await doc.press("Control+End");
        await expect(last).toBeInViewport();
        await doc.press("Control+Home");
        for (let i = 0; i < 80; i++) await doc.press("PageDown");
        await expect(last).toBeInViewport();
        await doc.press("Control+Home");
        // Wheel events cover mouse wheels and trackpad scrolling, without
        // directly changing scrollTop or asking Playwright to reveal the line.
        const scroller = page
          .getByTestId("codemirror-editor")
          .locator(".cm-scroller");
        await scroller.hover();
        await page.mouse.wheel(0, 20000);
        await expect(last).toBeInViewport();
        if (width === 390) {
          await doc.press("Control+Home");
          const box = await scroller.boundingBox();
          if (!box) throw new Error("Missing editor scroll viewport");
          const cdp = await page.context().newCDPSession(page);
          await cdp.send("Emulation.setTouchEmulationEnabled", {
            enabled: true,
          });
          const x = box.x + box.width / 2;
          const bottom = box.y + box.height - 10;
          const distance = box.height - 20;
          // Native Chromium touch gestures, not synthetic DOM events or scrollTop.
          for (let i = 0; i < Math.ceil(6000 / distance); i++) {
            await cdp.send("Input.dispatchTouchEvent", {
              type: "touchStart",
              touchPoints: [{ x, y: bottom }],
            });
            for (const fraction of [0.25, 0.5, 0.75, 1])
              await cdp.send("Input.dispatchTouchEvent", {
                type: "touchMove",
                touchPoints: [{ x, y: bottom - distance * fraction }],
              });
            await cdp.send("Input.dispatchTouchEvent", {
              type: "touchEnd",
              touchPoints: [],
            });
          }
          await expect(last).toBeInViewport();
          await cdp.detach();
        }
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-testid="browser-editor"]')
              .analyze()
          ).violations,
        ).toEqual([]);
      }
    });
  }

for (const width of [1280, 390])
  test(`@browser-editor a long line wraps without sideways scrolling ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await openFile(page, width === 390);
    const doc = page.getByTestId("editor-document");
    await doc.fill(`# Notes\n\n${"a long line of prose ".repeat(40)}end`);
    const scroller = page
      .getByTestId("codemirror-editor")
      .locator(".cm-scroller");
    const line = doc.locator(".cm-line").filter({ hasText: /prose end$/ });
    await expect(line).toBeVisible();
    const box = await line.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThan(40);
    expect(
      await scroller.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  });

for (const width of [1366, 390])
  test(`@browser-editor directory links reveal files without navigation or buffer loss ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await startConversation(page, width === 390);
    const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
    const { path: root } = snapshot.workspaces.find(
      (w: { name: string }) => w.name === "git-project",
    );
    await writeFile(join(root, ".gitignore"), "/.scratch/\n");
    await mkdir(join(root, ".scratch/reports"), { recursive: true });
    await writeFile(
      join(root, ".scratch/reports/summary.md"),
      "Draft report\n",
    );
    const conversationURL = page.url();
    const historyLength = await page.evaluate(() => history.length);
    const navigations: string[] = [];
    page.on("request", (request) => {
      if (request.isNavigationRequest()) navigations.push(request.url());
    });
    await page
      .getByTestId("message-input")
      .fill("kansiolinkki `.scratch/reports/` or `missing/reports/`.");
    await page.getByTestId("send").click();
    const reply = page.locator('li[data-kind="assistant"]').last();
    const folderLink = (path: string) =>
      reply.locator(`a[href="#${encodeURIComponent(path)}"]`);
    const ignored = folderLink(".scratch/reports/");
    await expect(ignored).toBeVisible({ timeout: 20000 });
    await ignored.click();
    await expect(
      editorEntry(page, ".scratch/reports/summary.md"),
    ).toBeVisible();
    // Dismissal must not lose the folder link's destination from Polku.
    await page.keyboard.press("Escape");
    await editorSegment(page, ".scratch/reports").click();
    await expect(
      editorEntry(page, ".scratch/reports/summary.md"),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    if (width === 390) await page.getByTestId("slot-conversation").click();
    await folderLink("missing/reports/").click();
    await expect(page.getByTestId("editor-directory-retry")).toBeVisible();
    await page.keyboard.press("Escape");
    if (width === 390) await page.getByTestId("slot-conversation").click();
    await reply.getByRole("link", { name: "Directory" }).click();
    const file = editorEntry(page, "cmd/main.go");
    await expect(file).toBeVisible();
    await file.click();
    await edit(page, "directory opening keeps my buffer");
    // A folder link browses without replacing the open document.
    let dialogs = 0;
    page.on("dialog", async (dialog) => {
      dialogs++;
      await dialog.dismiss();
    });
    if (width === 390) await page.getByTestId("slot-conversation").click();
    await ignored.click();
    await expect(page.getByTestId("editor-file-picker")).toBeVisible();
    await expect(
      editorEntry(page, ".scratch/reports/summary.md"),
    ).toBeVisible();
    await expect(page.getByTestId("editor-document")).toContainText(
      "directory opening keeps my buffer",
    );
    expect(dialogs).toBe(0);
    expect(navigations).toEqual([]);
    expect(page.context().pages()).toHaveLength(1);
    // A covering panel gets exactly one Back stop (trial-0127-second-small-findings).
    const panelEntry = width === 390 ? 1 : 0;
    expect(await page.evaluate(() => history.length)).toBe(
      historyLength + panelEntry,
    );
    await expect(page).toHaveURL(conversationURL);
    await page.keyboard.press("Escape");
    if (width === 390) {
      await page.goBack();
      await expect(page).toHaveURL(conversationURL);
      await expect(page.getByTestId("editor-picker")).toBeHidden();
      await expect(page.getByTestId("message-input")).toBeVisible();
      await openHeaderPanel(page, "toggle-editor");
      await expect(page.getByTestId("editor-document")).toContainText(
        "directory opening keeps my buffer",
      );
    }
    await page.getByTestId("editor-save").click();
    await expect(page.getByTestId("editor-dirty")).toBeEmpty();
    expect(await readFile(join(root, "cmd/main.go"), "utf8")).toContain(
      "directory opening keeps my buffer",
    );
    if (width === 390) {
      await page.goBack();
      await expect(page).toHaveURL(conversationURL);
      await expect(page.getByTestId("message-input")).toBeVisible();
    }
    await page.goBack();
    await expect(page).not.toHaveURL(conversationURL);
    await expect(page.getByTestId("editor-picker")).toBeHidden();
    await page.goForward();
    await expect(page).toHaveURL(conversationURL);
    if (width === 390) {
      await expect(page.getByTestId("message-input")).toBeVisible();
      await expect(page.getByTestId("editor-picker")).toBeHidden();
      await openHeaderPanel(page, "toggle-editor");
      await expect(page.getByTestId("editor-picker")).toBeVisible();
      await expect(page.getByTestId("message-input")).toBeHidden();
      await page.goBack();
    } else await expect(page.getByTestId("editor-picker")).toBeVisible();
    await expect(page.getByTestId("message-input")).toBeVisible();
    await expect(page).toHaveURL(conversationURL);
    expect(await page.evaluate(() => history.length)).toBe(
      historyLength + panelEntry,
    );
  });

// Committed issue evidence is refreshed only on request.
async function capture(page: Page, name: string) {
  if (process.env.OH_VISUAL_CAPTURE !== "1") return;
  await page.screenshot({
    path: fileURLToPath(
      new URL(
        `../../issues/editor-full-preview-icons/evidence/${name}.png`,
        import.meta.url,
      ),
    ),
  });
}
async function openEntry(page: Page, path: string) {
  await openEditorEntry(page, path);
  await expect(editorFile(page)).toHaveAttribute("data-path", path);
  // A known file can open in preview; its editor remains mounted underneath.
  await expect(page.getByTestId("codemirror-editor")).toBeAttached();
}
/** The 1-based number of the first text line fully in view. */
const firstLine = (page: Page) =>
  page.getByTestId("codemirror-editor").evaluate((editor) => {
    const scroller = editor.querySelector(".cm-scroller");
    const edge = scroller?.getBoundingClientRect().top ?? 0;
    const gutter = Array.from(
      editor.querySelectorAll<HTMLElement>(".cm-lineNumbers .cm-gutterElement"),
    ).find((g) => g.textContent && g.getBoundingClientRect().top >= edge - 1);
    return Number(gutter?.textContent);
  });
for (const width of [1366, 390])
  test.describe(() => {
    test.use({ deviceScaleFactor: 2 });
    test(`@browser-editor @nested-yaml-preview nested front matter and YAML ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      const visual = process.env.OH_VISUAL_CAPTURE === "1";
      if (visual) {
        await page.goto("/workspaces");
        await page.getByTestId("github-sign-in").click();
        await page.locator('a[href*="code=42"]').click();
        await page.goto("/agents/pi:a1a1a1a1-0000-4000-8000-000000000001");
        await openHeaderPanel(page, "toggle-editor");
        await expect(page.getByTestId("editor-picker")).toBeVisible();
      } else {
        await openFile(page, width === 390);
      }
      const state = await (await page.request.get("/api/v1/snapshot")).json();
      const root = state.workspaces.find(
        (w: { name: string }) =>
          w.name === (visual ? "aurinkokello" : "git-project"),
      ).path;
      await mkdir(join(root, ".agents"), { recursive: true });
      await writeFile(
        join(root, ".agents/start-page.md"),
        "---\ntitle: Example workspace\ngoals:\n  - title: Plan work\n    steps: [Read, Discuss]\n    prompt: |\n      First line\n      Second line\ndeep: {a: {b: {c: {d: {e: {f: visible}}}}}}\n---\n# Introduction\n",
      );
      await writeFile(
        join(root, "workflow.yml"),
        "name: Checks\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Test\n        run: |\n          npm ci\n          npm test\n",
      );
      await openEntry(page, ".agents/start-page.md");
      const preview = page.getByTestId("editor-preview");
      await expect(preview.locator(".ah-yaml-card header")).toContainText(
        "Plan work",
      );
      await expect(preview.locator("blockquote")).toContainText("Second line");
      await expect(
        preview.getByRole("heading", { name: "Introduction" }),
      ).toBeVisible();
      const flat = preview.locator(".ah-yaml-map[data-flat]");
      const xs = await flat.evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().x),
      );
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1);
      expect(
        await preview.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
      if (process.env.OH_VISUAL_CAPTURE === "1")
        await captureSnapshot(
          page,
          `../issues/frontmatter-nested-preview/evidence/start-${width}`,
          { labOrigin: hostOrigin },
        );
      await openEntry(page, "workflow.yml");
      await expect(preview).toHaveAttribute("data-kind", "yaml");
      await expect(preview.getByText("on", { exact: true })).toBeVisible();
      await expect(preview.locator(".ah-yaml-card header")).toContainText(
        "Test",
      );
      await expect(preview.locator("blockquote")).toContainText("npm test");
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-testid="browser-editor"]')
            .analyze()
        ).violations,
      ).toEqual([]);
      if (process.env.OH_VISUAL_CAPTURE === "1")
        await captureSnapshot(
          page,
          `../issues/frontmatter-nested-preview/evidence/yaml-${width}`,
          { labOrigin: hostOrigin },
        );
      await page.getByTestId("editor-text-toggle").click();
      await edit(page, "broken: [unclosed");
      await page.getByTestId("editor-preview-toggle").click();
      await expect(preview.getByRole("status")).toContainText("YAML");
      await expect(preview.locator("pre")).toHaveText("broken: [unclosed");
      expect(await readFile(join(root, "workflow.yml"), "utf8")).toContain(
        "name: Checks",
      );
    });

    test(`@browser-editor preview-first line links and reopen ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await openFile(page, width === 390);
      const state = await (await page.request.get("/api/v1/snapshot")).json();
      const root = state.workspaces.find(
        (w: { name: string }) => w.name === "git-project",
      ).path;
      const sentences = "Äänetön yö. Sataa lunta. Tänään tuulee.";
      const wrapped = `Äänetön yö${" jatkuu hiljaisena metsän yllä".repeat(16)}.`;
      const source = Array.from(
        { length: 62 },
        (_, i) => `source line ${i + 1}`,
      );
      source.splice(0, 4, "`cmd/notes.md:42`", "", "`cmd/notes.md:57`", "");
      source[41] = sentences;
      source[56] = wrapped;
      await writeFile(join(root, "cmd/notes.md"), source.join("\n"));
      await openEntry(page, "cmd/notes.md");
      const preview = page.getByTestId("editor-preview");
      const doc = page.getByTestId("editor-document");
      const selectedText = () =>
        page.evaluate(() => window.getSelection()?.toString());
      for (const [number, text] of [
        [42, sentences],
        [57, wrapped],
      ] as const) {
        await expect(preview).toBeVisible();
        // Uses the same FileRef route as a line link in an agent answer.
        await preview.locator(`a[href="#cmd%2Fnotes.md%3A${number}"]`).click();
        await expect(doc).toBeFocused();
        const line = doc.locator(".cm-line").filter({ hasText: text });
        await expect(line).toBeInViewport();
        await expect(line).toHaveClass(/\bcm-activeLine\b/);
        const { start, end, wraps } = await line.evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const rows = [...range.getClientRects()];
          const wraps = rows.some((row) => row.top > rows[0].top);
          const first = el.firstChild;
          if (!first) throw new Error("Missing text in linked line");
          const point = (offset: number) => {
            range.setStart(first, offset);
            range.setEnd(first, offset + 1);
            const { x, y, width, height } = range.getBoundingClientRect();
            return { x: x + width / 4, y: y + height / 2 };
          };
          return { start: point(1), end: point(4), wraps };
        });
        if (number === 57) expect(wraps).toBe(true);
        const arrival = await selectedText();
        // No click to clear an arrival selection before the first drag.
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await page.mouse.move(end.x, end.y, { steps: 5 });
        await page.mouse.up();
        await expect.poll(selectedText).toBe("äne");
        expect(arrival).toBe("");
        await expect(line).toHaveText(text);
        await expect(page.getByTestId("editor-dirty")).toBeEmpty();

        await page.mouse.dblclick(start.x, start.y);
        await expect.poll(selectedText).toBe("Äänetön");
        // Go to the word's start and move one character into it.
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Shift+ArrowRight");
        await page.keyboard.press("Shift+ArrowRight");
        await expect.poll(selectedText).toBe("än");
        await page.keyboard.press("Shift+ArrowLeft");
        await expect.poll(selectedText).toBe("ä");
        await page.getByTestId("editor-preview-toggle").click();
      }
      // An explicit choice wins over the opening line once it has been handled.
      await page.getByTestId("editor-picker").click();
      await page.getByTestId("editor-picker").click();
      await expect(preview).toBeVisible();
      await page.getByTestId("editor-text-toggle").click();
      await openEntry(page, "cmd/main.go");
      await expect(doc).toBeVisible();
      await openEntry(page, "cmd/notes.md");
      await expect(preview).toBeVisible();
    });

    test(`@browser-editor @a11y markdown preview and heading folds ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await openFile(page, width === 390);
      // Code has no preview: no view pair, and the keys stay the browser's.
      await expect(page.getByTestId("editor-view")).toHaveCount(0);
      const doc = page.getByTestId("editor-document");
      const preview = page.getByTestId("editor-preview");
      await doc.press("Control+Alt+KeyP");
      await expect(preview).toHaveCount(0);
      await expect(doc).toBeFocused();
      await openEntry(page, "cmd/notes.md");
      await expect(preview).toBeVisible();
      await expect(page.getByTestId("editor-preview-toggle")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.getByTestId("editor-text-toggle").click();
      // Opening and closing the picker must not reset an explicit choice.
      const picker = page.getByTestId("editor-file-picker");
      await page.getByTestId("editor-picker").click();
      await expect(picker).toBeVisible();
      await page.getByTestId("editor-picker").click();
      await expect(picker).toBeHidden();
      await expect(preview).toHaveCount(0);
      const line = (text: string) =>
        doc.locator(".cm-line").filter({ hasText: new RegExp(`^${text}$`) });
      // A folded heading ends in its placeholder.
      const heading = line("## Kaavio(…)?");
      const inside = line("graph LR");
      await expect(inside).toBeVisible();
      const textButton = page.getByTestId("editor-text-toggle");
      const previewButton = page.getByTestId("editor-preview-toggle");
      await expect(textButton).toHaveAttribute("aria-pressed", "true");
      await expect(previewButton).toHaveAttribute("aria-pressed", "false");
      // Document and layout actions share one row, including at phone width.
      // This catches the former independent header as well as flex wrapping.
      const actionBoxes = await Promise.all(
        [
          "editor-picker",
          "editor-preview-toggle",
          "editor-save",
          ...(width === 390 ? [] : ["hide-conversation"]),
          "close-editor",
        ].map((id) => page.getByTestId(id).boundingBox()),
      );
      const centers = actionBoxes.map((box) => {
        if (!box) throw new Error("Editor action is not visible");
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        return box.y + box.height / 2;
      });
      expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(2);

      // Gutter folds a heading's section up to the next heading of its level.
      const gutter = async () => {
        const row = await heading.boundingBox();
        const lane = await page
          .getByTestId("codemirror-editor")
          .locator(".cm-foldGutter")
          .boundingBox();
        if (!row || !lane) throw new Error("Missing fold gutter geometry");
        await page.mouse.click(lane.x + lane.width / 2, row.y + row.height / 2);
      };
      await gutter();
      await expect(inside).toHaveCount(0);
      await expect(line("## Loppu")).toBeVisible();
      await heading.click();
      await doc.press("Control+Shift+BracketRight");
      await expect(inside).toBeVisible();
      await heading.click();
      await doc.press("Control+Shift+BracketLeft");
      await expect(inside).toHaveCount(0);
      await gutter();
      await expect(inside).toBeVisible();

      // Ctrl+Shift+V and Ctrl+Alt+P put the rendered document in place of the
      // text and back; Esc returns too. Focus stays on the page.
      const source = page.locator(".ah-browser-source");
      await heading.click();
      await doc.press("Control+Shift+V");
      await expect(preview).toBeFocused();
      await expect(source).toBeHidden();
      await expect(previewButton).toHaveAttribute("aria-pressed", "true");
      await expect(preview.getByRole("heading", { level: 1 })).toHaveCount(1);
      // The conversation's renderer, Mermaid included.
      await expect(preview.getByTestId("mermaid-diagram")).toBeVisible({
        timeout: 20000,
      });
      await preview.press("Escape");
      await expect(preview).toHaveCount(0);
      await expect(doc).toBeFocused();
      await doc.press("Control+Alt+KeyP");
      await expect(preview).toBeFocused();
      await preview.press("Control+Alt+KeyP");
      await expect(preview).toHaveCount(0);
      await expect(doc).toBeFocused();

      // The pair switches too, and the preview follows unsaved typing.
      await doc.press("Control+End");
      await doc.pressSequentially("\n# Uusi");
      await previewButton.click();
      await expect(source).toBeHidden();
      await expect(preview.getByRole("heading", { level: 1 })).toHaveCount(2);
      await expect(preview.getByTestId("mermaid-diagram")).toBeVisible({
        timeout: 20000,
      });
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-testid="browser-editor"]')
            .analyze()
        ).violations,
      ).toEqual([]);
      await capture(page, `md-esikatselu-${width}`);
      // The buffer is still unsaved, and Ctrl+S saves it from the preview.
      await expect(page.getByTestId("editor-dirty")).not.toBeEmpty();
      await preview.press("Control+S");
      await expect(page.getByTestId("editor-dirty")).toBeEmpty();
      await textButton.click();
      await expect(preview).toHaveCount(0);
      await expect(line("# Uusi")).toBeVisible();
    });

    test(`@browser-editor @a11y table, picture and page previews ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      const requests: string[] = [];
      page.on("request", (r) => requests.push(r.url()));
      await openFile(page, width === 390);
      const doc = page.getByTestId("editor-document");
      const preview = page.getByTestId("editor-preview");

      // A CSV opens as a table on the line the text showed, numbered by
      // text line, and returns to the line the table showed.
      await openEntry(page, "cmd/taulu.csv");
      await expect(preview.getByTestId("editor-preview-table")).toBeVisible();
      await page.getByTestId("editor-text-toggle").click();
      // Focus first: a click scrolls the text to its cursor.
      await doc.click();
      await page
        .getByTestId("codemirror-editor")
        .locator(".cm-scroller")
        .evaluate((el) => {
          el.scrollTop = el.scrollHeight / 2;
        });
      // A jump lands on estimated line heights that the editor corrects in a
      // later frame, so its line counts once two reads agree.
      let before = 0;
      await expect
        .poll(async () => {
          const last = before;
          before = await firstLine(page);
          return before > 20 && before === last;
        })
        .toBe(true);
      await doc.press("Control+Alt+KeyP");
      const table = preview.getByTestId("editor-preview-table");
      await expect(table).toBeVisible();
      await expect(preview).toBeFocused();
      // A quoted line break makes the first data row two lines.
      await expect(table.locator('tr[data-line="3"] th').first()).toHaveText(
        "4",
      );
      const topRow = () =>
        preview.evaluate((el) => {
          const edge =
            el.querySelector("thead th")?.getBoundingClientRect().bottom ?? 0;
          const row = Array.from(
            el.querySelectorAll<HTMLElement>("tbody tr"),
          ).find((r) => r.getBoundingClientRect().bottom > edge + 2);
          return Number(row?.dataset.line) + 1;
        });
      await expect
        .poll(async () => Math.abs((await topRow()) - before))
        .toBeLessThanOrEqual(1);
      await capture(page, `csv-taulukko-${width}`);
      await preview.evaluate((el) => {
        el.scrollTop += 300;
      });
      const read = await topRow();
      expect(read).toBeGreaterThan(before);
      await preview.press("Escape");
      await expect(doc).toBeFocused();
      await page.waitForTimeout(500);
      await expect
        .poll(async () => Math.abs((await firstLine(page)) - read))
        .toBeLessThanOrEqual(1);

      // An SVG is drawn as an image: its script does not run and nothing it
      // names is fetched.
      await openEntry(page, "cmd/tunnus.svg");
      await expect(page.getByTestId("editor-preview-toggle")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      const image = preview.getByTestId("editor-preview-image");
      await expect(image).toBeVisible();
      await expect
        .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
      expect(await page.title()).not.toBe("svg-ran");
      // Not a blob: a blob shares the app's origin, and opening the image in
      // a tab of its own would run the picture's script there.
      expect(await image.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);

      // HTML shows in a sandboxed frame without scripts or network.
      await openEntry(page, "cmd/sivu.html");
      const frame = preview.getByTestId("editor-preview-page");
      await expect(frame).toBeVisible();
      await expect(frame).toHaveAttribute("sandbox", "");
      const site = page.frameLocator('[data-testid="editor-preview-page"]');
      await expect(site.locator("h1")).toHaveText("Kutsu");
      await expect(site.locator("script, link, [data-ran]")).toHaveCount(0);
      expect(
        await frame.evaluate(
          (element: HTMLIFrameElement) => element.contentDocument === null,
        ),
      ).toBe(true);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-testid="browser-editor"]')
            // The sandboxed page runs no script, axe's included.
            .exclude('[data-testid="editor-preview-page"]')
            .analyze()
        ).violations,
      ).toEqual([]);
      await capture(page, `html-sivu-${width}`);
      // The pencil returns to the text where Esc is not at hand.
      await page.getByTestId("editor-text-toggle").click();
      await expect(preview).toHaveCount(0);
      expect(
        requests.filter((url) =>
          /example\.test|kuva\.png|tyyli\.css|tracker/.test(url),
        ),
      ).toEqual([]);
    });
  });

async function diskText(page: Page, path = "cmd/main.go") {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "git-project",
  ).workspace_id;
  const url = `/api/v1/workspaces/editor/file?${new URLSearchParams({ workspace_id: workspace, path })}`;
  return (await (await page.request.get(url)).json()) as {
    content: string;
    version: string;
    bom: boolean;
    newline: string;
    workspace_id: string;
  };
}
// Issue evidence for own-unsaved-changes-dialog, refreshed only on request.
async function leaveEvidence(page: Page, name: string) {
  if (process.env.OH_VISUAL_CAPTURE !== "1") return;
  const base = fileURLToPath(
    new URL(
      `../../issues/own-unsaved-changes-dialog/evidence/${name}`,
      import.meta.url,
    ),
  );
  await mkdir(join(base, ".."), { recursive: true });
  await page.screenshot({ path: `${base}.png` });
  await writeFile(`${base}.html`, await page.content());
}
function nativeDialogs(page: Page) {
  const seen: string[] = [];
  page.on("dialog", (dialog) => {
    seen.push(dialog.type());
    void dialog.dismiss();
  });
  return seen;
}

test("@browser-editor leaving the editor saves without asking, and Kumoa writes the earlier version back", async ({
  page,
}) => {
  await openFile(page, false);
  const native = nativeDialogs(page);
  const original = (await diskText(page)).content;
  await edit(page, "saved by closing\n");
  await page.getByTestId("close-editor").click();
  await expect(page.getByTestId("browser-editor")).toHaveCount(0);
  const notice = page
    .getByTestId("archive-notice")
    .and(page.locator('[data-kind="editor-save"]'));
  await expect(notice).toContainText("Tallennettu main.go");
  await leaveEvidence(page, "saved-notice-1366");
  expect((await diskText(page)).content).toBe("saved by closing\n");
  await notice.getByTestId("restore-notice").click();
  await expect(notice).toContainText("Tallennus kumottu: main.go");
  expect((await diskText(page)).content).toBe(original);
  // A change after the save makes Kumoa refuse rather than overwrite it.
  await page.locator('a[href="#cmd%2Fmain.go%3A3-4"]').click();
  await expect(page.getByTestId("editor-document")).toContainText(
    'println("hei")',
  );
  await edit(page, "saved again\n");
  await page.getByTestId("close-editor").click();
  await expect(notice).toContainText("Tallennettu main.go");
  const saved = await diskText(page);
  const session = await (await page.request.get("/auth/session")).json();
  const outside = await page.request.put("/api/v1/workspaces/editor/file", {
    headers: { Origin: hostOrigin, "X-Agent-Host-CSRF": session.csrf },
    data: {
      workspace_id: saved.workspace_id,
      path: "cmd/main.go",
      base_version: saved.version,
      content: "changed by someone else\n",
      bom: saved.bom,
      newline: saved.newline,
    },
  });
  expect(outside.status()).toBe(200);
  await notice.getByTestId("restore-notice").click();
  await expect(notice.getByTestId("archive-error")).toContainText(
    "Tiedosto on muuttunut tallennuksen jälkeen",
  );
  await leaveEvidence(page, "undo-refused-1366");
  expect((await diskText(page)).content).toBe("changed by someone else\n");
  expect(native).toEqual([]);
});

test("@browser-editor @a11y only a failed save asks, in Habitat's own window", async ({
  page,
}) => {
  await openFile(page, false);
  const native = nativeDialogs(page);
  const original = (await diskText(page)).content;
  await edit(page, "cannot be saved\n");
  await page.route("**/api/v1/workspaces/editor/file", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({
          status: 403,
          contentType: "application/json",
          body: '{"schema_version":1,"error":{"code":"file_denied"}}',
        })
      : route.fallback(),
  );
  await openEditorEntry(page, "cmd/notes.md");
  const dialog = page
    .getByRole("alertdialog")
    .and(page.getByTestId("unsaved-dialog"));
  await expect(dialog).toContainText("Muutoksia ei voitu tallentaa");
  await expect(dialog.getByTestId("unsaved-keep")).toBeFocused();
  await leaveEvidence(page, "save-failed-window-1366");
  await page.setViewportSize({ width: 390, height: 844 });
  await leaveEvidence(page, "save-failed-window-390");
  await page.setViewportSize({ width: 1366, height: 844 });
  expect(
    (await new AxeBuilder({ page }).include('[role="alertdialog"]').analyze())
      .violations,
  ).toEqual([]);
  await dialog.getByTestId("unsaved-keep").click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("editor-document")).toContainText(
    "cannot be saved",
  );
  await page.getByTestId("close-editor").click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("browser-editor")).toBeVisible();
  await page.getByTestId("close-editor").click();
  await dialog.getByTestId("unsaved-discard").click();
  await expect(page.getByTestId("browser-editor")).toHaveCount(0);
  await expect(
    page
      .getByTestId("archive-notice")
      .and(page.locator('[data-kind="editor-save"]')),
  ).toHaveCount(0);
  expect((await diskText(page)).content).toBe(original);
  expect(native).toEqual([]);
});

test("@browser-editor switching conversation in the same workspace asks nothing and keeps the text unsaved", async ({
  page,
}) => {
  await login(page);
  await page
    .getByRole("navigation")
    .getByRole("link")
    .and(page.getByTestId("workspace-git-project"))
    .click();
  await page.getByTestId("conversation-start").click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const first = new URL(page.url()).searchParams.get("conversation") ?? "";
  await expect(page.getByTestId("message-input")).toBeEnabled();
  await page.getByTestId("message-input").fill("Hei");
  await page.getByTestId("send").click();
  await page
    .getByRole("navigation")
    .getByRole("link")
    .and(page.getByTestId("workspace-git-project"))
    .click();
  await page.getByTestId("conversation-start").click();
  await expect(page).not.toHaveURL(new RegExp(first.replace(":", "(?:%3A|:)")));
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  await expect(page.getByTestId("message-input")).toBeEnabled();
  await page.getByTestId("message-input").fill("Näytä tiedosto");
  await page.getByTestId("send").click();
  const link = page
    .getByRole("link")
    .and(page.locator('a[href="#cmd%2Fmain.go%3A3-4"]'));
  await expect(link).toBeVisible({ timeout: 20000 });
  await link.click();
  await expect(page.getByTestId("editor-document")).toContainText(
    'println("hei")',
  );
  const native = nativeDialogs(page);
  let writes = 0;
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().includes("/editor/file"))
      writes++;
  });
  await edit(page, "still mine, unsaved\n");
  await page.locator(`a[href*="${first}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(first.replace(":", "(?:%3A|:)")));
  await expect(page.getByTestId("editor-document")).toContainText(
    "still mine, unsaved",
  );
  await expect(page.getByTestId("editor-save")).toBeEnabled();
  await expect(page.getByTestId("unsaved-dialog")).toHaveCount(0);
  expect(writes).toBe(0);
  expect(native).toEqual([]);
});
