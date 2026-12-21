import { feedback } from './Feedback'
import simulation from './shaders/simulation.glsl?raw'
import type { Cloud } from './SVGSampler'
import vertex from './shaders/particles.vert.glsl?raw'
import fragment from './shaders/particles.frag.glsl?raw'
import { particles as cfg } from './ParticleConfig'
import { floats, type ParticleSimulation, type Field } from './ParticleSimulation'

export function particleRenderer(gl: WebGLRenderingContext) {
  if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
    try {
      return create(gl, gl)
    } catch (error) {
      console.warn('Расчёт частиц на CPU', error)
    }
  }
  return create(gl)
}

function create(gl: WebGLRenderingContext, gpu?: WebGL2RenderingContext) {
  const prefix = gpu ? '#version 300 es\n#define FEEDBACK\nprecision highp float;\n' : ''
  let state: ReturnType<typeof feedback> | undefined
  const program = gl.createProgram(),
    buffer = gl.createBuffer()
  function destroy() {
    if (!gl.isContextLost()) {
      state?.destroy()
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    }
  }
  if (!program || !buffer) {
    destroy()
    throw Error('Буфер частиц недоступен')
  }
  try {
    for (const [type, src] of [
      [gl.VERTEX_SHADER, gpu ? prefix + simulation + vertex : vertex],
      [gl.FRAGMENT_SHADER, prefix + fragment],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw Error('Нет шейдера частиц')
      try {
        gl.shaderSource(shader, src)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
          throw Error(gl.getShaderInfoLog(shader) ?? 'GLSL')
        gl.attachShader(program, shader)
      } finally {
        gl.deleteShader(shader)
      }
    }
    if (gpu)
      gpu.transformFeedbackVaryings(program, ['offsetOut', 'velocityOut'], gpu.INTERLEAVED_ATTRIBS)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program) ?? 'GLSL')
    for (const shader of gl.getAttachedShaders(program) ?? []) gl.detachShader(program, shader)
    if (gpu) state = feedback(gpu, program)
    const xy = gl.getAttribLocation(program, 'xy'),
      props = gl.getAttribLocation(program, 'properties')
    const location = (name: string) => gl.getUniformLocation(program, name)
    const rect = location('rect'),
      paint = location('paint'),
      glow = location('glow'),
      variation = location('variation')
    const paper = location('paper'),
      accent = location('accent')
    function rgb(uniform: WebGLUniformLocation | null, hex: string) {
      const value = parseInt(hex.slice(1), 16)
      gl.uniform3f(uniform, (value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255)
    }
    let allocated = 0
    return {
      destroy,
      state,
      draw(
        cloud: Cloud,
        viewport: { width: number; height: number },
        sim: ParticleSimulation | undefined,
        left: number,
        top: number,
        alpha: number,
        low: boolean,
        f: Field,
        dt: number,
        time: number,
        scale: number,
      ) {
        gl.useProgram(program)
        gl.disable(gl.DEPTH_TEST)
        const dpr = gl.drawingBufferWidth / viewport.width
        const size = Math.max(cfg.size, Math.min(2.4, cloud.spacing * 1.22))
        gl.uniform4f(rect, left, top, viewport.width, viewport.height)
        gl.uniform4f(
          paint,
          size * dpr,
          1 + cfg.glowRadius * (low ? 0.27 : 0.68),
          alpha * cfg.opacity,
          cfg.softness,
        )
        gl.uniform1f(glow, low ? cfg.glow * 0.56 : cfg.glow)
        gl.uniform1f(variation, cfg.variation)
        rgb(paper, cfg.color)
        rgb(accent, cfg.accent)
        if (state) state.draw(f, dt, time, scale)
        else if (sim) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
          if (allocated < sim.vertices.byteLength) {
            allocated = sim.vertices.byteLength
            gl.bufferData(gl.ARRAY_BUFFER, allocated, gl.DYNAMIC_DRAW)
          }
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, sim.vertices.subarray(0, sim.visible * floats))
          gl.enableVertexAttribArray(xy)
          gl.enableVertexAttribArray(props)
          gl.vertexAttribPointer(xy, 4, gl.FLOAT, false, floats * 4, 0)
          gl.vertexAttribPointer(props, 4, gl.FLOAT, false, floats * 4, 16)
          gl.drawArrays(gl.POINTS, 0, sim.visible)
          gl.disableVertexAttribArray(xy)
          gl.disableVertexAttribArray(props)
        }
        gl.enable(gl.DEPTH_TEST)
      },
    }
  } catch (error) {
    destroy()
    throw error
  }
}
