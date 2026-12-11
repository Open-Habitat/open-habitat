import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// Emits the app shell's service worker, icon (the manifest is a public file) next to the
// build. The worker's precache list is read from the built index.html (the
// entry script, its preloads, stylesheets and icon, all content-hashed) plus
// the two unhashed bootstrap scripts the document names, so it cannot drift
// from what the shell loads; a hand-kept list could. The worker's version is
// a hash of that list and of the bootstrap scripts' bytes, so every build
// that changes anything the shell loads is a byte-different /sw.js and the
// browser installs it.

const bootstrap = ["/theme-bootstrap.js", "/landing-bootstrap.js"];
const hashed = /^\/assets\/[A-Za-z0-9._-]+-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+$/;

/** The files the shell document names that the worker may cache. */
export function precacheList(html) {
  const found = new Set();
  for (const [, ref] of html.matchAll(/(?:src|href)="(\/[^"#?]*)"/g)) {
    if (hashed.test(ref) || bootstrap.includes(ref)) found.add(ref);
  }
  for (const name of bootstrap)
    if (!found.has(name))
      throw new Error(
        `index.html does not name ${name}; the shell worker caches it`,
      );
  return ["/", ...[...found].sort()];
}

export function shellVersion(html, list, files) {
  const hash = createHash("sha256");
  hash.update(html);
  hash.update(JSON.stringify(list));
  for (const file of files) hash.update(file);
  return hash.digest("hex").slice(0, 16);
}

export function workerSource(template, version, list) {
  if (
    !template.includes("__SHELL_VERSION__") ||
    !template.includes("/*__SHELL_PRECACHE__*/ []")
  )
    throw new Error("shell worker template lost its placeholders");
  return template
    .replace("__SHELL_VERSION__", version)
    .replace("/*__SHELL_PRECACHE__*/ []", JSON.stringify(list));
}

export function shellWorker({ worker, publicDir, icon }) {
  return {
    name: "shell-worker",
    apply: "build",
    // Vite writes index.html into the bundle in its own generateBundle, so
    // this runs after it.
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const index = bundle["index.html"];
        if (index?.type !== "asset")
          throw new Error("shell worker: no index.html in the bundle");
        const html = String(index.source);
        const list = precacheList(html);
        const template = readFileSync(worker, "utf8");
        // The worker's own code is part of the version: a changed worker
        // must not reuse the cache an installed one keeps in use.
        const files = [
          ...bootstrap.map((name) =>
            readFileSync(new URL(`.${name}`, publicDir)),
          ),
          Buffer.from(template),
        ];
        const version = shellVersion(html, list, files);
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: workerSource(template, version, list),
        });
        this.emitFile({
          type: "asset",
          fileName: "icon.svg",
          source: readFileSync(icon),
        });
      },
    },
  };
}
