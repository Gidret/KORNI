import { ParticleProbe } from './ParticleProbe'
import { visual } from '../config/visual'
import { particles, presets } from '../graphics/particles/ParticleConfig'
import type { SceneConfig } from '../config/scenes'
import type { PlantRenderer } from '../graphics/renderer/PlantRenderer'
import css from './panel.css?raw'

type Values = Record<string, string | number | boolean>
const modes = ['auto', 'high', 'medium', 'low']
const ranges: Record<string, number[]> = {
  opacity: [0.15, 1],
  ior: [1, 2.15],
  direction: [-1, 1],
  roughness: [0.01, 0.74],
  trail: [0.02, 0.42],
  stiffness: [20, 230, 1],
  damping: [3, 42],
  root: [0.6, 1.5],
  branch: [0.55, 1.6],
  fiberCount: [1, 5, 1],
  curvature: [0, 0.8],
  detail: [0.46, 1.25],
  zoom: [0.88, 1.12],
  rotation: [-0.22, 0.22],
  focus: [0.4, 2],
  leafOpening: [0.12, 1.8],
  growth: [0.3, 2.5],
  smoothness: [0.5, 2],
  count: [10000, 180000, 1000],
  density: [0.2, 1.8],
  size: [0.7, 2.5],
  seed: [1, 65535, 1],
  radius: [42, 215, 1],
  maxDisplacement: [15, 210, 1],
  mass: [0.48, 2],
  returnSpeed: [0.5, 1.8],
  overshoot: [0, 0.5],
  depthRange: [0, 75, 1],
  softness: [0.1, 0.94],
  maskWidth: [0.15, 0.84],
}
const labels: Record<string, string> = {
  ior: 'IOR',
  opacity: 'Glass opacity',
  direction: 'Light direction',
  specular: 'Specular intensity',
  internalGlow: 'Internal glow',
  trail: 'Trail length',
  fibers: 'Internal fiber intensity',
  root: 'Root thickness',
  branch: 'Branch thickness',
  wind: 'Wind strength',
  breath: 'Breathing amplitude',
  curvature: 'Leaf curvature',
  count: 'Particle count',
  density: 'Particle density',
  seed: 'Random seed',
  radius: 'Cursor radius',
  repulsion: 'Repulsion strength',
  velocity: 'Velocity influence',
  tangent: 'Tangential force',
  glowRadius: 'Glow radius',
  variation: 'Color variation',
  maskWidth: 'Mask transition width',
  softness: 'Edge softness',
  color: 'Particle color',
  accent: 'Accent color',
  size: 'Particle size',
  mode: 'Render mode',
  growth: 'Growth speed',
  smoothness: 'Transition smoothness',
  frequency: 'Wind frequency',
  cursor: 'Cursor influence',
  depth: 'Depth influence',
  glow: 'Glow strength',
}
const caption = (s: string) =>
  labels[s] ?? s[0].toUpperCase() + s.slice(1).replace(/[A-Z]/g, (m) => ' ' + m.toLowerCase())
function el<K extends keyof HTMLElementTagNameMap>(parent: Node, tag: K, text = '') {
  const node = document.createElement(tag)
  node.textContent = text
  parent.appendChild(node)
  return node
}
function action(parent: HTMLElement, name: string, fn: () => void) {
  const button = el(parent, 'button', name)
  button.onclick = fn
  return button
}
function select(parent: HTMLElement, items: string[], fn: (s: string) => void) {
  const input = el(parent, 'select')
  for (const s of items) input.add(new Option(s, s))
  input.onchange = () => fn(input.value)
  return input
}
export class Panel {
  private readonly probe = new ParticleProbe()
  private readonly host = document.createElement('div')
  private readonly root = this.host.attachShadow({ mode: 'open' })
  private readonly overlay = el(this.root, 'canvas')
  // The URL of the SVG mask resolves in the document's tree scope.
  private readonly mask = el(this.host, 'div')
  private readonly title = document.querySelector<HTMLHeadingElement>('h1')!
  private readonly box = el(this.root, 'aside')
  private readonly stats = el(this.box, 'address')
  private readonly flags = {
    showInteractionRadius: false,
    showOriginalPositions: false,
    showVelocityVectors: false,
    showParticleMask: false,
    freezeSimulation: false,
    slowMotion: false,
  }
  private readonly sync: (() => void)[] = []
  private readonly controls: ((v: Record<string, Values>) => void)[] = []
  private readonly source: Record<string, Values> = {}
  private readonly progress = document.createElement('input')
  private last = performance.now()
  private frames = 0
  private timer = 0
  paused = false
  constructor(
    private readonly plant: PlantRenderer,
    list: SceneConfig[],
    go: (id: string) => void,
    signal: AbortSignal,
  ) {
    this.host.dataset.tools = ''
    el(this.root, 'slot')
    document.body.append(this.host)
    el(this.root, 'style', css)
    const toggle = () => {
      this.box.hidden = !this.box.hidden
      if (this.box.hidden) {
        this.overlay.hidden = this.mask.hidden = true
        plant.particleRate = 1
        this.probe.destroy()
      }
    }
    this.box.hidden = !new URLSearchParams(location.search).has('tools')
    this.overlay.hidden = this.mask.hidden = true
    this.host.addEventListener('keydown', (e) => {
      if (e.key !== 'F2') e.stopPropagation()
    })
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'F2') {
          e.preventDefault()
          toggle()
        }
      },
      { signal },
    )
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(this.timer)
        this.probe.destroy()
        this.host.remove()
      },
      { once: true },
    )
    const header = el(this.box, 'header', 'KORNI / LAB')
    const quality = select(header, modes, (s) => {
      visual.quality = s as typeof visual.quality
      plant.rebuild()
    })
    action(header, '×', toggle).setAttribute('aria-label', 'Закрыть панель')
    const nav = el(this.box, 'nav'),
      main = el(this.box, 'main'),
      tree = el(main, 'section'),
      dust = el(main, 'section')
    const tab = (show: boolean) => {
      tree.hidden = show
      dust.hidden = !show
      one.setAttribute('aria-pressed', String(!show))
      two.setAttribute('aria-pressed', String(show))
    }
    const one = action(nav, 'Tree', () => tab(false)),
      two = action(nav, 'Hero Particles', () => tab(true))
    tab(false)
    const group = (parent: HTMLElement, name: string) => {
      const d = el(parent, 'details')
      el(d, 'summary', name)
      return d
    }
    const section = (parent: HTMLElement, title: string, values: Values, keys = Object.keys(values)) => {
      const d = group(parent, caption(title))
      this.source[title] = values
      for (const k of keys) {
        const isDust = values === particles
        const label = el(
          d,
          'label',
          isDust && k === 'opacity'
            ? 'Particle opacity'
            : isDust && k === 'trail'
              ? 'Trail strength'
              : isDust && k === 'glow'
                ? 'Glow intensity'
                : caption(k),
        )
        const v = values[k],
          input = k === 'mode' ? select(label, modes, () => {}) : el(label, 'input'),
          out = el(label, 'output')
        const [min, max, step = 0.01] =
          isDust && k === 'stiffness'
            ? [90, 480, 1]
            : isDust && k === 'trail'
              ? [0, 1.6]
              : (ranges[k] ?? [0, 2])
        if (input instanceof HTMLInputElement) {
          input.type = typeof v === 'boolean' ? 'checkbox' : typeof v === 'string' ? 'color' : 'range'
          input.min = String(min)
          input.max = String(max)
          input.step = String(step)
        }
        const update = () => {
          if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = !!values[k]
          else input.value = String(values[k])
          out.textContent = typeof v === 'number' ? String(values[k]) : ''
        }
        this.sync.push(update)
        update()
        input.oninput = () => {
          values[k] =
            typeof v === 'number'
              ? Number(input.value)
              : typeof v === 'boolean'
                ? (input as HTMLInputElement).checked
                : input.value
          update()
          if (title === 'geometry' || (isDust && ['count', 'seed', 'density', 'mode'].includes(k))) {
            clearTimeout(this.timer)
            this.timer = window.setTimeout(() => {
              if (isDust) plant.hero.resize(plant.quality.level, true)
              else plant.rebuild()
            }, 90)
          }
          plant.refresh()
        }
        this.controls.push((data) => {
          const next = data[title]?.[k]
          if (typeof next !== typeof v) return
          if (typeof next === 'number' && Number.isFinite(next))
            values[k] = Math.min(max, Math.max(min, next))
          if (
            typeof next === 'string' &&
            (k === 'mode' ? modes.includes(next) : /^#[0-9a-f]{6}$/i.test(next))
          )
            values[k] = next
          if (typeof next === 'boolean') values[k] = next
        })
      }
      return d
    }
    for (const [name, settings] of Object.entries(visual)) {
      if (typeof settings !== 'object') continue
      const part = section(tree, name, settings)
      if (name === 'material') part.open = true
      if (name === 'animation') {
        const scenes = select(
          part,
          list.map((s) => s.label),
          (label) => go(list.find((s) => s.label === label)!.id),
        )
        scenes.setAttribute('aria-label', 'Scene')
        const label = el(part, 'label', 'Animation progress')
        const input = this.progress
        label.append(input)
        input.type = 'range'
        input.min = '0'
        input.max = String(list.length - 1)
        input.step = '.001'
        input.oninput = () => scrollTo({ top: +input.value * innerHeight, behavior: 'instant' })
        const pause = action(part, 'Pause', () => {
          this.paused = !this.paused
          pause.textContent = this.paused ? 'Resume' : 'Pause'
        })
      }
    }
    const style = select(dust, Object.keys(presets), (s) => {
      Object.assign(particles, presets[s as keyof typeof presets])
      this.sync.forEach((fn) => fn())
      plant.hero.reset()
    })
    style.value = 'Magnetic Field'
    style.setAttribute('aria-label', 'Particle preset')
    section(dust, 'general', particles, ['enabled', 'count', 'density', 'size', 'seed', 'mode']).open =
      true
    section(dust, 'interaction', particles, [
      'radius',
      'repulsion',
      'tangent',
      'velocity',
      'trail',
      'falloff',
      'maxDisplacement',
    ])
    section(dust, 'particle physics', particles, [
      'stiffness',
      'damping',
      'mass',
      'inertia',
      'turbulence',
      'returnSpeed',
      'depth',
      'overshoot',
    ])
    section(dust, 'appearance', particles, [
      'color',
      'accent',
      'glow',
      'glowRadius',
      'opacity',
      'variation',
      'depthRange',
      'softness',
      'maskWidth',
    ])
    const debug = section(dust, 'debug', this.flags)
    action(debug, 'Reset simulation', () => plant.hero.reset())
    const footer = el(this.box, 'footer')
    this.box.append(this.stats)
    const serialize = () =>
      JSON.stringify(
        { version: 1, quality: visual.quality, preset: style.value, settings: this.source },
        null,
        2,
      )
    const defaults = serialize()
    const load = (raw: string) => {
      try {
        const data = JSON.parse(raw)
        if (data.version !== 1 || !data.settings || !modes.includes(data.quality)) throw Error()
        this.controls.forEach((fn) => fn(data.settings))
        if (Object.hasOwn(presets, data.preset)) style.value = data.preset
        visual.quality = data.quality
        quality.value = data.quality
        this.sync.forEach((fn) => fn())
        plant.hero.resize(plant.quality.level, true)
        plant.rebuild()
        status.textContent = 'Настройки загружены'
      } catch {
        status.textContent = 'Проверьте файл настроек'
      }
    }
    action(footer, 'Reset', () => {
      load(defaults)
      style.value = 'Magnetic Field'
    })
    action(footer, 'Save', () => {
      try {
        localStorage.setItem('kornev.lab', serialize())
        status.textContent = 'Сохранено'
      } catch {
        status.textContent = 'Хранилище недоступно'
      }
    })
    action(footer, 'Load', () => {
      try {
        load(localStorage.getItem('kornev.lab') ?? '')
      } catch {
        status.textContent = 'Хранилище недоступно'
      }
    })
    action(footer, 'Export JSON', () => {
      const a = document.createElement('a')
      a.download = 'korni-glass.json'
      a.href = URL.createObjectURL(new Blob([serialize()], { type: 'application/json' }))
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    })
    const file = el(footer, 'input')
    file.type = 'file'
    file.accept = '.json'
    file.hidden = true
    file.onchange = async () => {
      const f = file.files?.[0]
      if (f && f.size < 100000) load(await f.text())
      file.value = ''
    }
    action(footer, 'Import JSON', () => file.click())
    const status = el(footer, 'small')
  }
  tick(position: number) {
    if (this.box.hidden) return
    const n = performance.now(),
      p = this.plant,
      h = p.hero,
      f = this.flags
    const snapshot = this.probe.sample(h, n, f.showOriginalPositions || f.showVelocityVectors)
    p.particleRate = f.freezeSimulation ? 0 : f.slowMotion ? 0.25 : 1
    this.frames++
    if (n - this.last > 400) {
      const ms = (n - this.last) / this.frames
      this.stats.textContent =
        p.quality.level.toUpperCase() +
        ' · ' +
        (1000 / ms).toFixed(1) +
        ' FPS · ' +
        ms.toFixed(1) +
        ' ms · ' +
        p.vertices +
        ' vertices · ' +
        p.calls +
        ' draws · ' +
        (snapshot?.size ?? 0) +
        ' / ' +
        (h.cloud?.count ?? 0) +
        ' particles'
      this.last = n
      this.frames = 0
    }
    if (this.root.activeElement !== this.progress) this.progress.value = String(position)
    const overlay = this.overlay
    // Показываем фактическую маску SVG с её шлейфом и градиентами.
    const mask = this.mask
    const image = this.title.style.maskImage
    mask.hidden = !f.showParticleMask || !image || position > 0.38
    if (!mask.hidden) {
      const box = this.title.getBoundingClientRect()
      mask.style.setProperty('left', box.left + 'px')
      mask.style.setProperty('top', box.top + 'px')
      mask.style.width = box.width + 'px'
      mask.style.height = box.height + 'px'
      mask.style.maskImage = 'linear-gradient(black,black),' + image
      mask.style.maskComposite = 'subtract'
    }
    overlay.hidden =
      !(f.showInteractionRadius || f.showOriginalPositions || f.showVelocityVectors) || position > 0.38
    if (overlay.hidden) return
    if (overlay.width !== innerWidth || overlay.height !== innerHeight) {
      overlay.width = innerWidth
      overlay.height = innerHeight
    }
    const ctx = overlay.getContext('2d')!
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    ctx.save()
    ctx.translate(h.originX, h.originY)
    const field = h.interaction
    ctx.strokeStyle = '#8ef5ff'
    ctx.fillStyle = '#72ceff44'
    ctx.beginPath()
    ctx.arc(field.x, field.y, field.radius, 0, Math.PI * 2)
    if (f.showInteractionRadius) ctx.stroke()
    const sim = snapshot
    if (sim)
      for (let j = 0; j < sim.size; j += 13) {
        const i = sim.active[j],
          x = sim.cloud.x[i],
          y = sim.cloud.y[i],
          m = sim.motion,
          k = i * 6
        if (f.showOriginalPositions) ctx.fillRect(x, y, 2, 2)
        if (f.showVelocityVectors) {
          ctx.beginPath()
          ctx.moveTo(x + m[k], y + m[k + 1])
          ctx.lineTo(x + m[k] + m[k + 3] * 0.05, y + m[k + 1] + m[k + 4] * 0.05)
          ctx.stroke()
        }
      }
    ctx.restore()
  }
}
