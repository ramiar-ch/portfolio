// @ts-check
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:3100' },
  webServer: { command: 'npm run dev', env: { PORT: '3100' }, url: 'http://localhost:3100/about' },
});
