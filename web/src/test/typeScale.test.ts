import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parse, type Root } from "postcss";
import { parseSync } from "vite";
import { describe, expect, it } from "vitest";

// A source guard for the agreed minimum, not a computed-layout test. Exact
// file + selector exceptions keep a new caption beside a mark on the scale.
const marks: Record<string, string[]> = {
  "app/WorkspaceHeader.css": [
    '.ws-header-c2a .ws-icon-square .ah-wsi[data-size="l"][data-kind="glyph"]',
  ],
  "components/AdaptiveRail.css": [".ah-place-count"],
  "components/BackgroundStrip.css": [".ah-bg-n"],
  "components/ClonePage.css": [".ah-clone-n"],
  "components/ConversationAssets.css": [
    ".ah-assets-count-view",
    ".ah-asset-version",
  ],
  "components/DeviceLink.css": [".dl-count", ".dl-logo"],
  "components/GitStatus.css": [".ah-gs-count"],
  "components/MicrosoftOrganisations.css": [".si-count"],
  "components/OwnMachines.css": [".om-wz-steps b"],
  "components/RowFaces.css": [".ah-rowface", ".ah-rowface-more"],
  "components/StatusBell.css": [".ah-bell-count"],
  "components/AIOfferList.css": [".ah-ai-mark"],
  "components/components.css": [
    ".ah-now-dot-letters",
    ".ah-navigation-badge",
    ".ah-rail .ah-nav-question",
    ".ah-rail-count-attention",
  ],
  "components/composer/composer.css": [".ah-choice-mark", ".ah-choice-count"],
  "components/Integrations.css": [
    ".ig-mark.sm",
    ".ig-steps li > span:first-child",
    ".ig-steps li > svg",
  ],
  "components/MicrosoftLevels.css": [".ml-dot", ".ml-rail-n"],
  "components/Multiplayer.css": [".ah-mp-avatar"],
  "components/OfferCard.css": [
    ".ah-view-offer-mark.ah-offer-mark-s, .ah-file-offer-mark.ah-offer-mark-s",
  ],
  "components/OnboardingFrame.module.css": [".dot"],
  "components/OnboardingSettings.css": [".ob-num"],
  "components/PiDeviceSignIn.module.css": [".number"],
  "components/QuietSection.css": [
    ".ah-quiet-letters",
    '.ah-quiet-letters[data-size="m"]',
    ".ah-quiet-stack > .ah-wsi, .ah-quiet-stack > .ah-quiet-letters",
    ".ah-quiet-tile-count",
  ],
  "components/TerminalPanel.css": [".ah-terminal-n", ".ah-terminal-count"],
  "components/WorkspaceIcon.css": [
    '.ah-wsi[data-kind="glyph"]',
    '.ah-wsi[data-size="m"][data-kind="glyph"]',
    '.ah-rail .ah-wsi-button .ah-wsi[data-kind="glyph"]',
  ],
};

// These icon-only presentations suppress the label, rather than show tiny text.
// Only zero is allowed here; a newly visible label must return to the scale.
const hiddenLabels: Record<string, string[]> = {
  "components/Controls.module.css": [".messageIcon"],
  "components/PhoneHeaderFacts.css": [
    ".ah-agent-header .ah-agent-topline > .ah-status",
    ".ah-agent-header .ah-agent-topline > .ah-header-activity",
  ],
  "components/components.css": [".ah-header-activity > .ah-status"],
};

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}

// Split shorthand words or function arguments without splitting var()/max().
function parts(value: string, separator: RegExp): string[] {
  let depth = 0;
  let start = 0;
  const out: string[] = [];
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "(") depth++;
    if (value[i] === ")") depth--;
    if (depth === 0 && separator.test(value[i])) {
      if (i > start) out.push(value.slice(start, i));
      start = i + 1;
    }
  }
  if (start < value.length) out.push(value.slice(start));
  return out.map((part) => part.trim());
}

const tokens: Record<string, string> = {};
for (const path of files("../design-system/tokens")) {
  parse(readFileSync(path, "utf8")).walkDecls(/^--/, (decl) => {
    tokens[decl.prop] = decl.value;
  });
}
const meta = Number.parseFloat(tokens["--ah-size-meta"]);

function minimum(
  value: string,
  vars = tokens,
  seen = new Set<string>(),
): number {
  value = value.trim();
  const alias = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(value);
  if (alias) {
    if (seen.has(alias[1])) return Number.NaN;
    const target = vars[alias[1]] ?? alias[2];
    return target
      ? minimum(target, vars, new Set([...seen, alias[1]]))
      : Number.NaN;
  }
  const fn = /^(max|min|clamp)\((.*)\)$/.exec(value);
  if (fn) {
    // An unknown preferred value cannot defeat an explicit max/clamp floor.
    const values = parts(fn[2], /,/).map((part) => {
      const lower = minimum(part, vars, seen);
      return Number.isNaN(lower) ? Number.NEGATIVE_INFINITY : lower;
    });
    if (fn[1] === "max") return Math.max(...values);
    if (fn[1] === "min") return Math.min(...values);
    return Math.max(values[0], Math.min(values[1], values[2]));
  }
  const length = /^([\d.]+)(px|rem|em|%|pt)$/.exec(value);
  if (length) {
    const scale = { px: 1, rem: 16, em: meta, "%": meta / 100, pt: 4 / 3 };
    return Number(length[1]) * scale[length[2] as keyof typeof scale];
  }
  if (/^(inherit|unset|revert|revert-layer)$/.test(value)) return meta;
  return Number.NaN;
}

function size(value: string, shorthand: boolean): string {
  if (!shorthand || /^(inherit|unset|revert|revert-layer)$/.test(value))
    return value;
  // The slash starts line-height, which must not be interpreted as font size.
  return (
    parts(value, /[\s/]/).find((part) =>
      /^(?:[\d.]+(?:px|rem|em|%|pt)$|var\(|max\(|min\(|clamp\()/i.test(part),
    ) ?? value
  );
}

// A context stylesheet can override a primitive's size variable without
// declaring font-size itself. Seed every file (and inline style) from the
// complete set of size dependencies, following cross-file aliases as well.
const sourcePaths = [...files("src"), ...files("../design-system/tokens")];
const cssRoots = new Map(
  sourcePaths
    .filter((path) => path.endsWith(".css"))
    .map(
      (path) =>
        [path, parse(readFileSync(path, "utf8"), { from: path })] as const,
    ),
);
const roots = [...cssRoots.values()];
const globalSizeVars = new Set<string>();
function references(value: string, names: Set<string>) {
  for (const match of value.matchAll(/var\((--[\w-]+)/g)) names.add(match[1]);
}
for (const root of roots) {
  root.walkDecls(/^(font-size|font)$/, (decl) => {
    const file = relative("src", root.source?.input.file ?? "");
    const selector =
      decl.parent?.type === "rule"
        ? decl.parent.selector.replace(/\s+/g, " ")
        : "";
    if (!marks[file]?.includes(selector))
      references(size(decl.value, decl.prop === "font"), globalSizeVars);
  });
}
for (const name of globalSizeVars) {
  for (const root of roots)
    root.walkDecls(name, (decl) => references(decl.value, globalSizeVars));
}

function cssViolations(source: string, file: string, vars = tokens): string[] {
  return rootViolations(parse(source), file, vars);
}

function rootViolations(root: Root, file: string, vars = tokens): string[] {
  const local = { ...vars };
  root.walkDecls(/^--/, (decl) => {
    local[decl.prop] = decl.value;
  });
  const sizeVars = new Set(globalSizeVars);
  root.walkDecls(/^(font-size|font)$/, (decl) =>
    references(size(decl.value, decl.prop === "font"), sizeVars),
  );
  // Check every assignment, not only the last variant in a file. Follow aliases
  // as well, so --b-font: var(--tiny) cannot conceal an earlier tiny variant.
  for (const name of sizeVars) {
    root.walkDecls(name, (decl) => references(decl.value, sizeVars));
  }
  const errors: string[] = [];
  root.walkDecls((decl) => {
    if (
      !/^(font-size|font|--ah-size-.+|--ah-control-.+-font)$/.test(decl.prop) &&
      !sizeVars.has(decl.prop)
    )
      return;
    const selector =
      decl.parent?.type === "rule"
        ? decl.parent.selector.replace(/\s+/g, " ")
        : "";
    if (marks[file]?.includes(selector)) return;
    if (decl.value === "0" && hiddenLabels[file]?.includes(selector)) return;
    const value = size(decl.value, decl.prop === "font");
    const px = minimum(value, local);
    if (!Number.isFinite(px) || px < meta) {
      errors.push(
        `${file}:${decl.source?.start?.line} ${selector} ${decl.prop}: ${decl.value}`,
      );
    }
  });
  return errors;
}

function inlineViolations(source: string, file: string): string[] {
  const { program, errors: parseErrors } = parseSync(file, source);
  if (parseErrors.length) throw new Error(`${file}: ${parseErrors[0].message}`);
  const errors: string[] = [];
  const object = (value: unknown): Record<string, unknown> =>
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  function inspect(input: unknown, shorthand: boolean) {
    const node = object(input);
    if (node.type === "Literal") {
      const px =
        typeof node.value === "number"
          ? node.value
          : minimum(size(String(node.value), shorthand));
      if (!Number.isFinite(px) || px < meta)
        errors.push(`${file}: ${node.raw}`);
    } else if (node.type === "ConditionalExpression") {
      inspect(node.consequent, shorthand);
      inspect(node.alternate, shorthand);
    } else {
      const expression = source.slice(Number(node.start), Number(node.end));
      // xterm needs a number: this adapter reads the computed px of its CSS
      // host, whose declaration is checked above. Other dynamic sites need
      // their own review rather than silently bypassing the guard.
      if (
        file !== "src/components/Terminal.tsx" ||
        expression !== "Number.parseFloat(css.fontSize)"
      ) {
        errors.push(`${file}: unverifiable font size ${expression}`);
      }
    }
  }
  function visit(input: unknown) {
    const node = object(input);
    let key: Record<string, unknown> = {};
    let value: unknown;
    if (node.type === "Property") {
      key = object(node.key);
      value = node.value;
    } else if (node.type === "JSXAttribute") {
      key = object(node.name);
      value =
        object(node.value).type === "JSXExpressionContainer"
          ? object(node.value).expression
          : node.value;
    } else if (
      node.type === "AssignmentExpression" &&
      object(node.left).type === "MemberExpression"
    ) {
      key = object(object(node.left).property);
      value = node.right;
    }
    const name = key.name ?? key.value;
    if (
      ["fontSize", "font-size", "font"].includes(String(name)) ||
      globalSizeVars.has(String(name))
    )
      inspect(value, name === "font");
    for (const child of Object.values(node)) {
      if (child && typeof child === "object") visit(child);
    }
  }
  visit(program);
  return errors;
}

describe("type scale minimum", () => {
  it("keeps production text at least meta, except the enumerated drawn marks", () => {
    expect(meta).toBeGreaterThanOrEqual(12.5);
    const sizeNames = [...globalSizeVars];
    const errors = sourcePaths.flatMap((path) => {
      if (path.endsWith(".css")) {
        const root = cssRoots.get(path);
        if (root) return rootViolations(root, relative("src", path));
        return [];
      }
      if (
        /\.[jt]sx?$/.test(path) &&
        !/\.(test|stories)\./.test(path) &&
        !path.startsWith("src/test/")
      ) {
        const source = readFileSync(path, "utf8");
        // Parsing every source file is the expensive part of this scan; only a
        // file naming a font declaration or a size variable can violate it.
        if (
          !source.includes("font") &&
          !sizeNames.some((name) => source.includes(name))
        )
          return [];
        return inlineViolations(source, path);
      }
      return [];
    });
    expect(errors).toEqual([]);
  });

  it.each([
    "font-size: 12px",
    "font: 600 11px/1.4 var(--ah-font)",
    "font-size: .7rem",
    "font-size: 90%",
    "font-size: .95em",
    "font-size: var(--tiny)",
    "font: 500 var(--tiny)/18px monospace",
    "font-size: calc(12px - 1px)",
  ])(
    "rejects %s, including a declaration without a trailing semicolon",
    (decl) => {
      expect(
        cssViolations(
          `@media (max-width: 800px) { .caption { ${decl} } }`,
          "new.css",
          { ...tokens, "--tiny": "11px" },
        ),
      ).toHaveLength(1);
    },
  );

  it("accepts aliases and a relative reduction with a meta floor, ignoring line-height", () => {
    expect(
      cssViolations(
        ".caption { font: 500 var(--ah-size-label)/1.2 var(--ah-font); font-size: max(var(--ah-size-meta), .92em); }",
        "new.css",
      ),
    ).toEqual([]);
  });

  it("does not extend a mark exception to its caption, another file or a grouped selector", () => {
    expect(
      cssViolations(
        ".ah-ai-mark { font-size: 11px }",
        "components/AIOfferList.css",
      ),
    ).toEqual([]);
    for (const selector of [".ah-ai-mark small", ".ah-ai-mark, .caption"]) {
      expect(
        cssViolations(
          `${selector} { font-size: 11px }`,
          "components/AIOfferList.css",
        ),
      ).toHaveLength(1);
    }
    expect(
      cssViolations(".ah-ai-mark { font-size: 11px }", "other.css"),
    ).toHaveLength(1);
  });

  it("checks every scoped assignment of size aliases", () => {
    expect(
      cssViolations(
        ".a { --b-font: var(--tiny); --tiny: 11px } .b { --tiny: 13px } .btn { font-size: var(--b-font) }",
        "new.css",
      ),
    ).toHaveLength(1);
  });

  it("rejects a primitive-size override in a separate stylesheet or inline style", () => {
    expect(
      cssViolations(".dense .button { --b-font: 11px }", "override.css"),
    ).toHaveLength(1);
    expect(
      inlineViolations('const style = { "--b-font": "11px" }', "view.tsx"),
    ).toHaveLength(1);
  });

  it.each([
    "const s = { fontSize: SMALL }",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: parser fixture, not interpolation here.
    "const s = { fontSize: `${n}px` }",
    "const s = { fontSize: Number.parseFloat(x) }",
    "const s = <text fontSize={9} />",
    'el.style.fontSize = "10px"',
    'ctx.font = "10px monospace"',
  ])("rejects an unchecked inline size: %s", (source) => {
    expect(inlineViolations(source, "view.tsx")).toHaveLength(1);
  });

  it("checks inline sizes, including responsive terminal options", () => {
    expect(
      inlineViolations(
        'const style = { fontSize: narrow ? 12 : 14, font: "500 11px monospace" }',
        "view.tsx",
      ),
    ).toHaveLength(2);
    expect(
      inlineViolations(
        'const style = { fontSize: "var(--ah-size-meta)" }',
        "view.tsx",
      ),
    ).toEqual([]);
  });
});
