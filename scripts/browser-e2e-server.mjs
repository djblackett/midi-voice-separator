// Starts the real browser-mode server for the Playwright browser suite, serving
// the built frontend (`dist/`) from a fresh, throwaway workspace folder so each
// run starts with no uploads, sessions or recovery state.
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

const port = process.env.BROWSER_E2E_PORT ?? "1431";
// One folder per port, so parts of the suite can run side by side.
const dataDir = join("target", port === "1431" ? "browser-e2e-data" : `browser-e2e-data-${port}`);

if (!existsSync(join("dist", "index.html"))) {
  console.error("dist/ is missing: run `npm run build` (npm run test:browser does this).");
  process.exit(1);
}
rmSync(dataDir, { recursive: true, force: true });

const server = spawn(
  "cargo",
  [
    "run",
    "--release",
    "--package",
    "chiptune-browser-server",
    "--bin",
    "voice-separator-server",
    "--",
    "--port",
    port,
    "--static-dir",
    "dist",
    "--data-dir",
    dataDir,
  ],
  { stdio: "inherit" },
);
server.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill());
