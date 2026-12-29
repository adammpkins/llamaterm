// Paints the footer's water and the letters in it. Slow things only look smooth if
// their edges move by small fractions of a pixel. A 2D canvas smooths edges in
// quarters of one, so WebGL draws them here, with the exact share of each pixel.
// Without a graphics card a 2D canvas does it, calmer: each letter is moved as one
// finished picture, which is even too, but does not bend with the tide.
import { hasGpu } from '@/lib/gpu'
import { drawGlyph, EM, TIDE, type Glyph, type LetterPose } from '@/lib/lids'
import { heightAt, WATER, waterSize, type Row } from './water'

export interface Box { width: number; height: number; ratio: number; size: number }
export interface Painter {
  /** Milliseconds that a frame should last at least; 0 keeps up with the screen. */
  pace: number
  colors(rows: string[], rim: string): void
  draw(box: Box, seconds: number, letters: LetterPose[]): void
  dispose(): void
}

export function createPainter(canvas: HTMLCanvasElement): Painter | undefined {
  const gl = hasGpu() && canvas.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power' })
  if (gl) return withWebGL(canvas, gl)
  const context = canvas.getContext('2d', { willReadFrequently: true })
  return context ? with2D(context) : undefined
}

const SHADOW = [12, 6, 22]
const COLUMNS = 24
/** Pixels between points of a crest. */
const STEP = 4
/** How much of a crest's surroundings is shaded pixel by pixel. */
const ABOVE = 30
const BELOW = 3

const WATER_VERTEX = `
  precision highp float;
  attribute vec2 at;        // x, and 1 above the crest, 0 below it, -1 at the bottom
  uniform vec2 room;
  uniform float crest;
  uniform vec3 length3, height3, phase3; // the row's waves, already moved
  varying float away;
  void main() {
    float y = crest + dot(height3, cos(at.x * length3 + phase3));
    away = at.y > 0.5 ? ${ABOVE.toFixed(1)} : -${BELOW.toFixed(1)};
    float up = at.y < -0.5 ? -2.0 : y + away;
    if (at.y < -0.5) away = -1000.0;
    gl_Position = vec4(at.x / room.x * 2.0 - 1.0, up / room.y * 2.0 - 1.0, 0.0, 1.0);
  }`
const WATER_FRAGMENT = `
  precision highp float;
  uniform float ratio;
  uniform vec3 fill;
  uniform vec4 rim;
  varying float away; // pixels above the crest
  void main() {
    // What stands behind the row gets a soft shadow.
    float a = 0.4 / (1.0 + exp((away - 4.0) / 5.0));
    vec4 color = vec4(vec3(${SHADOW.map((value) => (value / 255).toFixed(4)).join(', ')}) * a, a);
    float body = clamp(0.5 - away * ratio, 0.0, 1.0);
    color = vec4(fill, 1.0) * body + color * (1.0 - body);
    float line = rim.a * clamp((0.625 - abs(away)) * ratio + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(rim.rgb, 1.0) * line + color * (1.0 - line);
  }`
const LETTER_VERTEX = `
  precision highp float;
  attribute vec2 at;    // 0..1 over the letter's picture, y up
  uniform vec2 room;
  uniform vec4 frame;   // the picture's left, bottom, width, height in em, from the foot's middle
  uniform vec4 foot;    // x, y, size of an em, tilt
  uniform vec3 tide;    // height in em, radians per em, phase at the foot's middle
  varying vec2 uv;
  void main() {
    uv = vec2(at.x, 1.0 - at.y);
    vec2 p = frame.xy + at * frame.zw;
    p.y += tide.x * sin(p.x * tide.y + tide.z);
    float c = cos(foot.w), s = sin(foot.w);
    p = foot.xy + foot.z * vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    gl_Position = vec4(p / room * 2.0 - 1.0, 0.0, 1.0);
  }`
const LETTER_FRAGMENT = `
  precision mediump float;
  uniform sampler2D picture;
  varying vec2 uv;
  void main() { gl_FragColor = texture2D(picture, uv); }`

// Letters are painted once, at twice the size they are seen at, and again only when
// their lids move. The picture reaches a little beyond the letter; units of the font.
const MARGIN = 160
const [LOW, HIGH] = [-240, 1760]
const frame = (glyph: Glyph) => ({ left: -glyph.width / 2 - MARGIN, width: glyph.width + 2 * MARGIN, height: HIGH - LOW })
interface Picture { canvas: HTMLCanvasElement; lids: number; scale: number }

function createPictures() {
  const pictures = new Map<Glyph, Picture>()
  /** The letter's picture, and whether it was painted just now. */
  return ({ glyph, lids }: LetterPose, scale: number) => {
    let known = pictures.get(glyph)
    if (known && known.scale === scale && (known.lids === lids || !glyph.layers.some((layer) => layer.lids))) return { canvas: known.canvas, fresh: false }
    if (!known) pictures.set(glyph, (known = { canvas: document.createElement('canvas'), lids, scale }))
    Object.assign(known, { lids, scale })
    const { canvas } = known
    const { width, height } = frame(glyph)
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    const [w, h] = [Math.ceil(width * scale), Math.ceil(height * scale)]
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h })
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, w, h)
    context.setTransform(w / width, 0, 0, -h / height, 0, 0)
    context.translate(MARGIN, -HIGH)
    drawGlyph(context, glyph, { lids, tide: 0, turn: 0 })
    return { canvas, fresh: true }
  }
}

function withWebGL(canvas: HTMLCanvasElement, gl: WebGLRenderingContext): Painter {
  const program = (vertex: string, fragment: string, names: string[]) => {
    const it = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(it, shader)
    }
    gl.bindAttribLocation(it, 0, 'at')
    gl.linkProgram(it)
    return { it, at: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(it, name)])) }
  }
  const water = program(WATER_VERTEX, WATER_FRAGMENT, ['room', 'crest', 'length3', 'height3', 'phase3', 'ratio', 'fill', 'rim'])
  const letter = program(LETTER_VERTEX, LETTER_FRAGMENT, ['room', 'frame', 'foot', 'tide'])
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.enableVertexAttribArray(0)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)

  const strip = (points: number[]) => {
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
    return { buffer, count: points.length / 2 }
  }
  const show = ({ buffer, count }: ReturnType<typeof strip>) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, count)
  }
  const grid = strip(Array.from({ length: COLUMNS + 1 }, (_, i) => [i / COLUMNS, 0, i / COLUMNS, 1]).flat())
  let edge: ReturnType<typeof strip> | undefined
  let deep: ReturnType<typeof strip> | undefined
  let cut = 0

  const paint = createPictures()
  const textures = new Map<Glyph, WebGLTexture>()
  function bind(pose: LetterPose, scale: number) {
    const { canvas: picture, fresh } = paint(pose, scale)
    let texture = textures.get(pose.glyph)
    const known = !!texture
    if (!texture) textures.set(pose.glyph, (texture = gl.createTexture()))
    gl.bindTexture(gl.TEXTURE_2D, texture)
    if (known && !fresh) return
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  }

  let fills: number[][] = []
  let rim = [0, 0, 0, 0]
  const brush = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  /** Any CSS colour as numbers from 0 to 1. */
  const read = (color: string) => {
    brush.clearRect(0, 0, 1, 1)
    brush.fillStyle = color
    brush.fillRect(0, 0, 1, 1)
    return [...brush.getImageData(0, 0, 1, 1).data].map((value) => value / 255)
  }

  function row({ crest, waves }: Row, i: number, box: Box, seconds: number) {
    const size = waterSize(box.width)
    const at = water.at
    gl.uniform1f(at.crest, crest)
    const lengths = waves.map(({ length }) => (2 * Math.PI) / (length * size))
    gl.uniform3fv(at.length3, lengths)
    gl.uniform3fv(at.height3, waves.map(({ height }) => height * size))
    // Folded here, in double precision: after an hour a float would stutter.
    gl.uniform3fv(at.phase3, waves.map(({ length, speed, phase }) => (phase - (2 * Math.PI * speed * seconds) / length) % (2 * Math.PI)))
    gl.uniform3fv(at.fill, fills[i].slice(0, 3))
    show(edge!)
    show(deep!)
  }

  return {
    pace: 0,
    colors(rows, line) {
      fills = rows.map(read)
      rim = read(line)
    },
    draw(box, seconds, letters) {
      if (gl.isContextLost()) return
      if (cut !== box.width) {
        cut = box.width
        const xs = Array.from({ length: Math.ceil(box.width / STEP) + 1 }, (_, i) => i * STEP)
        for (const old of [edge, deep]) if (old) gl.deleteBuffer(old.buffer)
        edge = strip(xs.flatMap((x) => [x, 1, x, 0]))
        deep = strip(xs.flatMap((x) => [x, 0, x, -1]))
      }
      // The canvas has whole pixels; its box may end in the middle of one.
      const [w, h] = [canvas.width / box.ratio, canvas.height / box.ratio]
      const lift = h - box.height
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      WATER.forEach((item, i) => {
        gl.useProgram(water.it)
        gl.uniform2f(water.at.room, w, h)
        gl.uniform1f(water.at.ratio, box.ratio)
        gl.uniform4fv(water.at.rim, rim)
        row({ ...item, crest: item.crest + lift }, i, box, seconds)
        if (i > 0 || !letters.length) return
        gl.useProgram(letter.it)
        gl.uniform2f(letter.at.room, w, h)
        for (const pose of letters) {
          const { glyph } = pose
          bind(pose, (2 * box.ratio * box.size) / EM)
          const { left, width, height } = frame(glyph)
          gl.uniform4f(letter.at.frame, left / EM, LOW / EM, width / EM, height / EM)
          gl.uniform4f(letter.at.foot, pose.x, pose.y + lift, box.size, pose.tilt)
          const wave = (2 * Math.PI * EM) / TIDE.length
          gl.uniform3f(letter.at.tide, (pose.tide * TIDE.height) / EM, wave, ((glyph.x + glyph.width / 2) / EM) * wave - pose.turn)
          show(grid)
        }
      })
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

function with2D(context: CanvasRenderingContext2D): Painter {
  let fills: string[] = []
  let rim = ''
  const paint = createPictures()
  // The shadow in thin layers: a blur would cost far more.
  const layers = [20, 14, 10, 7, 4.5, 2.5, 1]

  function row(item: Row, fill: string, { width, height }: Box, seconds: number) {
    const size = waterSize(width)
    const ys: number[] = []
    for (let x = -STEP; x <= width + STEP; x += STEP) ys.push(height - heightAt(item, x, seconds, size))
    const line = (up: number) => ys.forEach((y, i) => context.lineTo((i - 1) * STEP, y - up))
    context.fillStyle = `rgb(${SHADOW.join(' ')} / 0.045)`
    for (const up of layers) {
      context.beginPath()
      line(up)
      for (let i = ys.length - 1; i >= 0; i--) context.lineTo((i - 1) * STEP, ys[i] + 2)
      context.fill()
    }
    context.beginPath()
    line(0)
    context.lineTo(width + STEP, height + 2)
    context.lineTo(-STEP, height + 2)
    context.fillStyle = fill
    context.fill()
    context.beginPath()
    line(0)
    context.strokeStyle = rim
    context.lineWidth = 1.25
    context.stroke()
  }

  return {
    pace: 1000 / 60,
    colors(rows, line) {
      fills = rows
      rim = line
    },
    draw(box, seconds, letters) {
      context.setTransform(box.ratio, 0, 0, box.ratio, 0, 0)
      context.clearRect(0, 0, box.width + 1, box.height + 1)
      WATER.forEach((item, i) => {
        row(item, fills[i], box, seconds)
        if (i > 0) return
        for (const pose of letters) {
          context.save()
          context.translate(pose.x, box.height - pose.y)
          context.rotate(-pose.tilt)
          const unit = box.size / EM
          const { left, width, height } = frame(pose.glyph)
          context.drawImage(paint(pose, 2 * box.ratio * unit).canvas, left * unit, -HIGH * unit, width * unit, height * unit)
          context.restore()
        }
      })
    },
    dispose() {},
  }
}
