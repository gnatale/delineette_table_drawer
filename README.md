# Delineette PDF Table Drawer

![Delineette logo](docs/brand/logo-wordmark.svg)

PDF table drawer.

IMPORTANT: this app is currently in development. The description in this section describes the functionalities that will be implemented after completing all tasks in the TODO section below.

Using this app, you can add missing table grids to your PDF documents interactively and locally. After that, table data extraction will work much more accurately using your favorite tool (e.g. pdfplumber, Camelot, Docling, AWS Textract, etc).

The app is purely a client-side app that you can run locally on your machine or deploy as a static frontend application.

The procedure to add a table grid is the following:

- Upload a PDF document
- Draw a bounding box around the table with missing grids
- Review the suggested grid and edit it if necessary
- Export a new PDF including the table grid

## Install locally

You need [Node.js](https://nodejs.org/) `^20.19.0` or `>=22.12.0`, and npm.

```bash
npm install
npm run dev
```

`npm install` also sets up the Git hooks. The dev server serves the app at [http://localhost:5173/](http://localhost:5173/). If that port is already in use, Vite picks the next free port and prints the URL in the terminal.

## End-to-end tests (Playwright)

E2e tests live under `e2e/` and drive the app in Chromium. They use the same dev server URL as local development (`http://127.0.0.1:5173`).

After `npm install`, download the browser once:

```bash
npx playwright install chromium
```

Run the suite:

```bash
npm run test:e2e
```

Playwright starts `npm run dev` on port 5173 for you. If a dev server is already listening on that host and port, it reuses it (useful while iterating). In CI, set `CI=1` so a fresh server is always started.

Unit tests (Vitest) are separate: `npm test`.

## Build

Production output goes to `dist/`:

```bash
npm run build
npm run preview   # optional: serve dist/ locally
```

`npm run build` runs TypeScript project references, then Vite. PDF.js cmaps and standard fonts are copied into `dist/pdfjs/` as part of the build.

### Deploying under a subpath

By default the app assumes it is served from the site root (`base: '/'`). If the app will live under a subpath (for example `https://example.org/my-app/`), set Vite’s `base` to that path **with a trailing slash** when you build:

```bash
npm run build -- --base=/my-app/
```

Or set `base: '/my-app/'` in `vite.config.ts`. Asset URLs (including PDF.js font/cmap fetches) use `import.meta.env.BASE_URL`, so they stay aligned with where the app is hosted.

Social preview URLs (`og:image`, `og:url`) are built from `VITE_SITE_URL` in `.env`, not from Vite’s `base`. When you deploy under a subpath, set `VITE_SITE_URL` to the full public URL including that subpath (for example `https://example.org/my-app`), and confirm `/og-image.png` resolves there.

### Social preview image and brand assets

Set `VITE_SITE_URL` in `.env` (see `.env.example`) so `npm run build` injects Open Graph meta tags into `dist/index.html`.

The brand has two logos: the D mark (`public/favicon.svg`, also used in the app via `LogoMark`) and the teal wordmark over a thin fading grid (`docs/brand/logo-wordmark.svg`, outlined text, used in the README and the social preview image). The in-app wordmark is plain HTML/CSS (`Logo`), so update both if you change the font weight, spacing, or grid.

Regenerate the outlined wordmark and the social preview PNG after changing either:

```bash
npm run generate:brand-assets
npm run generate:og-image
```

`generate:og-image` uses Playwright Chromium (same as e2e) and reads the wordmark SVG, so run `generate:brand-assets` first. The PNG is written to `public/og-image.png` and is copied into `dist/` on build.

## TODO

V2 tasks (preliminary plan):

- Detection of similar tables (improves grid suggestion for multi-page tables)
- OCR for PDFs without text layer
