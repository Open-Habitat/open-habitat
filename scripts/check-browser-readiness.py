#!/usr/bin/env python3
"""Catch a few non-retrying Playwright idioms, not every timing bug."""

from pathlib import Path
import re


# Locator.isVisible() and friends are samples; expect(locator).toBeVisible()
# retries the actual condition. Limit this to direct boolean assertions so it
# doesn't flag deliberate branches, probes, or observations inside a poll.
SAMPLED_ASSERTION = re.compile(
    r"\bexpect\(\s*await\s+[^;]{1,250}?\.is(Visible|Hidden|Enabled|Disabled)"
    r"\(\)\s*,?\s*\)\s*\.toBe\(\s*(true|false)\s*\)"
)
HELPER_SLEEP = re.compile(r"\.waitForTimeout\s*\(")


def findings(path, source):
    for match in SAMPLED_ASSERTION.finditer(source):
        yield source.count("\n", 0, match.start()) + 1, (
            f"assert on the locator with a retrying matcher, not is{match[1]}()"
        )
    if path.name.endswith(".spec.ts"):
        return
    for number, line in enumerate(source.splitlines(), 1):
        code, _, comment = line.partition("//")
        if HELPER_SLEEP.search(code) and not comment.strip().startswith(
            "capture-only: "
        ):
            yield number, "a shared helper must await state, not waitForTimeout()"


def main():
    root = Path(__file__).resolve().parents[1]
    failed = False
    for path in sorted((root / "web/tests").rglob("*.ts")):
        for number, message in findings(path, path.read_text(encoding="utf-8")):
            print(f"{path.relative_to(root)}:{number}: {message}")
            failed = True
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
