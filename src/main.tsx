import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import "./styles/global.css";
import "./styles/extraction.css";

async function startApplication() {
  // The WDIO bridge is initialized only for the dedicated native E2E build
  // (native-e2e/). In every other build this virtual module is empty, so the
  // app never depends on the optional WebdriverIO packages.
  if (import.meta.env.VITE_WDIO_NATIVE_TEST === "1") {
    await import("virtual:native-test-bridge");
  }

  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void startApplication();
