// Browser mode with hot reload: the Rust browser server (API only) plus the
// Vite dev server, which proxies /api to it. Open http://localhost:1420/.
// Stops both when either exits or on Ctrl+C.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const viteBin = require.resolve("vite/bin/vite.js");
const port = process.env.BROWSER_SERVER_PORT ?? "1430";

const children = [
  spawn(
    "cargo",
    [
      "run",
      "--package",
      "chiptune-browser-server",
      "--bin",
      "voice-separator-server",
      "--",
      "--port",
      port,
    ],
    { stdio: "inherit" },
  ),
  spawn(process.execPath, [viteBin], { stdio: "inherit" }),
];

let stopping = false;
function stopAll(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exit(code ?? 0);
}
for (const child of children) child.on("exit", (code) => stopAll(code));
process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
