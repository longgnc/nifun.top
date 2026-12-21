import * as T from "three";
import { random } from "./grove.js";
const { sin, cos, PI } = Math;
export function cascades(scene, time, put, spires) {
  const rand = random(847);
  // Curved sheets start upstream of each lip, accelerate over it, then fan out.
  const sheet = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    color: 0xfaffff,
    emissive: 0x173d47,
  });
  sheet.onBeforeCompile = (shader) => {
    shader.uniforms.flow = time;
    shader.vertexShader =
      "varying vec2 coord;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ncoord=uv;");
    shader.fragmentShader =
      "varying vec2 coord;uniform float flow;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
  vec2 p=coord;
  float v=p.y * 10.-flow*3.1;
  float u=p.x+.135*sin(v*.87+p.x)+.04*sin(v*2.3+3.*p.x);
  float w=sin(3.*u+v*.77+sin(5.*u-v*.72));
  float silk=sin(24.*u+.8*sin(v*1.1+u*4.));
  float band=smoothstep(.28,.83,w+.14*silk+.74*sin(3.5*v+u*6.));
  float foam=smoothstep(.74,1.,p.y-.09*sin(10.*u+flow*5.))+.7*(1.-smoothstep(.0,.12,p.y));
  diffuseColor.rgb*=mix(vec3(.29,.69,.81),vec3(.83,.98,1.),min(1.,.72*band+foam+.12*silk+.24+.16*cos(2.*u+v)));
 `,
      );
  };
  const foam = new T.MeshLambertMaterial({ color: 0xe1ffff, emissive: 0x355562 });
  foam.onBeforeCompile = (s) => {
    s.uniforms.flow = time;
    s.vertexShader =
      "uniform float flow;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 transformed.y+=.27*sin(flow*5.+instanceMatrix[3].x*4.)+.14*cos(flow*8.+instanceMatrix[3].z*3.);`,
      );
  };
  const bubbles = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), foam, 230);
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
          0.68 * sin(14 * f + z) +
          0.15 * cos(65 * f) -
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
      o.position.set(
        x + (rand() - 0.5) * w * 1.22,
        bottom + 0.41 + rand() * 0.49,
        z + run + rand() * 3.3,
      );
      o.scale.set(0.56 + rand() * 1.44, 0.38 + rand() * 0.79, 1.3 + rand() * 1.75);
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
    size: 0.23,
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
  const cliff = new T.CylinderGeometry(0.79, 1, 1, 14, 12);
  const p = cliff.attributes.position;
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j),
      a = Math.atan2(z, x);
    const r =
      1 + 0.132 * sin(a * 7 + y * 0.72) + 0.077 * cos(a * 4 - y * 3.3) + 0.043 * sin(y * 29);
    p.setXYZ(j, r * x, y + 0.023 * sin(a * 3), r * z);
  }
  cliff.computeVertexNormals();
  cliff.userData = { range: 400 };
  const moss = new T.IcosahedronGeometry(1, 1);
  moss.userData = { range: 328 };
  function pillar(x, z, h, r, base) {
    put(
      cliff,
      "stone",
      rand() > 0.4 ? 0x648387 : 0x546e78,
      x,
      base + h * 0.5,
      z,
      r,
      h,
      r * 0.87,
      x,
    );
    for (let k = 0; k < 12; k++) {
      const t = (k * PI) / 6;
      put(
        moss,
        "plain",
        k % 2 ? 0x456f4b : 0x648e47,
        x + 0.56 * r * sin(t),
        base + h - 0.65,
        z + 0.5 * r * cos(t),
        r * (0.18 + rand() * 0.26),
        r * (0.11 + rand() * 0.19),
        r * 0.33,
        z,
      );
    }
  }
  for (const [x, z, top, r] of spires) pillar(x, z, top + 20, r, -20);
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
    opacity: 0.22,
    color: 0xfff5da,
    side: T.DoubleSide,
  });
  vapor.forceSinglePass = true;
  vapor.onBeforeCompile = (s) => {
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
      "varying vec2 p;varying float fade;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 vec2 q=p-.5;
 float r=length(q)*2.+.14*sin(q.x*14.+q.y*3.)+.06*cos(q.x*31.-q.y*7.);
 diffuseColor.a*=fade*(1.-smoothstep(.26,1.,r));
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
    o.scale.set(36 + rand() * 63, 4 + rand() * 11, 1);
    o.updateMatrix();
    clouds.setMatrixAt(j, o.matrix);
  }
  scene.add(clouds);
  scene.userData.mist = vapor;
}
