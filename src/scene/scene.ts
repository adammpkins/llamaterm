// Placeholder scene: a few ridge silhouettes and a soft haze, coloured from the
// tokens. A style change replaces the body of createScene.
import {
  Color,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  MeshBasicMaterial,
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

const RIDGES = [
  { base: 0.34, height: 0.07, waves: 1.3, phase: 0.6, drift: 3 },
  { base: 0.26, height: 0.08, waves: 1.0, phase: 2.4, drift: 5 },
  { base: 0.17, height: 0.075, waves: 1.6, phase: 4.1, drift: 7 },
  { base: 0.08, height: 0.06, waves: 1.1, phase: 5.5, drift: 9 },
]

export function createScene(canvas: HTMLCanvasElement): SceneHandle {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO))

  const styles = getComputedStyle(document.documentElement)
  const token = (name: string) => new Color(styles.getPropertyValue(name).trim())

  const scene = new Scene()
  const camera = new OrthographicCamera(0, 1, 1, 0, -10, 10)

  const ridges = RIDGES.map((ridge, index) => {
    const material = new MeshBasicMaterial({ color: token(`--scene-ridge-${index + 1}`) })
    const mesh = new Mesh(new ShapeGeometry(new Shape()), material)
    mesh.position.z = index
    scene.add(mesh)
    return { ...ridge, mesh }
  })

  const hazeMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { color: { value: token('--scene-haze') }, time: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 color;
      uniform float time;
      varying vec2 vUv;
      void main() {
        float band = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
        float drift = 0.6 + 0.25 * sin(vUv.x * 7.0 + time * 0.05) + 0.15 * sin(vUv.x * 17.0 - time * 0.08);
        gl_FragColor = vec4(color, band * drift * 0.16);
        #include <colorspace_fragment>
      }`,
  })
  const haze = new Mesh(new PlaneGeometry(1, 1), hazeMaterial)
  haze.position.z = 1.5
  scene.add(haze)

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
      }
      haze.scale.set(width * 1.2, height * 0.3, 1)
      haze.position.set(width / 2, height * 0.3, 1.5)
    },
    render(time, pointerX, pointerY) {
      ridges.forEach((ridge, index) => {
        const depth = (index + 1) / ridges.length
        ridge.mesh.position.x = Math.sin(time * 0.02 + index) * ridge.drift * 4 - pointerX * PARALLAX_PX * depth
        ridge.mesh.position.y = pointerY * PARALLAX_PX * 0.5 * depth
      })
      hazeMaterial.uniforms.time.value = time
      renderer.render(scene, camera)
    },
    dispose() {
      for (const ridge of ridges) {
        ridge.mesh.geometry.dispose()
        ridge.mesh.material.dispose()
      }
      haze.geometry.dispose()
      hazeMaterial.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
