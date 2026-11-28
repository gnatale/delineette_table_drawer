<p align="center">
  <img src="docs/brand/logo-wordmark.svg" alt="Delineette logo" />
</p>

# Delineette - PDF Table Drawer

Add table grids to PDF documents interactively, in your browser. Upload the PDF with those grids into a table extraction tool (for example pdfplumber, Camelot, Docling, or AWS Textract) and the extraction is more accurate. You can also export the table data as Excel directly.

The app is client-side. Your PDFs stay on your machine, and you can run it locally.

- [Use the app](https://table-drawer.delineette.com)
- [Watch the tutorial](https://www.youtube.com/watch?v=KvlAPHM4b78)

## Features

- Draw table grids on pages, with row and column suggestions from the text layer.
- Edit boundaries and remove segments for merged cells.
- Apply a finished grid to similar tables.
- Save and reload a project file.
- Export a PDF with the grids drawn in the page content stream, or export the table data to Excel.
- Runs in the browser. PDFs are never uploaded or stored, and there are no cookies or analytics.

## Install locally

You need [Node.js](https://nodejs.org/) `^20.19.0` or `>=22.12.0`, and npm.

```bash
npm install
npm run dev
```

The dev server serves the app at [http://localhost:5173/](http://localhost:5173/). If that port is already in use, Vite picks the next free port and prints the URL in the terminal.

## Build

Production output goes to `dist/`:

```bash
npm run build
npm run preview   # optional: serve dist/ locally
```

`npm run build` runs TypeScript project references, then Vite. PDF.js cmaps and standard fonts are copied into `dist/pdfjs/` as part of the build.

## Development and self-hosting

Tests, scripts, and how to host your own copy are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## License

[MIT](LICENSE)
