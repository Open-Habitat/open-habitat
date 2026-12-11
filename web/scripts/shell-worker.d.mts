import type { Plugin } from "vite";

export function precacheList(html: string): string[];
export function shellVersion(
  html: string,
  list: readonly string[],
  files: readonly Uint8Array[],
): string;
export function workerSource(
  template: string,
  version: string,
  list: readonly string[],
): string;
export function shellWorker(options: {
  worker: string;
  publicDir: URL;
  icon: string;
}): Plugin;
