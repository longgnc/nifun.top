// Probe the actual canvas, without creating a second WebGL context or
// importing Three.js on machines that can only use a CPU rasterizer.
export function gardenContext(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) return { gl: null, soft: true };
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const driver = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL || gl.RENDERER);
  return {
    gl,
    soft: /swiftshader|llvmpipe|software rasterizer|microsoft basic render|softpipe/i.test(driver),
  };
}
