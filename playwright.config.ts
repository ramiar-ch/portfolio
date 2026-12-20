import { defineConfig, devices } from '@playwright/test';

const port = 4173;

export default defineConfig({
  testDir: './e2e',
  forbidOnly: true,
  workers: 2,
  reporter: 'list',
  ignoreSnapshots: !process.env.CI,
  snapshotPathTemplate: '{testDir}/screenshots/{arg}-{projectName}{ext}',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `npm run preview -- --host localhost --port ${port} --strictPort`,
    port,
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
    { name: 'iphone', use: devices['iPhone 13'] },
    { name: 'pixel', use: devices['Pixel 5'] },
  ],
});
