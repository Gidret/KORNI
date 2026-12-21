import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { withSite } from '../../scripts/browser.mjs'
import { capture, sizes } from './capture.mjs'
const out = 'test-results/visual/works'
mkdirSync(out, { recursive: true })
const stats = []
const captureOnly = process.argv.includes('--capture')
await withSite(async (browser, url) => {
  for (const [width, height] of sizes) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
      hasTouch: width < 600,
      isMobile: width < 600,
      locale: 'ru-RU',
    })
    page.on('console', (m) => {
      if (['warning', 'error'].includes(m.type())) console.log(m.text())
    })
    page.on('pageerror', (e) => console.log(e.message))
    await capture(page, url, (label, png) => {
      const name = width + '-' + label + '.png'
      if (captureOnly) {
        writeFileSync(out + '/' + name, png)
        return
      }
      const before = PNG.sync.read(readFileSync(new URL('./works/' + name, import.meta.url)))
      const after = PNG.sync.read(png)
      if (after.width !== before.width || after.height !== before.height)
        throw Error('Размеры не совпадают ' + name)
      let max = 0,
        pixels = 0,
        significant = 0
      for (let i = 0; i < before.data.length; i += 4) {
        let delta = 0
        for (let c = 0; c < 4; c++)
          delta = Math.max(delta, Math.abs(before.data[i + c] - after.data[i + c]))
        if (delta > 0) pixels++
        if (delta > 1) significant++
        max = Math.max(max, delta)
      }
      console.log(name, 'pixels', pixels, 'max', max, '>1', significant)
      // Сохраняем все фактические кадры. У границ сглаженного контура возможны
      // несколько отличий отдельных каналов, даже при идентичных размерах.
      writeFileSync(out + '/' + name, png)
      const failed = max > 8 || significant > 8 || pixels > 160
      if (failed) process.exitCode = 1
      stats.push({ name, pixels, max, significant, failed })
    })
    await page.close()
  }
})
if (captureOnly) process.exit(0)
writeFileSync(out + '/results.json', JSON.stringify(stats, null, 2))
console.log('Кадров', stats.length, 'отличий выше допуска', stats.filter((x) => x.failed).length)
