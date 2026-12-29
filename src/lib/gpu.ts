// Whether pages are drawn by a real graphics card. Remote desktops, virtual machines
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
