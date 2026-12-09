import { defineConfig, devices } from '@playwright/test';

/**
 * Layout- und Darstellungstests im echten Browser gegen den Demo-Modus des Entwicklungsservers
 * (keine Firebase-Verbindung, erfundene Daten). Es wird nur das von Playwright mitgelieferte Chromium
 * genutzt (`npx playwright install chromium`), nie das installierte Google Chrome.
 */
const PORT = 5199;

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/.results',
  fullyParallel: true,
  // Lokal nur 2 Browser gleichzeitig, damit Laptops (z. B. MacBook Air ohne Lüfter) nicht überhitzen
  workers: process.env.CI ? undefined : 2,
  forbidOnly: !!process.env.CI,
  // Ein Wiederholungsversuch fängt seltene Tab-Abstürze des Browsers unter Volllast ab;
  // solche Tests erscheinen im Bericht als „flaky“ und bleiben damit sichtbar.
  retries: 1,
  reporter: process.env.CI ? 'github' : [['list'], ['html', { outputFolder: 'e2e/.report', open: 'never' }]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}/geldhelfer/`,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'iphone-se', use: { ...devices['Desktop Chrome'], viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: 'iphone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: 'laptop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'desktop-dark', use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/geldhelfer/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
