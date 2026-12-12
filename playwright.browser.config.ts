import { defineConfig, devices } from "@playwright/test";

// Real browser mode, end to end: the production frontend bundle served by the
// actual Rust browser server, running the real engine. Nothing is mocked --
// contrast with playwright.config.ts, whose suite fakes the Tauri IPC
// boundary. Run with `npm run test:browser` (builds dist/ first).
//
// The browser is launched without GPU acceleration, and every test fails if
// the page requests anything that is not on localhost (see
// e2e-browser/fixtures.ts), so the suite also verifies the offline,
// no-GPU constraints the app is required to meet.
const port = process.env.BROWSER_E2E_PORT ?? "1431";

export default defineConfig({
  testDir: "./e2e-browser",
  testMatch: "**/*.e2e.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${port}`,
    acceptDownloads: true,
    trace: "retain-on-failure",
    launchOptions: {
      args: ["--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
      // Offline workspaces may provide Chrome/Chromium outside Playwright's
      // browser cache; point at it instead of downloading a browser.
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "node scripts/browser-e2e-server.mjs",
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: false,
    // The first run compiles the release server.
    timeout: 600_000,
    stdout: "pipe",
  },
});
