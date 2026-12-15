import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { catalogLocales } from "./scripts/catalog-locales.mjs";
import { shellWorker } from "./scripts/shell-worker.mjs";
export default defineConfig(({ command }) => {
  if (command === "build" && process.env.VITE_SYNTHETIC_DEMO === "true")
    throw new Error("Synthetic demo cannot be built as a production package");
  return {
    plugins: [
      react(),
      {
        name: "pdf-preview-decoders",
        // PDF.js requests these image decoders by filename relative to
        // wasmUrl. Keep their names and ship the upstream license notices.
        generateBundle() {
          for (const name of [
            "openjpeg.wasm",
            "openjpeg_nowasm_fallback.js",
            "jbig2.wasm",
            "jbig2_nowasm_fallback.js",
            "qcms_bg.wasm",
            "LICENSE_QCMS",
            "LICENSE_PDFJS_QCMS",
            "LICENSE_OPENJPEG",
            "LICENSE_PDFJS_OPENJPEG",
            "LICENSE_JBIG2",
            "LICENSE_PDFJS_JBIG2",
          ]) {
            this.emitFile({
              type: "asset",
              fileName: `pdf-decoders/${name}`,
              source: readFileSync(
                new URL(
                  `./node_modules/pdfjs-dist/wasm/${name}`,
                  import.meta.url,
                ),
              ),
            });
          }
        },
      },
      // The installable shell: /sw.js, built from the shell the build made.
      shellWorker({
        worker: fileURLToPath(
          new URL("./worker/shell-worker.js", import.meta.url),
        ),
        publicDir: new URL("./public/", import.meta.url),
        icon: fileURLToPath(
          new URL("../design-system/favicon.svg", import.meta.url),
        ),
      }),
      // A further interface language is complete or the build fails.
      catalogLocales({
        textDir: fileURLToPath(new URL("./src/text", import.meta.url)),
        languagesFile: fileURLToPath(
          new URL("./src/i18n/languages.ts", import.meta.url),
        ),
      }),
    ],
    resolve: {
      alias: {
        // noVNC exports only RFB; share its pinned Unicode-to-X11 table so
        // typed text and its keyboard use identical legacy keysyms.
        "@novnc-keysyms": fileURLToPath(
          new URL(
            "./node_modules/@novnc/novnc/core/input/keysymdef.js",
            import.meta.url,
          ),
        ),
      },
    },
    // Do not embed dev-only rehearsal source in production source maps.
    build: { sourcemap: false },
    server: {
      host: "127.0.0.1",
      fs: {
        // Allow only the public build inputs outside the web root.
        allow: [
          fileURLToPath(new URL(".", import.meta.url)),
          fileURLToPath(new URL("../design-system", import.meta.url)),
          fileURLToPath(
            new URL("../docs/slack-app-manifest.json", import.meta.url),
          ),
          fileURLToPath(
            new URL("../internal/daemon/start-page-skill", import.meta.url),
          ),
        ],
      },
    },
    preview: { host: "127.0.0.1" },
    test: {
      environment: "jsdom",
      globals: true,
      maxWorkers: Number(process.env.OH_WEB_WORKERS ?? 8),
      include: [
        "src/**/*.test.tsx",
        "src/**/*.test.ts",
        "scripts/**/*.test.mjs",
      ],
      setupFiles: ["src/test/setupLanguage.ts"],
    },
  };
});
