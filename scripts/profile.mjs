export async function profile(page, url) {
  const client = await page.context().newCDPSession(page)
  await client.send('Performance.enable')
  await page.addInitScript(() => {
    const m = (window.samples = {
      long: [],
      lcp: 0,
      cls: 0,
      uploads: 0,
      bytes: 0,
      programs: 0,
      draws: 0,
      vertices: 0,
      frames: 0,
      domQueries: 0,
    })
    for (const type of ['longtask', 'layout-shift', 'largest-contentful-paint'])
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (type === 'longtask') m.long.push(Math.round(e.duration))
          if (type === 'layout-shift' && !e.hadRecentInput) m.cls += e.value
          if (type === 'largest-contentful-paint') m.lcp = Math.round(e.startTime)
        }
      }).observe({ type, buffered: true })
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype])
      for (const method of ['bufferData', 'drawArrays', 'linkProgram', 'clear']) {
        const native = proto[method]
        proto[method] = function (...args) {
          if (method === 'bufferData') {
            m.uploads++
            m.bytes += args[1]?.byteLength || 0
          }
          if (method === 'drawArrays') {
            m.draws++
            m.vertices += args[2]
          }
          if (method === 'linkProgram') m.programs++
          if (method === 'clear') m.frames++
          return native.apply(this, args)
        }
      }
    for (const key of ['querySelector', 'querySelectorAll']) {
      const original = Document.prototype[key]
      Document.prototype[key] = function (...args) {
        m.domQueries++
        return original.apply(this, args)
      }
    }
  })
  const metrics = async () =>
    Object.fromEntries(
      (await client.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]),
    )
  await page.goto(url)
  await page.evaluate(async () => {
    await document.fonts.ready
    document.documentElement.style.scrollSnapType = 'none'
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
  const start = await metrics()
  const result = await page.evaluate(async () => {
    const m = window.samples,
      dt = [],
      before = { ...m },
      frame = () => new Promise(requestAnimationFrame)
    let last = await frame()
    for (let i = 1; i <= 48; i++) {
      scrollTo(0, Math.round(innerHeight * (i <= 24 ? i / 24 : 2 - i / 24)))
      const t = await frame()
      dt.push(t - last)
      last = t
    }
    const sum = dt.reduce((a, b) => a + b, 0)
    return {
      ...m,
      dt,
      avg: sum / dt.length,
      fps: (1000 * dt.length) / sum,
      p95: dt.toSorted((a, b) => a - b)[45],
      slow: dt.filter((d) => d > 16.7).length,
      queriesDuringScroll: m.domQueries - before.domQueries,
      fonts: [...document.fonts].map((f) => f.status),
      renderer:
        (document.querySelector('#glass').getContext('webgl2') ??
        document.querySelector('#glass').getContext('webgl'))
          ? 'webgl'
          : 'canvas',
      resources: performance
        .getEntriesByType('resource')
        .map((r) => [r.name.split('/').pop(), r.decodedBodySize, Math.round(r.duration)]),
    }
  })
  const end = await metrics()
  await client.send('HeapProfiler.collectGarbage')
  const final = await metrics()
  return {
    ...result,
    heapStart: start.JSHeapUsedSize,
    heapEnd: end.JSHeapUsedSize,
    heapAfterGC: final.JSHeapUsedSize,
    ...Object.fromEntries(
      [
        'TaskDuration',
        'ScriptDuration',
        'LayoutDuration',
        'RecalcStyleDuration',
        'RecalcStyleCount',
        'LayoutCount',
      ].map((k) => [k, end[k] - start[k]]),
    ),
  }
}
