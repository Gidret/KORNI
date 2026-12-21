import { visual } from '../../config/visual'
import { rendering } from '../../config/rendering'
import { stride, type Mesh } from '../geometry/MeshBuilder'
import type { Camera } from '../camera/Camera'
import vertex from '../shaders/plant.vert.glsl?raw'
import fragment from '../shaders/plant.frag.glsl?raw'

function decimal(n: number) {
  return Number.isInteger(n) ? n + '.0' : String(n)
}
const constants = Object.entries(rendering.projection)
  .map(([key, value]) => '#define ' + key + ' ' + decimal(value) + '\n')
  .join('')
const colors = Object.entries(rendering.material)
  .map(([k, v]) => '#define ' + k + ' vec3(' + v.map(decimal).join(',') + ')\n')
  .join('')

export function createWebGLRenderer(gl: WebGLRenderingContext) {
  const program = gl.createProgram()
  if (!program) throw Error('WebGL: программа недоступна')
  const buffer = gl.createBuffer()
  function destroy() {
    if (!gl.isContextLost()) {
      gl.useProgram(null)
      gl.bindBuffer(gl.ARRAY_BUFFER, null)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    }
  }
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)
    if (!shader) throw Error('WebGL: шейдер недоступен')
    try {
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader) ?? 'Ошибка компиляции GLSL')
      gl.attachShader(program, shader)
    } finally {
      gl.deleteShader(shader)
    }
  }
  try {
    if (!buffer) throw Error('WebGL: буфер недоступен')
    attach(gl.VERTEX_SHADER, constants + vertex)
    attach(gl.FRAGMENT_SHADER, colors + fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program) ?? 'Ошибка линковки GLSL')
    for (const shader of gl.getAttachedShaders(program) ?? []) gl.detachShader(program, shader)
    const attributes = [
      ['pos', 3, 0],
      ['nor', 3, 3],
      ['data', 4, 6],
      ['param', 3, 10],
      ['frame', 4, 13],
      ['surface', 3, 17],
    ] as const
    const layout = attributes.map(([name, size, offset]) => ({
      name,
      location: gl.getAttribLocation(program, name),
      size,
      offset,
    }))
    function bind() {
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      for (const { name, location, size, offset } of layout) {
        if (location < 0) throw Error('WebGL: нет атрибута ' + name)
        gl.enableVertexAttribArray(location)
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4)
      }
    }
    bind()
    function uniform(key: string) {
      const location = gl.getUniformLocation(program, key)
      if (location === null) throw Error('WebGL: нет uniform ' + key)
      return location
    }
    const stage = uniform('stage'),
      camera = uniform('camera'),
      time = uniform('time'),
      aspect = uniform('aspect'),
      mouse = uniform('mouse')
    const selected = uniform('selectedLeaf'),
      previous = uniform('prevLeaf'),
      opening = uniform('opening')
    const view = uniform('view'),
      wind = uniform('wind'),
      touch = uniform('touch'),
      rig = uniform('rig')
    const glass = uniform('glass'),
      optics = uniform('optics'),
      light = uniform('light'),
      energy = uniform('energy'),
      events = uniform('events'),
      emission = uniform('emission')
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    return {
      destroy,
      bind,
      upload(mesh: Mesh) {
        gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW)
        if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL: ошибка загрузки геометрии')
      },
      draw(c: Camera, mesh: Mesh, choice: number, prev: number, fraction: number) {
        gl.viewport(0, 0, c.width, c.height)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.uniform1f(previous, prev)
        gl.uniform1f(opening, fraction)
        gl.uniform1f(stage, c.phase)
        gl.uniform1f(camera, c.position)
        gl.uniform1f(aspect, c.aspect)
        gl.uniform1f(time, c.time)
        gl.uniform1f(selected, choice)
        gl.uniform2f(mouse, c.x, c.y)
        const m = visual.material,
          l = visual.lighting,
          e = visual.energy
        gl.uniform4f(view, c.cos, c.sin, c.zoom, c.pan)
        gl.uniform4f(wind, c.windTime, c.gust, c.bend, c.breath)
        gl.uniform4f(touch, c.touchX, c.touchY, c.touch, c.transfer)
        gl.uniform3f(rig, c.parallax, c.lift, m.internalGlow)
        gl.uniform4f(glass, m.opacity, m.fresnel, m.roughness, m.ior)
        gl.uniform4f(optics, m.absorption, m.refraction, m.transmission, m.distortion)
        gl.uniform4f(light, l.direction, l.intensity, l.rim, m.specular)
        gl.uniform4f(energy, e.speed, e.density, e.brightness, e.trail)
        gl.uniform4f(events, c.flash, c.wave, l.exposure, c.excitement)
        gl.uniform4f(
          emission,
          m.reflection,
          m.emission,
          e.fibers,
          Math.min(visual.geometry.fiberCount, c.fiberLimit),
        )
        let calls = 0
        const margin = rendering.cullMargin
        for (const b of mesh.batches) {
          if (
            b.onset > c.phase + 0.05 ||
            b.low + c.position > 1 + margin ||
            b.high + c.position < -margin
          )
            continue
          calls++
          gl.drawArrays(gl.TRIANGLE_STRIP, b.first, b.count)
        }
        return calls
      },
    }
  } catch (error) {
    destroy()
    throw error
  }
}
