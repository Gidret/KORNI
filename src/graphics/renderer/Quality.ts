import { visual, type Quality } from '../../config/visual'
const order: Quality[] = ['low', 'medium', 'high']
export class QualityController {
  private current = 2
  private frames = 0
  private average = 16.67
  private cooldown = 0
  private slow = 0
  get level() {
    return visual.quality === 'auto' ? order[this.current] : visual.quality
  }
  sample(dt: number) {
    if (!dt || visual.quality !== 'auto') return
    this.average += (Math.min(120, dt * 1000) - this.average) * 0.085
    if (this.cooldown > 0) {
      this.cooldown -= dt
      return
    }
    // При восьми последовательных кадрах дольше 55 мс сразу включаем
    // экономный режим. Единичное зависание не меняет качество.
    this.slow = dt > 0.055 ? this.slow + 1 : 0
    if (this.slow >= 8 && this.current > 0) {
      this.current = 0
      this.frames = 0
      this.slow = 0
      this.cooldown = 3
      return
    }
    const down = this.average > 26 && this.current > 0,
      up = this.average < 18.8 && this.current < 2
    if (!down && !up) {
      this.frames = 0
      return
    }
    this.frames = down ? Math.max(0, this.frames) + 1 : Math.min(0, this.frames) - 1
    if (this.frames >= 30 || this.frames <= -210) {
      this.current += down ? -1 : 1
      this.cooldown = 3
      this.frames = 0
    }
  }
}
