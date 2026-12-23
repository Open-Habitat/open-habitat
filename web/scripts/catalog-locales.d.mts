import type { Plugin } from "vite";

export const localeIndex: string;
export function checkLocales(
  textDir: string,
  tags: readonly string[],
  files?: readonly string[],
): string[];
export function localeTexts(
  textDir: string,
  tag: string,
): Map<string, string[]>;
export function catalogLanguages(languagesFile: string): string[];
export function catalogLocales(options: {
  textDir: string;
  languagesFile?: string;
  tags?: readonly string[];
}): Plugin;
