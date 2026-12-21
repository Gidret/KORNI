import { timing } from '../config/animation'

// В режиме покоя запись в очередь происходит только после события.
export class AnimationLoop {
  private id: number | null = null
  private previous: number | null = null
  private disposed = false
  constructor(
    private readonly tick: (seconds: number, dt: number) => void,
    private readonly paused: () => boolean,
    private readonly reduced: () => boolean,
  ) {}
  request = () => {
    if (this.disposed || this.id !== null || this.paused()) return
    this.id = requestAnimationFrame(this.frame)
  }
  private frame = (ms: number) => {
    this.id = null
    if (this.paused()) {
      this.previous = null
      return
    }
    const dt =
      this.previous === null ? 0 : Math.min(timing.maxDelta, Math.max(0, (ms - this.previous) * 0.001))
    this.previous = ms
    this.tick(this.reduced() ? 0 : ms / 1000, dt)
    if (!this.reduced()) this.request()
  }
  suspend() {
    if (this.id !== null) cancelAnimationFrame(this.id)
    this.previous = null
    this.id = null
  }
  destroy() {
    this.disposed = true
    this.suspend()
  }
}
