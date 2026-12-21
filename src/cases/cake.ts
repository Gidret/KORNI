// Adapted from Gidret/SweetShop, frontend/src/components/three/hero-cake-3d.js.
// Keep the original procedural geometry. Split the tiers without changing their pivots.
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import * as THREE from 'three'
export const CAKE_PRESETS = {
  berry: {
    label: 'Клубничный мусс',
    tier1: 0xf4ecd6,
    tier2: 0xc8e6cd,
    tier3: 0xefd4d4,
    glaze: 0xefd4d4,
    accent: 0xff3d8b,
  },
  lilac: {
    label: 'Лаванда и черника',
    tier1: 0xf4ecd6,
    tier2: 0xc5b0f4,
    tier3: 0xefd4d4,
    glaze: 0xc5b0f4,
    accent: 0x1f1d3d,
  },
  pistachio: {
    label: 'Фисташка и лайм',
    tier1: 0xf4ecd6,
    tier2: 0xdceeb1,
    tier3: 0xc8e6cd,
    glaze: 0xdceeb1,
    accent: 0xff3d8b,
  },
  coral: {
    label: 'Персик и малина',
    tier1: 0xf4ecd6,
    tier2: 0xf3c9b6,
    tier3: 0xefd4d4,
    glaze: 0xf3c9b6,
    accent: 0xff3d8b,
  },
}

function addBeadRing(
  parent: THREE.Group,
  radius: number,
  yPos: number,
  count: number,
  beadRadius: number,
  material: THREE.Material,
) {
  const geo = new THREE.SphereGeometry(beadRadius, 18, 18)
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2
    const bead = new THREE.Mesh(geo, material)
    bead.position.set(Math.cos(angle) * radius, yPos, Math.sin(angle) * radius)
    bead.scale.set(1, 0.85, 1)
    bead.castShadow = true
    parent.add(bead)
  }
}

function addDripRing(
  parent: THREE.Group,
  radius: number,
  topY: number,
  count: number,
  material: THREE.Material,
) {
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.045, 16, 64), material)
  rim.rotation.x = Math.PI / 2
  rim.position.y = topY
  rim.castShadow = true
  parent.add(rim)

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.08
    const dripLen = 0.14 + ((i * 7) % 5) * 0.045
    const dripGeo = new THREE.CapsuleGeometry(0.036, dripLen, 8, 14)
    const drip = new THREE.Mesh(dripGeo, material)
    drip.position.set(
      Math.cos(angle) * (radius + 0.01),
      topY - dripLen * 0.55,
      Math.sin(angle) * (radius + 0.01),
    )
    drip.castShadow = true
    parent.add(drip)
  }
}

function addMacaron(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  colorHex: number,
  creamHex = 0xffffff,
) {
  const macaron = new THREE.Group()
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.35,
    clearcoat: 0.35,
  })
  const creamMat = new THREE.MeshPhysicalMaterial({
    color: creamHex,
    roughness: 0.4,
  })

  const shellGeo = new THREE.CylinderGeometry(0.16, 0.17, 0.06, 28)
  const bottomShell = new THREE.Mesh(shellGeo, shellMat)
  bottomShell.position.y = -0.04
  const filling = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.035, 28), creamMat)
  const topShell = new THREE.Mesh(shellGeo, shellMat)
  topShell.position.y = 0.04

  bottomShell.castShadow = true
  topShell.castShadow = true
  macaron.add(bottomShell, filling, topShell)

  macaron.position.set(x, y, z)
  macaron.rotation.set(0.22, rotY, -0.15)
  parent.add(macaron)
}

function addCandle(parent: THREE.Group, x: number, y: number, z: number, stripeColorHex: number) {
  const candleGroup = new THREE.Group()
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.44, 20),
    new THREE.MeshPhysicalMaterial({
      color: stripeColorHex,
      roughness: 0.28,
      clearcoat: 0.6,
    }),
  )
  body.position.y = 0.22
  body.castShadow = true
  candleGroup.add(body)

  const wick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8),
    new THREE.MeshStandardMaterial({ color: 0x111111 }),
  )
  wick.position.y = 0.46
  candleGroup.add(wick)

  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.034, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffd166 }),
  )
  flame.scale.set(0.75, 1.55, 0.75)
  flame.position.y = 0.53
  flame.userData.phase = x * 5 + z * 3

  candleGroup.add(flame)

  candleGroup.position.set(x, y, z)
  parent.add(candleGroup)
}

export function cake(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50)
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const rig = new THREE.Group(),
    base = new THREE.Group(),
    middle = new THREE.Group(),
    top = new THREE.Group()
  rig.add(base, middle, top)
  const tilt = new THREE.Group()
  tilt.add(rig)
  scene.add(tilt)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.72
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.38
  room.dispose()
  pmrem.dispose()
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 64),
    new THREE.ShadowMaterial({ opacity: 0.14 }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -1.32
  shadow.receiveShadow = true
  rig.add(shadow)
  const palette = CAKE_PRESETS.berry,
    glazeColor = palette.glaze
  const standMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  })

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.82, 0.12, 64), standMat)
  plate.position.y = -0.92
  plate.castShadow = true
  plate.receiveShadow = true
  base.add(plate)

  const standRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.03, 16, 64),
    new THREE.MeshStandardMaterial({ color: 0xe6e6e6, roughness: 0.35 }),
  )
  standRim.rotation.x = Math.PI / 2
  standRim.position.y = -0.86
  base.add(standRim)

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 0.34, 48), standMat)
  stem.position.y = -1.14
  stem.castShadow = true
  base.add(stem)

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.96, 0.07, 48), standMat)
  foot.position.y = -1.29
  foot.castShadow = true
  foot.receiveShadow = true
  base.add(foot)

  const tier1Mat = new THREE.MeshPhysicalMaterial({
    color: palette.tier1,
    roughness: 0.58,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xffffff),
  })
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.5, 0.86, 64), tier1Mat)
  tier1.position.y = -0.43
  tier1.castShadow = true
  tier1.receiveShadow = true
  base.add(tier1)

  const pearlCreamMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.32,
    clearcoat: 0.4,
  })
  addBeadRing(base, 1.5, -0.82, 32, 0.065, pearlCreamMat)

  const middleTierMaterial = new THREE.MeshPhysicalMaterial({
    color: palette.tier2,
    roughness: 0.38,
    clearcoat: 0.55,
    clearcoatRoughness: 0.16,
  })
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.14, 0.72, 64), middleTierMaterial)
  tier2.position.y = 0.36
  tier2.castShadow = true
  tier2.receiveShadow = true
  middle.add(tier2)
  addBeadRing(middle, 1.14, 0.03, 24, 0.055, pearlCreamMat)

  const icingMaterial = new THREE.MeshPhysicalMaterial({
    color: glazeColor,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  })
  const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.58, 64), icingMaterial)
  tier3.position.y = 1.01
  tier3.castShadow = true
  tier3.receiveShadow = true
  top.add(tier3)

  const crownCap = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.08, 64), icingMaterial)
  crownCap.position.y = 1.3
  crownCap.castShadow = true
  top.add(crownCap)
  addDripRing(top, 0.77, 1.29, 14, icingMaterial)

  const berryMat = new THREE.MeshPhysicalMaterial({
    color: palette.accent,
    roughness: 0.22,
    clearcoat: 0.85,
  })
  const blueberryMat = new THREE.MeshPhysicalMaterial({
    color: 0x1f1d3d,
    roughness: 0.28,
    clearcoat: 0.75,
  })

  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 24, 24),
      i % 2 === 0 ? berryMat : blueberryMat,
    )
    b.position.set(Math.cos(angle) * 0.5, 1.39, Math.sin(angle) * 0.5)
    b.castShadow = true
    top.add(b)
  }

  addMacaron(base, 1.26, 0.1, 0.35, 0.4, 0xc5b0f4)
  addMacaron(base, -1.24, 0.1, -0.32, -0.6, 0xdceeb1)
  addMacaron(middle, 0.28, 0.81, -0.92, 0.9, 0xf3c9b6)

  const sprinkleColors = [0xdceeb1, 0xc5b0f4, 0xc8e6cd, 0xff3d8b, 0xf4ecd6]
  const sprinkleGeo = new THREE.CapsuleGeometry(0.015, 0.055, 4, 8)
  for (let i = 0; i < 24; i++) {
    const r = 0.14 + ((i * 19) % 52) * 0.01
    const a = i * 2.39996
    const sp = new THREE.Mesh(
      sprinkleGeo,
      new THREE.MeshStandardMaterial({
        color: sprinkleColors[i % sprinkleColors.length],
        roughness: 0.3,
      }),
    )
    sp.position.set(Math.cos(a) * r, 1.345, Math.sin(a) * r)
    sp.rotation.set(Math.PI / 2, a, (i % 4) * 0.5)
    top.add(sp)
  }

  addCandle(top, -0.18, 1.32, 0.06, 0xc5b0f4)
  addCandle(top, 0.04, 1.32, -0.14, 0xdceeb1)
  addCandle(top, 0.18, 1.32, 0.12, 0xf3c9b6)

  const candleLight = new THREE.PointLight(0xffdfb0, 0.65, 3.5)
  candleLight.position.set(0, 1.95, 0)

  top.add(candleLight)
  const key = new THREE.DirectionalLight(0xfffaf4, 1.85)
  key.position.set(4.5, 7.5, 4.5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.bias = -0.0005
  Object.assign(key.shadow.camera, { near: 1, far: 20, left: -4, right: 4, top: 4, bottom: -4 })
  key.shadow.camera.updateProjectionMatrix()
  const rim = new THREE.DirectionalLight(0xc5b0f4, 0.75)
  rim.position.set(-4.5, 3.2, -3.5)
  const fill = new THREE.DirectionalLight(0xefd4d4, 0.6)
  fill.position.set(3.5, 1.5, -4)
  scene.add(key, rim, fill, new THREE.HemisphereLight(0xffffff, 0xf4ecd6, 0.95))
  const flames: THREE.Object3D[] = []
  top.traverse((o) => {
    if (typeof o.userData.phase === 'number') flames.push(o)
  })
  function paint(
    angle: number,
    split: number,
    flavor: number,
    pitch: number,
    x: number,
    z: number,
    time: number,
  ) {
    tilt.rotation.set(x, 0, z)
    for (const flame of flames) {
      const f = 1 + Math.sin(time * 9 + flame.userData.phase) * 0.09
      flame.scale.set(0.75 * f, 1.55 * f, 0.75 * f)
    }
    const p = Object.values(CAKE_PRESETS)[flavor]
    middleTierMaterial.color.setHex(p.tier2)
    icingMaterial.color.setHex(p.glaze)
    berryMat.color.setHex(p.accent)
    rig.rotation.y = angle
    middle.position.y = 0.42 * split
    top.position.y = 0.86 * split
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    if (!width || !height) return
    camera.aspect = width / height
    const distance = Math.max(6.52 + split * 1.4, 6.2 / camera.aspect)
    const center = 0.21 + split * 0.43
    camera.position.set(0, center + distance * Math.sin(pitch), distance * Math.cos(pitch))
    camera.lookAt(0, center, 0)
    camera.updateProjectionMatrix()
    const scale = Math.min(2, devicePixelRatio)
    if (canvas.width !== Math.floor(width * scale) || canvas.height !== Math.floor(height * scale)) {
      renderer.setPixelRatio(scale)
      renderer.setSize(width, height, false)
    }
    renderer.render(scene, camera)
  }
  return {
    paint,
    dispose() {
      const materials = new Set<THREE.Material>(),
        geometries = new Set<THREE.BufferGeometry>()
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          geometries.add(o.geometry)
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m)
        }
      })
      materials.forEach((m) => m.dispose())
      geometries.forEach((g) => g.dispose())
      environment.dispose()
      key.shadow.dispose()
      renderer.dispose()
    },
  }
}
