import { defineConfig, devices } from '@playwright/test';

// Smoke tests. Locally and in CI they run against `astro preview` of the build in dist/.
// After a deploy they run against the live environment: set BASE_URL, plus either
// BASIC_AUTH ("Basic ...", dev-aws) or CF_ACCESS_CLIENT_ID + CF_ACCESS_CLIENT_SECRET (Cloudflare Access).
const baseURL = process.env.BASE_URL;
const headers: Record<string, string> = {};
if (process.env.BASIC_AUTH) headers.authorization = process.env.BASIC_AUTH;
if (process.env.CF_ACCESS_CLIENT_ID && process.env.CF_ACCESS_CLIENT_SECRET) {
  headers['cf-access-client-id'] = process.env.CF_ACCESS_CLIENT_ID;
  headers['cf-access-client-secret'] = process.env.CF_ACCESS_CLIENT_SECRET;
}

export default defineConfig({
  testDir: 'tests',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: baseURL ?? 'http://localhost:4321',
    extraHTTPHeaders: headers,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: baseURL
    ? undefined
    : { command: 'npx astro preview --port 4321 --ignore-lock' /* foreground, no background-server lock */, url: 'http://localhost:4321', reuseExistingServer: !process.env.CI },
});
