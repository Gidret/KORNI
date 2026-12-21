import { clamp } from '../../utils/math'
import { tree } from '../../config/tree'
export function crownTime(i: number, neck: number) {
  const knotTimes = tree.crownTimes
  const j = clamp((i - neck) / (knotTimes.length - 1)) * (knotTimes.length - 1)
  const k = Math.min(knotTimes.length - 2, Math.floor(j))
  return knotTimes[k] + (knotTimes[k + 1] - knotTimes[k]) * (j - k)
}
export function growAt(y: number) {
  // Tight curve just above the root slows the bud while the camera catches up.
  const h = -y
  if (h < 0.03) return -0.09 + (h - 0.03) * 2.2
  if (h < 0.2) return -0.09 + (h - 0.03) * 2.75
  if (h < 0.46) return 0.3775 + (h - 0.2) * 1.05
  return h + 0.1905
}
