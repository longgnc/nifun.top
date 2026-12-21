import * as T from "three";
const { sin, cos, PI } = Math;
const turn = PI * 2;
const v = (...xyz) => new T.Vector3(...xyz);
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Render serrated lobes and secondary veins once. Each twig carries folded, independently oriented foliage.
export function leafMap(pine = false, cluster = false) {
  const c = document.createElement("canvas");
  const n = (c.width = c.height = cluster ? 512 : 256);
  const ctx = c.getContext("2d"),
    rand = random(632);
  function leaf() {
    if (pine) {
      for (let i = 0; i < 108; i++) {
        const x = rand() - 0.5,
          y = rand() * 0.57;
        ctx.strokeStyle = i % 2 ? "#e4ffc8" : "#acbf78";
        ctx.lineWidth = 0.012;
        ctx.beginPath();
        ctx.moveTo(0, 0.46 - y);
        ctx.quadraticCurveTo(x * 0.8, 0.31 - y, x, 0.15 - y);
        ctx.stroke();
      }
      return;
    }
    ctx.lineWidth = 0.014;
    ctx.strokeStyle = "#f3a459";
    ctx.beginPath();
    ctx.moveTo(0, 0.47);
    ctx.lineTo(0, 0.106);
    ctx.stroke();
    ctx.translate(0, 0.106);
    for (let j = -3; j <= 3; j++) {
      ctx.save();
      ctx.rotate(j * 0.605 + rand() * 0.055);
      const l = [0.58, 0.535, 0.419, 0.236][Math.abs(j)];
      ctx.scale(l, l);
      ctx.fillStyle = ["#ffefd4", "#fffceb", "#ffdbc6"][Math.abs(j) % 3];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let k = 1; k <= 20; k++) {
        const t = k / 20;
        ctx.lineTo(Math.sin(Math.pow(t, 0.76) * PI) * 0.179 * (k % 2 ? 1 : 0.71), -t);
      }
      for (let k = 19; k >= 0; k--) {
        const t = k / 20;
        ctx.lineTo(-Math.sin(Math.pow(t, 0.76) * PI) * 0.179 * (k % 2 ? 0.97 : 0.72), -t);
      }
      ctx.fill();
      ctx.lineWidth = 0.01;
      ctx.strokeStyle = "#cc8d62";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -0.94);
      for (let k = 2; k < 8; k++) {
        const d = 0.135 * sin(k * 0.35);
        ctx.moveTo(-d, -k * 0.1 - 0.1);
        ctx.lineTo(0, -k * 0.1);
        ctx.lineTo(d, -k * 0.1 - 0.1);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.translate(n / 2, n / 2);
  ctx.scale(n, n);
  if (cluster) {
    for (let i = 0; i < (pine ? 125 : 230); i++) {
      const a = rand() * turn,
        d = rand() ** 0.58 * 0.413,
        size = 0.11 + rand() * 0.13;
      ctx.save();
      ctx.translate(cos(a) * d, sin(a) * d * 0.78);
      ctx.rotate(a);
      ctx.scale(size, size);
      leaf();
      ctx.restore();
    }
  } else leaf();
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function crowns(pine, tips, cluster = false, sprays = 43) {
  const pos = [],
    colors = [],
    uv = [],
    indices = [],
    rand = random(pine ? 57 : 63);
  const near = Boolean(tips);
  const warm = new T.Color(pine ? 0x16452f : 0x8a1005),
    bright = new T.Color(pine ? 0xb1c652 : 0xff5510);
  function leaf(x, y, z, size, a, tilt, col) {
    const k = pos.length / 3;
    const dir = v(cos(a), tilt, sin(a)).normalize().multiplyScalar(size);
    const side = v(-sin(a), rand() - 0.5, cos(a))
      .normalize()
      .multiplyScalar(size * 0.51);
    for (let j = 0; j < 2; j++)
      for (let i = -1; i <= 1; i++) {
        const q = v(x, y, z)
          .addScaledVector(dir, j - 0.47)
          .addScaledVector(side, i);
        q.y += i === 0 ? size * 0.089 : 0;
        pos.push(...q.toArray());
        uv.push((i + 1) / 2, j);
        colors.push(...col.toArray());
      }
    indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4);
  }
  if (near) {
    for (let i = 0; i < tips.length; i += 4) {
      const x = tips[i],
        y = tips[i + 1],
        z = tips[i + 2],
        angle = tips[i + 3];
      const tint = rand() * 0.52 + Math.min(0.48, y * 0.074);
      if (cluster) {
        const color = warm.clone().lerp(bright, tint);
        leaf(x, y, z, pine ? 0.68 : 0.43, angle + rand() * 3, rand() * 1.5 - 0.9, color);
        continue;
      }
      for (let j = 0; j < (pine ? 8 : 14); j++) {
        const a = angle + j * 2.4,
          d = rand() * 0.238;
        const color = warm
          .clone()
          .lerp(bright, Math.min(1, tint + rand() * 0.43 - 0.21))
          .multiplyScalar(0.65 + rand() * 0.93);
        leaf(
          x + cos(a) * d,
          y + rand() * 0.22 - d * 0.3,
          z + sin(a) * d,
          (pine ? 0.32 : 0.116) * (0.77 + rand() * 0.74),
          a,
          rand() * 1.46 - 0.96,
          color,
        );
      }
    }
  } else {
    for (let i = 0; i < sprays; i++) {
      const a = i * 2.4,
        h = i / sprays,
        d = (1 - h * 0.72) * 1.77;
      const color = warm.clone().lerp(bright, h * 0.52 + 0.43 * rand());
      for (let j = 0; j < 2; j++)
        leaf(
          cos(a) * d,
          2.7 + h * 4.44,
          sin(a) * d,
          (2.14 - h * 0.85) * (sprays === 43 ? 1 : 1.54),
          a + j * 1.46,
          rand() * 2 - 1,
          color,
        );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function distantBark() {
  const points = [],
    uv = [],
    indices = [];
  function section(a, b, r, s, n) {
    const axis = b.clone().sub(a).normalize(),
      u = axis
        .clone()
        .cross(v(0, 0, 1))
        .normalize(),
      w = u.clone().cross(axis);
    const base = points.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = (i * turn) / n,
        dir = u.clone().multiplyScalar(cos(t)).addScaledVector(w, sin(t));
      points.push(
        ...a.clone().addScaledVector(dir, r).toArray(),
        ...b.clone().addScaledVector(dir, s).toArray(),
      );
      uv.push(i / n, 0, i / n, 1);
      const k = base + 2 * i;
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  section(v(0, -0.38, 0), v(0, 6.72, 0), 0.32, 0.025, 8);
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4,
      h = i / 19,
      d = (1 - h * 0.72) * 1.77;
    section(
      v(0, 1.46 + h * 4.54, 0),
      v(cos(a) * d, 2.74 + h * 4.44, sin(a) * d),
      0.091 - h * 0.06,
      0.014,
      4,
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function wind(material, time, strength) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windClock = time;
    shader.vertexShader =
      "uniform float windClock;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    vec3 windP=position;
    #ifdef USE_INSTANCING
      windP+=(instanceMatrix[3]).xyz;
    #endif
    float gust=sin(windP.z*1.7+windClock*1.9+windP.x)+.4*sin(windClock*3.4+windP.y*4.);
    transformed.x+=gust*${strength}*max(position.y,0.);
    transformed.y+=.009*gust;
    `,
      );
  };
  material.customProgramCacheKey = () => String(strength);
  return material;
}
// Fade obstructions between the orbit camera and the player in dense groves.
function clearSightline(material, clearance) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => "grove-" + key;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms.actorDepth = clearance;
    shader.fragmentShader =
      "uniform float actorDepth;\n" +
      shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        if(actorDepth > 0.0){
          float radius = length(vViewPosition.xy) / max(.02,vViewPosition.z);
          float coverage = max(smoothstep(.36,.75,radius),smoothstep(actorDepth,actorDepth+.54,vViewPosition.z));
          coverage *= smoothstep(.45,1.2,vViewPosition.z);
          if(coverage < 1. && coverage <= fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
        }`,
      );
  };
}
export async function grove(
  scene,
  time,
  height,
  blocked,
  trees,
  relief,
  branches,
  yieldUI,
  spires,
) {
  const rand = random(8881);
  const bark = new T.MeshStandardMaterial({
    color: 0x99735a,
    map: relief,
    bumpMap: relief,
    bumpScale: 0.128,
    side: T.DoubleSide,
  });
  const clearance = { value: 0 };
  scene.userData.sightline = clearance;
  clearSightline(bark, clearance);
  const matrix = new T.Object3D();
  const groups = [
    [
      [6.99, 4.21, 1.12],
      [-6, -1, 0.8],
      [7, -7, 1.25],
      [-10, 10, 0.75],
      [-14, -8, 1.3],
    ],
    [
      [-7.8, 4.7, 0.71],
      [-5, 11, 0.41],
      [9, 1, 0.8],
      [12, 7, 0.84],
      [-11, 1.7, 0.91],
    ],
    [],
    [],
  ];
  for (let i = 0; i < 12100; i++) {
    const x = (rand() - 0.5) * 788,
      z = (rand() - 0.5) * 788;
    if (
      (z > 10 && z < 27 && x > 0 && x < 19) ||
      Math.hypot(x, z) < 20 ||
      height(x, z) < -13.9 ||
      blocked(x, z)
    )
      continue;
    const type = rand() > (Math.hypot(x, z) > 120 ? 0.18 : 0.31) ? 3 : 2;
    if (i >= 7610 && (Math.hypot(x, z) < 100 || Math.sin(x * 0.07 + z * 0.06) < -0.42)) continue;
    groups[type].push([x, z, 0.5 + rand() * (type % 2 ? 1.34 : 0.9)]);
  }
  const cluster = random(722);
  spires.length = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 27; i++) {
      const x = -50 + side * (22 + cluster() * 39),
        z = -245 + cluster() * 61;
      const r = 2.4 + cluster() * 6.6;
      const top = Math.max(-4, height(x, z) + 8 + cluster() * 17);
      spires.push([x, z, top, r]);
      for (let j = 0; j < 6; j++) {
        const a = j * 2.4;
        groups[j === 0 && cluster() < 0.15 ? 2 : 3].push([
          x + Math.cos(a) * r * 0.49,
          z + Math.sin(a) * r * 0.49,
          0.65 + cluster() * 1.44,
          top - 0.96,
        ]);
      }
    }
  }
  const far = distantBark();
  paintShadows();
  function paintShadows() {
    const n = 1536,
      canvas = document.createElement("canvas");
    canvas.width = canvas.height = n;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, n, n);
    ctx.scale(1.92, 1.92);
    ctx.translate(400, 400);
    for (const trees of groups)
      for (const [x, z, size] of trees) {
        const a = x + 0.84 * size,
          b = z - 0.74 * size,
          r = 3.65 * size;
        const grad = ctx.createRadialGradient(a, b, 0, a, b, r);
        grad.addColorStop(0, "rgba(0,0,0,.71)");
        grad.addColorStop(0.53, "rgba(0,0,0,.45)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(a - r, b - r, r * 2, r * 2);
      }
    const map = new T.CanvasTexture(canvas);
    map.flipY = false;
    const ground = scene.getObjectByName("Valley");
    const uv = ground.geometry.attributes.uv.clone();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) / 100, 0.5 + uv.getY(i) / 100);
    map.channel = 1;
    ground.geometry.setAttribute("uv1", uv);
    ground.material.aoMap = map;
  }
  const sprays = [];
  for (const [index, places] of groups.entries()) {
    await yieldUI();
    const near = index < 2,
      pine = index % 2;
    const tree = trees.getObjectByName(pine ? "Pine" : "Acer");
    const leaves = wind(
      new T.MeshLambertMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        emissive: pine ? 0x070901 : 0x2b0802,
        map: near ? leafMap(pine) : sprays[pine],
        alphaTest: 0.32,
        alphaToCoverage: false,
      }),
      time,
      near ? 0.007 : 0.014,
    );
    clearSightline(leaves, clearance);
    let clusters;
    if (near) {
      clusters = wind(leaves.clone(), time, 0.007);
      clusters.map = sprays[pine] = leafMap(pine, true);
      clearSightline(clusters, clearance);
    }
    const shapes = [near ? tree.geometry : far, crowns(pine, near ? tree.userData.tips : null)];
    shapes.forEach((geo, i) => {
      const inst = new T.InstancedMesh(geo, i ? leaves : bark, places.length);
      if (near) {
        inst.userData = {
          detail: 18,
          proxy: i
            ? crowns(pine, tree.userData.tips, true)
            : branches.getObjectByName(tree.name).geometry,
          proxyMaterial: i ? clusters : bark,
        };
      }
      if (!near)
        inst.userData = i
          ? { range: 345, detail: 132, proxy: crowns(pine, null, false, 10), reflect: false }
          : { range: 205, reflect: false };
      inst.castShadow = true;
      inst.receiveShadow = near;
      places.forEach(([x, z, size, alt], j) => {
        matrix.position.set(x, alt ?? height(x, z), z);
        matrix.rotation.y = x * 2;
        matrix.scale.set(size, size * (index === 1 ? 0.7 : 1), size);
        matrix.updateMatrix();
        inst.setMatrixAt(j, matrix.matrix);
        if (i) inst.setColorAt(j, new T.Color().setHSL(0, 0, 0.76 + 0.24 * rand()));
      });
      scene.add(inst);
    });
  }
}
