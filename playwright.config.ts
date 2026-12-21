import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const executablePath =
  process.env.CHROME_PATH ||
  ['/opt/google/chrome/chrome', '/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => existsSync(p))
const shared = { executablePath, chromiumSandbox: process.platform === 'linux' }
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: 'test-results/e2e',
  workers: 1,
  timeout: 100000,
  expect: { timeout: 14000 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4187',
    locale: 'ru-RU',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'canvas',
      testIgnore: /webgl/,
      use: { launchOptions: { ...shared, args: ['--disable-webgl', '--disable-gpu'] } },
    },
    {
      name: 'webgl',
      testMatch: /webgl/,
      use: {
        launchOptions: {
          ...shared,
          args: [
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--disable-gpu-compositing',
            '--disable-gpu-rasterization',
          ],
        },
      },
    },
  ],
  webServer: {
    command: 'npm run preview -- --port 4187 --strictPort',
    url: 'http://127.0.0.1:4187',
    reuseExistingServer: false,
  },
})
