import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// One flock, one instanced draw. Wings bend at the shoulder and the wrist;
// the long primary feathers lag the downstroke. The bill points down local Z.
export function cranes(scene, clock) {
  const parts = [];
  const white = 0xfffae8,
    black = 0x182538;
  function oval(x, y, z, w, h, d, color, roll = 0, yaw = 0) {
    const g = new T.SphereGeometry(1, 10, 7);
    g.scale(w, h, d);
    g.rotateX(roll);
    g.rotateY(yaw);
    g.translate(x, y, z);
    const c = new T.Color(color),
      colors = [];
    for (let j = 0; j < g.attributes.position.count; j++) colors.push(c.r, c.g, c.b);
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  oval(0, 0, 0.01, 0.143, 0.128, 0.412, white);
  oval(0, 0.057, -0.417, 0.061, 0.063, 0.257, black, 0.225);
  oval(0, 0.126, -0.745, 0.046, 0.049, 0.196, white, 0.063);
  oval(0, 0.14, -0.918, 0.06, 0.061, 0.104, black);
  oval(0, 0.183, -0.931, 0.049, 0.029, 0.074, 0xba3428);
  oval(0, 0.136, -1.081, 0.023, 0.017, 0.143, 0xc0a469);
  for (const side of [-1, 1]) {
    oval(0.041 * side, -0.056, 0.659, 0.016, 0.013, 0.442, black, 0.022, 0.026 * side);
    oval(0.082 * side, 0.024, 0.342, 0.069, 0.046, 0.239, white, 0.08, 0.18 * side);
    oval(0.437 * side, 0.03, -0.037, 0.465, 0.044, 0.189, white, 0, 0.093 * side);
    oval(0.899 * side, 0.044, -0.042, 0.427, 0.036, 0.145, white, 0, -0.18 * side);
    for (let j = 0; j < 13; j++) {
      const k = j / 12;
      oval(
        side * (0.206 + 1.021 * k),
        0.031 + 0.014 * k,
        0.174 - 0.065 * k,
        0.071,
        0.019,
        0.21 + 0.038 * k,
        j < 7 ? white : black,
        0,
        (0.21 + 0.58 * k) * side,
      );
    }
  }
  const geo = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.vertexShader =
      "uniform float clock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    float span=abs(position.x);
    float phase=clock*5.6+float(gl_InstanceID)*3.96;
    float activeFlap=.14+.86*smoothstep(-.32,.38,sin(clock*.69+float(gl_InstanceID)*.77));
    float up=.105+.73*sin(phase)*activeFlap;
    float outboard=.123+.81*sin(phase-.82-.34*position.z)*activeFlap;
    vec2 arm=vec2(min(.59,max(0.,span-.13)),max(0.,span-.72));
    transformed.y+=dot(arm,sin(vec2(up,outboard)));
    transformed.x+=sign(position.x)*dot(arm,cos(vec2(up,outboard))-1.);
   `,
      );
  };
  const flock = new T.InstancedMesh(geo, mat, 11);
  flock.frustumCulled = false;
  flock.layers.set(1);
  scene.add(flock);
  const bird = new T.Object3D();
  return (t) => {
    for (let i = 0; i < flock.count; i++) {
      const rank = i % 6;
      const theta = t * (i < 6 ? 0.104 : -0.083) + 0.61 + (i >= 6 ? 2.19 : 0) - rank * 0.059;
      const dir = i < 6 ? 1 : -1;
      const spread = rank * (i % 2 ? 1 : -1);
      const w = 40 + 0.98 * spread;
      const d = 24 + spread * 1.37;
      bird.position.set(
        -50 + w * Math.sin(theta),
        (i < 6 ? 53 : 72) +
          1.76 * Math.sin(theta * 2) +
          0.49 * Math.cos(t * 1.52 + i) +
          rank * 0.38,
        -157 + d * Math.cos(theta),
      );
      bird.rotation.set(
        0.036 * Math.cos(theta * 2),
        Math.atan2(-dir * w * Math.cos(theta), dir * d * Math.sin(theta)),
        dir * -0.144,
        "YXZ",
      );
      bird.scale.setScalar(1.04 + 0.18 * Math.sin(i * 6.9));
      bird.updateMatrix();
      flock.setMatrixAt(i, bird.matrix);
    }
    flock.instanceMatrix.needsUpdate = true;
  };
}
