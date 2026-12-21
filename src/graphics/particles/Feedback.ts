import type { Cloud } from './SVGSampler'
import type { Field } from './ParticleSimulation'
import { particles as cfg } from './ParticleConfig'

// Immutable home coordinates plus two interleaved xyz / velocity buffers.
// The buffer being written must never be bound as an input of the same draw.
export function feedback(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()]
  const arrays = [gl.createVertexArray(), gl.createVertexArray()]
  const tf = gl.createTransformFeedback()
  function destroy() {
    for (const va of arrays) gl.deleteVertexArray(va)
    for (const b of buffers) gl.deleteBuffer(b)
    gl.deleteTransformFeedback(tf)
  }
  if (!tf || buffers.some((b) => !b) || arrays.some((a) => !a)) {
    destroy()
    throw Error('Transform feedback недоступен')
  }
  const [segment, field, impulse, curve, spring, motion, clockStep, returnSpeed] = [
    'segment',
    'field',
    'impulse',
    'curve',
    'spring',
    'motion',
    'clockStep',
    'returnSpeed',
  ].map((k) => gl.getUniformLocation(program, k))
  let index = 0,
    count = 0,
    fresh = true
  return {
    destroy,
    inspect: import.meta.env.DEV ? () => ({ gl, buffer: buffers[index]!, count }) : undefined,
    reset() {
      fresh = true
    },
    prepare(cloud: Cloud) {
      count = cloud.count
      const data = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        data[3 * i] = cloud.x[i]
        data[3 * i + 1] = cloud.y[i]
        data[3 * i + 2] = cloud.seed[i]
      }
      const old = gl.getParameter(gl.ARRAY_BUFFER_BINDING)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2])
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      for (let i = 0; i < 2; i++) {
        gl.bindVertexArray(arrays[i])
        gl.enableVertexAttribArray(0)
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2])
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0)
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i])
        gl.bufferData(gl.ARRAY_BUFFER, count * 24, gl.DYNAMIC_COPY)
        for (let a = 1; a <= 2; a++) {
          gl.enableVertexAttribArray(a)
          gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, (a - 1) * 12)
        }
      }
      gl.bindVertexArray(null)
      gl.bindBuffer(gl.ARRAY_BUFFER, old)
      fresh = true
    },
    draw(f: Field, dt: number, time: number, scale: number) {
      const delta = Math.min(0.06, dt),
        n = Math.max(1, Math.ceil(delta * 120))
      gl.uniform4f(segment, f.lastX, f.lastY, f.x, f.y)
      gl.uniform4f(field, f.vx, f.vy, f.radius, f.power)
      gl.uniform4f(impulse, cfg.repulsion, cfg.tangent, cfg.velocity * cfg.inertia, cfg.turbulence)
      gl.uniform4f(
        curve,
        cfg.trail,
        cfg.falloff,
        cfg.depthRange * cfg.depth,
        cfg.maxDisplacement * scale,
      )
      gl.uniform4f(spring, cfg.stiffness, cfg.damping, cfg.mass, cfg.overshoot)
      gl.uniform4f(motion, Math.min(1, Math.hypot(f.vx, f.vy) / 1550), scale, 0, 0)
      gl.uniform4f(clockStep, time, delta / n, n, fresh ? 1 : 0)
      gl.uniform1f(returnSpeed, cfg.returnSpeed)
      gl.bindVertexArray(arrays[index])
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf)
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffers[1 - index])
      gl.beginTransformFeedback(gl.POINTS)
      gl.drawArrays(gl.POINTS, 0, count)
      gl.endTransformFeedback()
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null)
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
      gl.bindVertexArray(null)
      fresh = false
      index = 1 - index
    },
  }
}
