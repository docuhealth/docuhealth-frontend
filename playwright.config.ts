import { defineConfig, devices } from "@playwright/test";

const port = 4173;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  // The dev server compiles each page the first time it's opened, which is slow on a busy machine.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL, trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Runs the app against the MSW mock API, so e2e never depends on a live backend.
  webServer: {
    command: `npx vite --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    env: { VITE_ENABLE_MOCKS: "true", VITE_PREFILL_FORMS: "false", VITE_API_URL: `${baseURL}/api` },
  },
});
