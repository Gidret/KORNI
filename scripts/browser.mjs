import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
export const chrome =
  process.env.CHROME_PATH ||
  ['/opt/google/chrome/chrome', '/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => existsSync(p))
export const glFlags = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-gpu-compositing',
  '--disable-gpu-rasterization',
]
export async function withSite(test) {
  const server = await preview({ preview: { port: 4180, host: '127.0.0.1', open: false } })
  try {
    const browser = await chromium.launch({
      executablePath: chrome,
      chromiumSandbox: process.platform === 'linux',
      args: glFlags,
    })
    try {
      await test(browser, server.resolvedUrls.local[0])
    } finally {
      await browser.close()
    }
  } finally {
    await server.close()
  }
}
