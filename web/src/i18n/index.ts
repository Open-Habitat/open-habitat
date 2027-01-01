import { useSyncExternalStore } from "react";
import { v1LanguageChoices } from "../contracts/v1.generated";
import {
  browserDefault,
  type LoadedLanguage,
  languageInfo,
  type languages,
  type SelectableLanguage,
  selectableLanguages,
} from "./languages";

export type { LoadedLanguage, SelectableLanguage } from "./languages";

/** The languages the interface can be in. Bare en is the legacy alias of
 * en-GB that stored choices may still carry. */
export type Language = (typeof languages)[number]["tag"] | "en";
/** What a person or the server chooses: a language, or the browser's. */
export type LanguageChoice = "system" | SelectableLanguage | "en";

/** The language row's choices: system, then every language by its name. */
export const languageChoices: readonly LanguageChoice[] = [
  "system",
  ...selectableLanguages.map((l) => l.tag),
];

/** A value the contract accepts as a choice. */
export function isLanguageChoice(value: unknown): value is LanguageChoice {
  return (v1LanguageChoices as readonly unknown[]).includes(value);
}

/** Only the first browser preference counts, matched against each
 * language's pattern in list order (fi → Finnish, en-GB → UK); anything
 * else is US English. A later Finnish fallback does not win. */
export function browserLanguage(
  preferences: readonly string[] = typeof navigator === "undefined"
    ? []
    : navigator.languages?.length
      ? navigator.languages
      : [navigator.language],
): Language {
  const first = preferences[0] ?? "";
  for (const language of selectableLanguages)
    if ("browser" in language && language.browser.test(first))
      return language.tag;
  return browserDefault;
}

/** The person's choice, then the server default, then the browser. */
export function resolveLanguage(
  personal: LanguageChoice | undefined,
  serverDefault: LanguageChoice | undefined,
  browser: Language = browserLanguage(),
): Language {
  if (personal && personal !== "system") return personal;
  if (serverDefault && serverDefault !== "system") return serverDefault;
  return browser;
}

/** The Intl locale of a language. Bare en preserves the earlier British
 * formatting as an input alias. */
export function localeOf(language: Language): string {
  return languageInfo(language === "en" ? "en-GB" : language)?.intl ?? "en-US";
}

// The resolved language is a browser observation. Only the language itself
// is remembered, under `nah:language`, so the static landing of the next
// load (public/landing-bootstrap.js) paints in it before the bundle runs.
// main.tsx then renders only once that language's messages are there
// (languageReady), and the static landing stays until it does.
const storageKey = "nah:language";
const events = new EventTarget();
// "pending" while it is not yet known whether, or as whom, the browser is
// signed in: the language of the last load stays rather than flickering
// through the server default.
let personal: LanguageChoice | "pending" | undefined = "pending";
let serverDefault: LanguageChoice | undefined;
// A developer's or a test's local choice of a language nobody can select
// (the pseudo-locale), under `nah:language-override`. It wins over every
// choice, is never sent to the server, and is read once per load.
const overrideKey = "nah:language-override";
const override = readOverride();

function readOverride(): LoadedLanguage | undefined {
  try {
    const value = window.localStorage.getItem(overrideKey);
    const info = value ? languageInfo(value) : undefined;
    return info?.source === "pseudo" ? (info.tag as LoadedLanguage) : undefined;
  } catch {
    return undefined;
  }
}

function initialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (isLanguageChoice(saved) && saved !== "system") return saved;
  } catch {
    // Storage may be disabled; the browser's language still applies.
  }
  return browserLanguage();
}

function apply() {
  if (override) wanted = override;
  else if (personal !== "pending")
    wanted = resolveLanguage(personal, serverDefault);
  show(wanted);
}

function show(next: Language) {
  if (!isLoaded(next)) {
    loadLanguage(next).then(
      () => {
        if (wanted === next) show(next);
      },
      (error: unknown) => {
        // A missing chunk (an old tab after an upgrade) keeps the language
        // shown; the next load of the page fetches the current one.
        console.error(`interface language ${next} did not load`, error);
      },
    );
    return;
  }
  if (typeof document !== "undefined") document.documentElement.lang = next;
  // A language nobody can select (the pseudo-locale) is not remembered: the
  // next load's landing and initial language would not know it.
  if (languageInfo(next)?.source !== "pseudo")
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // The language still applies to this page.
    }
  if (next === current) return;
  current = next;
  events.dispatchEvent(new Event("change"));
}

// ---- Languages that are not bundled ----

// Every catalog, so that a generated language reaches all of them and a
// loaded one can be checked against them. catalog() registers itself.
const registry: Catalog<object>[] = [];
// Generated languages and their generator, applied to every catalog,
// including one whose module loads later.
const generated = new Map<
  LoadedLanguage,
  (us: object, catalog: Catalog<object>) => object
>();
const loaded = new Set<Language>(["fi", "en", "en-US", "en-GB"]);
const loading = new Map<Language, Promise<void>>();

// One chunk per language: text/locales/<tag>/index.ts imports every
// catalog module of that language. Outside Vite (Playwright reads this
// module in Node) there is no import.meta.env and no chunk to load.
const localeChunks: Record<string, () => Promise<unknown>> = import.meta.env
  ? import.meta.glob<unknown>("../text/locales/*/index.ts")
  : {};

function isLoaded(language: Language) {
  return loaded.has(language);
}

/** Loads a language's messages into every catalog; resolves at once for a
 * bundled or already loaded language. A language is current only after
 * this resolves, so the current language's messages are always present. */
export function loadLanguage(language: Language): Promise<void> {
  if (isLoaded(language)) return Promise.resolve();
  let pending = loading.get(language);
  if (!pending) {
    const info = languageInfo(language);
    const chunk = localeChunks[`../text/locales/${language}/index.ts`];
    pending = (
      info?.source === "pseudo"
        ? import("./pseudo").then((m) =>
            m.installPseudo(language as LoadedLanguage),
          )
        : chunk
          ? chunk().then(() => undefined)
          : Promise.reject(new Error(`no messages for ${language}`))
    ).then(
      () => {
        const missing = registry.filter((c) => !(language in c));
        if (missing.length)
          throw new Error(
            `${language} lacks ${missing.length} catalogs; the build should have refused it`,
          );
        loaded.add(language);
        loading.delete(language);
      },
      (error: unknown) => {
        loading.delete(language);
        throw error;
      },
    );
    loading.set(language, pending);
  }
  return pending;
}

/** Resolves once the language resolution asks for is the one shown, or its
 * messages could not be loaded and the page stays in the language it has.
 * The page waits for it before its first render and before it first shows a
 * person's account, so that neither starts in another language; after
 * `limit` milliseconds it does not wait any longer. */
export async function languageReady(limit = 3000): Promise<void> {
  if (isLoaded(wanted)) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    loadLanguage(wanted).catch(() => undefined),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, limit);
    }),
  ]);
  clearTimeout(timer);
}

/** Registers a generated language: `make` builds its messages from US
 * English for every catalog now and later. For i18n/pseudo.ts. */
export function generateLanguage(
  language: LoadedLanguage,
  make: (us: object, catalog: Catalog<object>) => object,
) {
  generated.set(language, make);
  for (const c of registry)
    (c as Record<string, object>)[language] = make(c["en-US"], c);
}

// The language resolution asks for, and the one shown. They differ only
// while a language that is not bundled loads: the page stays in the last
// language rather than showing a half-translated one.
let wanted: Language = override ?? initialLanguage();
let current: Language = isLoaded(wanted) ? wanted : browserDefault;
if (wanted !== current) show(wanted);

/** The server's default, as the gateway told it. */
export function setServerLanguage(choice: LanguageChoice | undefined) {
  serverDefault = choice;
  apply();
}

/** The signed-in person's choice: "pending" until their preferences answer,
 * undefined when nobody is signed in. */
export function setPersonalLanguage(
  choice: LanguageChoice | "pending" | undefined,
) {
  personal = choice;
  apply();
}

export function currentLanguage(): Language {
  return current;
}

function subscribe(callback: () => void) {
  events.addEventListener("change", callback);
  return () => events.removeEventListener("change", callback);
}

/** The language the interface is in now; rerenders when it changes. */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, currentLanguage, currentLanguage);
}

/** English must supply what Finnish does, with the same shape: a missing,
 * extra or differently typed message is a compile error. */
export type Messages<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends (...args: infer A) => infer R
      ? (...args: A) => R
      : T[K] extends object
        ? Messages<T[K]>
        : never;
};

/** One module's messages in every language. Finnish defines the keys.
 * A language that is not bundled is present once loadLanguage() resolves,
 * which happens before it becomes current. */
export type Catalog<T> = Readonly<Record<Language, T>>;

type Overlay<T> = {
  [K in keyof T]?: T[K] extends (...args: infer A) => infer R
    ? (...args: A) => R
    : T[K] extends object
      ? Overlay<T[K]>
      : T[K];
};

function overlay<T extends object>(base: T, changes: Overlay<T>): T {
  const result = { ...base };
  for (const key of Object.keys(changes) as (keyof T)[]) {
    const value = changes[key];
    result[key] = (
      value && typeof value === "object"
        ? overlay(base[key] as object, value)
        : value
    ) as T[keyof T];
  }
  return result;
}

/** US English is complete; UK overrides contain only differing messages. */
export function catalog<T extends object>(
  fi: T,
  en: Messages<T>,
  gb: Overlay<Messages<T>> = {},
): Catalog<T> {
  const us = en as unknown as T;
  const uk = overlay(en, gb) as unknown as T;
  const messages = { fi, en: uk, "en-US": us, "en-GB": uk } as Catalog<T>;
  registry.push(messages as Catalog<object>);
  for (const [language, make] of generated)
    (messages as Record<string, unknown>)[language] = make(
      us,
      messages as Catalog<object>,
    );
  return messages;
}

/** A further language's messages for one catalog, from
 * text/locales/<language>/<module>.ts. Typed by the catalog itself: a
 * missing, extra or differently typed message is a compile error, as it is
 * for English. Stores the messages on the catalog, so every reader works
 * unchanged once the language's chunk has loaded. */
export function locale<T extends object>(
  language: LoadedLanguage,
  messages: Catalog<T>,
  translated: Messages<T>,
): Catalog<T> {
  (messages as Record<string, unknown>)[language] = translated;
  return messages;
}

/** The catalog in the current language, rerendering on a change. */
export function useText<T>(messages: Catalog<T>): T {
  return messages[useLanguage()];
}

/** The catalog in the current language, for code outside a render. A
 * component that renders what it returns calls `useLanguage` (or
 * `useText`) itself, so it rerenders when the language changes. */
export function textNow<T>(messages: Catalog<T>): T {
  return messages[current];
}

/** The catalog read in whatever language is current when a message is
 * read, for a module that names its messages once at the top. The frame
 * rerenders the whole tree when the language changes (App, and each page
 * that stands alone, call `useLanguage`), so a render reads the new one. */
export function liveText<T extends object>(messages: Catalog<T>): T {
  return new Proxy({} as T, {
    get: (_target, key) => messages[current][key as keyof T],
  });
}

/** Picks a form by the language's plural rule. `other` is required; a
 * language supplies the categories its rule uses (Chinese needs only
 * other, Polish one, few, many and other). */
export function plural(
  language: Language,
  n: number,
  forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string },
): string {
  return (
    forms[new Intl.PluralRules(localeOf(language)).select(n)] ?? forms.other
  );
}

/** A number in the current language's notation. */
export function formatNumber(
  n: number,
  options?: Intl.NumberFormatOptions,
  language: Language = current,
): string {
  return new Intl.NumberFormat(localeOf(language), options).format(n);
}

/** Reuse the formatter when many dates share a notation. */
export function dateFormatter(
  options: Intl.DateTimeFormatOptions,
  language: Language = current,
) {
  return new Intl.DateTimeFormat(localeOf(language), options);
}

/** A date or time in the current language's notation. */
export function formatDate(
  date: Date | number,
  options: Intl.DateTimeFormatOptions,
  language: Language = current,
): string {
  return dateFormatter(options, language).format(date);
}

/** Day and month in the browser's zone, with the year outside the current year. */
export function formatCalendarDate(date: Date, now = Date.now()): string {
  return formatDate(date, {
    day: "numeric",
    month: "numeric",
    ...(date.getFullYear() === new Date(now).getFullYear()
      ? {}
      : { year: "numeric" }),
  });
}

/** Resets the module's state between tests. */
export function resetLanguageForTests(language: Language = "fi") {
  if (!isLoaded(language))
    throw new Error(`${language} is not loaded; await loadLanguage first`);
  personal = "pending";
  serverDefault = undefined;
  wanted = language;
  current = language;
  events.dispatchEvent(new Event("change"));
}
