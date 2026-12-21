import { execFileSync } from "node:child_process";

export default function (pi) {
  let addendum;
  try {
    // The host binary validates the fixed operator publication with the same
    // reader as browser Pi. Neither PATH nor the workspace selects a reader.
    addendum = execFileSync("/opt/open-habitat/current/open-habitat", ["pi-site-prompt"], {
      cwd: "/",
      env: {},
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 2000,
      maxBuffer: 8 * 1024,
    });
  } catch {
    // A missing/unusable publication must not stop native work.
    return;
  }
  if (!addendum) return;
  pi.on("before_agent_start", (event) => {
    event.systemPromptOptions.appendSystemPrompt =
      addendum + event.systemPromptOptions.appendSystemPrompt;
  });
}
