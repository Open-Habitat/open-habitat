import { readFileSync } from "node:fs";

// Playwright loads specs directly in Node, unlike the Vite browser bundle.
const catalog: { features: { id: string; landed: boolean }[] } = JSON.parse(
  readFileSync(
    new URL("../../internal/experimental/catalog.json", import.meta.url),
    "utf8",
  ),
);

export const experiments = catalog.features;

export function experimentLanded(id: string): boolean {
  return experiments.some((feature) => feature.id === id && feature.landed);
}
