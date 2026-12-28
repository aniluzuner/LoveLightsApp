import { defineConfig, devices } from '@playwright/test';

// Set LOVELIGHTS_DEVICE_URL (e.g. http://192.168.1.50) to run against real hardware.
// Without it, a local mock device is started automatically.
const deviceUrl = process.env.LOVELIGHTS_DEVICE_URL;
const mockPort = 8081;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }]]
    : 'list',
  timeout: 30_000,
  use: {
    baseURL: deviceUrl ?? `http://127.0.0.1:${mockPort}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: deviceUrl
    ? undefined
    : {
        command: 'node e2e/support/mock-device.mjs',
        url: `http://127.0.0.1:${mockPort}/json/info`,
        env: { PORT: String(mockPort) },
        reuseExistingServer: !process.env.CI,
      },
});
