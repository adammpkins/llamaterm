// The living scene: seven sheets of waves with a glass llama between them.
// Numbers and wave shapes are in stage.ts, shaders in shaders.ts.
import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  RedFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { EYE_LEFT, EYE_RIGHT, MOUTH, MUZZLE, OUTLINE } from './llama-outline'
import { depthField, readPoints, slab } from './llama-geometry'
import {
  BLUR_FRAGMENT,
  FULL_VERTEX,
  HEAD,
  LLAMA_FRAGMENT,
  LLAMA_VERTEX,
  SHEET_FRAGMENT,
  SHEET_VERTEX,
  SKY_FRAGMENT,
} from './shaders'
import {
  bob,
  CAMERA_DISTANCE,
  CUTOUT,
  LIGHT_ORCHID,
  LLAMA_AFTER,
  PLUM,
  RIM,
  ripple,
  type Ripple,
  SHEETS,
  travel,
  type Rgb,
  type StageLayout,
} from './stage'

export interface SceneHandle {
  /** Lay the stage out again and size the canvas. */
  resize(layout: StageLayout): void
  /** Move on by so many seconds and draw. */
  step(seconds: number): void
  /** Pointer in hero pixels, y down, or null when it is gone. */
  point(at: { x: number; y: number } | null): void
  /** Part of the hero that has scrolled away, 0..1. */
  scroll(part: number): void
  /** True if the llama was hit; it answers. */
  poke(x: number, y: number): boolean
  /** Give up some quality. False when there is nothing left to give. */
  lower(): boolean
  /** Back to the best quality: giving it up did not help. */
  full(): void
  /** For tests and measurements. */
  state(): SceneState
  /** For tests: close the eyes now. */
  blink(): void
  dispose(): void
}

export interface SceneState {
  time: number
  /** Where each sheet's pattern stands on screen, folded into its period; back to front, pixels. */
  shifts: number[]
  periods: number[]
  blink: number
  turn: number
  quality: number
  ripples: Ripple[]
}

const QUALITY = [
  { ratio: 2, blur: 4, shadows: true },
  { ratio: 1.5, blur: 4, shadows: true },
  { ratio: 1.25, blur: 4, shadows: true },
  { ratio: 1, blur: 5, shadows: true },
  { ratio: 1, blur: 8, shadows: false },
]
// The llama's rounded edge, in pixels of the cut-out. It is deeper than wide, so
// it opens and closes as the llama turns.
const BEVEL = 11
const RISE = 30
const MARGIN = 120
const TURN = (6 * Math.PI) / 180
const EASE_IN_SECONDS = 1.4

const vector = ([r, g, b]: Rgb) => new Vector3(r / 255, g / 255, b / 255)
/** Frame-rate independent easing towards a value. */
const ease = (from: number, to: number, seconds: number, halfLife: number) =>
  to + (from - to) * 2 ** (-seconds / halfLife)
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}
const between = (low: number, high: number) => low + Math.random() * (high - low)

export function createScene(canvas: HTMLCanvasElement, first: StageLayout): SceneHandle {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setClearColor(0, 0)
  renderer.autoClear = false

  let layout = first
  let quality = 0
  let time = 0
  let life = 0

  // One set of values shared by every shader.
  const shared = {
    camera: { value: new Vector3() },
    rest: { value: new Vector2() },
    calm: { value: new Vector2() },
    glow: { value: new Vector2() },
    light: { value: 1 },
    unit: { value: 1 },
    /** 1 while the picture behind the frosted sheets is drawn: alpha is then the llama. */
    mask: { value: 0 },
    swell: { value: new Vector4(0, 0, 200, 1) },
    ripples: { value: [new Vector4(0, 0, 0, 90), new Vector4(0, 0, 0, 90)] },
    pixels: { value: new Vector3() },
    near: { value: null as unknown },
    far: { value: null as unknown },
    sky: { value: new Vector4() },
    reach: { value: new Vector4() },
  }
  const waves = SHEETS.map(() => ({ shape: new Vector4(), place: new Vector3() }))
  const wave = (index: number) => ({ value: waves[index] })

  const scene = new Scene()
  const camera = new PerspectiveCamera()
  // The projection is built by hand, so that the plane of the llama never distorts.
  camera.matrixAutoUpdate = false

  const materials: ShaderMaterial[] = []
  const geometries: BufferGeometry[] = []

  // --- sheets
  const llamaPlace = new Vector4()
  const noNeck = new Vector4(0, 0, 0, 0)
  const strips = SHEETS.map((sheet, index) => {
    const material = new ShaderMaterial({
      uniforms: {
        ...shared,
        wave: wave(index),
        front: wave(Math.min(index + 1, SHEETS.length - 1)),
        llama: { value: index === LLAMA_AFTER - 1 ? llamaPlace : noNeck },
        depth: { value: sheet.thickness },
        edgeLit: { value: vector(sheet.edge) },
        lit: { value: vector(sheet.lit) },
        dim: { value: vector(sheet.dim) },
        rim: { value: vector(RIM) },
        low: { value: vector(sheet.glass?.low ?? sheet.lit) },
        neck: { value: sheet.glass?.neck ?? 0 },
        shadow: { value: index === SHEETS.length - 1 ? 0 : Math.min(0.36, 0.16 + index * 0.08) },
      },
      defines: { SHADOWS: 1, ...(sheet.glass && { GLASS: 1 }) },
      vertexShader: HEAD + SHEET_VERTEX,
      fragmentShader: HEAD + SHEET_FRAGMENT,
    })
    const mesh = new Mesh(new BufferGeometry(), material)
    mesh.frustumCulled = false
    // Near sheets first: what they hide is then never shaded.
    mesh.renderOrder = -index * 2
    materials.push(material)
    scene.add(mesh)
    return mesh
  })

  function cutStrip() {
    const columns = Math.ceil((layout.width + MARGIN * 2) / 7)
    const position: number[] = []
    const part: number[] = []
    const index: number[] = []
    for (let i = 0; i <= columns; i++) {
      const x = -MARGIN + ((layout.width + MARGIN * 2) * i) / columns
      for (const p of [[0, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1]]) {
        position.push(x, 0, 0)
        part.push(...p)
      }
      if (i === columns) break
      const a = i * 4
      const b = a + 4
      index.push(a, b, b + 1, a, b + 1, a + 1, a + 2, b + 2, b + 3, a + 2, b + 3, a + 3)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
    geometry.setAttribute('part', new Float32BufferAttribute(part, 3))
    geometry.setIndex(index)
    strips[0].geometry.dispose()
    for (const strip of strips) strip.geometry = geometry
  }

  // --- llama
  const face = { flatten: { value: 0 }, blink: { value: 0 }, sweep: { value: -400 }, ear: { value: new Vector4(1, 0, 118, 590) } }
  const outline = readPoints(OUTLINE)
  const inside = new DataTexture(depthField(outline, 108, 180), 108, 180, RedFormat)
  inside.minFilter = inside.magFilter = LinearFilter
  inside.unpackAlignment = 1
  inside.needsUpdate = true
  const paint = (color: Rgb, inlay: number) => {
    const material = new ShaderMaterial({
      uniforms: {
        ...shared,
        ...face,
        front: wave(LLAMA_AFTER),
        base: { value: vector(color) },
        plum: { value: vector(PLUM) },
        inside: { value: inside },
        inlay: { value: inlay },
      },
      defines: { SHADOWS: 1 },
      vertexShader: HEAD + LLAMA_VERTEX,
      fragmentShader: HEAD + LLAMA_FRAGMENT,
    })
    materials.push(material)
    return material
  }
  const llama = new Group()
  const plum = paint(PLUM, 0)
  const orchid = paint(LIGHT_ORCHID, 1)
  const body = slab({ outline, bevel: BEVEL, rise: RISE, side: 84, z: 0 })
  geometries.push(body)
  llama.add(new Mesh(body, plum))
  for (const [shape, hole] of [[EYE_LEFT], [EYE_RIGHT], [MUZZLE, MOUTH]]) {
    const geometry = slab({ outline: readPoints(shape), hole: hole ? readPoints(hole) : undefined, bevel: 4, rise: 2.4, side: 1, z: RISE + 0.3 })
    geometries.push(geometry)
    llama.add(new Mesh(geometry, orchid))
  }
  for (const mesh of llama.children) {
    mesh.frustumCulled = false
    mesh.renderOrder = -LLAMA_AFTER * 2 + 1
  }
  scene.add(llama)

  // --- what the frosted sheets look through: a small, blurred picture of the back
  const quad = new Mesh(new PlaneGeometry(2, 2), undefined as unknown as ShaderMaterial)
  quad.frustumCulled = false
  const quadScene = new Scene()
  quadScene.add(quad)
  const skyMaterial = new ShaderMaterial({
    uniforms: shared,
    vertexShader: FULL_VERTEX,
    fragmentShader: 'precision highp float;' + SKY_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  })
  const blurMaterial = new ShaderMaterial({
    uniforms: { map: { value: null as unknown }, direction: { value: new Vector2() } },
    vertexShader: FULL_VERTEX,
    fragmentShader: BLUR_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  })
  materials.push(skyMaterial, blurMaterial)
  // The back of the stage; a little blurred; and dissolved, at half the size.
  const back = new WebGLRenderTarget(1, 1, { generateMipmaps: false })
  const flat = { generateMipmaps: false, depthBuffer: false }
  const [near, nearSpare, far, farSpare] = [0, 0, 0, 0].map(() => new WebGLRenderTarget(1, 1, flat))
  const targets = [back, near, nearSpare, far, farSpare]
  shared.near.value = near.texture
  shared.far.value = far.texture

  const pass = (target: WebGLRenderTarget | null, material: ShaderMaterial) => {
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(quadScene, camera)
  }

  /** One round of a gaussian, sideways and then up; its width in pixels of `to`. */
  const blur = (from: WebGLRenderTarget, to: WebGLRenderTarget, between: WebGLRenderTarget, step: number) => {
    const { map, direction } = blurMaterial.uniforms
    map.value = from.texture
    direction.value.set(step / to.width, 0)
    pass(between, blurMaterial)
    map.value = between.texture
    direction.value.set(0, step / to.height)
    pass(to, blurMaterial)
  }

  // --- movement
  const pointer = { on: 0, wantOn: 0, x: 0, y: 0, wantX: 0, wantY: 0, swellX: 0 }
  const scrolled = { now: 0, want: 0 }
  const rings: { x: number; age: number }[] = []
  let nextBlink = between(4, 8)
  let blinkAge = Infinity
  let flick = { age: Infinity, side: 1 }
  let sweepAge = -3
  let sweepLength = between(8, 12)

  function place() {
    const { llama: spot, camera: eye, scale, stage } = layout
    SHEETS.forEach((sheet, i) => {
      const { shape, place } = waves[i]
      shape.set(sheet.amplitude * scale, (2 * Math.PI) / (sheet.period * scale), ...sheet.phase)
      place.set(sheet.crest * stage + bob(sheet, layout, time), travel(sheet, layout, time), sheet.z)
    })

    // The camera follows the pointer a little; alone, it drifts very slowly. All
    // of this is zero at time zero, where the scene takes over from the still.
    const drift = 1 - pointer.on * 0.7
    const px = pointer.on * pointer.x + drift * 0.32 * Math.sin(time * 0.13)
    const py = pointer.on * pointer.y + drift * 0.25 * Math.sin(time * 0.097)
    const x = eye.x + px * 150 * scale
    const y = eye.y + py * 70 * scale - scrolled.now * 300 * scale
    const near = 400
    const far = 3200
    const k = near / CAMERA_DISTANCE
    camera.projectionMatrix.makePerspective(-x * k, (layout.width - x) * k, (layout.height - y) * k, -y * k, near, far)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.matrix.makeTranslation(x, y, CAMERA_DISTANCE)
    camera.matrixWorldNeedsUpdate = true
    shared.camera.value.set(x, y, CAMERA_DISTANCE)

    const ride = Math.sin(time * 0.72)
    llama.position.set(spot.x, spot.base + 3.2 * scale * ride - scrolled.now * 10, 0)
    llama.rotation.set(
      -pointer.on * pointer.y * TURN * 0.3,
      pointer.on * pointer.x * TURN + (1 - pointer.on) * 0.02 * Math.sin(time * 0.31),
      0.011 * Math.sin(time * 0.53),
    )
    llama.scale.setScalar(spot.scale)
    face.flatten.value = spot.scale / CAMERA_DISTANCE
    llamaPlace.set(spot.x, spot.base, spot.scale, 0.3)
  }

  function react(seconds: number) {
    pointer.on = ease(pointer.on, pointer.wantOn, seconds, 0.45)
    pointer.x = ease(pointer.x, pointer.wantX, seconds, 0.28)
    pointer.y = ease(pointer.y, pointer.wantY, seconds, 0.28)
    scrolled.now = ease(scrolled.now, scrolled.want, seconds, 0.06)
    const at = layout.camera.x + pointer.x * layout.width * 0.5
    pointer.swellX = ease(pointer.swellX, at, seconds, 0.2)
    shared.swell.value.set(pointer.swellX, pointer.on * 15 * layout.scale, 190 * layout.scale, 1)

    blinkAge += seconds
    if (life > nextBlink) {
      blinkAge = 0
      nextBlink = life + between(6, 14)
    }
    // The lid drops, rests a moment, and takes its time to come up again.
    face.blink.value = blinkAge < 0.42 ? smooth(blinkAge / 0.24) : 1 - smooth((blinkAge - 0.42) / 0.8)

    flick.age += seconds
    face.ear.value.set(flick.side, flick.age < 0.9 ? 0.16 * Math.exp(-flick.age * 4.2) * Math.sin(flick.age * 17) : 0, 118, 590)

    sweepAge += seconds
    if (sweepAge > sweepLength) {
      sweepAge = 0
      sweepLength = between(8, 12)
    }
    face.sweep.value = -500 + smooth(sweepAge / 6) * 1900

    shared.ripples.value.forEach((value, i) => {
      const ring = rings[i]
      if (ring) ring.age += seconds
      const now = ring && ripple(ring.x, ring.age, layout.scale)
      value.set(now?.x ?? 0, now?.radius ?? 0, now?.height ?? 0, now?.width ?? 90)
    })
    while (rings.length && !ripple(0, rings[0].age, 1)) rings.shift()
  }

  function draw() {
    place()
    // The back of the stage, small, for the frosted sheets.
    strips.forEach((strip, i) => (strip.visible = i < LLAMA_AFTER))
    shared.mask.value = 1
    renderer.setRenderTarget(back)
    renderer.clear()
    pass(back, skyMaterial)
    renderer.render(scene, camera)
    shared.mask.value = 0
    blur(back, near, nearSpare, 0.8)
    blur(near, far, farSpare, 1)
    blur(far, far, farSpare, 1)
    blur(far, far, farSpare, 1)
    for (const strip of strips) strip.visible = true
    renderer.setRenderTarget(null)
    renderer.clear()
    pass(null, skyMaterial)
    renderer.render(scene, camera)
  }

  const shaded = new Set(materials.filter((material) => 'SHADOWS' in material.defines))
  function size() {
    const level = QUALITY[quality]
    const ratio = Math.min(window.devicePixelRatio, level.ratio)
    renderer.setPixelRatio(ratio)
    renderer.setSize(layout.width, layout.height, false)
    targets.forEach((target, i) => {
      const part = i < 3 ? level.blur : level.blur * 2
      target.setSize(Math.ceil(layout.width / part), Math.ceil(layout.height / part))
    })
    shared.pixels.value.set(ratio, canvas.width, canvas.height)
    for (const material of materials) {
      if (!shaded.has(material) || 'SHADOWS' in material.defines === level.shadows) continue
      if (level.shadows) material.defines.SHADOWS = 1
      else delete material.defines.SHADOWS
      material.needsUpdate = true
    }
  }

  const handle: SceneHandle = {
    resize(next) {
      const cut = next.width !== layout.width || !strips[0].geometry.index
      layout = next
      shared.rest.value.set(layout.camera.x, layout.camera.y)
      shared.calm.value.set(...layout.calm)
      shared.glow.value.set(layout.glow.x, layout.glow.spread)
      shared.unit.value = layout.scale
      if (cut) cutStrip()
      const { sky, glow } = layout
      shared.sky.value.set(sky.horizon, sky.top, sky.up, layout.height)
      shared.reach.value.set(glow.x, sky.left, sky.right, layout.width)
      size()
      draw()
    },
    step(seconds) {
      life += seconds
      // The first moments speed up gently, so the still picture seems to wake.
      const t = Math.min(1, life / EASE_IN_SECONDS)
      time += seconds * smooth(t)
      react(seconds)
      draw()
    },
    point(at) {
      pointer.wantOn = at ? 1 : 0
      if (!at) return
      if (pointer.on < 0.02) pointer.swellX = at.x
      pointer.wantX = Math.max(-1.2, Math.min(1.2, (at.x - layout.camera.x) / (layout.width * 0.5)))
      pointer.wantY = Math.max(-1, Math.min(1, (layout.height - at.y - layout.camera.y) / (layout.stage * 0.5)))
    },
    scroll(part) {
      scrolled.want = part
    },
    poke(x, y) {
      const { llama: spot } = layout
      const px = (x - spot.x) / spot.scale
      const py = (layout.height - y - spot.base) / spot.scale
      let inside = false
      outline.forEach((a, i) => {
        const b = outline[(i + 1) % outline.length]
        if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside
      })
      if (!inside || py < 0 || py > CUTOUT.height) return false
      handle.blink()
      flick = { age: 0, side: px < 0 ? -1 : 1 }
      // Quick clicks don't pile up, and none cuts off a swell that is still going.
      if (rings.length < shared.ripples.value.length && !rings.some((ring) => ring.age < 1)) rings.push({ x: spot.x, age: 0 })
      return true
    },
    blink() {
      blinkAge = 0
      nextBlink = life + between(6, 14)
    },
    lower() {
      // Skip steps that would change nothing on this screen.
      const before = Math.min(window.devicePixelRatio, QUALITY[quality].ratio)
      while (quality < QUALITY.length - 1) {
        quality++
        const level = QUALITY[quality]
        if (Math.min(window.devicePixelRatio, level.ratio) < before || level.blur !== QUALITY[quality - 1].blur) {
          size()
          return true
        }
      }
      return false
    },
    full() {
      quality = 0
      size()
    },
    state: () => ({
      time,
      shifts: waves.map((item) => item.place.y),
      periods: SHEETS.map((sheet) => sheet.period * layout.scale),
      blink: face.blink.value,
      turn: llama.rotation.y,
      quality,
      ripples: shared.ripples.value.map(({ x, y, z, w }) => ({ x, radius: y, height: z, width: w })),
    }),
    dispose() {
      strips[0].geometry.dispose()
      inside.dispose()
      for (const geometry of geometries) geometry.dispose()
      for (const material of materials) material.dispose()
      quad.geometry.dispose()
      for (const target of targets) target.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
  handle.resize(first)
  return handle
}
