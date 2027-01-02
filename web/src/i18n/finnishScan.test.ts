import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { settingsSections } from "../app/settingsIndex";
import { finnishWords, scan, sourceFiles } from "./finnishScan";

// No Finnish in the interface's source outside the catalogs: an English
// reader meets every word the views show through src/text. Finnish that
// stays on purpose is listed here with its reason, by file and exact text.
const allowed: Record<string, { texts: readonly string[] | "*"; why: string }> =
  {
    "app/settingsIndex.ts": {
      texts: "*",
      why: "the Finnish half of the settings index (English in text/settingsIndex.ts) and its bilingual search words",
    },
    "app/answerLanguage.ts": {
      texts: ["Asia/Shanghai", "Asia/Taipei", "Asia/Hong_Kong", "Asia/Tokyo"],
      why: "IANA time-zone identifiers used to infer the answer language; not displayed",
    },
    "i18n/pseudo.ts": {
      texts: ["ö", "Ö"],
      why: "accented letters of the pseudo-locale, not Finnish",
    },
    "i18n/languages.ts": {
      texts: ["Suomi"],
      why: "language endonym stays recognisable in every interface language",
    },
    "components/repoCatalog.ts": {
      texts: ["Omat", "Organisaatio", "Ryhmä", "Aliryhmä", "Yhteistyö"],
      why: "section kinds are identifiers; the clone page names them from its catalog",
    },
    "app/soundSynth.ts": {
      texts: ["vibrafoni", "pisara", "lasit", "tuulikello", "kuplat", "kulho"],
      why: "attention sound ids, identifiers the daemon validates and stores; the interface names them from text/attentionSound.ts",
    },
    "app/GitIdentity.tsx": {
      texts: ["Gitin globaali asetus"],
      why: "a source value the daemon sends; the page words it from its catalog",
    },
    "app/conversations.ts": {
      texts: ["agentti"],
      why: "a worktree branch name, an identifier",
    },
    "app/OnboardingAdministration.tsx": {
      texts: ["lisaa", "pois"],
      why: "route query parameters",
    },
    "app/App.tsx": {
      texts: [
        "Synteettisessä demossa ei voi luoda työtiloja.",
        "SYNTEETTINEN DEMO · Simuloitu identiteetti ja workspace-data · Ei oikeaa kirjautumista, agentteja eikä host-yhteyttä",
      ],
      why: "demo-only text beside its English twin, kept out of the catalogs so the production bundle carries no demo marker",
    },
    "components/LoginCard.tsx": {
      texts: [
        "Simuloidussa demossa ei voi kirjautua.",
        "Tämä näkymä on simulaatio.",
      ],
      why: "demo-only text beside its English twin, as in App.tsx",
    },
  };

// Route slugs of the settings sections are identifiers (/settings/tili).
const slugs = new Set<string>(settingsSections.map((s) => s.id));
const sourceRoot = join(process.cwd(), "src");
const sourceWords = finnishWords(join(sourceRoot, "text"));
const allSourceFiles = sourceFiles(sourceRoot);

function unexplained(
  srcDir: string,
  words = finnishWords(join(srcDir, "text")),
  paths?: readonly string[],
) {
  return scan(srcDir, words, paths).filter(({ file, text }) => {
    if (slugs.has(text)) return false;
    const entry = allowed[file];
    return !entry || (entry.texts !== "*" && !entry.texts.includes(text));
  });
}

// Keep each scan inside its own test deadline under host contention.
it.each([0, 1, 2, 3])("finds no Finnish outside the catalogs (%i)", (batch) => {
  const paths = allSourceFiles.filter((_, index) => index % 4 === batch);
  expect(unexplained(sourceRoot, sourceWords, paths)).toEqual([]);
});

it("finds Finnish in a string, a template and JSX text, not in a comment", () => {
  const src = mkdtempSync(join(tmpdir(), "finnish-scan-"));
  try {
    mkdirSync(join(src, "text"));
    writeFileSync(
      join(src, "text", "sample.ts"),
      'const fi = { close: "Sulje" };\nexport const t = catalog(fi, { close: "Close" });\n',
    );
    writeFileSync(
      join(src, "View.tsx"),
      [
        "// Sulje tämä kommentti",
        'export const a = "Sulje";',
        // biome-ignore lint/suspicious/noTemplateCurlyInString: source text of a template literal.
        "export const b = (n: number) => `${n} päivää`;",
        "export const c = <p>Avaa näkymä</p>;",
        'export const d = "Close";',
      ].join("\n"),
    );
    expect(unexplained(src).map(({ line }) => line)).toEqual([2, 3, 4]);
  } finally {
    rmSync(src, { recursive: true, force: true });
  }
});
