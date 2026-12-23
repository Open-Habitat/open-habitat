import { join } from "node:path";
import { expect, it } from "vitest";
import { scanText } from "./finnishScan";

// A rendered value such as `${count} min` or `512 MB` belongs in the
// catalog. Bare symbols also occur in shortcuts and Intl options, so a
// candidate needs a preceding space as in a suffix or a numeric phrase.
const candidate = /(?:^\s+|\d\s+)(?:ms|min|h|s|KB|MB|GB|TB|kt|Mt|Gt|Tt)(?![\p{L}\p{N}])/u;
const exceptions: Readonly<Record<string, string>> = {};

it("keeps visible duration and file-size unit literals in the catalogs", () => {
  const findings = scanText(join(process.cwd(), "src"), (s) => candidate.test(s));
  expect(findings.filter(({ file, text }) => !exceptions[`${file}:${text}`])).toEqual([]);
});
