import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { chrome } from './browser.mjs'

const trace = process.env.TRACE ?? 'disabled-by-default-display.framedisplayed,blink.user_timing'
const width = +(process.env.WIDTH || 1603),
  height = +(process.env.HEIGHT || 901)
const output = process.env.OUTPUT || 'test-results/hardware'
mkdirSync(output, { recursive: true })
const server = await preview({
  build: { outDir: process.env.DIST || 'dist' },
  preview: { host: '127.0.0.1', port: 4192, open: false },
})
const browser = await chromium
  .launch({
    executablePath: chrome,
    chromiumSandbox: true,
    headless: false,
    args: ['--enable-gpu', '--start-fullscreen'],
  })
  .catch(async (error) => {
    await server.close()
    throw error
  })
try {
  const session = await browser.newBrowserCDPSession()
  const { gpu } = await session.send('SystemInfo.getInfo')
  const status = gpu.featureStatus
  const page = await browser.newPage({
    viewport: process.env.NATIVE ? null : { width, height },
    locale: 'ru-RU',
    reducedMotion: 'no-preference',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('console', (m) => {
    if (m.type() === 'warning') console.log(m.text().slice(0, 215))
  })
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    let tick, samples
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      const clear = proto.clear,
        draw = proto.drawArrays

      if (proto === WebGLRenderingContext.prototype)
        window.requestAnimationFrame = (fn) =>
          raf((t) => {
            if (!samples) return fn(t)
            const start = performance.now()
            tick = { t, cpu: 0, trees: 0, dust: 0 }
            fn(t)
            tick.cpu = performance.now() - start
            samples.push(tick)
            tick = undefined
          })
      proto.clear = function (...args) {
        if (tick && this.canvas.id === 'glass') {
          tick.trees++
          tick.width = this.drawingBufferWidth
        }
        return clear.apply(this, args)
      }
      proto.drawArrays = function (mode, first, n) {
        if (tick && mode === this.POINTS) tick.dust += n
        return draw.call(this, mode, first, n)
      }
    }
    window.testScene = async (name, ms) => {
      const r = document.querySelector('h1 svg').getBoundingClientRect()
      const step = () => new Promise(raf)
      const move = (u) =>
        window.dispatchEvent(
          new PointerEvent('pointermove', {
            isPrimary: true,
            pointerType: 'mouse',
            clientX: r.x + r.width * (0.5 + 0.472 * Math.sin(u)),
            clientY: r.y + r.height * (0.5 + 0.23 * Math.cos(u * 2)),
          }),
        )
      const pointer = name === 'pointer' || name === 'fast'
      let trusted = 0,
        distance = 0
      const record = (e) => {
        if (e.isTrusted) trusted++
      }
      const input = name === 'mouse' ? 'pointermove' : 'wheel'
      window.addEventListener(input, record, { passive: true })
      const feed = (elapsed) => {
        if (name === 'mouse' || name === 'wheel' || name === 'gesture') {
          if (name !== 'mouse') distance = Math.max(distance, scrollY / innerHeight)
          return
        }
        const progress = elapsed / ms
        if (pointer) move(elapsed * (name === 'fast' ? 0.0058 : 0.0029))
        else
          scrollTo({
            top: Math.round(
              (name === 'scroll' ? document.documentElement.scrollHeight - innerHeight : innerHeight) *
                (1 - Math.abs(progress * 2 - 1)),
            ),
            behavior: 'instant',
          })
      }
      if (!pointer) document.dispatchEvent(new PointerEvent('pointerleave'))
      const start = await step()
      feed(0)
      performance.mark('start-' + name)
      samples = []
      let t = start
      while (t - start < ms) {
        t = await step()
        if (t - start < ms) feed(t - start)
      }
      const a = samples
      samples = null
      performance.mark('stop-' + name)
      window.removeEventListener(input, record)
      if (pointer || name === 'mouse') document.dispatchEvent(new PointerEvent('pointerleave'))
      else scrollTo({ top: 0, behavior: 'instant' })
      return { start, end: t, samples: a, hidden: document.hidden, trusted, distance }
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  const info = await page.evaluate(async () => {
    await document.fonts.ready
    const c = document.querySelector('#glass'),
      gl = c.getContext('webgl2') || c.getContext('webgl')
    if (!gl) throw Error('Нет WebGL')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '',
      version: gl.getParameter(gl.VERSION),
      antialias: gl.getContextAttributes().antialias,
      dpr: devicePixelRatio,
      display: [outerWidth, outerHeight],
      viewport: [innerWidth, innerHeight],
      range: document.documentElement.scrollHeight - innerHeight,
    }
  })
  const report = {
    chrome: browser.version(),
    ...info,
    compositing: status.gpu_compositing,
    raster: status.rasterization,
    webgl: status.webgl,
    scenes: {},
  }
  console.log(report)
  if (
    !info.renderer ||
    /swiftshader|llvmpipe|software|softpipe|swrast/i.test(info.renderer) ||
    status.gpu_compositing !== 'enabled' ||
    status.webgl !== 'enabled'
  )
    throw Error('Аппаратное ускорение не подтверждено')
  await page.mouse.move(5, 5)
  await page.waitForTimeout(2000)
  const pct = (arr, p) => arr.toSorted((a, b) => a - b)[Math.ceil(p * arr.length) - 1]
  const round = (x) => Math.round(x * 100) / 100
  for (const name of (process.env.SCENES || 'wheel,mouse,fast,scroll,hero').split(',')) {
    const snap = await page.evaluate(
      (disable) => {
        document.documentElement.style.scrollSnapType = disable ? 'none' : ''
        return getComputedStyle(document.documentElement).scrollSnapType
      },
      name === 'scroll' || name === 'hero' || process.env.SNAP === '0',
    )
    const data = []
    const listener = (v) => {
      for (const e of v.value) data.push(e)
    }
    if (trace) {
      session.on('Tracing.dataCollected', listener)
      await session.send('Tracing.start', { categories: trace, transferMode: 'ReportEvents' })
    }
    const scrolling = name === 'wheel' || name === 'gesture'
    const duration = +process.env.MS || (scrolling || name === 'scroll' ? 18000 : 7000)
    const real = name === 'mouse' || scrolling
    const box = real ? await page.locator('h1 svg').boundingBox() : null
    const input = name === 'gesture' ? await page.context().newCDPSession(page) : null
    const measure = page.evaluate(([scene, ms]) => window.testScene(scene, ms), [name, duration])
    if (input) {
      // Let Chrome schedule a continuous scroll at the display refresh rate.
      for (const sign of [-1, 1]) {
        await input.send('Input.synthesizeScrollGesture', {
          x: 15,
          y: 120,
          gestureSourceType: 'mouse',
          preventFling: true,
          yDistance: sign * info.range,
          speed: Math.ceil((info.viewport[1] * 18000) / duration),
        })
      }
      await input.detach()
    } else if (real) {
      let prev = 0
      const t0 = performance.now()
      for (let i = 0; i < duration * 0.06; i++) {
        const t = performance.now() - t0
        if (t >= duration) break
        if (name === 'wheel') {
          const y = Math.round(info.range * (1 - Math.abs((2 * t) / duration - 1)))
          await page.mouse.wheel(0, y - prev)
          prev = y
        } else {
          const a = t * 0.0029
          await page.mouse.move(
            box.x + box.width * (0.5 + 0.472 * Math.sin(a)),
            box.y + box.height * (0.5 + 0.23 * Math.cos(a * 2)),
          )
        }
        await delay(Math.max(0, ((i + 1) * 1000) / 60 - (performance.now() - t0)))
      }
    }
    const result = await measure
    if (trace) {
      const done = new Promise((resolve) => session.once('Tracing.tracingComplete', resolve))
      await session.send('Tracing.end')
      await done
      session.off('Tracing.dataCollected', listener)
      writeFileSync(output + '/' + name + '-trace.json', JSON.stringify(data))
    }
    const { samples, start, end } = result
    const cpu = samples.map((s) => s.cpu)
    const dt = samples.map((s, i) => s.t - (i ? samples[i - 1].t : start))
    const frames = samples.filter((s) => s.trees)
    const dust = samples.filter((s) => s.dust)
    const stats = {
      ms: round(end - start),
      callbacks: samples.length,
      rendered: frames.length,
      dustFrames: dust.length,
      fps: round((frames.length * 1000) / (end - start)),
      raf: round((samples.length * 1000) / (end - start)),
      p95: round(pct(dt, 0.95)),
      p99: round(pct(dt, 0.99)),
      max: round(Math.max(...dt)),
      over25: dt.filter((n) => n > 25).length,
      missed: dt.reduce((n, t) => n + Math.max(0, Math.round(t * 0.06) - 1), 0),
      cpuMedian: round(pct(cpu, 0.5)),
      cpu95: round(pct(cpu, 0.95)),
      cpuMax: round(Math.max(...cpu)),
      peakPoints: Math.max(...samples.map((s) => s.dust)),
      widths: [...new Set(frames.map((s) => s.width))],
    }
    stats.snap = snap
    if (trace) {
      const t0 = data.find((e) => e.name === 'start-' + name)?.ts
      const t1 = data.find((e) => e.name === 'stop-' + name)?.ts
      const presented = data
        .filter((e) => e.name === 'Display::FrameDisplayed' && e.ts >= t0 && e.ts < t1)
        .map((e) => e.ts)
        .sort((a, b) => a - b)
      if (presented.length > 2) {
        result.presentations = presented.map((t) => round((t - t0) / 1000))
        const deltas = presented.slice(1).map((t, i) => (t - presented[i]) / 1000)
        stats.presentedFps = round(((presented.length - 1) * 1e6) / (presented.at(-1) - presented[0]))
        stats.presentedP95 = round(pct(deltas, 0.95))
        stats.longPresentations = deltas.filter((t) => t > 25).length
      }
    }
    if (real) {
      stats.trustedEvents = result.trusted
      if (scrolling) {
        stats.maxSceneProgress = round(result.distance)
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
      }
      await page.mouse.move(5, 5)
      if (!result.trusted || (name === 'mouse' && !dust.length) || (scrolling && result.distance < 8))
        throw Error('Проверьте доставку ввода Chrome')
    }
    stats.glError = await page.evaluate(() => {
      const c = document.querySelector('#glass'),
        gl = c.getContext('webgl2') || c.getContext('webgl')
      return gl.getError()
    })
    if (stats.glError) throw Error('Ошибка WebGL ' + stats.glError)
    console.log(name, JSON.stringify(stats))
    if (result.hidden || !stats.rendered || (['pointer', 'fast'].includes(name) && !dust.length))
      throw Error('Сценарий не выполнен')
    report.scenes[name] = stats
    writeFileSync(output + '/' + name + '.json', JSON.stringify(result))
    writeFileSync(output + '/results.json', JSON.stringify(report, null, 2) + '\n')
    await page.waitForTimeout(1200)
  }
  if (process.env.SHOTS) {
    const box = await page.locator('h1 svg').boundingBox()
    const mark = async (name) => page.screenshot({ path: output + '/' + name + '.png' })
    await mark('rest')
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.54)
    await page.waitForTimeout(650)
    await mark('hover')
    await page.mouse.move(1, 1)
    await page.waitForTimeout(1400)
    await mark('return')
    console.log('mask after exit', await page.locator('h1').evaluate((title) => title.style.maskImage))
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
