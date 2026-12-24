import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer, parseSync } from "vite";
import { localeTexts } from "./catalog-locales.mjs";
import { extractCatalog } from "./catalog-review.mjs";
import { reviewPage } from "./native-review-page.mjs";
import { reviewGroups } from "./native-review-places.mjs";

// One self-contained page per language for a native speaker who does not
// program: every message in reading order with its place, the English and
// the translation, and a field for a correction. Unlike catalog-review.mjs
// this evaluates the catalogs, because a reader needs sentences and not
// source: a message that takes values is called with made-up ones, once
// for each wording it can produce.

const usage = `Usage: node web/scripts/native-review.mjs --out DIR [--web DIR --release NAME] TAG [TAG ...]
Writes DIR/<TAG>.html for each language of text/locales/. The page needs no
network. --web reads the catalogs of another checkout's web directory, whose
node_modules must resolve, and --release is the version the page then names.
text/TRANSLATING.md says how the page is used.`;

const ownWebDir = resolve(import.meta.dirname, "..");

// ---- Made-up values ----

// By parameter name. A parameter that is not here shows as ‹its name›,
// which still reads as a value. Nothing here may be a real person's, host's
// or repository's name.
const named = {
  user: "robin",
  username: "robin",
  login: "robin",
  account: "robin@example.com",
  address: "robin@example.com",
  who: "Robin Example",
  owner: "Robin Example",
  inviter: "Robin Example",
  speaker: "Robin Example",
  person: "Robin Example",
  org: "Example Oy",
  tenant: "Example Oy",
  workspace: "garden-diary",
  dir: "garden-diary",
  folder: "garden-diary",
  room: "garden-diary",
  repo: "robin/garden-diary",
  title: "Spring plan",
  conversation: "Spring plan",
  name: "garden-diary",
  names: ["DeepSeek", "Qwen"],
  file: "plan.md",
  files: "plan.md",
  path: "notes/plan.md",
  directory: "~/garden-diary",
  dest: "~/garden-diary",
  dirs: ["~/mail", "~/calendar"],
  place: "garden-diary",
  branch: "spring-plan",
  upstream: "origin/main",
  base: "main",
  ref: "main",
  remote: "origin",
  command: "npm test",
  cmd: "npm test",
  tool: "read",
  skill: "/summarize",
  ext: ".md",
  model: "Claude Sonnet",
  provider: "OpenAI",
  service: "Trello",
  site: "Trello",
  app: "Signal",
  host: "habitat.example",
  hosts: "habitat.example",
  server: "habitat.example",
  machine: "desk-computer",
  node: "desk-computer",
  url: "https://habitat.example/plan",
  prefix: "https://habitat.example/",
  route: "/plan",
  range: "9:00–17:00",
  zone: "Europe/Helsinki",
  version: "1.2.0",
  code: "ABCD-1234",
  fingerprint: "SHA256:example",
  query: "plan",
  search: "plan",
  word: "plan",
  line: "12",
  id: "example-1",
  ids: "example-1, example-2",
  key: "Enter",
  keys: "Ctrl+K",
  tokens: "12,000",
  threshold: "80,000",
  window: "200,000",
  day: "date",
  date: "date",
  when: "date",
  from: "date",
  to: "date",
  until: "date",
  since: "date",
  first: "date",
  made: "date",
  fetched: "time",
  gen: "Google",
  n: "12",
  d: "12",
  m: "12",
  w: "12",
  days: "12",
  seconds: "12",
  lines: "12",
  limit: "12",
  percent: "62",
  bound: "10 GB",
  over: "size",
  needers: ["DeepSeek", "Qwen"],
  natives: ["OpenAI", "Claude"],
  checks: "npm test",
  link: "https://habitat.example/plan",
  profile: "default",
  after: "time",
  before: "time",
  time: "time",
  at: "time",
  start: "time",
  end: "time",
  size: "size",
  used: "size",
  free: "size",
  total: "size",
  needed: "size",
  reserve: "size",
  quota: "size",
  max: "size",
  duration: "duration",
  took: "duration",
  long: "duration",
};

// Values the reader's own language writes.
function localized(kind, intl) {
  if (kind === "date")
    return new Intl.DateTimeFormat(intl, {
      month: "long",
      day: "numeric",
    }).format(new Date(2026, 2, 14));
  if (kind === "time") return "14:05";
  if (kind === "size") return "240 MB";
  if (kind === "duration")
    return new Intl.NumberFormat(intl, {
      style: "unit",
      unit: "minute",
      unitDisplay: "long",
    }).format(12);
  return kind;
}

/** The parameters of a message as its Finnish source declares them. */
export function parameters(source) {
  const code = `const message = ${source};`;
  const { program, errors } = parseSync("message.tsx", code, { lang: "tsx" });
  if (errors.length) throw new Error(errors[0].message);
  return program.body[0].declarations[0].init.params.map((param) => {
    const node = param.type === "AssignmentPattern" ? param.left : param;
    return {
      name: (node.name ?? "").replace(/^_+/, ""),
      type: node.typeAnnotation?.typeAnnotation,
      optional: !!node.optional || param.type === "AssignmentPattern",
    };
  });
}

// The type names the catalogs use in a message's parameters.
const namedTypes = {
  ReactNode: (name, intl) => values({ name, type: stringType }, intl),
  Moment: () => [{ time: "14:05" }, { time: "14:05", date: "14.3." }],
  OfferKind: () => ["view", "file", "files"],
  Action: () => ["start", "retry", "cancel", "dismiss", "remove"],
  CleanupRequest: () => [
    {
      percent: 92,
      used: "9.2 GB",
      bound: "10 GB",
      shared: false,
      items: [
        {
          label: "node_modules",
          path: "~/garden-diary/node_modules",
          size: "240 MB",
          clean: "rm -r node_modules",
        },
      ],
      live: ["garden-diary"],
      measured: true,
    },
  ],
};
const stringType = { type: "TSStringKeyword" };

/** The values to call a message with for one parameter, the most ordinary
 * first. */
function values({ name, type, optional }, intl) {
  const found = byType(name, type ?? stringType, intl);
  return optional ? [...found, undefined] : found;
}

function byType(name, type, intl) {
  switch (type.type) {
    case "TSStringKeyword": {
      const value = Object.hasOwn(named, name) ? named[name] : `‹${name}›`;
      return [localized(Array.isArray(value) ? value[0] : value, intl)];
    }
    case "TSNumberKeyword":
      return /percent|pct/i.test(name) ? [62] : [3, 1, 0];
    case "TSBooleanKeyword":
      return [true, false];
    case "TSUndefinedKeyword":
      return [undefined];
    case "TSLiteralType":
      return [type.literal.value];
    case "TSParenthesizedType":
      return byType(name, type.typeAnnotation, intl);
    case "TSUnionType":
      return type.types.flatMap((t) => byType(name, t, intl));
    case "TSFunctionType":
      return [(text) => text];
    case "TSArrayType": {
      if (type.elementType.type === "TSStringKeyword") {
        const value = named[name];
        const list = Array.isArray(value) ? value : [`‹${name}›`, "…"];
        return [list, list.slice(0, 1), []];
      }
      const [first, second] = byType(name, type.elementType, intl);
      return [[first], [first, second ?? first]];
    }
    case "TSTypeLiteral":
      return [
        Object.fromEntries(
          type.members.map((member) => [
            member.key.name,
            byType(
              member.key.name,
              member.typeAnnotation.typeAnnotation,
              intl,
            )[0],
          ]),
        ),
      ];
    case "TSTypeReference": {
      const make = namedTypes[type.typeName.name];
      if (make) return make(name, intl);
    }
  }
  throw new Error(`no made-up value for ${name}: ${type.type}`);
}

function combinations(lists) {
  return lists.reduce(
    (all, list) =>
      all.flatMap((one) => list.map((value) => [...one, value])).slice(0, 4096),
    [[]],
  );
}

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'" };
/** What a message shows, as text: markup only separates its lines. */
export function shownText(value) {
  const text =
    typeof value === "string" || typeof value === "number"
      ? String(value)
      : renderToStaticMarkup(createElement(Fragment, null, ...[value].flat()))
          .replace(/<br\/?>|<\/(p|li|div|h\d)>/g, "\n")
          .replace(/<[^>]*>/g, "")
          .replace(/&(amp|lt|gt|quot|#x27);/g, (_, name) => entities[name]);
  return text.trim();
}

const maxCases = 12;
/** The English and translated text of a message, one pair for each wording
 * the translation can produce with the made-up values, or undefined for a
 * message that shows no text. `inLanguage` runs a call with that language
 * current, for numbers and dates. */
export function messageCases({ source, en, own, intl, inLanguage }) {
  if (typeof own !== "function")
    return en || own ? [{ en: String(en), own: String(own) }] : undefined;
  const params = parameters(source);
  const enArgs = combinations(params.map((p) => values(p, "en-US")));
  const ownArgs = combinations(params.map((p) => values(p, intl)));
  const seen = new Set();
  const cases = [];
  for (const [i, args] of ownArgs.entries()) {
    const value = inLanguage("own", () => own(...args));
    // A choice the interface makes per language, not something it shows.
    if (typeof value === "boolean") return undefined;
    const text = shownText(value);
    // A type may allow a missing value that no caller sends.
    if (/undefined|NaN/.test(text)) continue;
    // Another number is not another wording.
    const wording = text.replace(/\d+/g, "#");
    if (!text || seen.has(wording)) continue;
    seen.add(wording);
    cases.push({
      en: shownText(inLanguage("en", () => en(...enArgs[i]))),
      own: text,
    });
    if (cases.length === maxCases) break;
  }
  return cases;
}

// ---- Reading the catalogs ----

function leaves(value, path = [], out = []) {
  if (value && typeof value === "object")
    for (const [key, child] of Object.entries(value))
      leaves(child, [...path, key], out);
  else out.push({ path, value });
  return out;
}
const at = (messages, path) => path.reduce((v, key) => v?.[key], messages);

/** "reloadConfirm" → "reload confirm" */
const words = (key) =>
  key
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .toLowerCase();

/** Where in its part of the interface a message is, as far as the catalog
 * tells: a card or a settings row by its name, otherwise its key in words. */
function spot(module, path, en) {
  const names = [];
  let node = en;
  let named = 0;
  for (const [i, key] of path.slice(0, -1).entries()) {
    node = node[key];
    const name = node?.label ?? node?.name;
    if (typeof name === "string") {
      names.push(name);
      named = i + 1;
    }
  }
  const rest = path
    .slice(named)
    .filter((key) => key !== "rows" && !key.startsWith("/"));
  if (module === "settingsIndex" || module === "experimentalFeatures") {
    const last = path.at(-1);
    if (last === "label" || last === "name")
      return [...names.slice(0, -1), "name"].join(" › ");
  }
  return [...names, ...rest.map(words)].join(" › ");
}

/** Every message of the languages in reading order. */
export async function readReview(tags, webDir = ownWebDir) {
  const textDir = join(webDir, "src/text");
  const server = await createServer({
    configFile: false,
    logLevel: "error",
    optimizeDeps: { noDiscovery: true, include: [] },
    root: webDir,
    server: { middlewareMode: true, watch: null, ws: false },
    appType: "custom",
  });
  try {
    const i18n = await server.ssrLoadModule("/src/i18n/index.ts");
    const files = readdirSync(textDir).filter((name) => /\.tsx?$/.test(name));
    const modules = new Map();
    for (const file of files)
      modules.set(file.replace(/\.tsx?$/, ""), {
        file,
        exports: await server.ssrLoadModule(`/src/text/${file}`),
      });
    for (const tag of tags) await i18n.loadLanguage(tag);

    const placed = new Set(reviewGroups.flatMap((g) => Object.keys(g.modules)));
    const unplaced = [...modules.keys()].filter((name) => !placed.has(name));
    const problems = [];
    const review = (tag) => {
      const ownTexts = localeTexts(textDir, tag);
      return reviewGroups.map((group, index) => ({
        id: group.id,
        title: group.title,
        parts: [
          ...Object.entries(group.modules),
          ...(index === reviewGroups.length - 1
            ? unplaced.map((name) => [name, words(name)])
            : []),
        ]
          .filter(([name]) => modules.has(name))
          .map(([name, place]) => ({
            place,
            rows: moduleRows(name, tag, ownTexts),
          })),
      }));
    };

    function moduleRows(name, tag, ownTexts) {
      const { file, exports } = modules.get(name);
      const catalogs =
        name === "settingsIndex"
          ? [["settingsIndexText", exports.settingsIndexNames]]
          : Object.entries(exports).filter(
              ([, v]) => v && typeof v === "object" && "fi" in v && "en" in v,
            );
      const inLanguage = (which, run) => {
        i18n.resetLanguageForTests(which === "en" ? "en-US" : tag);
        return run();
      };
      const sources = new Map();
      if (!["settingsIndex", "experimentalFeatures"].includes(name))
        for (const row of extractCatalog(
          readFileSync(join(textDir, file), "utf8"),
          file,
        ))
          sources.set(row.key, {
            finnish: row.fi.source,
            english: row["en-US"].texts,
          });
      return catalogs.flatMap(([catalog, messages]) =>
        leaves(messages["en-US"]).flatMap(({ path, value: en }) => {
          const key = `${file}#${catalog}.${path.join(".")}`;
          let cases;
          try {
            cases = messageCases({
              source: sources.get(key)?.finnish,
              en,
              own: at(messages[tag], path),
              intl: i18n.localeOf(tag),
              inLanguage,
            });
            if (!cases) return [];
            if (!cases.length) throw new Error("shows nothing");
          } catch (error) {
            // The reader still gets the words, without the values.
            problems.push(`${key}: ${error.message}`);
            cases = [
              {
                en: sources.get(key).english.join(" … "),
                own: (ownTexts.get(key) ?? []).join(" … "),
              },
            ];
          }
          return [{ key, spot: spot(name, path, messages["en-US"]), cases }];
        }),
      );
    }
    return {
      groups: Object.fromEntries(tags.map((tag) => [tag, review(tag)])),
      autonyms: Object.fromEntries(
        (await server.ssrLoadModule("/src/i18n/languages.ts")).languages.map(
          (l) => [l.tag, l.autonym],
        ),
      ),
      unplaced,
      problems,
    };
  } finally {
    await server.close();
  }
}

/** The glossary's concepts and words, the first thing to read. */
export function glossaryRows(markdown) {
  return markdown
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map((line) => line.split("|").map((cell) => cell.trim()))
    .filter(
      ([, concept]) =>
        /^[A-Z][\x20-\x7e]*$/.test(concept) &&
        !["Concept", "Left behind"].includes(concept),
    )
    .map(([, concept, word]) => ({
      key: `GLOSSARY.md: ${concept}`,
      spot: "",
      cases: [{ en: concept, own: word }],
    }));
}

async function main(args) {
  if (args.includes("--help") || args.includes("-h")) {
    console.log(usage);
    return 0;
  }
  const options = {};
  let rest = args;
  while (["--out", "--web", "--release"].includes(rest[0])) {
    options[rest[0].slice(2)] = rest[1];
    rest = rest.slice(2);
  }
  const { out, web, release } = options;
  const tags = rest;
  const webDir = web ? resolve(web) : ownWebDir;
  const textDir = join(webDir, "src/text");
  const known = readdirSync(join(textDir, "locales")).sort();
  if (
    !out ||
    !!web !== !!release ||
    !tags.length ||
    tags.some((tag) => !known.includes(tag))
  ) {
    console.error(
      `error: expected --out DIR and languages of ${known.join(", ")}\n${usage}`,
    );
    return 2;
  }
  // Dates in messages are the same wherever the page is made.
  process.env.TZ = "UTC";
  const { groups, autonyms, unplaced, problems } = await readReview(
    tags,
    webDir,
  );
  for (const name of unplaced)
    console.error(`warning: ${name} has no place in native-review-places.mjs`);
  for (const problem of problems) console.error(`warning: ${problem}`);
  let version = release ?? "";
  if (!version) {
    try {
      version = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
        cwd: webDir,
        encoding: "utf8",
      }).trim();
    } catch {
      // Outside a checkout the page only lacks the version it names.
    }
  }
  mkdirSync(resolve(out), { recursive: true });
  for (const tag of tags) {
    const glossary = join(textDir, "locales", tag, "GLOSSARY.md");
    const all = [
      {
        id: "words",
        title: "Words used throughout",
        parts: [
          {
            place: "Glossary",
            rows: existsSync(glossary)
              ? glossaryRows(readFileSync(glossary, "utf8"))
              : [],
          },
        ],
      },
      ...groups[tag],
    ];
    const file = resolve(out, `${tag}.html`);
    writeFileSync(
      file,
      reviewPage({ tag, autonym: autonyms[tag], version, groups: all }),
    );
    const count = all
      .flatMap((g) => g.parts)
      .reduce((n, part) => n + part.rows.length, 0);
    console.log(`${file}: ${count} rows`);
  }
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.exitCode = await main(process.argv.slice(2));
