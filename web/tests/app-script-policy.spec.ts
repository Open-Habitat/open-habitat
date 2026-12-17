import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

// The app's script policy and HSTS against the real gateway and the built
// bundle: the page loads and signs in without one policy violation, yet text
// that reaches the DOM as markup runs nothing. (The Mermaid and dictation
// paths have their own cases in browser-conversation.spec.ts.)
const test = createHostTest(false);
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

test("@app-script-policy the app runs only its own scripts and pins HTTPS", async ({
  page,
}) => {
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(
        `${event.effectiveDirective} ${event.blockedURI}`,
      );
    });
  });
  const response = await page.goto("/workspaces");
  const headers = response?.headers() ?? {};
  expect(headers["strict-transport-security"]).toBe("max-age=31536000");
  const policy = headers["content-security-policy"] ?? "";
  const script = /(?:^|; )script-src ([^;]*)/.exec(policy)?.[1] ?? "";
  expect(script).toContain("'self'");
  expect(script).not.toContain("'unsafe-inline'");
  expect(policy).toContain("object-src 'none'");

  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("workspace-git-project").first()).toBeVisible();

  const reported = () =>
    page.evaluate(
      () => (window as unknown as { __csp?: string[] }).__csp ?? [],
    );
  // Nothing the app itself does so far was refused.
  expect(await reported()).toEqual([]);

  // Injected markup is inert: an inline script, a handler and a javascript:
  // URL each fail to run, and the browser reports them.
  const ran = await page.evaluate(async () => {
    const w = window as unknown as Record<string, unknown>;
    const script = document.createElement("script");
    script.textContent = "window.__inline = true";
    document.body.append(script);
    const holder = document.createElement("div");
    holder.innerHTML =
      '<img src="/missing-image.png" onerror="window.__handler = true">';
    document.body.append(holder);
    const link = document.createElement("a");
    link.href = "javascript:window.__href = true";
    document.body.append(link);
    link.click();
    await new Promise((done) => setTimeout(done, 300));
    return [w.__inline, w.__handler, w.__href].some(Boolean);
  });
  expect(ran).toBe(false);

  // The browser reported the injections, and only them.
  const seen = await reported();
  expect(seen.length).toBeGreaterThanOrEqual(2);
  expect(seen.filter((v) => !/^script-src/.test(v))).toEqual([]);
});
