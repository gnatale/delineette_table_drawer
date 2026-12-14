import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { ensurePdfWorker } from "@delineette/pdf";
import "@fontsource-variable/ibm-plex-sans";
import "./index.css";
import App from "./ui/App.tsx";

ensurePdfWorker(workerSrc);

// StrictMode stays in the production bundle. React's production build
// makes it a no-op; the extra checks run only in development.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
