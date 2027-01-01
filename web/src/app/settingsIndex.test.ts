import { describe, expect, it } from "vitest";
import catalog from "../../../internal/experimental/catalog.json";
import paths from "../../../internal/uiroutes/settings.json";
import { experimentalFeatureCards } from "../components/ExperimentalFeatures";
import { explainModeText } from "../text/explainMode";
import { serverSettingsText } from "../text/serverSettings";
import {
  highlight,
  searchSettings,
  settingsSections,
  shownSettingsSections,
} from "./settingsIndex";

const first = (query: string, admin = false) =>
  searchSettings(query, { admin })[0];

describe("settings index", () => {
  it("names every routed section once and gives each row a unique fragment id", () => {
    expect(settingsSections.map((s) => s.id).sort()).toEqual(
      Object.keys(paths).sort(),
    );
    const ids = settingsSections.flatMap((s) => s.rows.map((r) => r.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    // A folded row lands on a row of its own section.
    for (const s of settingsSections)
      for (const r of s.rows)
        if ("within" in r)
          expect(s.rows.map((x) => x.id as string)).toContain(r.within);
  });

  it("names every experiment that has a card, and no other", () => {
    const section = shownSettingsSections().find((s) => s.id === "kokeelliset");
    expect(section?.rows.map((r) => r.id as string).sort()).toEqual(
      experimentalFeatureCards()
        .map((f) => f.id)
        .sort(),
    );
  });

  it("does not find a withheld experiment in settings search", () => {
    for (const feature of catalog.features.filter((f) => !f.landed))
      for (const language of ["fi", "en-US"] as const) {
        const name =
          catalog[language === "fi" ? "fi" : "en"].features[
            feature.id as keyof typeof catalog.fi.features
          ].name;
        expect(
          searchSettings(name, { admin: false, language }).some(
            (hit) => hit.row === feature.id,
          ),
        ).toBe(false);
      }
  });
});

describe("settings search", () => {
  it("finds a row by synonym, compound part, folded accents and service", () => {
    expect(first("tumma")).toMatchObject({
      row: "theme",
      synonym: expect.any(String),
    });
    expect(first("dark mode")).toMatchObject({ row: "theme" });
    expect(first("gmail")).toMatchObject({ section: "tiedot", row: "google" });
    // "malli" sits inside Oletusmalli; four letters may match inside a word.
    expect(searchSettings("malli", { admin: false }).map((h) => h.row)).toEqual(
      expect.arrayContaining(["default-model", "recap-model"]),
    );
    // Sound settings and dictation remain searchable without an experiment.
    const aani = searchSettings("aani", { admin: false });
    expect(aani[0]).toMatchObject({ section: "aanet" });
    // Only the experiment that is itself about the sound is listed there.
    expect(
      aani.filter((h) => h.section === "kokeelliset").map((h) => h.row),
    ).toEqual([]);
    expect(first("agents.md")).toMatchObject({
      section: "tili",
      row: "instructions",
    });
    expect(aani).toContainEqual(
      expect.objectContaining({ kind: "section", section: "sanelu" }),
    );
    expect(first("recap")).toMatchObject({
      kind: "section",
      section: "tilannekatsaus",
    });
    expect(first("kiintiö")).toMatchObject({
      kind: "section",
      section: "kaytto",
    });
    expect(searchSettings("kiintiö", { admin: false })).toContainEqual(
      expect.objectContaining({ row: "usage" }),
    );
    expect(first("lukematon")).toBeUndefined();
    expect(searchSettings("lomake", { admin: false })).toEqual([]);
    expect(searchSettings("   ", { admin: false })).toEqual([]);
  });

  it("finds Teams signatures by name or saved words, only with eligible accounts", () => {
    expect(first("allekirjoitus")).toBeUndefined();
    const options = {
      admin: false,
      teamsSignatures: ["Kiitos samalta puolelta\nKokeilu"],
    };
    for (const query of ["allekirjoitus", "samalta puolelta Kokeilu"])
      expect(searchSettings(query, options)[0]).toMatchObject({
        section: "teams",
        row: "teams-signature",
      });
  });

  it("matches inside a word only from four letters", () => {
    const rows = (q: string) =>
      searchSettings(q, { admin: false }).map((h) => h.row);
    expect(rows("tus")).not.toContain("default-model");
    expect(rows("tusm")).toContain("default-model");
  });

  it("finds a short term anywhere in text written without spaces", () => {
    // Chinese has no spaces to begin a word at; two characters are a word.
    const hit = (text: string, q: string) =>
      highlight(text, q)
        .filter((p) => p.hit)
        .map((p) => p.text);
    expect(hit("默认模型和思考级别", "模型")).toEqual(["模型"]);
    expect(hit("界面语言", "语言")).toEqual(["语言"]);
    // A short Latin term still has to begin a word.
    expect(hit("Oletusmalli", "tus")).toEqual([]);
  });

  it("needs every typed word, and a section name narrows to its rows", () => {
    expect(first("tekoäly")).toMatchObject({
      kind: "section",
      section: "tekoaly",
    });
    // A section name alone finds the section, not every row in it.
    expect(
      searchSettings("tekoäly", { admin: false }).filter(
        (h) => h.section === "tekoaly" && h.kind === "row",
      ),
    ).toEqual([]);
    expect(first("tilannekatsaus malli")).toMatchObject({ row: "recap-model" });
    expect(searchSettings("teema soniox", { admin: false })).toEqual([]);
  });

  it("lists the server's settings only for an administrator, after the person's own", () => {
    const person = searchSettings("soniox", { admin: false });
    expect(person.map((h) => h.row)).not.toContain("site-speech-key");
    const admin = searchSettings("soniox", { admin: true });
    const own = admin.findIndex((h) => h.row === "speech-key");
    const site = admin.findIndex((h) => h.row === "site-speech-key");
    expect(own).toBeGreaterThanOrEqual(0);
    expect(site).toBeGreaterThan(own);
  });

  it("finds the web search key on Tiedot agenteille, and the site's only for an administrator", () => {
    const person = searchSettings("hakuavain", { admin: false });
    expect(person.map((h) => h.row)).toContain("web-search");
    expect(person.map((h) => h.row)).not.toContain("server-brave");
    const admin = searchSettings("brave", { admin: true }).map((h) => h.row);
    expect(admin.indexOf("server-brave")).toBeGreaterThan(
      admin.indexOf("web-search"),
    );
  });

  it.each([
    ["fi", "Microsoft-kansio palvelimella"],
    ["en-US", "Microsoft folder on the server"],
  ] as const)(
    "indexes personal experiments in %s without exposing admin-only rows",
    (language, label) => {
      const hits = (query: string, admin: boolean) =>
        searchSettings(query, { admin, scope: "personal", language });
      expect(hits(label, false)).toContainEqual(
        expect.objectContaining({
          row: "microsoft-folder-pin",
          label,
        }),
      );
      expect(hits("soniox", true).map((hit) => hit.row)).not.toContain(
        "site-speech-key",
      );
    },
  );

  it.each([
    ["fi", "Tiedostotarjoukset"],
    ["en-US", "File offers"],
  ] as const)(
    "indexes rules only for administrators in %s",
    (language, query) => {
      const hasRule = (admin: boolean) =>
        searchSettings(query, {
          admin,
          language,
          scope: "server",
        }).some((hit) => hit.section === "saannot" && hit.row === "rule-files");
      expect(hasRule(true)).toBe(true);
      expect(hasRule(false)).toBe(false);
    },
  );

  it.each([
    ["fi", "Palveluavaimet"],
    ["en-US", "Site API keys"],
  ] as const)(
    "keeps site API key search in the server area for administrators in %s",
    (language, query) => {
      const result = (admin: boolean, scope: "personal" | "server") =>
        searchSettings(query, { admin, scope, language });
      const serverRow = expect.objectContaining({
        row: "server-site-api-keys",
        section: "palvelin",
        label: query,
      });
      expect(result(true, "server")).toEqual([serverRow]);
      expect(result(false, "server")).toEqual([]);
      expect(result(true, "personal")).toEqual([]);
      expect(result(false, "personal")).toEqual([]);
    },
  );

  it.each(["fi", "en-US", "en-GB"] as const)(
    "uses the server tab name for Integrations in search and Explain in %s, keeping legacy queries",
    (language) => {
      const tab = serverSettingsText[language].integrations;
      expect(explainModeText[language].cards.M18.name).toBe(tab);
      for (const query of [
        tab,
        "palvelinintegraatiot",
        "server integrations",
      ]) {
        expect(searchSettings(query, { admin: true, language })).toContainEqual(
          expect.objectContaining({
            kind: "section",
            section: "palvelinintegraatiot",
            label: tab,
          }),
        );
      }
    },
  );

  it("finds the Zoom server setting only in administrator search", () => {
    const zoom = expect.objectContaining({
      row: "server-zoom",
      section: "palvelinintegraatiot",
    });
    const result = (admin: boolean, scope: "personal" | "server") =>
      searchSettings("Zoom", { admin, scope, language: "fi" });
    expect(result(true, "server")).toContainEqual(zoom);
    expect(result(false, "server")).not.toContainEqual(zoom);
    expect(result(true, "personal")).not.toContainEqual(zoom);
  });

  it("marks what the query matched in the original text", () => {
    expect(highlight("Sanelu ääni", "aani")).toEqual([
      { text: "Sanelu ", hit: false },
      { text: "ääni", hit: true },
    ]);
  });
});
