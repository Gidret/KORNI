import type { HeroParticleText } from '../graphics/particles/HeroParticleText'
import type { Cloud } from '../graphics/particles/SVGSampler'

// Development only. Sample the GPU state without running a second simulation.
// Never wait for an in-flight buffer on the animation thread.
export class ParticleProbe {
  private gl?: WebGL2RenderingContext
  private staging?: WebGLBuffer
  private pending?: WebGLSync
  private next = 0
  private snapshot?: { cloud: Cloud; motion: Float32Array; active: Uint32Array; size: number }
  destroy() {
    if (this.gl && !this.gl.isContextLost()) {
      if (this.pending) this.gl.deleteSync(this.pending)
      if (this.staging) this.gl.deleteBuffer(this.staging)
    }
    this.staging = this.pending = this.gl = this.snapshot = undefined
  }
  sample(hero: HeroParticleText, now: number, vectors: boolean) {
    const state = hero.diagnosticBuffer,
      cloud = hero.cloud
    if (!state || !cloud) {
      if (this.gl) this.destroy()
      return hero.simulation
    }
    const { gl, buffer, count } = state
    if (!this.snapshot || this.snapshot.cloud !== cloud) {
      this.destroy()
      this.gl = gl
      this.staging = gl.createBuffer() ?? undefined
      if (!this.staging) return
      this.snapshot = {
        cloud,
        motion: new Float32Array(count * 6),
        active: new Uint32Array(count),
        size: 0,
      }
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, this.staging)
      gl.bufferData(gl.COPY_WRITE_BUFFER, count * 24, gl.STREAM_READ)
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null)
      this.next = 0
    }
    const data = this.snapshot
    if (this.pending) {
      const result = gl.clientWaitSync(this.pending, 0, 0)
      if (result === gl.TIMEOUT_EXPIRED) return data
      gl.deleteSync(this.pending)
      this.pending = undefined
      if (result === gl.WAIT_FAILED) return data
      gl.bindBuffer(gl.COPY_READ_BUFFER, this.staging!)
      gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, data.motion)
      gl.bindBuffer(gl.COPY_READ_BUFFER, null)
      data.size = 0
      for (let i = 0; i < count; i++) {
        const k = i * 6
        if (data.motion[k] || data.motion[k + 1] || data.motion[k + 2]) data.active[data.size++] = i
      }
    }
    if (now >= this.next) {
      gl.bindBuffer(gl.COPY_READ_BUFFER, buffer)
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, this.staging!)
      gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, count * 24)
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null)
      gl.bindBuffer(gl.COPY_READ_BUFFER, null)
      this.pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) ?? undefined
      this.next = now + (vectors ? 55 : 400)
    }
    return data
  }
}
