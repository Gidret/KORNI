import { afterEach, expect, it, vi } from 'vitest'
import { AnimationLoop } from '../../src/core/AnimationLoop'
import { timing } from '../../src/config/animation'

afterEach(() => vi.unstubAllGlobals())
function scheduler() {
  let serial = 0
  const queue = new Map<number, FrameRequestCallback>()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    queue.set(++serial, callback)
    return serial
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => queue.delete(id))
  return {
    queue,
    frame(ms: number) {
      const callbacks = [...queue.values()]
      queue.clear()
      for (const callback of callbacks) callback(ms)
    },
  }
}
it('планирует только один кадр, ограничивает delta и не догоняет скрытое время', () => {
  const { queue, frame } = scheduler()
  let paused = false
  const tick = vi.fn()
  const loop = new AnimationLoop(
    tick,
    () => paused,
    () => false,
  )
  loop.request()
  loop.request()
  expect(queue.size).toBe(1)
  frame(1000)
  frame(1008)
  frame(2000)
  expect(tick.mock.calls).toEqual([
    [1, 0],
    [1.008, 0.008],
    [2, timing.maxDelta],
  ])
  paused = true
  loop.suspend()
  loop.request()
  expect(queue.size).toBe(0)
  paused = false
  loop.request()
  frame(9000)
  expect(tick).toHaveBeenLastCalledWith(9, 0)
  loop.destroy()
  loop.request()
  expect(queue.size).toBe(0)
})
it('при сокращённом движении обновляет сцену однократно по запросу', () => {
  const { queue, frame } = scheduler()
  const tick = vi.fn()
  const loop = new AnimationLoop(
    tick,
    () => false,
    () => true,
  )
  loop.request()
  frame(2000)
  frame(2100)
  expect(tick).toHaveBeenCalledExactlyOnceWith(0, 0)
  expect(queue.size).toBe(0)
  loop.request()
  frame(2200)
  expect(tick).toHaveBeenCalledTimes(2)
  expect(queue.size).toBe(0)
  loop.destroy()
})
