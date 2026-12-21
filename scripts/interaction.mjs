import { mkdirSync, writeFileSync } from 'node:fs'
import { preview } from 'vite'
import { withSite } from './browser.mjs'

// Одинаковый маршрут по слову для двух последовательных запусков в одном Chrome.
async function sweep(browser, url, expectDust) {
  const viewport = { width: 768, height: 512 }
  const page = await browser.newPage({ viewport, locale: 'ru-RU' })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    window.dust = { calls: 0, max: 0 }
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      const draw = proto.drawArrays
      proto.drawArrays = function (mode, first, n) {
        if (mode === this.POINTS) {
          window.dust.calls++
          window.dust.max = Math.max(n, window.dust.max)
        }
        return draw.call(this, mode, first, n)
      }
    }
  })
  await page.goto(url)
  await page.evaluate(async () => {
    await document.fonts.ready
    for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame)
  })
  const samples = [],
    frames = []
  for (let batch = 0; batch < 4; batch++) {
    const result = await page.evaluate(async () => {
      const r = document.querySelector('h1 svg').getBoundingClientRect()
      const intervals = []
      let t = await new Promise(requestAnimationFrame)
      for (let i = 0; i < 40; i++) {
        const angle = (i * Math.PI) / 10
        window.dispatchEvent(
          new PointerEvent('pointermove', {
            isPrimary: true,
            pointerType: 'mouse',
            clientX: r.left + (0.5 + 0.47 * Math.sin(angle)) * r.width,
            clientY: r.top + (0.5 + 0.24 * Math.cos(angle)) * r.height,
          }),
        )
        const now = await new Promise(requestAnimationFrame)
        intervals.push(now - t)
        t = now
      }
      return intervals
    })
    frames.push(...result)
    await cdp.send('HeapProfiler.collectGarbage')
    const { metrics } = await cdp.send('Performance.getMetrics')
    samples.push({
      frames: frames.length,
      ...(await cdp.send('Memory.getDOMCounters')),
      heap: metrics.find((m) => m.name === 'JSHeapUsedSize').value,
      ...(await page.evaluate(() => window.dust)),
    })
    console.log(samples.at(-1))
  }
  const rest = await page.evaluate(async () => {
    document.dispatchEvent(new PointerEvent('pointerleave'))
    const title = document.querySelector('h1')
    for (let i = 0; i < 180 && title.style.maskImage; i++) await new Promise(requestAnimationFrame)
    const calls = window.dust.calls
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    const c = document.querySelector('#glass'),
      gl = c.getContext('webgl2') ?? c.getContext('webgl')
    return {
      mask: title.style.maskImage,
      extraCalls: window.dust.calls - calls,
      glError: gl.getError(),
    }
  })
  await page.close()
  if (
    rest.mask ||
    rest.extraCalls ||
    rest.glError ||
    errors.length ||
    (expectDust && !samples.at(-1).calls)
  )
    throw Error(JSON.stringify({ rest, errors }))
  const ms = frames.reduce((s, n) => s + n, 0) / frames.length
  return {
    viewport,
    frames: frames.length,
    avgMs: ms,
    fps: 1000 / ms,
    p95: frames.sort((a, b) => a - b)[Math.ceil(frames.length * 0.95) - 1],
    samples,
    rest,
  }
}
mkdirSync('test-results', { recursive: true })
await withSite(async (browser, url) => {
  const report = { browser: browser.version() }
  if (process.env.BEFORE_DIST) {
    const server = await preview({
      build: { outDir: process.env.BEFORE_DIST },
      preview: { port: 4182, host: '127.0.0.1', open: false },
    })
    try {
      report.before = await sweep(browser, server.resolvedUrls.local[0], false)
    } finally {
      await server.close()
    }
  }
  report.after = await sweep(browser, url, true)
  writeFileSync('test-results/interaction.json', JSON.stringify(report, null, 2) + '\n')
  console.log(report)
})
