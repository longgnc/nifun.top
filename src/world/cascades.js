import { stream, seam } from "./pass.js";
import { outcrops } from "./atlas.js";
import { karst } from "./relief.js";
import * as T from "three";
import { random } from "./grove.js";
const { sin, cos, PI } = Math;
export function cascades(scene, time, put, spires, field) {
  const rand = random(847);
  // Curved sheets start upstream of each lip, accelerate over it, then fan out.
  const sheet = new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: 0x02121b });
  sheet.onBeforeCompile = (s) => {
    s.uniforms.flow = time;
    s.uniforms.field = { value: field };
    s.vertexShader =
      "varying vec2 stream; varying float bank; attribute float margin;uniform float flow;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
  stream=uv; bank=margin;
  float spread=smoothstep(.33,.98,uv.y);
  transformed.x+=spread*(.218*sin(uv.y*12.-flow*4.+uv.x*1.1)+.11*cos(uv.y*29.-flow*6.3+uv.x*1.47));
  float t=uv.y;
  transformed.z+=smoothstep(.31,.62,t)*(.13*sin(t*41.+uv.x*6.-flow*11.)+.14*cos(t*16.-flow*6.+uv.x));
  `,
      );
    s.fragmentShader =
      "varying vec2 stream; varying float bank;uniform float flow;uniform sampler2D field;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
  float t=stream.y;
  float timeOfFall=t-.246*flow;
  vec3 boil=texture2D(field,vec2(stream.x*.027,timeOfFall*.902)).rgb;
  float billow=(boil.r-.5)*.096+(boil.g-.5)*.021;
  vec2 u=vec2(stream.x*.092+billow*smoothstep(.31,.86,t),timeOfFall*1.55);
  vec3 warp=texture2D(field,u*vec2(.42,1.25)).rgb;
  vec3 sheetA=texture2D(field,u*vec2(.82,.63)+warp.rg*.024).rgb;
  vec3 sheetB=texture2D(field,u*vec2(2.1,2.7)+vec2(.063*warp.r,-.17*flow)).rgb;
  float spray=smoothstep(.70,1.,t+.12*(sheetA.r-.5));
  float froth=smoothstep(.47,.71,sheetA.r*.59+sheetB.r*.24+sheetA.g*.25+sheetB.g*.12);
  float lace=smoothstep(.52,.72,sheetB.r*.43+sheetA.g*.31+sheetB.g*.44);
  float lip=smoothstep(.19,.46,t);
  float jet=smoothstep(.27,.42,sheetA.r+.19*warp.g+.13*sheetB.g);
  float laceEdge=smoothstep(.03,.4,bank+.38*(sheetB.r-.5)+.19*(sheetA.g-.5));
  float flowBody=smoothstep(.29,.86,t);
  float fence=smoothstep(.17,.62,t)*(1.-smoothstep(.84,1.,t));
  if(bank<.26 && laceEdge<.045 && t>.34 && t<.95) discard;
  float trough=(1.-smoothstep(.045,.26,abs(sheetA.r-.23)))*fence;
  float veins=smoothstep(.54,.82,.48*sheetB.r+.47*sheetB.g+.21*warp.g);
  vec3 deep=mix(vec3(.008,.116,.142),vec3(.034,.36,.442),lip);
  float white=clamp(.04*lip+.53*froth+.27*lace+.51*spray+.19*warp.r+.24*veins-.23*trough,0.,1.);
  white*=.35+.65*jet;
  vec2 sprayP=vec2(stream.x*.076,timeOfFall*2.53);
  vec3 wisps=texture2D(field,sprayP+vec2(.007*sheetB.g,.3*warp.r)).rgb;
  float turbulence=smoothstep(.4,.86, .51*wisps.g+.39*wisps.r+.26*sheetB.g);
  float burst=smoothstep(.39,.72,.54*boil.r+.28*boil.g+.19*wisps.r+.064*wisps.g);
  white=clamp(.66*white+.17*turbulence+.12*lace+burst*.227,0.,1.);
  vec3 liquid=mix(deep,vec3(.72,.96,1.),white);
  float glisten=smoothstep(.71,.89,.57*sheetB.g+.32*sheetB.b+.18*boil.g)*(.34+.58*lip);
  diffuseColor.rgb=liquid*(.70+.17*laceEdge+.17*flowBody)+glisten*vec3(.5,.63,.74);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.91,.94),.26*burst+.24*spray);
  `,
      );
  };
  // Air entrained at each plunge pool. Offset and fade the spray in view space
  // so the pool stays visible through the mist, including from overhead.
  const foam = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.43,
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
  scene.userData.spray = foam;
  const bubbles = new T.InstancedMesh(new T.PlaneGeometry(1, 1), foam, 230);
  bubbles.userData = { reflect: false, range: 295 };
  scene.add(bubbles);
  const o = new T.Object3D(),
    drops = [],
    coords = [],
    uv = [],
    margin = [],
    indices = [];
  let index = 0;
  function fall(x, y, z, bottom, w, run, main = true) {
    const base = coords.length / 3;
    const rows = main ? 104 : 54,
      cols = main ? (w > 6 ? 146 : 34) : 4;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      for (let i = 0; i <= cols; i++) {
        const f = i / cols - 0.5,
          finger = f * w;
        const comb =
          0.39 * sin(3.6 * finger + x) +
          0.19 * cos(finger * 6.4 + t * 4) +
          0.12 * sin(finger * 9.71 + x);
        const curve = 0.5 * sin(t * 10 + x) * Math.min(w / 2, 1);
        const drift = curve * t + 0.091 * comb * t;
        const ax = x + drift + w * f * (1 + t * t * 0.19 + 0.022 * sin(t * 8 + x));
        const az =
          z +
          run * (t + 0.19 * sin(t * PI)) +
          comb * (0.24 + 1.64 * t) +
          1.06 * sin(12 * f + z) +
          0.31 * sin(34 * f + t * 6) +
          0.23 * cos(65 * f) -
          0.052 * f * f;
        coords.push(
          ax,
          y +
            (bottom - y) * Math.max(0, (t - 0.31) / 0.69) ** 1.6 +
            0.112 * sin(f * 19 + t * 4) +
            0.068 * comb,
          az,
        );
        uv.push(f * w * 0.64 + x * 1.69, t);
        margin.push(w * (0.5 - Math.abs(f)));
        const k = base + j * (cols + 1) + i;
        if (i && j) indices.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1);
      }
    }
    if (!main) return;
    for (let i = 0; i < w * 3.6; i++) {
      o.position.set(x + (rand() - 0.5) * w * 1.22, bottom + rand() * 0.38, z + run + rand() * 3.3);
      o.scale.set(3.1 + rand() * 5.1, 2.2 + rand() * 6.15, 1);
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
  // Thin, detached fingers in front of the main face follow faster, independent arcs.
  const filaments = random(226);
  for (const [x, y, z, end, width, run] of [
    [-51, 78.41, -247, 40.9, 13.9, 25],
    [-49.6, 40.92, -214, -14.55, 21.5, 26.5],
  ]) {
    for (let q = 0; q < 16; q++) {
      const dx = width * ((q + 0.5) / 16 - 0.5);
      fall(x + dx, y, z, end, 0.105 + 0.44 * filaments(), run + 1.15 + filaments() * 2.94, false);
    }
  }
  bubbles.count = index;
  const curtain = new T.BufferGeometry();
  curtain.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  curtain.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  curtain.setAttribute("margin", new T.Float32BufferAttribute(margin, 1));
  curtain.setIndex(indices);
  curtain.computeVertexNormals();
  // A falling spray diffuses direct light. Blend the micro-facets with the
  // mean stream direction so a single ridge cannot read as a rigid white rod.
  const normals = curtain.attributes.normal;
  const normal = new T.Vector3();
  for (let i = 0; i < normals.count; i++) {
    const tilt = (T.MathUtils.smoothstep(uv[2 * i + 1], 0.28, 0.45) * Math.PI) / 2;
    normal.fromBufferAttribute(normals, i).multiplyScalar(0.48);
    normal.y -= Math.cos(tilt) * 0.59;
    normal.z -= Math.sin(tilt) * 0.59;
    normal.normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  const ribbon = new T.Mesh(curtain, sheet);
  ribbon.name = "Twin falls";
  scene.add(ribbon);
  const basin = new T.MeshLambertMaterial({ color: 0x288a92, emissive: 0x031c23 });
  basin.onBeforeCompile = (s) => {
    s.uniforms.field = { value: field };
    s.uniforms.clock = time;
    s.vertexShader =
      "varying vec2 basinP;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n basinP=position.xy;",
      );
    s.fragmentShader =
      "varying vec2 basinP; uniform sampler2D field;uniform float clock;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
    vec3 foam=texture2D(field,basinP*vec2(.14,.21)+vec2(.02,.15)*clock).rgb;
    float rings=sin(length(vec2(max(0.,abs(basinP.x)-6.),basinP.y+1.))*4.8-clock*4.5+foam.r*3.);
    diffuseColor.rgb*=.54+foam.r;
    diffuseColor.rgb+=vec3(.41,.77,.78)*smoothstep(.63,.97,.57*foam.g+.48*foam.r+.16*rings);`,
      );
  };
  for (const [y, z, length] of [
    [40.98, -223, 20],
    [78.44, -263, 42],
  ]) {
    const pool = new T.Mesh(new T.PlaneGeometry(37, length), basin);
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
  const moss = talus(4);
  moss.userData = { range: 359, detail: 116, proxy: talus(1) };
  const vine = creepers(false);
  vine.userData = { range: 204, detail: 83, proxy: creepers(true) };
  const lush = random(714);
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
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + z,
        w = r * (0.5 + 0.21 * lush());
      put(
        vine,
        "petals",
        k % 3 ? 0xfffbd9 : 0xc7fff9,
        x + r * 0.52 * sin(a),
        base + h - 0.26,
        z + r * 0.52 * cos(a),
        w,
        Math.min(h * 0.41, 3.1 + lush() * 7.7),
        w,
        a,
      );
    }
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
  // Clustered shelves follow the stream, leaving an open flight corridor.
  const ridge = random(51);
  for (let d = 349; d < 527; d += 5.5)
    for (const side of [-1, 1]) {
      const z = -seam - d,
        x = stream(d) + side * (20 + ridge() * 5);
      const h = 46 + ridge() * 56;
      pillar(x, z, h, 6 + ridge() * 3, 15);
      for (let n = 0; n < 4; n++) {
        const y = 23 + n * 9 + ridge() * 7,
          r = 2 + ridge() * 2.7;
        put(moss, "stone", 0x53664d, x - 6 * side, y, z, r, 0.9, r * 0.87, d);
        put(vine, "petals", 0xb8ea8c, x - 8 * side, y + 0.5, z, 2, 4 + ridge() * 6, 2, side * 1.6);
      }
    }
  for (const d of [355, 390, 433, 461]) {
    for (let i = -4; i <= 4; i++) {
      const x = stream(d) + i * 4,
        z = -seam - d;
      const h = 61 - Math.abs(i) * 2 + ridge() * 3;
      put(moss, "cliff", 0x627773, x, h, z, 6, 7 + ridge() * 3, 8, d);
      put(vine, "petals", 0xa4be6d, x, h - 5, z + 4, 3, 4 + ridge() * 4, 2, 0);
    }
  }
  for (let i = 0; i < 67; i++) {
    const d = 119 + ridge() * 213,
      side = i % 2 ? 1 : -1;
    pillar(-50 + side * (126 + ridge() * 38), -seam - d, 59 + ridge() * 73, 7 + ridge() * 12, 26);
  }
  for (const [j, { x, z, top: h, angle: a, width: r, outer }] of outcrops.entries()) {
    put(
      cliffs[j % 3],
      "cliff",
      outer ? 0x8eada3 : 0x72928e,
      x,
      (h - 16) * 0.5,
      z,
      r,
      h + 16,
      r * 1.13,
      a,
    );
    if (outer) put(moss, "stone", 0x627a3f, x, h - 0.18, z, r * 0.87, 0.67, r * 0.86, a);
    put(
      vine,
      "petals",
      0xd2fcd6,
      x + r * 0.42 * cos(a),
      h + 0.17,
      z + r * 0.42 * sin(a),
      r,
      4.21 + 2.47 * lush(),
      r,
      PI / 2 - a,
    );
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
      put(moss, "stone", 0x617075, x, -14, z, r, r * (0.4 + rand() * 0.61), r * 1.21, x);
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
      if (i % 3 === 0)
        put(vine, "petals", 0xfffdf1, x, y + 0.52 * r, v, r * 1.42, 3.31, r * 1.48, x);
      put(moss, "stone", 0x526e72, x, y - 0.69, v, r, 0.72 * r, 1.36 * r, i);
      put(moss, "plain", 0x53784e, x, y - 0.67 + 0.64 * r, v, 0.89 * r, 0.22 * r, 0.86 * r, i);
    }
  }
  // Weathered cliff ribs below both spillways.
  for (const side of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const high = i >= 5;
      const x = -50 + side * ((high ? 11 : 14) + (i % 5) * 3.13),
        z = (high ? -239 : -212) + lush() * 4;
      const y = (high ? 78 : 40) + lush() * 4;
      const bottom = high ? 38 : -17;
      const r = 3.13 + lush() * 2.44;
      put(cliffs[i % 3], "cliff", 0x748d89, x, (bottom + y) * 0.5, z, r, y - bottom, r * 1.49, i);
      put(vine, "petals", 0xbdffcd, x, y - 0.2, z + r * 0.78, r, 4 + 7 * lush(), r, 0);
    }
  // Smaller steps articulate the lips and interrupt the foam at the plunge pool.
  const edge = random(186);
  for (const [x, y, z, w] of [
    [-51, 78.25, -240, 7.2],
    [-50, 40.7, -211, 10.6],
    [-50, -14.7, -184, 11.8],
  ]) {
    for (const side of [-1, 1])
      for (let i = 0; i < 19; i++) {
        const r = 0.36 + edge() * 1.79,
          u = x + side * (w + edge() * 3.7 - 1.52),
          v = z + edge() * 5.7 - 2.2;
        put(
          moss,
          "stone",
          0x708685,
          u,
          y - r * 0.38,
          v,
          r,
          r * (0.57 + edge()),
          r * 1.42,
          edge() * 6,
        );
      }
  }
  // Wind-stretched cloud banks. Fade at close range to keep the player view clear.
  const haze = new T.PlaneGeometry(1, 1);
  const vapor = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    opacity: 0.098,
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
    o.scale.set(38 + rand() * 74, 4 + rand() * 12, 1);
    o.updateMatrix();
    clouds.setMatrixAt(j, o.matrix);
  }
  scene.add(clouds);
  scene.userData.mist = vapor;
}
// Angular rain-split slabs. Use the same deformation for the distant silhouette.
function talus(n) {
  const g = new T.IcosahedronGeometry(1, n);
  const p = g.attributes.position;
  const split = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.63);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const chisel = 0.065 * sin(11 * x + 9 * z) * cos(14 * y - z) + 0.062 * sin(5 * z - 2 * x);
    const taper = 1 - 0.18 * y + chisel;
    p.setXYZ(
      i,
      split(x) * taper + 0.134 * y,
      split(y) * (0.82 + chisel) + 0.26 * x + 0.1 * z,
      split(z) * taper - 0.13 * y,
    );
  }
  g.computeVertexNormals();
  return g;
}
// Pendulous cliff plants. The stolons run out across the rock before hanging
// below the rim, where the leaves narrow and turn toward the sun.
function creepers(far) {
  const pts = [],
    ids = [],
    rgb = [],
    rand = random(362);
  const v = (...p) => new T.Vector3(...p);
  const count = far ? 5 : 9,
    steps = far ? 9 : 19;
  for (let j = 0; j < count; j++) {
    const x = (j / count - 0.5) * 0.94,
      l = 0.31 + rand() * 0.74;
    const path = (t) =>
      v(
        x + 0.041 * sin(t * 8 + j),
        0.016 - l * t * t,
        0.47 * (1 - Math.exp(-13 * t)) + 0.07 * sin(j * 15 + t * 6),
      );
    let last = path(0);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const p = path(t),
        q = pts.length / 3;
      for (const a of [last, p])
        for (const sign of [-1, 1]) {
          pts.push(a.x + 0.008 * sign, a.y, a.z);
          rgb.push(0.104, 0.164, 0.046);
        }
      ids.push(q, q + 1, q + 3, q, q + 3, q + 2);
      last = p;
      for (const sign of [-1, 1]) {
        const a = 2.4 * i + j + sign * 0.77;
        const d = (0.095 + 0.083 * rand()) * (1.26 - 0.78 * t) * (far ? 1.33 : 1);
        const u = v(d * sign, 0.034 * cos(a) - 0.063, d * 0.68 * sin(a));
        const side = v(0.14 * sin(a), 0.84, -0.38)
          .cross(u)
          .normalize()
          .multiplyScalar(d * 0.57);
        const k = pts.length / 3,
          c = new T.Color().setHSL(0.226 + 0.065 * rand(), 0.46, 0.185 + 0.18 * rand() + 0.047 * t);
        for (const [h, w] of [
          [0, 0],
          [0.43, -1],
          [0.46, 1],
          [1, 0],
        ]) {
          const point = p.clone().addScaledVector(u, h).addScaledVector(side, w);
          pts.push(point.x, point.y + (w ? 0.014 : 0), point.z);
          rgb.push(
            ...c
              .clone()
              .multiplyScalar(0.63 + 0.74 * h)
              .toArray(),
          );
        }
        ids.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(ids);
  g.computeVertexNormals();
  return g;
}
