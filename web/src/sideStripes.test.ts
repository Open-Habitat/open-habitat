import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { expect, it } from "vitest";

// The prototype checker shares this dependency-free scanner with the web gate.
it("enforces the side-stripe rule in production and new prototypes", () => {
  const result = spawnSync(
    process.execPath,
    ["--test", "scripts/side-stripes.test.mjs"],
    {
      cwd: resolve(".."),
      timeout: 15_000,
      encoding: "utf8",
    },
  );
  expect(
    result.status,
    `${result.error ?? ""}\n${result.stdout}\n${result.stderr}`,
  ).toBe(0);
});
