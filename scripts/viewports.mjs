import { withSite } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = 'test-results/sizes/'
mkdirSync(dir, { recursive: true })
const report = []
await withSite(async (browser, url) => {
  const p = await browser.newPage({ reducedMotion: 'reduce', locale: 'ru-RU' })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto(url)
  await p.evaluate(() => document.fonts.ready)
  const last = (await p.locator('#snaps div').count()) - 1
  for (const [width, height] of [
    [375, 667],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1366, 768],
    [1440, 900],
    [1603, 901],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await p.setViewportSize({ width, height })
    for (const n of [0, last]) {
      const status = await p.evaluate(async (n) => {
        const paint = () => new Promise(requestAnimationFrame)
        await paint()
        scrollTo({ top: n * innerHeight, behavior: 'instant' })
        for (let i = 0; i < 4; i++) await paint()
        const c = document.querySelector('#glass'),
          gl = c.getContext('webgl2') ?? c.getContext('webgl')
        const brand = document.querySelector('h1 svg').getBoundingClientRect()
        return {
          scene: document.querySelector('section.active')?.dataset.scene,
          scroll: scrollY / innerHeight,
          width: innerWidth,
          height: innerHeight,
          canvas: [c.width, c.height],
          error: gl.getError(),
          overflow: document.documentElement.scrollWidth - innerWidth,
          svgInside: brand.left >= 0 && brand.right <= innerWidth + 0.1,
        }
      }, n)
      console.log(
        status.scene,
        width,
        height,
        status.scroll,
        status.error,
        status.overflow,
        status.svgInside,
      )
      if (
        status.error ||
        status.overflow ||
        !status.svgInside ||
        Math.abs(status.scroll - n) > 0.001 ||
        !status.scene
      )
        errors.push(JSON.stringify(status))
      await p.screenshot({ path: dir + width + '-' + n + '.png' })
      report.push(status)
    }
  }
  writeFileSync('test-results/viewports.json', JSON.stringify(report, null, 2) + '\n')
  if (errors.length) throw Error(errors.join('; '))
})
