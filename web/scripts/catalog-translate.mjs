import { fileURLToPath } from "node:url";
import {
  checkLocales,
  localeMessages,
  recordSources,
  staleness,
} from "./catalog-locales.mjs";
import { readCatalogs } from "./catalog-review.mjs";

// The translator's tools for a further language (text/locales/<tag>/):
// the extract a translator works from and the staleness report that is
// the work list after English changes. text/TRANSLATING.md describes the
// workflow.

const usage = `Usage: node web/scripts/catalog-translate.mjs (--extract | --stale | --record) TAG
       node web/scripts/catalog-translate.mjs --check TAG FILE [FILE ...]
  --extract TAG  every message in Finnish, US and UK English beside TAG's
                 own message (null where TAG has none yet)
  --stale TAG    what is untranslated in TAG and which messages were
                 translated from English that has changed since; a report,
                 exit 0 whatever it finds
  --record TAG   record the current English of TAG's messages as what they
                 were translated from (locales/TAG/.source.json); run after
                 a translation or review pass
  --check TAG    check assigned source module basenames (e.g. composer.ts)
                 for translation coverage and message shape, exit 1 if invalid
Writes one JSON document to stdout.`;

const [option, tag, ...rest] = process.argv.slice(2);
if (option === "--help" || option === "-h") {
  console.log(usage);
  process.exit(0);
}
if (
  !tag ||
  !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(tag) ||
  (option === "--check"
    ? !rest.length ||
      rest.some((name) => name === "index.ts" || !/^\w+\.tsx?$/.test(name))
    : rest.length || !["--extract", "--stale", "--record"].includes(option))
) {
  console.error(`error: expected one option and a language tag\n${usage}`);
  process.exit(2);
}
const textDir = fileURLToPath(new URL("../src/text/", import.meta.url));
if (option === "--check") {
  const problems = checkLocales(textDir, [tag], rest);
  console.log(
    JSON.stringify({ language: tag, modules: rest, problems }, null, 2),
  );
  process.exitCode = problems.length ? 1 : 0;
} else await translate(option, tag);

async function translate(option, tag) {
  const rows = await readCatalogs();
  let result;
  if (option === "--extract") {
    const own = localeMessages(textDir, tag);
    result = rows.map((row) => ({
      key: row.key,
      fi: row.fi.source,
      "en-US": row["en-US"].source,
      "en-GB": row["en-GB"].source,
      [tag]: own.get(row.key) ?? null,
    }));
  } else if (option === "--stale") result = staleness(textDir, tag, rows);
  else result = { language: tag, recorded: recordSources(textDir, tag, rows) };
  console.log(JSON.stringify(result, null, 2));
}
