// Dusk Glass: layered dunes under drifting haze, coloured from the tokens. The
// sky is the CSS page background, so the canvas is transparent above the dunes.
import {
  Color,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  WebGLRenderer,
} from 'three'

export interface SceneHandle {
  /** time in seconds, pointer offsets in -1..1 */
  render(time: number, pointerX: number, pointerY: number): void
  resize(width: number, height: number): void
  dispose(): void
}

const MAX_PIXEL_RATIO = 1.5
const PARALLAX_PX = 6
// Extra width so drifting never uncovers a ridge end.
const OVERSCAN = 0.3

// base and height are fractions of the viewport; drift is in pixels.
const RIDGES = [
  { base: 0.29, height: 0.09, waves: 1.1, phase: 0.6, drift: 10 },
  { base: 0.21, height: 0.11, waves: 0.8, phase: 2.6, drift: 14 },
  { base: 0.13, height: 0.1, waves: 1.3, phase: 4.3, drift: 18 },
  { base: 0.055, height: 0.075, waves: 0.9, phase: 5.6, drift: 22 },
]

// Two bands of haze, each lying between a pair of dunes.
const HAZE = [
  { z: 0.5, y: 0.3, height: 0.2, speed: 0.006, strength: 0.34 },
  { z: 2.5, y: 0.13, height: 0.13, speed: -0.009, strength: 0.16 },
]

const VERTEX = `
  varying vec2 vUv;
  varying vec3 vPosition;
  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`

// Lit along the top, settling into shadow lower down.
const RIDGE_FRAGMENT = `
  uniform vec3 color;
  uniform float crest;
  varying vec3 vPosition;
  void main() {
    float light = smoothstep(crest * 0.25, crest * 1.05, vPosition.y);
    gl_FragColor = vec4(color * mix(0.68, 1.12, light), 1.0);
    #include <colorspace_fragment>
  }`

const HAZE_FRAGMENT = `
  uniform vec3 color;
  uniform float shift;
  uniform float strength;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    vec2 p = vec2(vUv.x * 4.0 + shift, vUv.y * 3.0);
    float cloud = noise(p) * 0.65 + noise(p * 2.3) * 0.35;
    float band = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
    gl_FragColor = vec4(color, band * smoothstep(0.2, 0.8, cloud) * strength);
    #include <colorspace_fragment>
  }`

export function createScene(canvas: HTMLCanvasElement): SceneHandle {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO))

  const styles = getComputedStyle(document.documentElement)
  const token = (name: string) => new Color(styles.getPropertyValue(name).trim())

  const scene = new Scene()
  const camera = new OrthographicCamera(0, 1, 1, 0, -10, 10)

  const ridges = RIDGES.map((ridge, index) => {
    const material = new ShaderMaterial({
      uniforms: { color: { value: token(`--scene-ridge-${index + 1}`) }, crest: { value: 1 } },
      vertexShader: VERTEX,
      fragmentShader: RIDGE_FRAGMENT,
    })
    const mesh = new Mesh(new ShapeGeometry(new Shape()), material)
    mesh.position.z = index
    scene.add(mesh)
    return { ...ridge, mesh, material }
  })

  const hazeColor = token('--scene-haze')
  const hazes = HAZE.map((band) => {
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { color: { value: hazeColor }, shift: { value: 0 }, strength: { value: band.strength } },
      vertexShader: VERTEX,
      fragmentShader: HAZE_FRAGMENT,
    })
    const mesh = new Mesh(new PlaneGeometry(1, 1), material)
    mesh.position.z = band.z
    scene.add(mesh)
    return { ...band, mesh, material }
  })

  let width = 1
  let height = 1

  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth
      height = nextHeight
      renderer.setSize(width, height, false)
      camera.right = width
      camera.top = height
      camera.updateProjectionMatrix()

      const span = width * (1 + OVERSCAN * 2)
      for (const ridge of ridges) {
        const shape = new Shape()
        shape.moveTo(-width * OVERSCAN, -20)
        for (let step = 0; step <= 96; step++) {
          const x = -width * OVERSCAN + (span * step) / 96
          const angle = (x / Math.max(width, 900)) * Math.PI * 2 * ridge.waves + ridge.phase
          const wave = Math.sin(angle) * 0.7 + Math.sin(angle * 2.3 + 1.7) * 0.3
          shape.lineTo(x, height * (ridge.base + ridge.height * wave * 0.5))
        }
        shape.lineTo(width * (1 + OVERSCAN), -20)
        ridge.mesh.geometry.dispose()
        ridge.mesh.geometry = new ShapeGeometry(shape)
        ridge.material.uniforms.crest.value = height * (ridge.base + ridge.height * 0.5)
      }
      for (const haze of hazes) {
        haze.mesh.scale.set(width * 1.2, height * haze.height, 1)
        haze.mesh.position.set(width / 2, height * haze.y, haze.z)
      }
    },
    render(time, pointerX, pointerY) {
      ridges.forEach((ridge, index) => {
        const depth = (index + 1) / ridges.length
        ridge.mesh.position.x = Math.sin(time * 0.02 + index) * ridge.drift - pointerX * PARALLAX_PX * depth
        ridge.mesh.position.y = pointerY * PARALLAX_PX * 0.5 * depth
      })
      for (const haze of hazes) haze.material.uniforms.shift.value = time * haze.speed * 4
      renderer.render(scene, camera)
    },
    dispose() {
      for (const { mesh, material } of [...ridges, ...hazes]) {
        mesh.geometry.dispose()
        material.dispose()
      }
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
