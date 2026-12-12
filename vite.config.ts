import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;
// Port of the browser-mode server (crates/browser-server) that `/api` is
// proxied to during `npm run browser:dev`. Ignored by the native app, which
// talks to Rust over Tauri IPC instead.
// @ts-expect-error process is a nodejs global
const browserServerPort = process.env.BROWSER_SERVER_PORT ?? "1430";

// The native WebdriverIO harness (native-e2e/, Windows only, opt-in) needs
// `@wdio/tauri-plugin` loaded in the app it drives. That package lives in
// native-e2e/node_modules, not in the main install, so the app imports a
// virtual module that is empty unless VITE_WDIO_NATIVE_TEST=1.
// @ts-expect-error process is a nodejs global
const nativeTestBuild = process.env.VITE_WDIO_NATIVE_TEST === "1";
const NATIVE_BRIDGE_ID = "virtual:native-test-bridge";
const nativeTestBridge: Plugin = {
  name: "native-test-bridge",
  resolveId: (id) => (id === NATIVE_BRIDGE_ID ? "\0" + NATIVE_BRIDGE_ID : null),
  load: (id) =>
    id === "\0" + NATIVE_BRIDGE_ID
      ? nativeTestBuild
        ? 'import "@wdio/tauri-plugin";'
        : "export {};"
      : null,
};

// https://vite.dev/config/
export default defineConfig(async () => ({
  plugins: [react(), nativeTestBridge],
  resolve: nativeTestBuild
    ? {
        alias: {
          "@wdio/tauri-plugin": fileURLToPath(
            new URL("./native-e2e/node_modules/@wdio/tauri-plugin", import.meta.url),
          ),
        },
      }
    : undefined,

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    proxy: {
      "/api": {
        target: `http://localhost:${browserServerPort}`,
      },
    },
    watch: {
      // 3. tell Vite to ignore watching Rust sources and build output
      ignored: ["**/src-tauri/**", "**/crates/**", "**/target/**", "**/browser-data/**"],
    },
  },
}));
