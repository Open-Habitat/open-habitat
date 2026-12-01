#!/usr/bin/env node
// Evidence for issues/users-access-page-layout: Asetukset › Käyttäjät ja
// pääsy with eleven invented people, on a desktop and a phone, light and
// dark, Finnish and English, closed, with a row opened, its missing
// repositories listed and the Poista… dialog. The lab's access list is
// replaced in the browser with a synthetic one; nothing reaches a live host.
// From the repository root with the lab running (scripts/lab.sh start):
//   PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/ms-playwright" \
//     node web/lab/capture-users-access.mjs <directory outside git>
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { openLab, origin, snapshot } from "./session.mjs";

const out = process.argv[2];
if (!out || resolve(out).startsWith(resolve("."))) {
  console.error(
    "usage: node web/lab/capture-users-access.mjs <directory outside the repository>",
  );
  process.exit(2);
}
await mkdir(out, { recursive: true });

const at = (md) => `2026-${md}T10:00:00Z`;
const repo = (n) => `pohjoistuuli-tutkimus/${n}`;
const person = (id, login, more) => ({
  id,
  source: "site_admin",
  login_hint: login,
  administrator: false,
  denied: false,
  ...more,
});
const view = {
  schema_version: 1,
  mode: "allowlist",
  runtime_admission: true,
  teams: [
    {
      org_id: "880001",
      org: "pohjoistuuli",
      slug: "kehitys",
      pinned: true,
      actor: "42",
      at: at("10-01"),
    },
  ],
  entries: [
    {
      id: "42",
      source: "operator",
      state: "joined",
      username: "alice",
      login_hint: "alice",
      last_seen: at("12-01"),
      administrator: true,
      denied: false,
      administrator_role: { source: "operator", state: "granted" },
    },
    person("7100002", "mikko", {
      state: "joined",
      username: "mikko",
      at: at("10-02"),
      last_seen: at("11-30"),
      administrator: true,
      administrator_role: {
        source: "site_admin",
        state: "granted",
        at: at("11-12"),
      },
    }),
    person("7100003", "sanna-lehtinen-dev", {
      state: "joined",
      username: "sanna",
      at: at("10-05"),
      last_seen: at("11-28"),
      administrator: true,
      administrator_role: {
        source: "site_admin",
        state: "granted",
        at: at("11-03"),
      },
    }),
    person("7100004", "jukka-pekka-hamalainen", {
      state: "joined",
      username: "jukkapekka",
      at: at("11-18"),
      last_seen: at("11-30"),
      onboarding: {
        at: at("11-20"),
        mode: "auto",
        ai_key: "seeded",
        defaults: [
          { repository: "pohjoistuuli/kasikirja", outcome: "queued" },
          { repository: "pohjoistuuli/kotisivu", outcome: "queued" },
          ...[
            "tuulimallin-kalibrointi-ja-validointi",
            "sensoriverkon-laiteohjelmisto",
            "asiakasportaali-taustapalvelu",
            "asiakasportaali-kayttoliittyma",
            "sisainen-laskutus-ja-raportointi",
            "infrastruktuuri-terraform-moduulit",
            "vanha-mittausdata-arkisto-2019-2022",
            "mittausaseman-huoltokirja",
            "ennustemallit",
          ].map((n) => ({ repository: repo(n), outcome: "no_access" })),
        ],
      },
    }),
    person("7100005", "li", {
      state: "joined",
      username: "li",
      at: at("11-02"),
      last_seen: at("11-27"),
    }),
    person("7100006", "tuomas-k", {
      source: "team",
      state: "joined",
      username: "tuomas",
      team_state: "member",
      teams: ["pohjoistuuli/kehitys"],
      at: at("11-10"),
      last_seen: at("11-29"),
    }),
    person("7100007", "eeva-maria-korhonen-lab", {
      state: "allowed",
      at: at("11-28"),
    }),
    person("7100008", "ottoh", { state: "allowed", at: at("11-25") }),
    person("7100009", "kirsi-aaltonen", { state: "allowed", at: at("11-30") }),
    person("7100010", "v-nieminen", { state: "allowed", at: at("11-21") }),
    person("7100011", "markus-salo", {
      state: "withdrawn",
      username: "markus",
      at: at("11-15"),
      last_seen: at("11-14"),
      denied: true,
    }),
  ],
};

const shots = [
  ["desktop-light-fi", 1440, "light", "fi-FI"],
  ["desktop-dark-fi", 1440, "dark", "fi-FI"],
  ["phone-light-fi", 390, "light", "fi-FI"],
  ["phone-dark-en", 390, "dark", "en-US"],
  ["desktop-light-en", 1440, "light", "en-US"],
];
for (const [name, width, scheme, locale] of shots) {
  const { browser, page } = await openLab({ width, locale });
  try {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.route("**/api/v1/server/access", (route) =>
      route.request().method() === "GET"
        ? route.fulfill({ json: view })
        : route.abort(),
    );
    await page.goto(`${origin}/settings/users`);
    await page.getByTestId("access-row-7100011").waitFor();
    await snapshot(page, `${out}/${name}-closed`, {
      region: "[data-testid=server-access]",
    });
    await page.getByTestId("access-open-42").click();
    await snapshot(page, `${out}/${name}-own`, {
      region: "[data-testid=server-access]",
    });
    await page.getByTestId("access-open-7100004").click();
    await page.getByTestId("access-repos-count-7100004").click();
    await snapshot(page, `${out}/${name}-opened`, {
      region: "[data-testid=server-access]",
    });
    await page.getByTestId("access-remove-7100004").click();
    const dialog = page.getByTestId("access-remove-dialog");
    await snapshot(page, `${out}/${name}-dialog-access`);
    await dialog.locator('input[value="person"]').check({ force: true });
    await snapshot(page, `${out}/${name}-dialog-person`);
    console.log(name);
  } finally {
    await browser.close();
  }
}
