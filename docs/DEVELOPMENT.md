# Development

Notes for people modifying the app or hosting their own copy. To run it locally, see the [README](../README.md).

## Setup

You need [Node.js](https://nodejs.org/) `^20.19.0` or `>=22.12.0`, and npm.

```bash
npm install
npm run dev
```

`npm install` runs the `prepare` script, which sets up Husky and the pre-commit hook. The hook formats and lints staged files.

## Scripts

| Script                  | What it does                                              |
| ----------------------- | --------------------------------------------------------- |
| `npm run lint`          | ESLint                                                    |
| `npm run typecheck`     | TypeScript, no emit, for app, node, test, and e2e configs |
| `npm run format`        | Prettier write                                            |
| `npm test`              | Vitest, once                                              |
| `npm run test:watch`    | Vitest in watch mode                                      |
| `npm run test:coverage` | Vitest with coverage                                      |
| `npm run test:e2e`      | Playwright                                                |
| `npm run build`         | Typecheck project references, then Vite build to `dist/`  |

## Unit tests (Vitest)

```bash
npm test
```

Tests live next to the code under `src/` (`*.test.ts`).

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

Playwright starts `npm run dev` on port 5173 for you. If a dev server is already listening on that host and port, it reuses it.

## Test fixtures

The PDFs under `test-fixtures/` are generated and synthetic. Regenerate them with:

```bash
npm run generate:coordinate-fixtures
npm run generate:table-fixture
npm run generate:clinical-ae-fixture
```

## Design docs

- [OVERALL_DESIGN.md](OVERALL_DESIGN.md)
- [APPLY_SIMILAR_TABLES.md](APPLY_SIMILAR_TABLES.md)

## Self-hosting

`npm run build` writes a static site to `dist/`. Serve that directory from any static host.

By default the app assumes it is served from the site root (`base: '/'`). If the app will live under a subpath (for example `https://example.org/my-app/`), set Vite’s `base` to that path **with a trailing slash** when you build:

```bash
npm run build -- --base=/my-app/
```

Or set `base: '/my-app/'` in `vite.config.ts`. Asset URLs (including PDF.js font and cmap fetches) use `import.meta.env.BASE_URL`, so they stay aligned with where the app is hosted.

Copy `.env.example` to `.env` only if you need it. `VITE_SITE_URL` is the only variable the app build reads. When it is set, the build injects the description and Open Graph and Twitter meta tags into `dist/index.html`. If it is unset, the build still succeeds, prints a warning, and skips those tags. Social preview URLs (`og:image`, `og:url`) come from `VITE_SITE_URL`, not from Vite’s `base`. When you host under a subpath, set `VITE_SITE_URL` to the full public URL including that subpath (for example `https://example.org/my-app`), and confirm `/og-image.png` resolves there.

To publish `dist/` to an S3 bucket, copy `.env.example` to `.env` and set `AWS_PROFILE` and `S3_BUCKET`. Those two variables are read only by [`scripts/deploy-s3.sh`](../scripts/deploy-s3.sh). The app build does not use them. You need the [AWS CLI](https://aws.amazon.com/cli/) and a profile that can write to the bucket. After `npm run build`:

```bash
npm run deploy:s3
```

The script syncs `dist/` into that bucket: hashed files under `assets/` are cached for a year, `index.html` is uploaded with no-cache only after those files exist, and old hashed objects are removed afterward. It does not create the bucket, enable static website hosting, or configure CloudFront. `npm run deploy` runs the unit tests, the Playwright suite, and the build, then this upload.

## Social preview and brand assets

The brand has two logos: the D mark ([`public/favicon.svg`](../public/favicon.svg), also used in the app via `LogoMark`) and the teal wordmark over a thin fading grid ([`docs/brand/logo-wordmark.svg`](brand/logo-wordmark.svg), outlined text, used in the README and the social preview image). The in-app wordmark is plain HTML/CSS (`Logo`), so update both if you change the font weight, spacing, or grid.

Regenerate the outlined wordmark and the social preview PNG after changing either:

```bash
npm run generate:brand-assets
npm run generate:og-image
```

`generate:og-image` uses Playwright Chromium (same as e2e) and reads the wordmark SVG, so run `generate:brand-assets` first. The PNG is written to `public/og-image.png` and is copied into `dist/` on build.
