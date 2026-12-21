export const sizes = [
  [1603, 901],
  [390, 844],
]
export async function capture(page, url, snapshot) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    // Виртуальные кадры не должны конкурировать с реальным таймером
    // доводки после колеса. Саму доводку проверяет тест с настоящими событиями.
    const schedule = window.setTimeout.bind(window)
    window.setTimeout = (fn, ms, ...args) => schedule(fn, ms === 260 ? 60000 : ms, ...args)
    const native = window.requestAnimationFrame.bind(window)
    window.paint = () => new Promise(native)
    let next = 1
    const queue = new Map()
    window.requestAnimationFrame = (cb) => {
      queue.set(next, cb)
      return next++
    }
    window.cancelAnimationFrame = (i) => queue.delete(i)
    window.tick = (ms) => {
      const callbacks = [...queue.values()]
      queue.clear()
      callbacks.forEach((f) => f(ms))
    }
  })
  await page.goto(url)
  await page.evaluate(async () => {
    document.documentElement.style.scrollSnapType = 'none'
    await Promise.all([...document.fonts].map((font) => font.load()))
    await document.fonts.ready
    await window.paint()
    window.tick(1000)
    await window.paint()
    const canvas = document.querySelector('#glass')
    if (!(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))) throw Error('No WebGL')
  })
  const scenes = await page
    .locator('main > section')
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.scene))
  const last = scenes.length - 1
  let clock = 1000
  async function shot(label, pos, selector, index = 0) {
    clock += 1200
    await page.evaluate(
      async ({ pos, selector, index, clock, last }) => {
        if (pos !== undefined)
          scrollTo({
            top: Math.round((pos * (document.documentElement.scrollHeight - innerHeight)) / last),
            behavior: 'instant',
          })
        if (selector) document.querySelectorAll(selector)[index].click()
        await window.paint()
        // 16 frames allow the final camera to reach even the end of a jump.
        const frames = pos > last - 1 ? 16 : 1
        for (let i = 0; i < frames; i++) window.tick(clock + i * 60)
        window.tick(clock + 1000)
        await window.paint()
        document.getAnimations().forEach((a) => {
          if (a.effect.getTiming().iterations === Infinity) {
            a.pause()
            a.currentTime = clock
          } else a.finish()
        })
        await window.paint()
        await window.paint()
        if (pos !== undefined && Math.abs(scrollY / innerHeight - pos) > 0.002)
          throw Error('Смещение кадра ' + pos)
      },
      { pos, selector, index, clock, last },
    )
    const png = await page.screenshot()
    await snapshot(label, png)
  }
  async function close() {
    await page.evaluate(async () => {
      document.querySelector('.close').click()
      await window.paint()
      await window.paint()
    })
  }
  for (const [i, id] of scenes.entries()) {
    await shot(id, i)
    if (id === 'hero') for (const t of [0.23, 0.5, 0.77]) await shot('sprout-' + t, t)
    if (id === 'about') {
      await shot('signal', undefined, '.active [data-case="signal"]')
      await close()
      for (const t of [0.25, 0.5, 0.75, 0.91]) await shot('crown-' + t, i + t)
    }
    if (id === 'services') {
      await shot('matcher', undefined, '#matcher')
      await close()
      for (let j = 1; j < (await page.locator('#choices button').count()); j++)
        await shot('service-' + j, undefined, '#choices button', j)
      await page.evaluate(() => document.querySelector('#choices button').click())
    }
    if (id === 'process')
      for (let j = 1; j < (await page.locator('#steps button').count()); j++)
        await shot('step-' + j, undefined, '#steps button', j)
    if (id === 'contact') {
      await shot('brief', undefined, '.end [data-brief]')
      await close()
      await shot('map', undefined, '#map')
      await close()
    }
  }
  if (errors.length) throw Error(errors.join('\n'))
}
