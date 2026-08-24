import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? "3100");
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("E2E_PORT must be a valid TCP port");
}

const localServerUrl = `http://127.0.0.1:${port}`;
const externalBaseUrl = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: externalBaseUrl ?? localServerUrl,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: `node_modules/.bin/next start --hostname 127.0.0.1 --port ${port}`,
        url: localServerUrl,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
