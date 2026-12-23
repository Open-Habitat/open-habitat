import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { parseSync } from "vite";
import { extractCatalog } from "./catalog-review.mjs";

// A further language is complete or the build fails: there is no fallback
// to English. The type check refuses a locale() call that lacks a message;
// this check refuses what the type check cannot see, a catalog with no
// locale() call at all, and repeats the message check so `vite build`
// fails on its own. It reads the source, as catalog-review.mjs does, so it
// needs no TypeScript evaluation.

// Every locales/<tag>/index.ts is exactly this, so the language's chunk
// imports every module of it.
export const localeIndex = `// Every catalog module of this language, loaded as one chunk when it is
// chosen (i18n/index.ts loadLanguage).
import.meta.glob("./*.{ts,tsx}", { eager: true });
`;

function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  visit(node);
  for (const child of Object.values(node))
    if (typeof child === "object") walk(child, visit);
}

function parse(file, source) {
  const { program, errors } = parseSync(file, source, {
    lang: file.endsWith(".tsx") ? "tsx" : "ts",
  });
  if (errors.length) throw new Error(`${file}: ${errors[0].message}`);
  return program;
}

const moduleFiles = (dir) =>
  readdirSync(dir)
    .filter((name) => /\.tsx?$/.test(name))
    .sort();

/** Every catalog the text directory exports: `file#export` → Finnish
 * message key → kind ("string" or "function"). */
export function sourceCatalogs(textDir) {
  const catalogs = new Map();
  for (const name of moduleFiles(textDir)) {
    const source = readFileSync(join(textDir, name), "utf8");
    if (name === "settingsIndex.ts") {
      // Named by its English object; every language supplies the same
      // shape through settingsIndexLocale().
      const rows = extractCatalog(
        `${source}\nconst settingsIndexText = catalog(settingsIndexEnglish, settingsIndexEnglish);`,
        name,
      );
      catalogs.set(`${name}#settingsIndexText`, keyKinds(rows));
      continue;
    }
    if (name === "experimentalFeatures.ts") {
      // Shared with Go as JSON; catalog-review.mjs reads it the same way.
      const shared = JSON.parse(
        readFileSync(
          resolve(textDir, "../../../internal/experimental/catalog.json"),
          "utf8",
        ),
      );
      const rows = extractCatalog(
        `export const experimentalFeaturesText = catalog(${JSON.stringify(shared.fi)}, ${JSON.stringify(shared.en)});`,
        name,
      );
      catalogs.set(`${name}#experimentalFeaturesText`, keyKinds(rows));
      continue;
    }
    const rows = extractCatalog(source, name);
    const byCatalog = new Map();
    for (const row of rows) {
      const id = catalogId(row.key);
      if (!byCatalog.has(id)) byCatalog.set(id, []);
      byCatalog.get(id).push(row);
    }
    for (const [id, catalogRows] of byCatalog)
      catalogs.set(id, keyKinds(catalogRows));
  }
  return catalogs;
}

// extractCatalog names a message `file.ts#catalogName.key.path`.
const catalogId = (key) => key.slice(0, key.indexOf(".", key.indexOf("#")));

function keyKinds(rows) {
  return new Map(
    rows.map((row) => [
      row.key.slice(catalogId(row.key).length + 1),
      row.fi.kind,
    ]),
  );
}

/** The messages a locale file supplies: `file#export` of the catalog it
 * translates → message key → kind, with the tag each call names. */
export function localeCalls(file, source, textDir) {
  const program = parse(file, source);
  const imports = new Map();
  for (const statement of program.body)
    if (statement.type === "ImportDeclaration")
      for (const spec of statement.specifiers)
        if (spec.type === "ImportSpecifier")
          imports.set(spec.local.name, {
            module: resolve(dirname(file), statement.source.value),
            name: spec.imported.name ?? spec.imported.value,
          });
  // Only a call the module makes when imported registers anything: the
  // chunk index imports each module and calls nothing in it.
  const topLevel = new Set();
  for (const statement of program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration" ||
      statement.type === "ExportDefaultDeclaration"
        ? statement.declaration
        : statement.type === "ExpressionStatement"
          ? statement.expression
          : statement;
    if (declaration?.type === "CallExpression") topLevel.add(declaration);
    if (declaration?.type === "VariableDeclaration")
      for (const d of declaration.declarations)
        if (d.init?.type === "CallExpression") topLevel.add(d.init);
  }
  const calls = [];
  walk(program, (node) => {
    if (node.type !== "CallExpression" || node.callee.type !== "Identifier")
      return;
    const callee = node.callee.name;
    if (callee !== "locale" && callee !== "settingsIndexLocale") return;
    if (!topLevel.has(node))
      throw new Error(
        `${file}: ${callee}() must run when the module is imported, as its default export or a top-level statement`,
      );
    const [tag, target, messages] =
      callee === "locale"
        ? node.arguments
        : [node.arguments[0], undefined, node.arguments[1]];
    if (tag?.type !== "Literal" || typeof tag.value !== "string")
      throw new Error(`${file}: ${callee}() needs the language as a literal`);
    let id;
    if (callee === "settingsIndexLocale")
      id = "settingsIndex.ts#settingsIndexText";
    else {
      const imported =
        target?.type === "Identifier" ? imports.get(target.name) : undefined;
      if (!imported)
        throw new Error(
          `${file}: locale() needs a catalog imported from src/text`,
        );
      const base = relative(textDir, imported.module);
      const module = moduleFiles(textDir).find(
        (name) => name.replace(/\.tsx?$/, "") === base,
      );
      if (!module)
        throw new Error(`${file}: ${base} is not a module of src/text`);
      id = `${module}#${imported.name}`;
    }
    if (messages?.type !== "ObjectExpression")
      throw new Error(`${file}: ${callee}() needs its messages as an object`);
    const objectSource = source.slice(messages.start, messages.end);
    const rows = extractCatalog(
      `${source}\nconst localeMessages = catalog(${objectSource}, ${objectSource});`,
      relative(textDir, file),
    ).filter((row) => row.key.includes("#localeMessages."));
    calls.push({
      tag: tag.value,
      id,
      messages: keyKinds(rows),
      sources: new Map(
        rows.map((row) => [
          row.key.slice(catalogId(row.key).length + 1),
          row.fi.source,
        ]),
      ),
      texts: new Map(
        rows.map((row) => [
          row.key.slice(catalogId(row.key).length + 1),
          row.fi.texts,
        ]),
      ),
    });
  });
  return calls;
}

/** Problems that make the build refuse `tags`, the languages whose
 * messages live in text/locales/<tag>/. Empty when every one is complete. */
export function checkLocales(textDir, tags, files) {
  const problems = [];
  const catalogs = sourceCatalogs(textDir);
  // A translator can validate assigned modules before the language is offered
  // or other translators' modules are present. The build always checks all.
  const selected = files && new Set(files);
  if (selected) {
    const sourceFiles = new Set(
      [...catalogs.keys()].map((id) => id.split("#")[0]),
    );
    for (const name of selected)
      if (!sourceFiles.has(name))
        problems.push(`${name}: no source catalog module`);
    for (const id of catalogs.keys())
      if (!selected.has(id.split("#")[0])) catalogs.delete(id);
  }
  for (const tag of tags) {
    const dir = join(textDir, "locales", tag);
    if (!existsSync(dir)) {
      problems.push(`${tag}: no locales/${tag}/ directory`);
      continue;
    }
    const index = join(dir, "index.ts");
    if (
      !selected &&
      (!existsSync(index) || readFileSync(index, "utf8") !== localeIndex)
    )
      problems.push(
        `${tag}: locales/${tag}/index.ts must be the standard chunk index (scripts/catalog-locales.mjs localeIndex)`,
      );
    const supplied = new Map();
    for (const name of selected ?? moduleFiles(dir)) {
      if (name === "index.ts") continue;
      if (!existsSync(join(dir, name))) {
        problems.push(`${tag}/${name}: no translation file`);
        continue;
      }
      const file = join(dir, name);
      for (const call of localeCalls(
        file,
        readFileSync(file, "utf8"),
        textDir,
      )) {
        if (call.tag !== tag) {
          problems.push(`${tag}/${name}: translates ${call.id} as ${call.tag}`);
          continue;
        }
        if (selected && !call.id.startsWith(`${name}#`))
          problems.push(
            `${tag}/${name}: translates ${call.id} from another file`,
          );
        if (supplied.has(call.id))
          problems.push(`${tag}/${name}: ${call.id} is translated twice`);
        supplied.set(call.id, { name, messages: call.messages });
      }
    }
    for (const [id, keys] of catalogs) {
      const found = supplied.get(id);
      if (!found) {
        problems.push(`${tag}: ${id} has no translation`);
        continue;
      }
      for (const [key, kind] of keys) {
        const got = found.messages.get(key);
        if (!got)
          problems.push(`${tag}/${found.name}: ${id}.${key} is missing`);
        else if (got !== kind)
          problems.push(
            `${tag}/${found.name}: ${id}.${key} is a ${got}, Finnish has a ${kind}`,
          );
      }
      for (const key of found.messages.keys())
        if (!keys.has(key))
          problems.push(`${tag}/${found.name}: ${id}.${key} is not a message`);
    }
    for (const id of supplied.keys())
      if (!catalogs.has(id)) problems.push(`${tag}: ${id} is not a catalog`);
  }
  return problems;
}

/** The tags of src/i18n/languages.ts whose source is "catalogs", read
 * from its syntax so the build needs no TypeScript evaluation. */
export function catalogLanguages(languagesFile) {
  const program = parse(languagesFile, readFileSync(languagesFile, "utf8"));
  const tags = [];
  walk(program, (node) => {
    if (node.type !== "ObjectExpression") return;
    const value = (name) =>
      node.properties.find(
        (p) => p.type === "Property" && (p.key.name ?? p.key.value) === name,
      )?.value?.value;
    if (value("source") === "catalogs" && typeof value("tag") === "string")
      tags.push(value("tag"));
  });
  return tags;
}

/** The Vite plugin: `vite build` fails while a language is incomplete. */
export function catalogLocales({
  textDir,
  languagesFile,
  tags = catalogLanguages(languagesFile),
}) {
  return {
    name: "open-habitat-catalog-locales",
    buildStart() {
      const problems = checkLocales(textDir, tags);
      if (problems.length)
        this.error(
          `Incomplete interface languages; there is no fallback:\n${problems.join("\n")}`,
        );
    },
  };
}

/** A language's own messages as its locale files write them:
 * `file#export.key` → source. */
export function localeMessages(textDir, tag) {
  const dir = join(textDir, "locales", tag);
  const out = new Map();
  if (!existsSync(dir)) return out;
  for (const name of moduleFiles(dir)) {
    if (name === "index.ts") continue;
    const file = join(dir, name);
    for (const call of localeCalls(file, readFileSync(file, "utf8"), textDir))
      if (call.tag === tag)
        for (const [key, source] of call.sources)
          out.set(`${call.id}.${key}`, source);
  }
  return out;
}

/** Text fragments (also inside functions and JSX) by full message key. */
export function localeTexts(textDir, tag) {
  const dir = join(textDir, "locales", tag);
  const out = new Map();
  for (const name of moduleFiles(dir)) {
    if (name === "index.ts") continue;
    const file = join(dir, name);
    for (const call of localeCalls(file, readFileSync(file, "utf8"), textDir))
      if (call.tag === tag)
        for (const [key, texts] of call.texts)
          out.set(`${call.id}.${key}`, texts);
  }
  return out;
}

// Staleness: locales/<tag>/.source.json records, for each message, a hash
// of the US English it was translated from. When the English changes the
// translation may no longer say the same; the report is the work list. It
// reports and never fails, because failing would block every English copy
// edit on languages its author cannot read.
const sourceFile = (textDir, tag) =>
  join(textDir, "locales", tag, ".source.json");
// A message's English is its source and the helpers it calls, so an edit
// to a shared helper marks every message that uses it.
const hash = (english) =>
  createHash("sha256")
    .update(english.source)
    .update(
      JSON.stringify(
        Object.entries(english.helpers ?? {}).sort(([a], [b]) =>
          a < b ? -1 : 1,
        ),
      ),
    )
    .digest("hex")
    .slice(0, 16);

/** `rows` from catalog-review.mjs readCatalogs(): which messages are
 * untranslated in `tag`, and which were translated from English that has
 * changed since. */
export function staleness(textDir, tag, rows) {
  const own = localeMessages(textDir, tag);
  const recorded = existsSync(sourceFile(textDir, tag))
    ? JSON.parse(readFileSync(sourceFile(textDir, tag), "utf8"))
    : {};
  const untranslated = [];
  const changed = [];
  for (const row of rows) {
    if (!own.has(row.key)) untranslated.push(row.key);
    else if (recorded[row.key] !== hash(row["en-US"])) changed.push(row.key);
  }
  return { language: tag, untranslated, changed };
}

/** Records the current English of every translated message as what `tag`
 * was translated from; run after a translation pass. */
export function recordSources(textDir, tag, rows) {
  const own = localeMessages(textDir, tag);
  const recorded = Object.fromEntries(
    rows
      .filter((row) => own.has(row.key))
      .map((row) => [row.key, hash(row["en-US"])]),
  );
  writeFileSync(
    sourceFile(textDir, tag),
    `${JSON.stringify(recorded, null, 2)}\n`,
  );
  return Object.keys(recorded).length;
}
