// Colours are written as they appear on screen (sRGB), so they equal the CSS.

import { FIELD, REACH } from './llama-geometry'
import { CALM, CAMERA_DISTANCE, CUTOUT, DEEP, DUSK, FROST_DEPTH, NECK, NIGHT, type Rgb } from './stage'

const COMMON = `
  precision highp float;
  uniform vec3 camera;      // where the camera is now
  uniform vec2 rest;        // where it stands at rest
  uniform vec2 calm;        // where the waves go from calm to full swing
  uniform vec2 glow;        // middle of the dusk light, and how far it reaches
  uniform float light;      // 0..1
  uniform float unit;       // pixels per pixel of the 1440 x 900 stage
  uniform float mask;       // 1 while the picture behind the frosted sheets is drawn
  uniform vec4 swell;       // x, height, width of the swell under the pointer; unit scale
  uniform vec4 ripples[2];  // x, radius, height, width
  const float D = CAMERA_DISTANCE;

  struct Wave { vec4 shape; vec3 place; }; // amplitude, frequency, phases; middle height, shift, z

  float packet(float d) { return exp(-d * d) * cos(1.6 * d); }
  // The ripples must match rippleLift() in stage.ts.
  float lift(float x, float z) {
    float near = 0.55 + (z + 660.0) / 1100.0;
    float rise = swell.y * exp(-pow((x - swell.x) / swell.z, 2.0));
    for (int i = 0; i < 2; i++) {
      // One to each side; where they part they add up without a crease.
      vec4 r = ripples[i];
      rise += r.z * (packet((x - r.x - r.y) / r.w) + packet((x - r.x + r.y) / r.w));
    }
    return rise * near;
  }
  // Must match waveHeight() in stage.ts.
  float height(Wave w, float x) {
    float a = w.shape.y * (x - rest.x - w.place.y);
    return w.place.x + w.shape.x * mix(CALM, 1.0, smoothstep(calm.x, calm.y, x)) * (0.58 * cos(2.0 * a + w.shape.z) + 0.34 * cos(3.0 * a + w.shape.w) + 0.13 * cos(5.0 * a - w.shape.z)) + lift(x, w.place.z);
  }
  float slope(Wave w, float x) { return (height(w, x + 2.0) - height(w, x - 2.0)) / 4.0; }

  // A point behind a sheet, seen from the camera, in that sheet's own pixels.
  vec2 onto(vec3 p, float z) {
    vec2 q = camera.xy + (p.xy - camera.xy) * (D - z) / (D - p.z);
    return rest + (q - rest) * D / (D - z);
  }
  // Soft shadow that a sheet throws on what stands behind it.
  float shadeFrom(Wave w, vec3 p, float reach) {
    vec2 q = onto(p, w.place.z);
    float away = max(0.0, q.y - height(w, q.x));
    return exp(-away / reach) * 0.62 + exp(-away / (reach * 0.28)) * 0.38;
  }
  float litAt(float x) { return exp(-pow((x - glow.x) / glow.y, 2.0)) * mix(0.55, 1.0, light); }
  // How far an upper edge turns to the light. Must match facing() in stage.ts.
  float facing(float x, float s) { return smoothstep(-0.07, 0.13, 0.02 - s * tanh((glow.x - x) / (260.0 * unit))); }
  // Between night and light a colour stays violet; it must match shade() in stage.ts.
  vec3 shade(vec3 dim, vec3 lit, float l) { return mix(dim, lit, l) + l * (1.0 - l) * vec3(0.05, -0.20, 0.26); }
  float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453) - 0.5; }
`

const vec3 = (color: Rgb) => `vec3(${color.map((value) => (value / 255).toFixed(4)).join(', ')})`
const list = (name: string, colors: Rgb[]) => `const vec3 ${name}[${colors.length}] = vec3[](${colors.map(vec3).join(', ')});\n`
export const HEAD =
  COMMON.replace('CAMERA_DISTANCE', CAMERA_DISTANCE.toFixed(1)).replace('CALM', CALM.toFixed(2)) + list('NECK', NECK)

export const SHEET_VERTEX = `
  uniform Wave wave;
  uniform float depth;
  attribute vec3 part; // 1 at the crest, 1 at the back edge, 1 on the upper surface
  varying vec3 vWorld;
  varying vec2 vRest;
  varying vec2 vTop; // 1 on the upper surface, 1 at its far edge
  void main() {
    float x = position.x;
    float y = part.x > 0.5 ? height(wave, x) : -260.0;
    float k = (D - wave.place.z) / D;
    // Thick where the edge turns to the light, nothing where it turns away.
    float d = depth * facing(x, slope(wave, x));
    vRest = vec2(x, y);
    vTop = part.zy;
    vWorld = vec3(rest + (vec2(x, y) - rest) * k, wave.place.z - part.y * d);
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`

export const SHEET_FRAGMENT = `
  uniform Wave wave;
  uniform Wave front;
  uniform vec4 llama;       // x, base, scale, shadow strength
  uniform vec3 lit;
  uniform vec3 dim;
  uniform vec3 edgeLit;
  uniform vec3 rim;
  uniform float shadow;
  uniform float depth;
  varying vec3 vWorld;
  varying vec2 vRest;
  varying vec2 vTop; // 1 on the upper surface, 1 at its far edge
  #ifdef GLASS
    uniform sampler2D near;  // what is behind, a little blurred; alpha is the llama
    uniform sampler2D far;   // the same, dissolved
    uniform vec3 pixels;     // pixel ratio, canvas size
    uniform vec3 low;
    uniform float neck;
  #endif
  void main() {
    float h = height(wave, vRest.x);
    float s = slope(wave, vRest.x);
    float below = (h - vRest.y) / sqrt(1.0 + s * s);
    float l = litAt(vRest.x);
    float turned = facing(vRest.x, s);

    #ifdef GLASS
      float t = below / (${FROST_DEPTH.toFixed(1)} * unit);
      // Thick towards its edge, like the rim of a pane: it bends what is behind.
      float rimmed = exp(-below / (14.0 * unit));
      vec2 bend = vec2(s * 46.0, -26.0 * rimmed) * unit;
      vec2 at = (gl_FragCoord.xy + bend * pixels.x) / pixels.yz;
      // The deeper below the crest, the further behind the glass, the softer.
      vec4 seen = mix(texture2D(near, at), texture2D(far, at), max(smoothstep(-0.08, 0.36, t), step(neck, 0.9)));
      float k = seen.a * neck * (1.0 - 0.4 * smoothstep(0.55, 1.3, t));
      vec3 clear = mix(lit, low, smoothstep(0.0, 1.1, t));
      clear += (seen.rgb - clear) * 0.12 * (1.0 - seen.a);
      float n = clamp(t, 0.0, 0.999) * 4.0;
      vec3 color = mix(clear, mix(NECK[int(n)], NECK[min(4, int(n) + 1)], fract(n)), k);
      color = shade(dim, color, min(1.0, l * 1.05));
      color += l * 0.05 * exp(-below / (30.0 * unit));
    #else
      vec3 color = shade(dim, lit, l);
      color *= 1.0 - 0.12 * smoothstep(0.0, 170.0 * unit, below) * step(0.001, shadow);
    #endif

    #ifdef SHADOWS
      if (shadow > 0.0) {
        float dark = shadow * shadeFrom(front, vWorld, 26.0 * unit);
        if (llama.w > 0.0) {
          // The neck's two sides are straight, so its shadow needs no texture.
          vec2 q = onto(vWorld, 0.0);
          float side = (llama.z * (208.0 - (q.y - llama.y) / llama.z * 0.155));
          float away = max(0.0, abs(q.x - llama.x) - side);
          dark = max(dark, llama.w * exp(-away / (24.0 * unit)));
        }
        color *= 1.0 - dark * vec3(0.85, 1.0, 0.72);
      }
    #endif

    // The upper surface: the sheet's own colour, lit towards its far edge.
    #ifdef GLASS
      vec3 upper = mix(color, edgeLit, 0.85 * l * l * l * vTop.y * vTop.y);
      float hair = 0.05 + 0.40 * (1.0 - turned);
    #else
      vec3 upper = mix(color * (depth > 0.0 ? 0.86 : 1.0), edgeLit, 0.7 * l * l * l * vTop.y);
      float hair = depth > 0.0 ? 0.06 + 0.20 * turned : 0.5;
    #endif

    // A hairline of light along the edge; it lives near the dusk and where the
    // edge turns to it.
    float line = 1.0 - smoothstep(0.5, 1.7, below);
    color = mix(color, rim, line * l * l * hair);
    color = mix(color, upper, step(0.5, vTop.x));
    color += grain(vec2(vRest.x - wave.place.y, vRest.y - h) * 1.4) * 0.010;
    gl_FragColor = vec4(color, 1.0 - mask);
  }`

export const LLAMA_VERTEX = `
  uniform vec4 ear; // side, angle, pivot x, pivot y
  uniform float flatten; // scale / camera distance
  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying vec3 vFlat;
  void main() {
    vec3 p = position;
    vec3 n = normal;
    // One ear, from its root up.
    float w = smoothstep(ear.w, ear.w + 130.0, p.y) * step(0.0, p.x * ear.x) * step(60.0, abs(p.x));
    float a = ear.y * w;
    vec2 d = p.xy - vec2(ear.z * ear.x, ear.w);
    p.xy = vec2(ear.z * ear.x, ear.w) + mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
    // Undo the perspective of the resting camera, so that every ring of the slab
    // and the face on it stand exactly where the logo has them.
    vec2 eye = vec2(0.0, 0.55 * ${CUTOUT.height.toFixed(1)});
    p.xy = eye + (p.xy - eye) * (1.0 - p.z * flatten);
    vLocal = position;
    vFlat = normal;
    vNormalW = normalize(mat3(modelMatrix) * n);
    vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`

export const LLAMA_FRAGMENT = `
  uniform Wave front;
  uniform vec3 base;
  uniform vec3 plum;
  uniform sampler2D inside; // distance to the outline, 1 = REACH units or more
  uniform float inlay;
  uniform float blink;
  uniform float sweep;
  varying vec3 vLocal;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying vec3 vFlat;
  const vec4 FIELD = vec4(${FIELD.map((value) => value.toFixed(1)).join(', ')});
  const float REACH = ${REACH.toFixed(1)};
  const vec2 SUN = vec2(0.90, -0.44); // the horizon, low on the right
  const vec2 SKY = vec2(-0.10, 0.995);

  float depthAt(vec2 p) { return texture2D(inside, (p - FIELD.xy) / FIELD.zw).r * REACH; }

  void main() {
    vec3 n = normalize(vNormalW);
    float edge = 1.0 - clamp(vFlat.z, 0.0, 1.0);
    vec3 color = base;

    if (inlay > 0.5) {
      // Let into the glass: shaded under its upper edge, a breath of light below.
      float rim = smoothstep(0.02, 0.3, edge);
      color *= 1.0 - 0.6 * rim * smoothstep(0.1, 0.6, vFlat.y);
      color = mix(color, vec3(1.0, 0.88, 1.0), 0.5 * rim * smoothstep(0.1, 0.6, -vFlat.y));
      // The straight, heavy lid of the logo comes down and leaves a sliver.
      float lid = mix(482.0, 439.0, blink);
      if (vLocal.y > 420.0 && blink > 0.001) {
        color *= 1.0 - 0.42 * smoothstep(lid - 3.0, lid - 0.5, vLocal.y);
        color = mix(color, plum, smoothstep(-0.8, 0.8, vLocal.y - lid));
      }
    } else {
      // Light enters from the lit side and fades slowly through the body.
      const float S = 26.0;
      vec2 p = vLocal.xy;
      vec2 rise = vec2(depthAt(p - vec2(S, 0.0)) - depthAt(p + vec2(S, 0.0)), depthAt(p - vec2(0.0, S)) - depthAt(p + vec2(0.0, S))) / (2.0 * S);
      float deep = depthAt(p);
      float warm = max(0.0, dot(rise, SUN));
      float cool = max(0.0, dot(rise, SKY));
      float ears = smoothstep(560.0, 700.0, vLocal.y);
      color += vec3(0.62, 0.17, 0.34) * warm * warm * (0.30 * exp(-deep / 40.0) + 0.06 * ears);
      color += vec3(0.26, 0.20, 0.62) * cool * cool * (0.20 + 0.14 * ears) * exp(-deep / 30.0);

      // One polished edge. Its light is thin, the outermost thing on the lit side, and there only where it faces some.
      vec2 out2 = n.xy / max(0.001, length(n.xy));
      float ridge = exp(-pow(max(0.0, n.z - 0.16) / 0.22, 2.0)) * step(0.001, edge) * mix(0.5, 1.0, exp(min(0.0, vLocal.z) / 14.0));
      float sun = pow(max(0.0, dot(out2, SUN)), 2.6);
      float sky = pow(max(0.0, dot(out2, SKY)), 3.0);
      color += vec3(1.0, 0.50, 0.58) * sun * (0.92 * ridge + 0.10 * edge) * light;
      color += vec3(0.60, 0.52, 1.0) * sky * (0.52 * ridge + 0.10 * edge) * light;
      // A slow band of light that wanders along it.
      float along = (vLocal.x * 0.45 + vLocal.y - sweep) / 95.0;
      color += vec3(1.0, 0.84, 0.97) * exp(-along * along) * ridge * (0.16 + 0.5 * max(sun, sky));
    }
    #ifdef SHADOWS
      color *= 1.0 - 0.45 * shadeFrom(front, vWorld, 22.0 * unit) * vec3(0.85, 1.0, 0.72);
    #endif
    gl_FragColor = vec4(color, 1.0);
  }`

export const FULL_VERTEX = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }`

export const SKY_FRAGMENT = `
  uniform vec4 sky;  // horizon, top, reach up, height of the hero
  uniform vec4 reach; // middle of the light, reach to the left and right, width of the hero
  uniform float mask;
  varying vec2 vUv;
  ${list('DUSK', DUSK)}
  // Must match skyAt() in stage.ts.
  void main() {
    vec2 p = vUv * vec2(reach.w, sky.w);
    float at = clamp((p.y - sky.x) / (sky.y - sky.x), 0.0, 1.0) * ${(DUSK.length - 1).toFixed(1)};
    int low = min(${DUSK.length - 2}, int(at));
    vec3 dusk = mix(DUSK[low], DUSK[low + 1], at - float(low));
    float side = abs(p.x - reach.x) / (p.x < reach.x ? reach.y : reach.z);
    float light = exp(-pow(side, 2.2) - pow(max(0.0, p.y - sky.x) / sky.z, 3.0));
    vec3 night = mix(${vec3(NIGHT.bottom)}, ${vec3(NIGHT.top)}, vUv.y);
    vec3 color = mix(mix(night, ${vec3(DEEP)}, smoothstep(0.0, 0.5, light)), dusk, smoothstep(0.1, 0.92, light));
    // One step of noise, so that the slow gradients show no bands.
    color += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 200.0;
    gl_FragColor = vec4(color, 1.0 - mask);
  }`

export const BLUR_FRAGMENT = `
  uniform sampler2D map;
  uniform vec2 direction;
  varying vec2 vUv;
  void main() {
    vec4 sum = texture2D(map, vUv) * 0.1370;
    // Gaussian, two texels per tap through linear filtering.
    sum += (texture2D(map, vUv + direction * 1.46) + texture2D(map, vUv - direction * 1.46)) * 0.2393;
    sum += (texture2D(map, vUv + direction * 3.40) + texture2D(map, vUv - direction * 3.40)) * 0.1394;
    sum += (texture2D(map, vUv + direction * 5.35) + texture2D(map, vUv - direction * 5.35)) * 0.0528;
    gl_FragColor = sum;
  }`
