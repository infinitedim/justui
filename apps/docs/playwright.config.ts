import { defineConfig, devices } from '@playwright/test';

function resolveWorkers(): number {
  const raw = process.env.PW_WORKERS?.trim();
  if (raw && /^\d+$/.test(raw)) {
    const parsed = Number(raw);
    if (Number.isSafeInteger(parsed) && parsed > 0) return parsed;
  }
  return process.env.CI ? 1 : 2;
}

const ciReporter =
  process.env.PW_BLOB === '1' || process.env.PW_BLOB === 'true'
    ? 'blob'
    : 'github';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Cap local workers so Skwasm multi-view accessibility scans do not contend for CPU.
  workers: resolveWorkers(),
  reporter: process.env.CI ? ciReporter : 'list',
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
      // Keep existing -chromium-<platform>.png baseline names across the web/flutter project split.
      pathTemplate:
        '{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}-chromium-{platform}{ext}',
    },
  },
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'web',
      retries: 0,
      grepInvert: /@flutter/,
      use: { ...devices['Desktop Chrome'], trace: 'retain-on-failure' },
    },
    {
      name: 'flutter',
      retries: process.env.CI ? 1 : 0,
      grep: /@flutter/,
      use: { ...devices['Desktop Chrome'], trace: 'on-first-retry' },
    },
  ],
  webServer: {
    command: 'bun run start',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
