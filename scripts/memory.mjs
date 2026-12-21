// Дополнительная серия после основного замера, чтобы сборки мусора не влияли на интервалы кадров.
export async function memoryCycles(page) {
  const client = await page.context().newCDPSession(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await client.send('Performance.enable')
  const samples = []
  for (let batch = 0; batch < 4; batch++) {
    await page.evaluate(async () => {
      for (let i = 0; i < 10; i++) {
        document.querySelector('.intro [data-brief]').click()
        document.querySelector('.close').click()
        document.querySelector('#map').click()
        document.querySelector('.close').click()
        await new Promise(requestAnimationFrame)
      }
      await new Promise(requestAnimationFrame)
    })
    await client.send('HeapProfiler.collectGarbage')
    const { metrics } = await client.send('Performance.getMetrics')
    const counters = await client.send('Memory.getDOMCounters')
    samples.push({
      cycles: (batch + 1) * 10,
      ...counters,
      heap: metrics.find((v) => v.name === 'JSHeapUsedSize').value,
    })
  }
  return samples
}
