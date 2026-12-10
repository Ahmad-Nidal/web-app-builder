import { defineConfig } from "@playwright/test";

// One end-to-end test of the main path. It uses the builder on port 3000 (started if needed)
// and the Microsoft Edge that ships with Windows, so no browser download is needed.
// Elsewhere, run `npx playwright install chromium` and set E2E_BROWSER=chromium.
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    channel: process.env.E2E_BROWSER === "chromium" ? undefined : "msedge",
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
