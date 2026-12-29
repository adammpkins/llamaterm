/** Whether three.js could run at all; how well is for scene/pace.ts to measure. */
export function hasWebGL() {
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}

// Whether pages are drawn by a real graphics card; for the footer's water, which is
// smoother in 2D without one: measured, 60 even frames a second against 46. Remote desktops, virtual machines
// and browsers with hardware acceleration switched off also offer WebGL, but draw it
// on the processor, which is slower than not using it.
const SOFTWARE = /basic render|swiftshader|llvmpipe|softpipe|warp|software/i

let known: boolean | undefined
export function hasGpu() {
  if (known !== undefined) return known
  const gl = document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true })
  if (!gl) return (known = false)
  const names = gl.getExtension('WEBGL_debug_renderer_info')
  known = !SOFTWARE.test(String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return known
}
