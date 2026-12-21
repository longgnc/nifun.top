import * as T from "three";
import { random } from "./grove.js";
const { sin, cos, PI } = Math;
export function cascades(scene, time, put, spires, field) {
  const rand = random(847);
  // Curved sheets start upstream of each lip, accelerate over it, then fan out.
  const sheet = new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: 0x0d2b38 });
  sheet.onBeforeCompile = (s) => {
    s.uniforms.flow = time;
    s.uniforms.field = { value: field };
    s.vertexShader =
      "varying vec2 stream;uniform float flow;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
  stream=uv;
  float t=uv.y;
  transformed.z+=smoothstep(.31,.62,t)*(.13*sin(t*41.+uv.x*6.-flow*11.)+.14*cos(t*16.-flow*6.+uv.x));
  `,
      );
    s.fragmentShader =
      "varying vec2 stream;uniform float flow;uniform sampler2D field;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
  float t=stream.y;
  float timeOfFall=t-.225*flow;
  vec2 u=vec2(stream.x*.13,timeOfFall*.78);
  vec3 warp=texture2D(field,u*vec2(.42,1.25)).rgb;
  vec3 sheetA=texture2D(field,u*vec2(.82,.63)+warp.rg*.024).rgb;
  vec3 sheetB=texture2D(field,u*vec2(2.1,2.7)+vec2(.063*warp.r,-.17*flow)).rgb;
  float spray=smoothstep(.70,1.,t+.12*(sheetA.r-.5));
  float froth=smoothstep(.47,.71,sheetA.r*.59+sheetB.r*.24+sheetA.g*.25+sheetB.g*.12);
  float lace=smoothstep(.52,.72,sheetB.r*.43+sheetA.g*.31+sheetB.g*.44);
  float lip=smoothstep(.13,.45,t);
  vec3 deep=mix(vec3(.012,.27,.31),vec3(.19,.54,.63),lip);
  float white=clamp(.18*lip+.53*froth+.42*lace+.73*spray+.17*warp.r,0.,1.);
  diffuseColor.rgb=mix(deep,vec3(.91,1.,1.),white);
  `,
      );
  };
  // Air entrained at each plunge pool. Offset and fade the spray in view space
  // so the pool stays visible through the mist, including from overhead.
  const foam = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    color: 0xe5ffff,
  });
  foam.onBeforeCompile = (s) => {
    s.uniforms.flow = time;
    s.uniforms.field = { value: field };
    s.vertexShader =
      "uniform float flow;varying vec3 sprayUV;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `
    float seed=instanceMatrix[3].x*11.7+instanceMatrix[3].z;
    float age=fract(flow*(.29+.13*sin(seed))+seed);
    sprayUV=vec3(uv,age);
    vec4 mvPosition=modelViewMatrix*vec4(instanceMatrix[3].xyz+vec3(sin(seed)*age*1.7,age*instanceMatrix[1].y,age*2.9),1.);
    mvPosition.xy+=position.xy*instanceMatrix[0].x*(.75+age);
    gl_Position=projectionMatrix*mvPosition;`,
      );
    s.fragmentShader =
      "varying vec3 sprayUV;uniform float flow;uniform sampler2D field;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
    vec2 uvS=sprayUV.xy;
    float a=sprayUV.z;
    vec3 n=texture2D(field,uvS*.29+vec2(a*.031,-a*.073)).rgb;
    float radial=length(uvS-.5);
    diffuseColor.a*=smoothstep(.0,.19,a)*(1.-smoothstep(.28,1.,a))*(1.-smoothstep(.13,.5,radial))*
      smoothstep(.19,.7,.49*n.r+.54*n.g+.22*n.b);`,
      );
  };
  const bubbles = new T.InstancedMesh(new T.PlaneGeometry(1, 1), foam, 230);
  bubbles.userData = { reflect: false, range: 295 };
  scene.add(bubbles);
  const o = new T.Object3D(),
    drops = [],
    coords = [],
    uv = [],
    indices = [];
  let index = 0;
  function fall(x, y, z, bottom, w, run) {
    const base = coords.length / 3;
    for (let j = 0; j <= 32; j++) {
      const t = j / 32;
      for (let i = 0; i <= 48; i++) {
        const f = i / 48 - 0.5;
        const ax = x + w * f * (1 + t * t * 0.19 + 0.022 * sin(t * 8 + x));
        const az =
          z +
          run * (t + 0.19 * sin(t * PI)) +
          1.06 * sin(12 * f + z) +
          0.31 * sin(34 * f + t * 6) +
          0.23 * cos(65 * f) -
          0.052 * f * f;
        coords.push(
          ax,
          y + (bottom - y) * Math.max(0, (t - 0.31) / 0.69) ** 1.6 + 0.15 * sin(f * 19 + t * 4),
          az,
        );
        uv.push(f * w * 0.64, t);
        const k = base + j * 49 + i;
        if (i && j) indices.push(k - 50, k - 49, k, k - 50, k, k - 1);
      }
    }
    for (let i = 0; i < w * 3.6; i++) {
      o.position.set(x + (rand() - 0.5) * w * 1.22, bottom + rand() * 0.38, z + run + rand() * 3.3);
      o.scale.set(3.1 + rand() * 3.4, 1.52 + rand() * 5.15, 1);
      o.updateMatrix();
      bubbles.setMatrixAt(index++, o.matrix);
    }
    for (let j = 0; j < 340; j++)
      drops.push(x + (rand() - 0.5) * w * 1.16, bottom + 1, z + run + rand() * 3);
  }
  fall(-51, 78.5, -247, 40.7, 14, 25);
  fall(-43, 78.1, -245, 40.7, 1.8, 22);
  fall(-54, 41, -214, -14.55, 12.8, 27);
  fall(-43, 41, -214, -14.55, 8, 26);
  fall(-62, 40.9, -214, -14.55, 1.67, 26);
  fall(-59.5, 40.7, -214, -14.55, 1.06, 30.6);
  fall(-38.3, 40.65, -214, -14.55, 0.83, 27.3);
  bubbles.count = index;
  const curtain = new T.BufferGeometry();
  curtain.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  curtain.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  curtain.setIndex(indices);
  curtain.computeVertexNormals();
  const ribbon = new T.Mesh(curtain, sheet);
  ribbon.name = "Twin falls";
  scene.add(ribbon);
  for (const [y, z, length] of [
    [40.98, -223, 20],
    [78.44, -263, 42],
  ]) {
    const pool = new T.Mesh(
      new T.PlaneGeometry(37, length),
      new T.MeshLambertMaterial({ color: 0x40adb1, emissive: 0x123735 }),
    );
    pool.rotation.x = -PI / 2;
    pool.position.set(-50, y, z);
    scene.add(pool);
  }
  const spray = new T.BufferGeometry();
  spray.setAttribute("position", new T.Float32BufferAttribute(drops, 3));
  const sprayMat = new T.PointsMaterial({
    size: 0.125,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    color: 0xe0ffff,
  });
  sprayMat.onBeforeCompile = (s) => {
    s.uniforms.flow = time;
    s.vertexShader =
      "uniform float flow;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 float seed=position.x*77.13+position.z*51.3;
 float t=fract(flow*(.73+.18*cos(seed))+seed);
 transformed+=vec3(2.5*t*sin(seed),t*(1.-t)*(12.+9.*cos(seed)),t*(5.+2.*sin(seed*9.)));`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      `diffuseColor.a*=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));`,
    );
  };
  const sprayPoints = new T.Points(spray, sprayMat);
  sprayPoints.layers.set(1);
  scene.add(sprayPoints);
  // Fluted limestone buttresses rising out of the gorge.
  const cliffs = [karst(83), karst(105), karst(17)];
  const moss = new T.IcosahedronGeometry(1, 1);
  const { position: lobes } = moss.attributes;
  for (let n = 0; n < lobes.count; n++) {
    const x = lobes.getX(n),
      y = lobes.getY(n),
      z = lobes.getZ(n),
      f = 1 + 0.17 * sin(14 * x + 3 * y) * cos(19 * z - y);
    lobes.setXYZ(n, x * f, y * f, z * f);
  }
  moss.computeVertexNormals();
  moss.userData = { range: 328 };
  function pillar(x, z, h, r, base) {
    put(
      cliffs[Math.floor(rand() * 3)],
      "cliff",
      rand() > 0.4 ? 0x648387 : 0x546e78,
      x,
      base + h * 0.5,
      z,
      r,
      h,
      r * 0.87,
      x,
    );
    for (let k = 0; k < 9; k++) {
      const t = (k * PI) / 6;
      put(
        moss,
        "stone",
        k % 2 ? 0x55784c : 0x85a15c,
        x + 0.53 * r * sin(t),
        base + h - 0.84,
        z + 0.5 * r * cos(t),
        r * (0.12 + rand() * 0.2),
        r * (0.08 + rand() * 0.135),
        r * 0.24,
        z,
      );
    }
  }
  for (const [x, z, top, r] of spires) {
    pillar(x, z, top + 20, r, -20);
    for (let j = 0; j < 3; j++) {
      const a = j * 2.54 + x;
      const ridge = top - (top + 17) * (0.12 + 0.49 * rand());
      const u = x + r * 0.84 * sin(a),
        v = z + r * 0.87 * cos(a);
      if (Math.abs(u + 50) > 15)
        put(
          cliffs[j],
          "cliff",
          0x89a197,
          u,
          ridge * 0.5 - 10,
          v,
          0.48 * r,
          ridge + 20,
          0.68 * r,
          a,
        );
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 42; i++) {
      const x = -50 + side * (13 + rand() * 9),
        z = -193 + rand() * 16;
      const r = 0.8 + rand() * 3.4;
      put(moss, "stone", 0x617075, x, -14, z, r, r * (0.5 + rand()), r * 1.21, x);
    }
  }
  for (const [y, z] of [
    [40.6, -222],
    [78.2, -259],
  ]) {
    for (let i = 0; i < 68; i++) {
      const x = -50 + (i % 2 ? 1 : -1) * (11.3 + rand() * 8),
        v = z + (rand() - 0.5) * (y > 50 ? 34 : 16),
        r = rand() * 2.7 + 1;
      put(moss, "stone", 0x526e72, x, y - 0.54, v, r, 1.14 * r, 1.36 * r, i);
      put(moss, "plain", 0x53784e, x, y - 0.58 + r, v, 0.8 * r, 0.32 * r, 0.86 * r, i);
    }
  }
  // Wind-stretched cloud banks. Fade at close range to keep the player view clear.
  const haze = new T.PlaneGeometry(1, 1);
  const vapor = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    opacity: 0.16,
    color: 0xfff5da,
    side: T.DoubleSide,
  });
  vapor.forceSinglePass = true;
  vapor.onBeforeCompile = (s) => {
    s.uniforms.field = { value: field };
    s.uniforms.flow = time;
    s.vertexShader =
      "uniform float flow;varying vec2 p;varying float fade;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `
 vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
 p=uv; fade=smoothstep(32.,80.,-mvPosition.z);
 mvPosition.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
 mvPosition.x+=sin(flow*.064+instanceMatrix[3].z)*7.;
 gl_Position=projectionMatrix*mvPosition;`,
      );
    s.fragmentShader =
      "varying vec2 p;varying float fade;uniform sampler2D field;uniform float flow;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 vec2 q=p-.5;
 float r=length(q)*2.+.14*sin(q.x*14.+q.y*3.)+.06*cos(q.x*31.-q.y*7.);
 vec2 drift=p*vec2(.54,.28)+vec2(flow*.007,flow*.002);
 vec3 mist=texture2D(field,drift).rgb;
 diffuseColor.a*=fade*(1.-smoothstep(.17,1.,r))*(.11+smoothstep(.28,.78,mist.r*.72+mist.g*.38));
 `,
      );
  };
  const clouds = new T.InstancedMesh(haze, vapor, 460);
  clouds.userData = { range: 460, reflect: false };
  for (let j = 0; j < 460; j++) {
    const a = Math.floor(j / 10) * 2.39,
      d = 242 + 52 * sin(3.5 * a) + rand() * 18;
    o.position.set(
      cos(a) * d + rand() * 43,
      46 + 24 * sin(a * 6.8) + rand() * 6,
      sin(a) * d + rand() * 29,
    );
    o.scale.set(36 + rand() * 63, 6 + rand() * 14, 1);
    o.updateMatrix();
    clouds.setMatrixAt(j, o.matrix);
  }
  scene.add(clouds);
  scene.userData.mist = vapor;
}
// Stepped ledges, inset seams and an irregular crown. Local height stays
// normalized to the collision envelope shared with the grove.
function karst(seed) {
  const rand = random(seed),
    radial = 26,
    layers = 17;
  const g = new T.CylinderGeometry(1, 1, 1, radial, layers);
  const p = g.attributes.position;
  const vertical = Array.from({ length: radial }, () => rand() * 0.18 - 0.09);
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j);
    if (x * x + z * z < 0.5) continue;
    const a = Math.atan2(z, x),
      t = y + 0.5;
    const k = Math.round(t * layers);
    const fold = 0.12 * sin(a * 4 + t * 2 + seed) + 0.082 * cos(a * 9 - t * 0.9);
    const level = (k % 4 === 0 ? 0.095 : 0) + 0.056 * sin(41 * t + seed);
    const r =
      1.26 -
      0.58 * t ** 2 +
      fold +
      level +
      vertical[(Math.round((a * radial) / (2 * PI)) + radial) % radial];
    const h = y + (0.017 * sin(4 * a + t) + 0.009 * cos(7 * a - 2 * t)) * (1 - 0.43 * t);
    p.setXYZ(j, r * x + 0.18 * sin(t * 4 + seed), h, r * z + 0.14 * cos(seed + t * 3));
  }
  g.computeVertexNormals();
  g.userData = { range: 400 };
  return g;
}
