import { defineConfig, devices } from "@playwright/test";

const hosting = /hosting\.spec\.ts$/;

/**
 * Tests run against the built site as Cloudflare serves it, not the dev
 * server: `bun run preview` is `wrangler dev`, which applies wrangler.jsonc,
 * `_headers` and `_redirects` and runs the Worker for `/api/*`, as the deploy
 * does.
 *
 * The build is the artifact Workers Builds deploys, and the only place where
 * assertions like "the 404 page is a real document" mean anything. It also
 * keeps the suite off port 5173 so a dev server can stay running.
 */
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 2,
  reporter: "html",
  use: {
    baseURL: "http://localhost:4180",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: hosting,
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      testIgnore: hosting,
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      testIgnore: hosting,
    },
    // Status codes and headers, as Cloudflare serves them (no browser).
    { name: "hosting", testMatch: hosting },
  ],
  webServer: {
    // The port is set in wrangler.jsonc. An empty LIVE_URL keeps the Worker's
    // /api/live from asking the real gate; tests that want it live mock it.
    command: "bun run build && bun run preview --var LIVE_URL:",
    url: "http://localhost:4180",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
