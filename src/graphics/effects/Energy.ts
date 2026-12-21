import type { Camera } from '../camera/Camera'
import type { Branch } from '../geometry/RootSystem'
import type { Store } from '../../state/store'
import { clamp, smooth } from '../../utils/math'
import { timing } from '../../config/animation'

// Событие задаёт участок графа. Одна координата волны разветвляется
// в каждом дочернем узле, фаза не сбрасывается у основания ветки.
export class Energy {
  private active = ''
  private selection = -1
  private step = -1
  private demo = 0
  private pulse = 0
  private start = 0
  private from = 0
  private to = 0
  private duration = 1
  private axis: Branch
  private servicePaths: Branch[]
  private projectPaths: Map<string, Branch>
  constructor(branches: Branch[]) {
    this.axis = branches.find((b) => b.axis)!
    this.servicePaths = branches.filter((b) => b.leaf >= 0 && b.kind)
    this.projectPaths = new Map(branches.filter((b) => b.project).map((b) => [b.project!, b]))
  }
  private at(phase: number) {
    const rows = this.axis.rows
    let lo = 0,
      hi = rows.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (rows[mid].at < phase) lo = mid + 1
      else hi = mid
    }
    return rows[lo].path
  }
  update(c: Camera, state: Store) {
    const { time, phase } = c
    const id = state.active
    if (
      this.active !== id ||
      this.selection !== state.leaf ||
      this.step !== state.step ||
      this.demo !== state.demo ||
      this.pulse !== state.pulse
    ) {
      const branch = id === 'services' ? this.servicePaths[state.leaf] : this.projectPaths.get(id)
      this.start = time
      this.duration =
        this.pulse !== state.pulse
          ? 0.59
          : id === 'automation'
            ? timing.demoMs * 0.002
            : id === 'services'
              ? 0.76
              : 1.22
      this.from = branch ? branch.rows[0].path - 0.22 : this.at(phase - 0.4)
      this.to = branch ? branch.rows.at(-1)!.path : this.at(phase + 0.48)
      if (id === 'process') {
        this.from = this.at(phase - 0.36 + Math.max(0, this.step) * 0.14)
        this.to = this.at(phase - 0.36 + state.step * 0.14)
      }
      this.active = id
      this.selection = state.leaf
      this.step = state.step
      this.demo = state.demo
      this.pulse = state.pulse
    }
    const u = clamp((time - this.start) / this.duration)
    c.wave = this.from + (this.to - this.from) * smooth(u)
    c.flash = time ? Math.sin(Math.PI * u) * (id === 'faq' ? 0.15 : 1) : 0
    c.excitement =
      id === 'preparation'
        ? state.progress * 0.005
        : this.projectPaths.has(id)
          ? 0.12 + 0.11 * Math.sin(Math.PI * time)
          : id === 'about'
            ? 0.17
            : id === 'faq'
              ? -0.13
              : id === 'hero' && time
                ? 0.24 * Math.exp(-time * 1.1)
                : 0
  }
}
