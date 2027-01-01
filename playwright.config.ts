import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /[\\/]timeline[^\\/]*\.spec\.ts$/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testIgnore: /[\\/]planner[^\\/]*\.spec\.ts$/ },
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    env: { COMPONENT_PREVIEW: "1" },
    url: baseURL,
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
