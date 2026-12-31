import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

// Cross-engine checks for security headers, plus WebKit clipboard and
// keyboard coverage. The ordinary suite stays Chromium-only.
// WebKit needs its system libraries (`npx playwright
// install-deps webkit`); without them its project fails to launch. A host
// without them can run the Firefox and WebKit projects against a Playwright
// server of the pinned version that has them, for example in the matching
// mcr.microsoft.com/playwright image on the host network:
// `npx playwright run-server --host 127.0.0.1 --port <p>` there and
// OH_PLAYWRIGHT_WS=ws://127.0.0.1:<p>/ here.
const remote = process.env.OH_PLAYWRIGHT_WS
  ? { connectOptions: { wsEndpoint: process.env.OH_PLAYWRIGHT_WS } }
  : {};
export default defineConfig({
  ...base,
  testMatch: ["view-frames.spec.ts", "server-state-rail.spec.ts"],
  testIgnore: [],
  outputDir: "./test-results-engines",
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], ...remote } },
    { name: "webkit", use: { ...devices["Desktop Safari"], ...remote } },
    {
      name: "webkit-mac-terminal",
      use: { ...devices["Desktop Safari"], ...remote },
      testMatch: ["browser-shell.spec.ts", "browser-terminal.spec.ts"],
      grep: /@mac-terminal/,
    },
  ],
});
