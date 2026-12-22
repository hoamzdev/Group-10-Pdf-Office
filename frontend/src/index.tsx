

import "@editor/utils/patchDomForTranslators";

import "@editor/utils/engineShims";
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "../vite-env.d.ts"; // oxlint-disable-line no-restricted-imports -- Outside app paths
import "@editor/styles/index.css"; 
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { LoadingFallback } from "@editor/components/shared/LoadingFallback";
import "@editor/i18n"; 
import { BASE_PATH } from "@editor/constants/app";
import { applyDevWorktreeLabel } from "@editor/utils/applyDevWorktreeLabel";

applyDevWorktreeLabel();

const App = React.lazy(() => import("@editor/App"));

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root container missing in index.html");
}

const root = ReactDOM.createRoot(container); 
root.render(
  <React.StrictMode>
    <BrowserRouter basename={BASE_PATH}>
      <React.Suspense fallback={<LoadingFallback />}>
        <App />
      </React.Suspense>
    </BrowserRouter>
  </React.StrictMode>,
);
