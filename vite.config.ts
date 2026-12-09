import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, normalizePath, type Plugin } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";

const pdfJsDistPath = path.dirname(
  fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")),
);

const SITE_TITLE = "Delineette - PDF Table Drawer";
const SITE_DESCRIPTION =
  "Draw table grids on PDFs in your browser. Annotate missing grids locally, then export for accurate table extraction.";

/** Injects Open Graph and description meta tags when VITE_SITE_URL is set. */
function socialMetaTagsPlugin(siteUrl: string): Plugin {
  return {
    name: "social-meta-tags",
    transformIndexHtml(html) {
      if (!siteUrl) {
        console.warn(
          "[social-meta-tags] VITE_SITE_URL is unset; skipping og meta tags.",
        );
        return html;
      }

      const imageUrl = `${siteUrl}/og-image.png`;
      const tags = `
    <meta name="description" content="${SITE_DESCRIPTION}" />
    <meta property="og:title" content="${SITE_TITLE}" />
    <meta property="og:description" content="${SITE_DESCRIPTION}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${siteUrl}/" />
    <meta property="og:image" content="${imageUrl}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />`;

      return html.replace("</head>", `${tags}\n  </head>`);
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const siteUrl = (env.VITE_SITE_URL ?? "").replace(/\/$/, "");

  return {
    test: {
      environment: "node",
      include: ["src/**/*.test.ts"],
      coverage: {
        provider: "v8",
        reporter: ["text", "html"],
        include: ["src/**/*.{ts,tsx}"],
        exclude: [
          "src/**/*.test.ts",
          "src/pdf/test/**",
          "src/ui/**",
          "src/main.tsx",
        ],
      },
    },
    plugins: [
      react(),
      viteStaticCopy({
        targets: [
          // Absolute globs keep node_modules/pdfjs-dist/<dir> under dest.
          // stripBase serves each file at /pdfjs/<dir>/<file>, which is the
          // URL pdf.js requests for cmaps, standard fonts, and wasm.
          {
            src: normalizePath(path.join(pdfJsDistPath, "cmaps/*")),
            dest: "pdfjs/cmaps",
            rename: { stripBase: true },
          },
          {
            src: normalizePath(path.join(pdfJsDistPath, "standard_fonts/*")),
            dest: "pdfjs/standard_fonts",
            rename: { stripBase: true },
          },
          {
            src: normalizePath(path.join(pdfJsDistPath, "wasm/*")),
            dest: "pdfjs/wasm",
            rename: { stripBase: true },
          },
        ],
      }),
      socialMetaTagsPlugin(siteUrl),
    ],
    optimizeDeps: {
      exclude: ["pdfjs-dist"],
    },
  };
});
