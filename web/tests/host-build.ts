import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export default function buildHost() {
  const repo = fileURLToPath(new URL("../../", import.meta.url));
  const web = fileURLToPath(new URL("../", import.meta.url));
  // The gate builds the host once for both suites; do not replace their
  // running binary. Check the same Pi fixture even with a prebuilt host.
  if (process.env.OH_BROWSER_HOST_PREBUILT !== "1") {
    execFileSync("bash", ["scripts/prepare-pi-test-deps.sh"], {
      cwd: repo,
      stdio: "inherit",
    });
    execFileSync(
      "go",
      ["build", "-o", ".cache/browser-host", "./test/browser-host"],
      {
        cwd: repo,
        stdio: "inherit",
      },
    );
  }
  execFileSync(".cache/browser-host", [`${web}dist`, "--check-pi"], {
    cwd: repo,
    stdio: "inherit",
  });
  if (process.env.OH_WEB_PREBUILT !== "1")
    execFileSync("npm", ["run", "build"], { cwd: web, stdio: "inherit" });
}
