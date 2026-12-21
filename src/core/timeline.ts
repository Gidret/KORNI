import { visual } from '../config/visual'
import { timing as t } from '../config/animation'
import type { SceneConfig } from '../config/scenes'
import { clamp, lerp } from '../utils/math'

export function keyDirection(e: KeyboardEvent) {
  if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return 0
  if (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))
    return 0
  if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) return 1
  if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) return -1
  return 0
}
export function normalize(scroll: number, range: number) {
  return range > 0 ? clamp(scroll / range) : 0
}
export function timeline(list: SceneConfig[], position: number) {
  const index = Math.floor(position),
    from = list[index],
    to = list[index + 1] ?? from
  const f = position - index
  const fraction = f + (f * f * (3 - 2 * f) - f) * (visual.animation.smoothness - 1)
  return {
    current: Math.round(position),
    phase: lerp(from.phase, to.phase, fraction),
    intensity: lerp(from.intensity, to.intensity, fraction),
  }
}
// На последнем пролёте побег не должен вырасти за один импульс колеса.
export function advance(
  position: number,
  previous: number,
  dt: number,
  contact: number,
  reduced: boolean,
) {
  if (reduced) return Math.round(position)
  if (dt === 0 || contact < 1 || position < contact - 1 || position > contact) return position
  const start = Math.min(contact, Math.max(contact - 1, previous)),
    limit = dt * t.finalRate * visual.animation.growth
  return start + Math.max(-limit, Math.min(limit, position - start))
}
export function pose(list: SceneConfig[], index: number, position: number) {
  const d = position - index,
    id = list[index].id
  let alpha = clamp((t.transition.reach - Math.abs(d)) * t.transition.slope)
  let travel = t.transition.travel
  if (id === 'hero' && d >= 0) {
    alpha = 1 - clamp((d - t.hero.delay) / t.hero.fade)
    travel = t.hero.travel
  } else if (list[index + 1]?.id === 'contact' && d >= 0) {
    alpha = 1 - clamp((d - t.beforeContact.delay) / t.beforeContact.fade)
    travel = t.beforeContact.travel
  } else if (id === 'contact' && d <= 0) {
    alpha = clamp((d + 1 - t.contact.start) / t.contact.fade)
    travel = t.contact.travel
  } else if (list[index - 1]?.id === 'hero' && d < 0) {
    alpha = clamp((d + 1 - t.firstProject.start) / t.firstProject.fade)
    travel = t.firstProject.travel
  }
  return { alpha, offset: d * travel, progress: clamp((d + 1) / 2) }
}
