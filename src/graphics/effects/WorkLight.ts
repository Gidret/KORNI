import type { Camera } from '../camera/Camera'
import type { Branch } from '../geometry/RootSystem'
import type { Project } from '../../data/projects'

// Follow the same deformed centerline on both GPU and Canvas. Only the selected
// fork receives a coloured filament. No additional texture or animation loop.
export function workLight(
  ctx: CanvasRenderingContext2D,
  c: Camera,
  fork: Branch,
  work: Project,
  opening: boolean,
) {
  const { rows } = fork
  const scale = c.height / 850
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = ctx.fillStyle = work.branch.tone
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = scale * (opening ? 3.2 : 1.8)
  const dotted = work.id === 'hackathon',
    nodes = work.id === 'hide'
  if (work.id === 'kod') ctx.setLineDash([8 * scale, 3 * scale, 2 * scale, 3 * scale])
  let x = 0,
    y = 0
  for (let j = 0; j < rows.length; j++) {
    const r = rows[j]
    if (r.at > c.phase) break
    const dest = c.project(r.o, r.path, r.flex)
    const u = dest[0],
      v = dest[1] + (work.id === 'sweetshop' ? Math.sin(r.s * 36) * scale * 6 : 0)
    const weight = opening ? 1 : Math.max(0, 1 - Math.abs(c.wave - r.path) * 6) * c.flash
    if (j && weight > 0.01) {
      ctx.globalAlpha = weight * 0.86
      if (!dotted) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(u, v)
        ctx.stroke()
      }
      if ((nodes && j % 9 === 1) || dotted) {
        ctx.beginPath()
        ctx.arc(
          u,
          v + (dotted ? Math.sin(j * 18) * scale * 7 : 0),
          scale * (nodes ? 4 : 1.8),
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }
    }
    x = u
    y = v
  }
  ctx.restore()
}
